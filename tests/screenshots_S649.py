"""Capture S649's changed publisher page panels at 375 and 1280 px (TECHNICAL 6)."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json
from threading import Thread
import os
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'factory/screenshots/S649'
MOCK = r'''
const published = 'publisher/rating';
const frame = {title:'What next',purpose:'Rate the next civic improvements','open-entries':true,preset:null,archived:false,muted:[]};
const dim = {id:'d',name:'Effort',description:'Work needed',low:'tiny',high:'huge',direction:'cost',weight:1000,dropped:false};
const entry = {id:'e',subject:'item',title:'Safer school crossings',body:'',link:null,origin:published};
const rating = {id:'a1',author:'self',voice:'agent:publisher/rating/for:local/triage',basis:'assessment',state:'stated',value:7000,source:'triage',seq:1};
window.watane = {on:()=>{},call:async(name,args)=>{
 if(name==='api.own-identity')return {ok:published};
 if(name==='api.scales'||name==='api.page-scales')return {ok:[{id:'s',frame,entries:1,ratings:1,splits:0}]};
 if(name==='api.get')return {ok:{id:'s',space:'default',creator:'page',frame,dimensions:[dim],entries:[entry],roles:[]}};
 if(name==='api.cells')return {ok:[{subject:'item',dimension:'d',count:1,mean:7,spread:0,split:false,divergence:false,ratings:[rating],lens:args.lens,'decided-by':'agents'}]};
 if(name==='api.scores'||name==='api.worklist')return {ok:[]};
 if(name==='api.inspect')return {ok:[rating]};
 if(name==='api.attributions')return {ok:[{id:'a1','stated-by':published,'named-mod':'local/triage'}]};
 if(name==='api.agent-judges')return {ok:[{mod:'local/triage',dimension:'d'}]};
 if(name==='api.set-frame'){frame.muted=args.frame.muted;return {ok:null}};
 return {err:'unexpected_call'};
}};
'''
APPROVAL = r'''
window.watane={on:()=>{},call:async(name)=> name==='api.own-identity'
  ? {ok:'publisher/rating'} : name==='api.page-scales' || name==='api.scales'
  ? {err:'not_granted'} : {err:'unexpected_call'}};
'''
HANDOFF = r'''
const published='publisher/rating';
const ideas=['Better bus stops','Open budget data','Repair street lights','Library hours','Safer school crossings','Community gardens','Accessible forms','Flood alerts','Bike parking','Permit tracker','Public Wi-Fi','Tree canopy'];
const frame={title:'Rate twelve ideas',purpose:'','open-entries':true,preset:'eisenhower',archived:false,muted:[]};
const dims=['importance','urgency','effort'].map(name=>({id:name,name,description:'',low:'low',high:'high',direction:'value',weight:1000,dropped:false}));
const entries=ideas.map((title,i)=>({id:`e${i}`,subject:`item${i}`,title,body:'',link:null,origin:published}));
window.watane={on:()=>{},call:async(name,args)=>{
 if(name==='api.own-identity')return {ok:published};
 if(name==='api.scales')return {ok:[]};
 if(name==='api.page-scales')return {ok:[]};
 if(name==='api.run-demo')return {err:'live_attitudes_present'};
 if(name==='api.open-scale')return {ok:'demo'};
 if(name==='api.get')return {ok:{id:'demo',space:'rating-demo',creator:'page',frame,dimensions:dims,entries,roles:[]}};
 if(name==='api.configure-role')return {ok:null};
 if(name==='api.prepare-role-item')return {ok:`${published}#rating.todo:${args.subject}.${args.name}`};
 if(name==='api.cells'||name==='api.scores'||name==='api.worklist'||name==='api.agent-judges'||name==='attributions')return {ok:[]};
 return {err:'unexpected_call'};
}};
'''

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(ROOT / 'ui')))
    Thread(target=server.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{server.server_port}/'
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM', '/usr/bin/chromium'), args=['--no-sandbox'])
            for width in (375, 1280):
                view = browser.new_page(viewport={'width': width, 'height': 850})
                view.route('**/watane.js', lambda route: route.fulfill(status=200, content_type='application/javascript', body=MOCK))
                view.goto(url)
                view.get_by_role('button', name='What next · 1 entry').click()
                view.get_by_text('Frame and roles').wait_for()
                if view.get_by_role('button', name='Show scores').count():
                    view.get_by_role('button', name='Show scores').click()
                details = view.locator('.agent-judges')
                details.evaluate('(el) => { el.open = true; el.dispatchEvent(new Event("toggle")); }')
                view.get_by_text('local/triage · Effort').wait_for()
                details.screenshot(path=str(OUT / f'judge-{width}.png'), animations='disabled')
                view.locator('.cell button').first.click()
                view.locator('.inspect-row').wait_for()
                view.locator('.inspection').screenshot(path=str(OUT / f'inspection-{width}.png'), animations='disabled')
                view.close()
                handoff = browser.new_page(viewport={'width': width, 'height': 850})
                handoff.route('**/watane.js', lambda route: route.fulfill(status=200, content_type='application/javascript', body=HANDOFF))
                handoff.goto(url)
                handoff.get_by_role('button', name='Rate twelve ideas · demo').click()
                handoff.get_by_role('heading', name='Recorded demo handoff').wait_for(timeout=30000)
                handoff.locator('section.panel').filter(has=handoff.get_by_role('heading', name='Recorded demo handoff')).screenshot(path=str(OUT / f'handoff-{width}.png'), animations='disabled')
                with handoff.expect_download() as downloaded:
                    handoff.locator('section.panel').filter(has=handoff.get_by_role('heading', name='Recorded demo handoff')).locator('a[download]').first.click()
                bound = json.loads(Path(downloaded.value.path()).read_text())
                assert bound['identity'] == 'publisher/rating'
                assert bound['subject']['kind'] == 'publisher/rating#rating.todo'
                assert bound['answer'] == [56]
                handoff.close()
                approval = browser.new_page(viewport={'width': width, 'height': 850})
                approval.route('**/watane.js', lambda route: route.fulfill(status=200, content_type='application/javascript', body=APPROVAL))
                approval.goto(url + '?space=shared:team')
                approval.get_by_role('alert').get_by_text('publisher/rating', exact=False).wait_for()
                approval.get_by_role('alert').screenshot(path=str(OUT / f'approval-{width}.png'), animations='disabled')
                approval.close()
            browser.close()
    finally:
        server.shutdown()

if __name__ == '__main__':
    main()
