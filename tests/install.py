"""Check the public Pages URL or the project subpath on loopback.

Only Chromium is used. Device profiles test the instructions and layout.
The OS install prompt is emulated. No app is installed on the tester's device.
"""
import argparse
import json
from pathlib import Path
import shutil
from urllib.parse import urljoin, urlsplit
from playwright.sync_api import sync_playwright
import browser as test

def test_install(browser,pw,url,args,kind):
    desktop = kind=='desktop'
    ios = kind in ('iphone','ipad')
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
        ctx.set_offline(True)
        assert page.locator('#verdict strong').inner_text()=='QI'
        page.reload()
        page.locator('#status.ready').wait_for()
        if kind!='android':
            # The launcher can have separate storage. Here we check that in
            # the same browser even the install guide survives going offline.
            trigger.click()
            page.locator('dialog[open] .setup img').evaluate('img=>img.decode()')
            snap('offline')
        assert not errors,errors
        print('PASS',kind,'layout, guide, copy, offline assets and retained verdict',flush=True)
    finally:
        ctx.close()

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--fixtures',type=Path)
    parser.add_argument('--snapshots',type=Path)
    parser.add_argument('--browser',default=shutil.which('chromium'))
    parser.add_argument('--url')
    parser.add_argument('--kinds',nargs='+',default=['desktop','iphone','android','ipad','launched'])
    args = parser.parse_args()
    with test.site(args) as url, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.browser,headless=True,args=['--disable-dev-shm-usage'])
        try:
            for kind in args.kinds:
                test_install(browser,pw,url,args,kind)
        finally:
            browser.close()

if __name__=='__main__':
    main()
