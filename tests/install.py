"""Check the public Pages URL or the project subpath on loopback.

Chromium is the default. Pass --webkit to check the Apple guides on WebKit.
Device profiles test the layout. The OS install prompt is emulated. No app is installed on the tester's device.
"""
import argparse
from contextlib import ExitStack
import json
from pathlib import Path
import shutil
from urllib.parse import urljoin, urlsplit
from playwright.sync_api import sync_playwright
import browser as test

def test_install(browser,pw,url,args,kind,stop_server):
    desktop = kind=='desktop'
    ios = kind in ('iphone','ipad') or (args.webkit and kind=='launched')
    scoped = urljoin(url,'./')
    opts = {'viewport':{'width':1280,'height':900}}
    if not desktop:
        device = 'iPhone 13' if ios else 'Pixel 5'
        opts = dict(pw.devices[device])
        opts.pop('default_browser_type',None)
        opts['device_scale_factor'] = 1
        if kind=='ipad':
            opts['viewport'] = {'width':820,'height':1024}
            opts['user_agent'] = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15 Version/18.2 Safari/605.1.15'
        if kind=='android':
            opts['viewport'] = {'width':320,'height':640}
            opts['color_scheme'] = 'dark'
    # A fresh normal profile allows Chrome to evaluate installability. Its
    # default isolated contexts use incognito, which forbids installation.
    ctx = (pw.chromium.launch_persistent_context('',executable_path=args.browser,
             headless=True,args=['--disable-dev-shm-usage'],**opts)
           if desktop else browser.new_context(**opts))
    unexpected_downloads = []
    def block_download(route):
        unexpected_downloads.append(route.request.url)
        route.abort()
    if args.fixtures:
        def fixture(route):
            name = urlsplit(route.request.url).path.rsplit('/',1)[-1]
            assert name in test.FILES
            route.fulfill(path=args.fixtures/name,content_type='text/plain',headers={'access-control-allow-origin':'*'})
        ctx.route('https://raw.githubusercontent.com/**',fixture)
        ctx.route('https://cdn.jsdelivr.net/**',fixture)
    if kind=='ipad':
        ctx.add_init_script("""Object.defineProperty(navigator,'platform',{value:'MacIntel'});
            Object.defineProperty(navigator,'maxTouchPoints',{value:5})""")
    if kind=='launched':
        ctx.add_init_script("Object.defineProperty(navigator,'standalone',{value:true})")
    if kind in ('iphone','ipad','android'):
        # These checks target the manual path independently of whether
        # desktop Chromium supplies a real prompt under a device profile.
        ctx.add_init_script("""window.addEventListener('beforeinstallprompt',e=>{
          if (e.isTrusted) { e.preventDefault(); e.stopImmediatePropagation(); }
        },true)""")
    page = ctx.new_page()
    errors = []
    page.on('pageerror',lambda e:errors.append(str(e)))
    def snap(name):
        if args.snapshots:
            args.snapshots.mkdir(exist_ok=True,parents=True)
            page.screenshot(path=args.snapshots/('install-'+kind+'-'+name+'.png'))
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        assert page.evaluate("""()=>{
            const box = document.querySelector('dialog');
            return !box.open || box.scrollWidth<=box.clientWidth+1;
        }""")
        assert not errors,errors
    try:
        page.goto(url,timeout=90000)
        page.locator('#status.ready').wait_for()
        page.wait_for_function("navigator.serviceWorker.controller?.state === 'activated'")
        page.evaluate('document.fonts.ready')
        trigger = page.locator('#install')
        snap('start')
        if kind=='launched':
            assert trigger.is_hidden()
            print('PASS hidden in home-screen mode',flush=True)
            return
        if desktop:
            cdp = ctx.new_cdp_session(page)
            manifest = cdp.send('Page.getAppManifest')
            assert not manifest['errors'],manifest['errors']
            parsed = json.loads(manifest['data'])
            assert parsed['name']=='Word Check'
            assert urljoin(scoped,parsed['scope'])==scoped==urljoin(scoped,parsed['start_url'])
            assert parsed['id']==test.PATH and parsed['display']=='standalone'
            assert any(i.get('purpose')=='maskable' for i in parsed['icons'])
            report = cdp.send('Page.getInstallabilityErrors')
            print('Chromium installability check',report,flush=True)
            assert not report['installabilityErrors'],report
            ids = cdp.send('Page.getAppId')
            assert ids['appId']==scoped,ids
            print('PASS standalone app identity',scoped,flush=True)
        # Retain a verdict across all installation activity.
        page.locator('#query').fill('QI')
        page.locator('#query').press('Enter')
        page.locator('#verdict.valid').wait_for()
        trigger.click()
        page.locator('dialog[open] .setup img').evaluate('img=>img.decode()')
        snap('guide')
        if desktop:
            assert page.locator('.qr img').is_visible()
            ctx.grant_permissions(['clipboard-read','clipboard-write'])
            page.locator('.copy-link').click()
            page.get_by_text('Link copied',exact=True).wait_for()
            assert page.evaluate('navigator.clipboard.readText()')=='https://drmaciver.github.io/word-checker/'
        else:
            selector = page.locator('.install-steps details[open]')
            assert selector.locator('summary').inner_text()==('iPhone or iPad' if ios else 'Android')
            assert ('Safari' if ios else 'Chrome') in selector.inner_text()
            assert 'Add to Home' in selector.inner_text()
            page.evaluate("Object.defineProperty(navigator,'clipboard',{value:undefined})")
            page.locator('.copy-link').click()
            assert page.locator('.link-text').inner_text()=='https://drmaciver.github.io/word-checker/'
            snap('copy')
        page.locator('#close').click()
        if kind in ('android','desktop'):
            mock = """mode=>{
              window.prompts = window.prompts || 0;
              const e = new Event('beforeinstallprompt',{cancelable:true});
              e.prompt=async()=>{
                window.prompts++;
                if(mode==='error') throw Error('Prompt expired');
                return {outcome:mode};
              };
              window.dispatchEvent(e);
              return e.defaultPrevented;
            }"""
            for expected,mode in enumerate(('dismissed','error','accepted'),1):
                assert page.evaluate(mock,mode)
                trigger.click()
                if desktop:page.locator('#native-install').click()
                assert page.evaluate('window.prompts')==expected
                if mode=='error':
                    page.locator('.install-steps').wait_for()
                if mode!='accepted':
                    if page.locator('dialog[open]').count():
                        page.locator('#close').click()
                    # Prompt events cannot be reused.
                    trigger.click()
                    page.locator('.install-steps').wait_for()
                    assert page.locator('#native-install').is_hidden()
                    page.locator('#close').click()
            page.evaluate("window.dispatchEvent(new Event('appinstalled'))")
            assert trigger.is_hidden()
        assert page.locator('#verdict strong').inner_text()=='QI'
        if args.webkit:
            # Playwright's WebKit offline emulation can reject navigations
            # before the service worker sees them. Shut down the test server
            # instead, then open a new window with no dictionary network.
            if kind=='iphone':
                page.locator('#status').click()
                page.get_by_text('Save all lists and meanings',exact=True).click()
                page.get_by_text('All downloads saved',exact=True).wait_for(timeout=90000)
            else:
                page.wait_for_function("WordLists.saved.has('notes')")
            page.close()
            stop_server()
            ctx.route('https://raw.githubusercontent.com/**',block_download)
            ctx.route('https://cdn.jsdelivr.net/**',block_download)
            page = ctx.new_page()
            page.on('pageerror',lambda e:errors.append(str(e)))
            response = page.goto(url)
            assert response.from_service_worker
            trigger = page.locator('#install')
        else:
            ctx.set_offline(True)
            page.reload()
        page.locator('#status.ready').wait_for()
        if args.webkit:
            sample,expected = ('GIRAFFE','neck') if kind=='iphone' else ('QI','vital energy')
            page.locator('#query').fill(sample)
            page.locator('#query').press('Enter')
            page.locator('#verdict.valid').wait_for()
            page.get_by_text('Meaning',exact=True).click()
            assert expected in page.locator('.gloss').first.inner_text()
            assert not unexpected_downloads,unexpected_downloads
        if kind!='android':
            # The launcher can have separate storage. Here we check that in
            # the same browser even the install guide survives going offline.
            trigger.click()
            page.locator('dialog[open] .setup img').evaluate('img=>img.decode()')
            snap('reopened')
        assert not errors,errors
        how = 'worker response' if args.webkit and args.url else 'offline'
        print('PASS',kind,'layout, guide, copy, retained verdict, reopened with',how,flush=True)
    finally:
        ctx.close()

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--fixtures',type=Path)
    parser.add_argument('--snapshots',type=Path)
    parser.add_argument('--browser',help='Optional path to the browser executable')
    parser.add_argument('--url')
    parser.add_argument('--kinds',nargs='+')
    parser.add_argument('--webkit',action='store_true')
    args = parser.parse_args()
    apple = ['iphone','ipad','launched']
    if args.webkit and args.kinds and set(args.kinds)-set(apple):
        parser.error('WebKit profiles are iphone, ipad and launched')
    if not args.kinds:
        args.kinds = apple if args.webkit else ['desktop','iphone','android','ipad','launched']
    with sync_playwright() as pw:
        if args.webkit:
            browser = pw.webkit.launch(executable_path=args.browser,headless=True)
        else:
            args.browser = args.browser or shutil.which('chromium')
            browser = pw.chromium.launch(executable_path=args.browser,headless=True,args=['--disable-dev-shm-usage'])
        try:
            for kind in args.kinds:
                with ExitStack() as site:
                    url = site.enter_context(test.site(args))
                    test_install(browser,pw,url,args,kind,site.close)
        finally:
            browser.close()

if __name__=='__main__':
    main()
