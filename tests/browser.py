"""Headless acceptance tests. Either use real HTTPS downloads or pass --fixtures <path>.

Python + playwright, and a locally installed Chromium or its Playwright build.
The local test server serves this project only on loopback, at the Pages subpath.
"""
import argparse
import contextlib
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
from threading import Thread
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

SITE = Path(__file__).resolve().parents[1]
PATH = '/word-checker/'
FILES = ['csw24.txt','nwl2023.txt','nswl2023.txt','wow24.txt']

class Page(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):
        super().__init__(*args,directory=SITE,**kwargs)

    def do_GET(self):
        if not self.path.startswith(PATH):
            self.send_error(404)
            return
        self.path=self.path[len(PATH)-1:]
        if self.path.startswith('/.git'):
            self.send_error(404)
            return
        super().do_GET()

    def log_message(self,*args):
        pass

@contextlib.contextmanager
def site(settings):
    if settings.url:
        yield settings.url
        return
    server=ThreadingHTTPServer(('127.0.0.1',0),Page)
    worker=Thread(target=server.serve_forever,daemon=True)
    worker.start()
    try:
        yield 'http://127.0.0.1:'+str(server.server_port)+PATH
    finally:
        server.shutdown()
        worker.join()
        server.server_close()

def accept(browser,url,settings,width,height,theme='light',full=False,failures=False):
    mobile=width<640
    ctx=browser.new_context(viewport={'width':width,'height':height},color_scheme=theme,
                           has_touch=mobile,is_mobile=mobile,reduced_motion='reduce')
    errors=[]
    network=[]
    delayed=[]
    mode=['refuse' if failures else 'success']
    def fixture(route):
        name=urlsplit(route.request.url).path.split('/')[-1]
        assert name in FILES,name
        if mode[0]=='refuse':
            return route.abort()
        if mode[0]=='pause':
            delayed.append(route)
            return
        if mode[0]=='interrupt' and 'githubusercontent' in route.request.url:
            return route.abort('connectionreset')
        if mode[0]=='damage' and 'githubusercontent' in route.request.url:
            data=(settings.fixtures/name).read_bytes()
            data=b'x'+data[1:]
            return route.fulfill(body=data,headers={'access-control-allow-origin':'*'})
        route.fulfill(path=settings.fixtures/name,content_type='text/plain',headers={'access-control-allow-origin':'*'})
    if settings.fixtures:
        ctx.route('https://raw.githubusercontent.com/**',fixture)
        ctx.route('https://cdn.jsdelivr.net/**',fixture)
    p=ctx.new_page()
    p.set_default_timeout(30000)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('request',lambda r:network.append(r.url))
    p.on('console',lambda m: print(m.type,m.text[:135],flush=True) if m.type in ('warning','error') else None)
    def snap(label):
        if settings.snapshots:
            settings.snapshots.mkdir(exist_ok=True,parents=True)
            p.screenshot(path=settings.snapshots / ('wc-'+str(width)+'-'+label+'.png'),full_page=True)
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),label
        if p.locator('#dialog').is_visible():
            assert p.evaluate('document.querySelector("dialog").scrollWidth<=document.querySelector("dialog").clientWidth+1'),label
        assert not errors,errors
    def tap(label):
        target=p.get_by_text(label,exact=True).first
        if mobile:target.tap()
        else:target.click()
    def query(text, valid=True, enter=True):
        field=p.locator('#query')
        field.fill(text)
        if enter: field.press('Enter')
        else:p.locator('.primary').click()
        if valid is None:
            p.locator('#hint.problem').wait_for()
            assert p.locator('#answer').is_hidden(),text
        else:
            p.locator('#verdict.valid' if valid else '#verdict.invalid').wait_for()
            assert p.locator('#verdict strong').text_content()==text.strip().upper()
    def check_word(word,expected):
        assert expected in p.locator('#verdict').inner_text(),(word,p.locator('#verdict').inner_text())
    def pick(i):
        p.locator('#pick').click()
        p.locator('.choice').nth(i).click()
    def gloss(text):
        tap('Meaning')
        first=p.locator('.gloss').first
        first.wait_for()
        assert text in first.inner_text(),(text,first.inner_text())
    try:
        p.goto(url,timeout=90000)
        embedded=p.evaluate('!!window.EMBEDDED')
        if failures:
            p.locator('#status.failed').wait_for()
            p.locator('#query').fill('QI')
            p.locator('.primary').click()
            p.locator('#verdict.unknown').wait_for()
            assert 'Not valid' not in p.locator('#verdict').inner_text()
            snap('failure')
            mode[0]='damage'
            tap('Try again')
            p.locator('#verdict.valid').wait_for()
            assert any('cdn.jsdelivr.net' in u for u in network)
            print('PASS no negative when unavailable, checksum protection, fallback',flush=True)
            mode[0]='pause'
            pick(1)
            with p.expect_response('**/nwl2023.txt'):
                p.wait_for_function("document.querySelector('#verdict').textContent.includes('Checking NWL2023')")
                p.locator('#query').fill('NOVEMBER')
                p.locator('#query').press('Enter')
                pick(0)
                p.locator('#verdict.valid').wait_for()
                check_word('NOVEMBER','NOVEMBER')
                query('ZZZS')
                assert len(delayed)==1
                mode[0]='success'
                fixture(delayed.pop())
            p.wait_for_function("WordLists.loaded.has('NWL2023')")
            check_word('ZZZS','ZZZS')
            assert p.locator('#list-code').inner_text()=='CSW24'
            assert p.locator('#chips button').first.inner_text()=='ZZZS'
            assert not errors,errors
            mode[0]='interrupt'
            pick(2)
            p.locator('#verdict.invalid').wait_for()
            assert sum(u.endswith('/nswl2023.txt') for u in network)==2
            check_word('ZZZS','ZZZS')
            print('PASS delayed response ignored after fast edits and list change, interrupted download recovered',flush=True)
            return
        p.locator('#status.ready').wait_for()
        snap('start')
        query('  qI ',enter=False)
        tap('Why this result?')
        p.get_by_text('NZ short words',exact=False).first.wait_for()
        assert 'line' in p.locator('#more').inner_text()
        gloss('vital energy')
        snap('qi')
        if mobile:
            p.locator('#query').tap()
            assert p.locator('#query').evaluate('e=>e.selectionStart===0 && e.selectionEnd===2')
            p.keyboard.type('za')
            p.keyboard.press('Enter')
            p.locator('#verdict.valid').wait_for()
            check_word('ZA','ZA')
        query('yeet')
        check_word('yeet','added')
        snap('yes')
        tap('Why this result?')
        p.get_by_text('New words · p.',exact=False).first.wait_for()
        tap('Earlier word lists')
        assert p.locator('.history td').all_text_contents()[:5]==['Absent']*5
        assert p.locator('.history td').last.text_content().startswith('Line ')
        snap('yeet')
        query('AT')
        tap('Meaning')
        p.get_by_text('In or near a place.',exact=True).wait_for()
        assert p.locator('.reading .gloss').count()==3
        snap('multiple')
        query('JANUARY',False)
        snap('no')
        query('classlessnesses')
        assert 'three blanks' in p.locator('#verdict .tile-note').inner_text()
        snap('long')
        p.locator('#pick').click()
        snap('picker')
        p.locator('#close').click()
        if not full:
            print('PASS layout and checks',width,flush=True)
            return
        query('BLANK')
        gloss('zero points')
        assert 'empty space' in p.locator('.gloss').nth(1).inner_text()
        assert p.get_by_text('Hasbro · p. 2',exact=True).first.is_visible()
        snap('blank')
        query('GIRAFFE')
        gloss('neck')
        query('PIZZAZZ')
        tap('Why this result?')
        p.get_by_text('PIZZAZZ needs 4 Z tiles. A standard English set has 1.',exact=False).wait_for()
        p.get_by_text('Even with both blanks, you’re one Z short.',exact=False).wait_for()
        p.get_by_text('Hasbro tile counts · p. 2',exact=True).wait_for()
        snap('tiles')
        query('PIZZA')
        assert p.locator('.tile-note').count()==0
        tap('Why this result?')
        p.get_by_text('one blank for Z',exact=False).wait_for()
        query('ZZZ')
        tap('Why this result?')
        p.get_by_text('Use both blanks for Z.',exact=False).wait_for()
        query('BACKCHECK')
        tap('Why this result?')
        p.get_by_text('one blank for C and the other for K',exact=False).wait_for()
        for value in ['','A','a b','a-b','f4','Q?','Azé','ßa','abcdeabcdeabcdef','<>','ＡＡ']:
            query(value,None)
        snap('problem')
        query('NOVEMBER')
        tap('Compare lists')
        p.wait_for_function('()=>document.querySelectorAll(".compare .mark.invalid").length===3')
        snap('compare')
        p.locator('button.compare').nth(1).click()
        p.locator('#verdict.invalid').wait_for()
        check_word('NOVEMBER','NASPA')
        assert p.locator('.chip').first.get_attribute('aria-label').startswith('NOVEMBER not valid')
        query('COADYS',False)
        tap('Why this result?')
        p.get_by_text('The committee recognised',exact=False).wait_for()
        query('BUBBA')
        pick(2)
        p.locator('#verdict.invalid').wait_for()
        tap('Why this result?')
        p.get_by_text('It is one of the 854 omissions.',exact=False).wait_for()
        assert 'NWL2023 · line' in p.locator('#more').inner_text()
        snap('school')
        query('ZZZS',False)
        tap('Why this result?')
        p.get_by_text('This word is also absent from the full list.').wait_for()
        query('FAMILY')
        p.get_by_text('Meaning (unfiltered)',exact=True).wait_for()
        query('BUBBA',False)
        pick(3)
        p.locator('#verdict.valid').wait_for()
        pick(0)
        p.locator('#verdict.valid').wait_for()
        check_word('BUBBA','reinstated')
        query('JAMBOS',False)
        tap('Why this result?')
        tap('Earlier word lists')
        assert p.locator('.history td').all_text_contents()==['Line 120,038']+['Absent']*5
        p.get_by_text('Only JAMBO appears',exact=False).wait_for()
        snap('old')
        query('BONSAIS')
        check_word('BONSAIS','back in Collins 2024')
        tap('Why this result?')
        p.get_by_text('SOWPODS · line 25,253',exact=False).wait_for()
        p.get_by_text('New words · p. 46',exact=False).wait_for()
        snap('restored')
        query('alf',False)
        check_word('ALF','removed')
        query('DOGS')
        gloss('canine')
        snap('meaning')
        query('QUOKKA')
        gloss('wallaby')
        snap('full-glossary')
        p.locator('#clear').click()
        assert p.locator('#answer').is_hidden()
        assert p.locator('#query').input_value()==''
        assert p.evaluate('document.activeElement.id')=='query'
        p.keyboard.type('cat')
        p.keyboard.press('Enter')
        p.locator('#verdict.valid').wait_for()
        p.locator('#query').fill('z')
        assert p.locator('#answer').is_hidden()
        p.locator('.chip').first.click()
        check_word('CAT','CAT')
        assert p.locator('#chips button').count()<=6
        p.locator('#forget').click()
        assert p.locator('#recent').is_hidden()
        for name in ('about','sources','status'):
            p.locator('#'+name).click()
            if name=='sources':p.get_by_text('View source on GitHub',exact=False).wait_for()
            snap(name)
            if name=='status' and not embedded:
                tap('Save all lists and meanings')
                p.get_by_text('All downloads saved').wait_for()
            p.keyboard.press('Escape')
        pick(1)
        query('zzzs',False)
        if not embedded:
            ctx.set_offline(True)
            p.reload()
            p.locator('#status.ready').wait_for()
            assert p.locator('#list-code').text_content()=='NWL2023'
            assert p.locator('#recent').is_hidden()
            p.locator('#status').click()
            p.get_by_text('Saved on this device',exact=False).wait_for()
            assert all(w in p.locator('.progress').inner_text() for w in ('CSW24','NWL2023','NSWL2023','WOW24','full glossary'))
            snap('saved')
            p.keyboard.press('Escape')
            query('QUOKKA')
            gloss('wallaby')
        query('hello')
        gloss('greeting')
        pick(0)
        query('zzzs')
        tap('Compare lists')
        p.wait_for_function('()=>document.querySelectorAll(".compare .mark.invalid").length===3')
        snap('offline')
        if settings.fixtures and not embedded and mobile:
            # Damage a saved list without changing its size. Recovery from memory
            # should work even if the connection has already disappeared.
            damage="""async () => {
              const cache = await caches.open(WordLists.cacheName);
              const url = './_saved/' + WordLists.lists.CSW24.sha;
              const data = new Uint8Array(await (await cache.match(url)).arrayBuffer());
              data[10] ^= 1;
              await cache.put(url,new Response(data));
            }"""
            saved_status="document.querySelector('.progress').textContent.includes('Saved on this device')"
            p.evaluate(damage)
            p.locator('#status').click()
            p.wait_for_function(saved_status)
            assert 'CSW24' not in p.locator('.progress').inner_text()
            tap('Save all lists and meanings')
            p.get_by_text('All downloads saved').wait_for()
            assert 'CSW24' in p.locator('.progress').inner_text()
            p.keyboard.press('Escape')
            mode[0]='refuse'
            p.reload()
            p.locator('#status.ready').wait_for()
            query('QI')
            p.evaluate(damage)
            p.reload()
            p.locator('#status.failed').wait_for()
            p.locator('#query').fill('QI')
            p.locator('#query').press('Enter')
            p.locator('#verdict.unknown').wait_for()
            assert 'Not valid' not in p.locator('#verdict').inner_text()
            mode[0]='success'
            ctx.set_offline(False)
            p.locator('#verdict.valid').wait_for()
            check_word('QI','QI')
            assert not errors,errors
            print('PASS damaged cache detected, repaired offline, withheld verdict on cold reload, recovered online',flush=True)
        assert not [u for u in network if any(w in u.lower() for w in ('yeet','january','coadys','dogs','november'))]
        print('PASS interactions, all lists, citations, glossary, offline, no search traffic',width,flush=True)
    except Exception:
        print('ERRORS',errors,'network',network[-9:],p.locator('body').inner_text()[:560],flush=True)
        if settings.snapshots:
            p.screenshot(path=settings.snapshots/'wc-error.png',full_page=True)
        raise
    finally:
        ctx.close()

def main():
    arg=argparse.ArgumentParser()
    arg.add_argument('--url')
    arg.add_argument('--fixtures',type=Path)
    arg.add_argument('--snapshots',type=Path)
    arg.add_argument('--quick',action='store_true')
    arg.add_argument('--browser',default=shutil.which('chromium'))
    args=arg.parse_args()
    with site(args) as url, sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=args.browser,headless=True,args=['--disable-dev-shm-usage'])
        accept(browser,url,args,390,844,full=True)
        if not args.quick:
            accept(browser,url,args,320,568)
            accept(browser,url,args,430,932,'dark')
            accept(browser,url,args,1280,900,full=True)
            if args.fixtures:accept(browser,url,args,375,667,failures=True)
        browser.close()

if __name__=='__main__':main()
