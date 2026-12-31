"""Capture the refused worklist panel on the built page (TECHNICAL 6; F1.1)."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'factory/screenshots/S655/refused-worklist-panel-1280.png'
MOCK = r"""
const frame = {title:'Lunch',purpose:'','open-entries':true,preset:null,archived:false,muted:[]};
const dimensions = ['urgency','price'].map(id => ({id,name:id,description:'',low:'low',high:'high',direction:'value',weight:1000,dropped:false}));
const entries = [{id:'e0',subject:'item0',title:'Salad place',body:'',link:null,origin:'page'}];
window.watane = {on: () => undefined, call: async (name,args) => {
  if (name === 'api.own-identity') return {ok:'local/rating'};
  if (name === 'api.page-scales') return {ok:[{id:'s',frame,entries:1,'own-rated':0,ratings:null,splits:null}]};
  if (name === 'api.run-demo') return {err:'not_demo'};
  if (name === 'api.get') return {ok:{id:'s',space:'team',creator:'page',frame,dimensions,entries,roles:[]}};
  if (name === 'api.worklist') return {ok:args.taker === 'self' ? dimensions.map(dim => ({subject:'item0',dimension:dim.id,need:'rate',reason:'',priority:1})) : []};
  if (name === 'api.rate-as') return {err:'self_state_not_granted'};
  if (['api.inspect','api.cells','api.scores','api.attributions','api.agent-judges'].includes(name)) return {ok:[]};
  return {err:'unexpected call'};
}};
"""


def main():
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(ROOT / 'ui')))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
            try:
                page = browser.new_page(viewport={'width': 1280, 'height': 850})
                page.route('**/watane.js', lambda route: route.fulfill(status=200, content_type='application/javascript', body=MOCK))
                page.goto(f'http://127.0.0.1:{server.server_port}/')
                page.get_by_role('button', name='Lunch', exact=False).first.click()
                page.locator('.work-panel button[data-dimension="price"]').click()
                panel = page.locator('.rate-panel')
                panel.get_by_role('button', name='4', exact=True).click()
                panel.locator('.approval-note').wait_for()
                assert 'price' in panel.inner_text() and 'Chosen rating: 4' in panel.inner_text()
                panel.screenshot(path=str(OUTPUT), animations='disabled')
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
