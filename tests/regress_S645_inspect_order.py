"""S645 r2: a slow inspect read never shows an older rating, or another cell's, than the digit just typed (TECHNICAL 6)."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
import sys
import time

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1] if len(sys.argv) < 2 else Path(sys.argv[1])
MOCK = r"""
const frame={title:'Backlog',purpose:'','open-entries':true,preset:null,archived:false,muted:[]};
const dim={id:'d',name:'Impact',description:'',low:'little',high:'large',direction:'value',weight:1000,dropped:false};
const entries=Array.from({length:7},(_,i)=>({id:`e${i}`,subject:`item${i}`,title:`Entry ${i}`,body:'',link:null,origin:'page'}));
const own=new Map(); let handler=()=>{}; let seq=0; const slow=[]; let inspectDelay=0,writeDelay=0; const failedRates=new Map(); let failInspect=false;
const row=(s)=>({author:'self',basis:'opinion',id:`a:${own.get(s).seq}`,seq:own.get(s).seq,source:'rating page',state:'stated',value:own.get(s).milli,voice:'self'});
const lens={population:'both',basis:'both'};
window.probe={slowNextInspect(ms){slow.push(ms)},setDelays(inspect,write){inspectDelay=inspect;writeDelay=write},failNextRate(subject,code){failedRates.set(subject,code)},setFailInspect(on){failInspect=on},get own(){return Object.fromEntries([...own].map(([k,v])=>[k,v.milli]))}};
window.watane={on:next=>handler=next,call:async(name,args)=>{
 if(name==='api.own-identity')return {ok:'local/rating'};
 if(name==='api.page-scales')return {ok:[{id:'s',frame,entries:7,'own-rated':own.size,ratings:null,splits:null}]};
 if(name==='api.run-demo')return {err:'not_demo'};
 if(name==='api.get')return {ok:{id:'s',space:'default',creator:'page',frame,dimensions:[{...dim}],entries,roles:[]}};
 if(name==='api.worklist')return {ok:args.taker==='self'?entries.filter(e=>!own.has(e.subject)).map(e=>({subject:e.subject,dimension:'d',need:'rate',reason:'',priority:1,'decided-by':null,lens})):[]};
 if(name==='api.cells')return {ok:[...own.keys()].map(s=>({subject:s,dimension:'d',count:1,'decided-by':'people',divergence:false,lens,mean:own.get(s).milli/1000,ratings:[row(s)],split:false,spread:0}))};
 if(name==='api.scores'||name==='api.agent-judges')return {ok:[]};
 if(name==='api.attributions')return {ok:args.ids.map(id=>({id,'named-mod':null,'stated-by':'local/rating'}))};
 if(name==='api.inspect'){
   const snapshot=own.has(args.subject)?[row(args.subject)]:[];
   const ms=slow.shift()??inspectDelay; if(ms)await new Promise(r=>setTimeout(r,ms));
   if(failInspect)throw new Error('connection lost');
   return {ok:snapshot};
 }
 if(name==='api.rate-as'){if(writeDelay)await new Promise(r=>setTimeout(r,writeDelay));if(failedRates.has(args.subject)){const code=failedRates.get(args.subject);failedRates.delete(args.subject);return {err:code}}own.set(args.subject,{milli:args.value.milli,seq:++seq});handler({type:'event',function:'scores-changed',args:{scale:'s'}});return {ok:`a:${seq}`}}
 if(name==='api.retract'){if(writeDelay)await new Promise(r=>setTimeout(r,writeDelay));own.delete(args.subject);return {ok:null}}
 return {err:'unexpected call'};
}};
"""


def opened(browser, url, width, scale=1):
    view = browser.new_page(viewport={'width': width, 'height': 850}, device_scale_factor=scale)
    view.route('**/watane.js', lambda route: route.fulfill(status=200, content_type='application/javascript', body=MOCK))
    view.goto(url)
    view.get_by_role('button', name='Backlog', exact=False).click()
    view.locator('.rate-panel').wait_for()
    return view


def shown(view):
    inspection = view.locator('.inspect-rate')
    return {'head': view.locator('h3', has_text='Ratings behind').inner_text(),
            'your': inspection.locator('p').first.inner_text(),
            'slider': inspection.locator('input[type=range]').input_value(),
            'pressed': inspection.locator('button[aria-pressed=true]').all_inner_texts(),
            'text': inspection.inner_text()}


def same_cell_twice(browser, url, width):
    """Digit 3, then 8, on one matrix cell; the first inspect reply arrives last."""
    view = opened(browser, url, width)
    cell = view.locator('tr[data-subject="item1"] button[data-dimension="d"]')
    view.evaluate('window.probe.slowNextInspect(250)')
    cell.focus()
    view.keyboard.press('3')
    cell.focus()
    view.keyboard.press('8')
    view.locator('.inspect-rate').wait_for()
    seen = [shown(view)]
    time.sleep(0.3)  # Let the older read reply after the newer inspection opens.
    seen.append(shown(view))
    assert view.evaluate('window.probe.own') == {'item1': 8000}
    wrong = [row for row in seen if row['your'] != 'Your rating: 8' or row['slider'] != '8' or row['pressed'] != ['8']]
    view.close()
    assert not wrong, (width, 'inspection showed an older rating than the last digit', wrong[0], wrong[-1])


def other_cell(browser, url, width):
    """The inspection shows Entry 0 (rated 5); a digit 7 on Entry 1 while its inspect read is slow."""
    view = opened(browser, url, width)
    first = view.locator('tr[data-subject="item0"] button[data-dimension="d"]')
    first.focus()
    view.keyboard.press('5')
    view.locator('h3', has_text='Ratings behind Entry 0').wait_for()
    view.evaluate('window.probe.slowNextInspect(350)')
    second = view.locator('tr[data-subject="item1"] button[data-dimension="d"]')
    second.focus()
    view.keyboard.press('7')
    time.sleep(0.05)
    now = shown(view)
    if 'Entry 0' in now['head']:
        assert now['slider'] == '5' and 'Saving' not in now['text'] and 'not saved' not in now['text'], (
            width, "Entry 0's inspection carries Entry 1's digit", now)
    else:
        assert 'Entry 1' in now['head'] and now['slider'] == '7' and now['your'] == 'Your rating: 7', (width, now)
    view.locator('h3', has_text='Ratings behind Entry 1').wait_for()
    final = shown(view)
    view.close()
    assert final['slider'] == '7' and final['your'] == 'Your rating: 7', (width, final)


def delayed_choices(browser, url, width):
    """Held inspect and write replies across two cells and a retract."""
    view = opened(browser, url, width)
    view.evaluate('window.probe.setDelays(100,50)')

    def await_state(subject, digit, expected, note):
        deadline = time.monotonic() + 13
        last = None
        while time.monotonic() < deadline:
            if view.locator('.inspect-rate').count():
                last = shown(view)
                stored = view.evaluate('window.probe.own')
                if (f'Entry {subject}' in last['head'] and last['your'] == f'Your rating: {digit}'
                    and last['slider'] == str(5 if digit == 'none' else digit)
                    and last['pressed'] == ([] if digit == 'none' else [str(digit)])
                    and note in last['text'] and stored == expected):
                    return
            time.sleep(0.2)
        raise AssertionError((width, subject, digit, expected, note, last, view.evaluate('window.probe.own')))

    def type_cell(subject, digit):
        cell = view.locator(f'tr[data-subject="item{subject}"] button[data-dimension="d"]')
        cell.focus()
        view.keyboard.press(str(digit))

    type_cell(0, 5)
    await_state(0, 5, {'item0': 5000}, 'Counts now.')
    type_cell(1, 7)
    time.sleep(0.02)
    waiting = shown(view)
    assert 'Entry 0' in waiting['head'] and waiting['slider'] == '5' and 'Counts now.' in waiting['text'], (width, waiting)
    await_state(1, 7, {'item0': 5000, 'item1': 7000}, 'Counts now.')
    view.locator('.retract-own').click()
    await_state(1, 'none', {'item0': 5000}, 'Taken back.')
    type_cell(0, 8)
    await_state(0, 8, {'item0': 8000}, 'Counts now.')
    view.close()


def main():
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(ROOT / 'ui')))
    Thread(target=server.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{server.server_port}/'
    failures = []
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM'), args=['--no-sandbox'])
            for width in (375, 1280):
                for check in (same_cell_twice, other_cell, delayed_choices):
                    try:
                        check(browser, url, width)
                    except AssertionError as error:
                        failures.append(f'{check.__name__}: {error}')
            browser.close()
    finally:
        server.shutdown()
    assert not failures, '\n'.join(failures)
    print('regress_S645_inspect_order: ok')


if __name__ == '__main__':
    main()
