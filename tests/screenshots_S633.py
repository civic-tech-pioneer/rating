"""Capture S633's changed page parts at 375 and 1280 px with a JS backend fake (TECHNICAL 6)."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'factory/screenshots/S633'
MOCK = r"""
const frame = {title:'Backlog',purpose:'','open-entries':true,preset:null,archived:false,muted:[]};
const dim = {id:'d',name:'Impact',description:'',low:'little',high:'large',direction:'value',weight:1000,dropped:false};
const entries = [{id:'e',subject:'item',title:'Safer crossing',body:'',link:null,origin:'page'},
  {id:'e2',subject:'later',title:'Library hours',body:'',link:null,origin:'page'}];
let own = 7000;
const shared = new URL(location.href).searchParams.get('space')?.startsWith('shared:');
const selfRating = () => ({id:'own',author:shared?'home-key':'self',voice:'self',basis:'opinion',state:shared?'pending':'stated',value:own,source:'rating page',seq:1});
const agentRating = {id:'agent',author:'self',voice:'agent:local/rating/for:local/triage',basis:'opinion',state:'stated',value:2000,source:'triage',seq:2};
window.watane = {on: () => undefined, call: async (name,args) => {
  if (name === 'api.own-identity') return {ok:'local/rating'};
  if (name === 'api.page-scales') return {ok:[{id:'s',frame,entries:2,'own-rated':1,ratings:2,splits:0}]};
  if (name === 'api.scales') return {ok:[{id:'s',frame,entries:2,ratings:2,splits:0}]};
  if (name === 'api.get') return args.scale === 's' ? {ok:{id:'s',space:shared?'shared:home':'default',creator:'page',frame,dimensions:[dim],entries,roles:[]}} : {err:'not_found'};
  if (name === 'api.cells') return {ok:[{subject:'item',dimension:'d',count:own === null ? 1 : 2,mean:own === null ? 2 : (own/1000+2)/2,spread:0,split:false,divergence:false,ratings:own === null ? [agentRating] : [selfRating(),agentRating],lens:args.lens,'decided-by':'both'},
    {subject:'later',dimension:'d',count:0,mean:null,spread:0,split:false,divergence:false,ratings:[],lens:args.lens,'decided-by':null}]};
  if (name === 'api.worklist') return {ok:args.taker === 'self' ? [...(own === null ? [{subject:'item',dimension:'d',need:'rate',reason:'unrated',priority:1001,lens:args.lens,'decided-by':null}] : []),{subject:'later',dimension:'d',need:'rate',reason:'unrated',priority:1000,lens:args.lens,'decided-by':null}] : []};
  if (name === 'api.inspect') return {ok:own === null ? [agentRating] : [selfRating(),agentRating]};
  if (name === 'api.attributions') return {ok:[{id:'agent','stated-by':'local/rating','named-mod':'local/triage'}]};
  if (name === 'api.agent-judges' || name === 'api.scores') return {ok:[]};
  if (name === 'api.rate-as') { if (window.refuseSelf) return {err:'self_state_not_granted'}; if (window.holdSave) await new Promise(resolve => window.releaseSave = resolve); own = args.value.milli; return {ok:'new'}; }
  if (name === 'api.rate') { own = args.value.milli; return {ok:'new'}; }
  if (name === 'api.members') return {ok:[{key:'home-key',convener:true,'this-home':true,state:'shared',seq:1,seen:1,reason:null}]};
  if (name === 'api.retract') { own = null; return {ok:null}; }
  if (name === 'api.set-frame') { frame.muted = args.frame.muted; return {ok:null}; }
  return {err:'not_found'};
}};
"""


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(ROOT / 'ui')))
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    url = f'http://127.0.0.1:{server.server_port}/'
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM', '/usr/bin/chromium'), args=['--no-sandbox'])
            for width in (375, 1280):
                view = browser.new_page(viewport={'width': width, 'height': 850})
                view.route('**/watane.js', lambda route: route.fulfill(status=200, content_type='application/javascript', body=MOCK))
                view.goto(url)
                view.get_by_role('button', name='Backlog · 2 entries').click()
                assert view.evaluate("document.activeElement?.matches('.rate-panel')")
                view.locator('.rate-panel').screenshot(path=str(OUT / f'panel-focus-{width}.png'), animations='disabled')
                view.locator('tr[data-subject="item"] .cell button').click()
                view.locator('.inspect-rate').wait_for()
                assert view.evaluate("document.activeElement?.matches('.inspect-rate input[type=range]')")
                assert view.evaluate("document.querySelector('.inspect-rate').getBoundingClientRect().top") < 850
                view.locator('.inspect-rate button[data-digit="4"]').click()
                view.get_by_text('Counts now.').wait_for()
                view.locator('section').filter(has=view.get_by_role('heading', name='Ratings behind Safer crossing · Impact')).screenshot(path=str(OUT / f'inspect-{width}.png'), animations='disabled')
                view.locator('.retract-own').click()
                view.get_by_text('Taken back.').wait_for()
                view.locator('section').filter(has=view.get_by_role('heading', name='Ratings behind Safer crossing · Impact')).screenshot(path=str(OUT / f'retract-{width}.png'), animations='disabled')
                view.locator('.work-panel').screenshot(path=str(OUT / f'worklist-after-retract-{width}.png'), animations='disabled')
                view.close()

                view = browser.new_page(viewport={'width': width, 'height': 850})
                view.route('**/watane.js', lambda route: route.fulfill(status=200, content_type='application/javascript', body=MOCK))
                view.goto(url + '?space=default&scale=s&entry=item&dimension=d')
                view.locator('.linked-cell').wait_for()
                view.locator('.table-scroll').screenshot(path=str(OUT / f'linked-{width}.png'), animations='disabled')
                view.get_by_role('button', name='Show scores').click()
                details = view.locator('.agent-judges')
                details.locator('summary').click()
                details.locator('.mute-opinion-mod').wait_for()
                details.screenshot(path=str(OUT / f'mute-{width}.png'), animations='disabled')
                view.close()

                view = browser.new_page(viewport={'width': width, 'height': 850})
                view.route('**/watane.js', lambda route: route.fulfill(status=200, content_type='application/javascript', body=MOCK))
                view.goto(url + '?space=default&scale=s&entry=item')
                view.locator('.linked-entry').wait_for()
                view.locator('.table-scroll').screenshot(path=str(OUT / f'entry-link-{width}.png'), animations='disabled')
                view.close()

                view = browser.new_page(viewport={'width': width, 'height': 850})
                view.route('**/watane.js', lambda route: route.fulfill(status=200, content_type='application/javascript', body=MOCK))
                view.goto(url + '?space=shared:home&scale=s&entry=item&dimension=d')
                view.locator('.inspect-rate').wait_for()
                view.locator('.inspect-rate button[data-digit="4"]').click()
                view.get_by_text('Saved on this home. Share to count.').wait_for()
                view.locator('section').filter(has=view.get_by_role('heading', name='Ratings behind Safer crossing · Impact')).screenshot(path=str(OUT / f'shared-inspect-{width}.png'), animations='disabled')
                view.close()

                view = browser.new_page(viewport={'width': width, 'height': 850})
                view.route('**/watane.js', lambda route: route.fulfill(status=200, content_type='application/javascript', body=MOCK))
                view.goto(url + '?space=default&scale=s&entry=item&dimension=d')
                view.locator('.inspect-rate').wait_for()
                view.evaluate('window.holdSave = true')
                view.locator('.inspect-rate button[data-digit="4"]').click()
                view.locator('.inspect-rate .saving').wait_for()
                view.locator('.inspect-rate').screenshot(path=str(OUT / f'saving-{width}.png'), animations='disabled')
                view.evaluate('window.releaseSave()')
                view.close()

                view = browser.new_page(viewport={'width': width, 'height': 850})
                view.route('**/watane.js', lambda route: route.fulfill(status=200, content_type='application/javascript', body=MOCK))
                view.goto(url + '?space=default&scale=s&entry=item&dimension=d')
                view.locator('.inspect-rate').wait_for()
                view.evaluate('window.refuseSelf = true')
                view.locator('.inspect-rate button[data-digit="4"]').click()
                view.locator('.inspect-rate [role="alert"]').wait_for()
                view.locator('.inspect-rate').screenshot(path=str(OUT / f'inspection-refusal-{width}.png'), animations='disabled')
                view.close()

                view = browser.new_page(viewport={'width': width, 'height': 850})
                view.route('**/watane.js', lambda route: route.fulfill(status=200, content_type='application/javascript', body=MOCK))
                view.goto(url)
                view.get_by_role('button', name='Backlog · 2 entries').click()
                view.evaluate('window.refuseSelf = true')
                view.locator('.rate-panel button').filter(has_text='7').click()
                view.locator('.approval-note').wait_for()
                view.locator('.rate-panel').screenshot(path=str(OUT / f'approval-{width}.png'), animations='disabled')
                view.close()

                view = browser.new_page(viewport={'width': width, 'height': 850})
                view.route('**/watane.js', lambda route: route.fulfill(status=200, content_type='application/javascript', body=MOCK))
                view.goto(url + '?space=default&scale=missing&entry=item')
                view.get_by_role('alert').screenshot(path=str(OUT / f'invalid-{width}.png'), animations='disabled')
                view.close()
            browser.close()
    finally:
        server.shutdown()
    print('screenshots_S633: twenty-four page captures at 375 and 1280 px')


if __name__ == '__main__':
    main()
