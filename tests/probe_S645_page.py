"""Probe S645 rapid saves, focus and changed controls at 375/1280 px (TECHNICAL 6)."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from time import perf_counter

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'factory/screenshots/S645'
MOCK = r"""
const frame={title:'Backlog',purpose:'', 'open-entries':true,preset:null,archived:false,muted:[]};
const dim={id:'d',name:'Impact',description:'Original',low:'little',high:'large',direction:'value',weight:1000,dropped:false};
const entries=Array.from({length:8},(_,i)=>({id:`e${i}`,subject:`item${i}`,title:`Entry ${i}`,body:'',link:null,origin:'page'}));
const own=new Map(); let handler=()=>{}; let writes=0; let outside=0; let hold=false; let release;
window.probe={emit(){outside++;handler({type:'event',function:'scores-changed',args:{scale:'s'}})},
  drop(){dim.dropped=true;this.emit()}, hold(){hold=true}, release(){hold=false;release?.()},
  get writes(){return writes},get outside(){return outside},get saved(){return [...own.values()]}};
window.watane={on:next=>handler=next,call:async(name,args)=>{
 if(name==='api.own-identity')return {ok:'local/rating'};
 if(name==='api.page-scales')return {ok:[{id:'s',frame,entries:8,'own-rated':own.size,ratings:null,splits:null}]};
 if(name==='api.run-demo')return {err:'not_demo'};
 if(name==='api.get')return {ok:{id:'s',space:'default',creator:'page',frame,dimensions:[{...dim}],entries,roles:[]}};
 if(name==='api.worklist')return {ok:args.taker==='self'?entries.filter(e=>!own.has(e.subject)&&!dim.dropped).map(e=>({subject:e.subject,dimension:'d',need:'rate',reason:'',priority:1})):[]};
 if(name==='api.cells'||name==='api.scores'||name==='api.attributions')return {ok:[]};
 if(name==='api.rate-as'){
   writes++;if(hold)await new Promise(r=>release=r);
   await new Promise(r=>setTimeout(r,120));own.set(args.subject,args.value.milli);return {ok:args.subject};
 }
 if(name==='api.set-dim'){Object.assign(dim,args.dimension);return {ok:'d'}};
 if(name==='api.create')return {ok:'new-entry'};
 return {err:'unexpected call'};
}};
"""


def run_digits(view, active):
    view.get_by_role('button', name='Backlog', exact=False).click()
    view.locator('.rate-panel').wait_for()
    start = perf_counter()
    for digit in range(1, 9):
        view.locator('.rate-panel').focus()
        view.keyboard.press(str(digit))
        if active:
            view.evaluate('window.probe.emit()')
    view.get_by_role('button', name='Hide scores').wait_for(timeout=15000)
    elapsed = perf_counter() - start
    assert view.evaluate('window.probe.writes') == 8
    assert view.evaluate('window.probe.saved') == [1000 * n for n in range(1, 9)]
    return elapsed


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(ROOT / 'ui')))
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    url = f'http://127.0.0.1:{server.server_port}/'
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
            results = {}
            for width in (375, 1280):
                for active in (False, True):
                    view = browser.new_page(viewport={'width': width, 'height': 850})
                    view.route('**/watane.js', lambda route: route.fulfill(status=200, content_type='application/javascript', body=MOCK))
                    view.goto(url)
                    view.get_by_role('button', name='Backlog', exact=False).wait_for()
                    if active:
                        title = view.get_by_label('New scale title')
                        title.focus()
                        assert title.evaluate('(el) => el.selectionStart === 0 && el.selectionEnd === el.value.length')
                        title.locator('xpath=../..').screenshot(path=str(OUT / f'new-scale-title-{width}.png'))
                        view.get_by_role('button', name='Backlog', exact=False).click()
                        view.locator('.rate-panel').wait_for()
                        start = perf_counter()
                        for digit in range(1, 9):
                            view.locator('.rate-panel').focus()
                            view.keyboard.press(str(digit))
                            view.evaluate('window.probe.emit()')
                        view.get_by_text('Saving your ratings').wait_for()
                        view.locator('.progress-count').screenshot(path=str(OUT / f'saving-progress-{width}.png'))
                        view.get_by_role('button', name='Hide scores').wait_for(timeout=15000)
                        elapsed = perf_counter() - start
                        assert view.evaluate('window.probe.writes') == 8
                        assert view.evaluate('window.probe.saved') == [1000 * n for n in range(1, 9)]
                        heading = view.locator('.scale-heading')
                        box = heading.bounding_box()
                        assert view.evaluate('document.activeElement?.classList.contains("scale-heading")')
                        assert box and 0 <= box['y'] < 850, box
                        heading.screenshot(path=str(OUT / f'finished-heading-{width}.png'))
                        view.screenshot(path=str(OUT / f'finished-viewport-{width}.png'))
                        editor = view.locator('[data-editor="dim:d"]')
                        editor.get_by_label('Name').fill('My impact')
                        view.evaluate('window.probe.drop()')
                        editor.get_by_role('button', name='Restore').wait_for()
                        editor.get_by_role('button', name='Save dimension').click()
                        editor.get_by_text('Not saved: Dimension was dropped elsewhere', exact=False).wait_for()
                        editor.screenshot(path=str(OUT / f'dropped-dimension-{width}.png'))
                        entry = view.locator('section.panel').filter(has=view.get_by_role('heading', name='Entries'))
                        entry.get_by_label('Title', exact=True).fill('New idea')
                        entry.screenshot(path=str(OUT / f'entry-form-{width}.png'))
                    else:
                        elapsed = run_digits(view, False)
                    results[(width, active)] = elapsed
                    view.close()
            browser.close()
            for width in (375, 1280):
                quiet, active = results[(width, False)], results[(width, True)]
                assert active <= 2 * quiet, (width, quiet, active)
                print(f'S645 {width}px: quiet={quiet:.2f}s events={active:.2f}s ratio={active / quiet:.2f}')
    finally:
        server.shutdown()


if __name__ == '__main__':
    main()
