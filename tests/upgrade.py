"""Exercise an actual offline upgrade, including a bad glossary during rollout.

Run with Python Playwright in a full clone containing the previous release, for example
python3 tests/upgrade.py --fixtures ~/collections/english
"""
import argparse
from pathlib import Path
import shutil
import subprocess
import tempfile
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright
import browser as test

class ReleasePage(test.Page):
    def do_GET(self):
        # Git checkout time and commit order can disagree. Always serve the
        # requested version, even if its mtime happens to look older.
        if 'If-Modified-Since' in self.headers:
            del self.headers['If-Modified-Since']
        super().do_GET()

PREVIOUS = 'b18dc84f71b1efdd07bb68a888bdaa94fdb9dd89'
CURRENT = test.SITE
APP = ['app.js','index.html','lexicons.js','manifest.webmanifest','style.css','sw.js',
       'data/glossary.pack','data/notes.json']

def previous_version(folder):
    shutil.copytree(CURRENT/'assets',folder/'assets')
    for name in [*APP,'assets/apple-touch-icon.png']:
        target = folder / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(subprocess.check_output(
            ['git','show',PREVIOUS+':'+name],cwd=CURRENT))

def open_checker(ctx,url):
    page = ctx.new_page()
    page.set_default_timeout(30000)
    page.goto(url)
    page.locator('#status.ready').wait_for()
    page.wait_for_function("navigator.serviceWorker.controller?.state === 'activated'")
    return page

def upgrade(browser,url,old,fixtures,full):
    test.SITE = old
    ctx = browser.new_context(viewport={'width':390,'height':844})
    ctx.on('console',lambda message: print(message.type,message.text[:170],flush=True) if message.type=='error' else None)
    def fixture(route):
        name = urlsplit(route.request.url).path.rsplit('/',1)[-1]
        assert name in test.FILES
        route.fulfill(path=fixtures/name,content_type='text/plain',
                      headers={'access-control-allow-origin':'*'})
    if fixtures:
        ctx.route('https://raw.githubusercontent.com/**',fixture)
        ctx.route('https://cdn.jsdelivr.net/**',fixture)
    try:
        page = open_checker(ctx,url)
        previous_hash = page.evaluate('WordLists.notesMeta.sha')
        assert page.evaluate("caches.has('word-checker-shell-4')")
        if full:
            page.locator('#status').click()
            page.get_by_text('Save all lists and meanings',exact=True).click()
            page.get_by_text('All downloads saved').wait_for()
            page.keyboard.press('Escape')
        page.wait_for_function("WordLists.saved.has('notes') && WordLists.saved.has('CSW24')")
        update = """async () => {
          const reg = await navigator.serviceWorker.getRegistration();
          await reg.update();
          const worker = reg.installing || reg.waiting;
          if (!worker) return 'no new worker';
          return new Promise(resolve => {
            function changed() {
              if (worker.state !== 'installing') resolve(worker.state);
            }
            worker.onstatechange = changed;
            changed();
          });
        }"""
        get_keys = """async () =>
          (await (await caches.open(WordLists.cacheName)).keys()).map(k=>k.url)
        """
        before = page.evaluate(get_keys)
        assert len(before)==(6 if full else 2),before
        if full:
            # Simulate a rolling deployment where the new pack is still unavailable.
            bad = old.parent/'interrupted'
            shutil.copytree(old,bad)
            for name in APP:
                if name != 'data/glossary.pack':
                    shutil.copyfile(CURRENT/name,bad/name)
            test.SITE = bad
            assert page.evaluate(update)=='redundant'
            assert set(before).issubset(page.evaluate(get_keys))
            assert page.evaluate("caches.has('word-checker-shell-4')")
            print('PASS failed integrity check leaves the old worker and saved files intact',flush=True)
        test.SITE = CURRENT
        stage = page.evaluate(update)
        assert stage=='installed',stage
        assert set(before).issubset(page.evaluate(get_keys))
        # Wait on the actual worker lifecycle. Switching offline before closing the
        # last old tab also catches activation that secretly needs the network.
        probe = ctx.new_page()
        probe_url = url.removesuffix(test.PATH)+'/status'
        probe.route(probe_url,lambda route:route.fulfill(body='Observer',content_type='text/html'))
        probe.goto(probe_url)
        ctx.set_offline(True)
        page.close()
        # Observe the change from outside the worker's scope so that no open
        # page prevents activation and a worker restart cannot lose the event.
        probe.wait_for_function("""async url => {
          const reg = await navigator.serviceWorker.getRegistration(url);
          return !reg.waiting && reg.active?.state === 'activated' &&
            !(await caches.has('word-checker-shell-4'));
        }""",arg=url)
        page = open_checker(ctx,url)
        assert page.evaluate('WordLists.notesMeta.sha') != previous_hash
        assert page.locator('#install').is_visible()
        page.locator('#query').fill('PIZZAZZ')
        page.locator('#query').press('Enter')
        page.locator('#verdict.valid .tile-note').wait_for()
        page.locator('#query').fill('QUOKKA' if full else 'QI')
        page.locator('#query').press('Enter')
        page.get_by_text('Meaning',exact=True).click()
        page.locator('.gloss').wait_for()
        assert ('wallaby' if full else 'vital energy') in page.locator('.gloss').first.inner_text()
        if full:
            page.locator('#query').fill('GIRAFFE')
            page.locator('#query').press('Enter')
            page.get_by_text('Meaning',exact=True).click()
            page.locator('.gloss').first.wait_for()
            assert 'neck' in page.locator('.gloss').first.inner_text()
        after = page.evaluate(get_keys)
        assert len(before) == len(after),after
        assert len(set(before)&set(after)) == (4 if full else 1)
        assert not page.evaluate("caches.has('word-checker-shell-4')")
        print('PASS offline upgrade,', 'all four lists and glossary' if full else 'one list and short meanings only',flush=True)
    finally:
        test.SITE = CURRENT
        ctx.close()

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--fixtures',type=Path)
    parser.add_argument('--browser',default=shutil.which('chromium'))
    parser.set_defaults(url=None)
    args = parser.parse_args()
    test.Page = ReleasePage
    with tempfile.TemporaryDirectory() as tmp, test.site(args) as url, sync_playwright() as pw:
        old = Path(tmp)/'previous'
        previous_version(old)
        browser = pw.chromium.launch(executable_path=args.browser,headless=True,args=['--disable-dev-shm-usage'])
        try:
            upgrade(browser,url,old,args.fixtures,full=True)
            upgrade(browser,url,old,args.fixtures,full=False)
        finally:
            browser.close()

if __name__=='__main__':
    main()
