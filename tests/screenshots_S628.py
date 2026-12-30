"""Capture S628's changed page parts at phone and desktop widths (TECHNICAL 6)."""
import os
import time
from pathlib import Path
from playwright.sync_api import sync_playwright
from flow import ok, page, served

SPACE = 'rating-s628-screenshots'
OUT = Path(__file__).resolve().parents[1] / 'factory' / 'screenshots' / 'S628' / 'r1'


def open_scale(view, url):
    view.goto(url)
    view.get_by_label('Space', exact=True).fill(SPACE)
    view.get_by_role('button', name='Show scales').click()
    view.get_by_role('button', name='S628 example ·').click()
    view.get_by_text('Matrix and scores').wait_for()


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with served('rating-s628-capture-', 'tests/consumer-network') as (_, preview):
        peer_mod = next(row['local'] for row in preview['pages'] if row['local'].startswith('rating-consumer-netwo'))
        peer_identity = 'local/rating-consumer-network'
        frame = {'title': 'S628 example', 'purpose': 'Rate this item', 'open-entries': True,
                 'preset': None, 'archived': False, 'muted': []}
        dimension = {'id': '', 'name': 'Effort', 'description': 'How much work',
                     'low': 'little', 'high': 'a lot', 'direction': 'cost',
                     'weight': 1000, 'dropped': False}
        assert page(preview, 'rating', 'api.open-scale', {'space': SPACE,
            'frame': frame, 'dimensions': [dimension]}) == {'err': 'not_granted'}
        grant = next(row for row in ok(preview, 'attitudes', 'owner.access', {'space': SPACE})
                     if row['identity'] == 'local/rating')
        ok(preview, 'attitudes', 'owner.approve', {'space': SPACE,
            'identity': 'local/rating', 'reads': grant['declared-reads'],
            'writes': grant['declared-writes']})
        scale = ok(preview, 'rating', 'api.open-scale', {'space': SPACE,
            'frame': frame, 'dimensions': [dimension]})
        subject = ok(preview, 'rating', 'api.create', {'scale': scale,
            'title': 'Safer school crossings', 'body': '', 'link': None})
        dim = ok(preview, 'rating', 'api.get', {'scale': scale})['dimensions'][0]['id']
        ok(preview, 'rating', 'api.configure-agent-judge', {'scale': scale,
            'mod': peer_identity, 'dimension': dim, 'on': True})
        ok(preview, peer_mod, 'api.try-rate-as', {'scale': scale,
            'subject': subject, 'dimension': dim, 'voice': 'agent',
            'basis': 'assessment', 'milli': 6000})
        url = next(row['url'] for row in preview['pages'] if row['local'] == 'rating')
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(
                executable_path=os.environ.get('CHROMIUM', '/usr/bin/chromium'), args=['--no-sandbox'])
            views = {width: browser.new_page(viewport={'width': width, 'height': 850})
                     for width in (375, 1280)}
            for width, view in views.items():
                open_scale(view, url)
                panel = view.locator('.rate-panel')
                panel.wait_for()
                panel.screenshot(path=str(OUT / f'rate-{width}.png'), animations='disabled')
            views[1280].get_by_role('button', name='7', exact=True).click()
            stated = []
            for _ in range(50):
                stated = ok(preview, 'rating', 'api.inspect', {'scale': scale,
                    'subject': subject, 'dimension': dim})
                if any(row['voice'] == 'self' and row['value'] == 7000 for row in stated):
                    break
                time.sleep(0.1)
            assert any(row['voice'] == 'self' and row['value'] == 7000 for row in stated), stated
            ok(preview, 'rating-consumer-two', 'api.try-rate-as', {'scale': scale,
                'subject': subject, 'dimension': dim, 'voice': 'agent',
                'basis': 'opinion', 'milli': 1000})
            for width, view in views.items():
                view.reload()
                open_scale(view, url)
                view.get_by_role('button', name='Hide scores').wait_for()
                details = view.locator('.agent-judges')
                details.locator('summary').click()
                details.get_by_text(f'{peer_identity} · Effort').wait_for()
                details.screenshot(path=str(OUT / f'judges-{width}.png'), animations='disabled')
                details.get_by_label('Agent mod').fill('local/a b')
                details.get_by_role('button', name='Allow judge').click()
                view.get_by_role('alert').get_by_text('Use a mod identity', exact=False).wait_for()
                view.get_by_role('alert').screenshot(path=str(OUT / f'invalid-mod-{width}.png'), animations='disabled')
            ok(preview, 'rating', 'api.configure-agent-judge', {'scale': scale,
                'mod': peer_identity, 'dimension': dim, 'on': False})
            for width, view in views.items():
                view.reload()
                open_scale(view, url)
                view.get_by_role('button', name='Hide scores').wait_for()
                view.locator('.cell button').first.click()
                inspection = view.locator('section').filter(has=view.get_by_role('heading', name='Ratings behind Safer school crossings · Effort'))
                inspection.get_by_text(f'{peer_identity}, agent', exact=True).wait_for()
                inspection.get_by_text('not counted', exact=False).wait_for()
                inspection.screenshot(path=str(OUT / f'inspect-{width}.png'), animations='disabled')
                if width == 375:
                    scroll, window = view.evaluate('[document.documentElement.scrollWidth, innerWidth]')
                    assert scroll <= window, (scroll, window)
                view.close()
            # A legacy write grant cannot be made from a new approval in the current provider.
            # Render its real C2 refusal in the built page through a browser fixture.
            mock_watane = """window.watane = {
              on: () => undefined,
              call: async (name, args) => {
                const frame = {title:'S628 example',purpose:'Rate this item','open-entries':true,preset:null,archived:false,muted:[]};
                if (name === 'api.own-identity') return {ok:'local/rating'};
                if (name === 'api.page-scales') return {ok:[{id:'s',frame,entries:1,'own-rated':0,ratings:0,splits:0}]};
                if (name === 'api.scales') return {ok:[{id:'s',frame,entries:1,ratings:0,splits:0}]};
                if (name === 'api.get') return {ok:{id:'s',space:'default',creator:'page',frame,
                  dimensions:[{id:'d',name:'Effort',description:'',low:'little',high:'a lot',direction:'cost',weight:1000,dropped:false}],
                  entries:[{id:'e',subject:'item',title:'Safer school crossings',body:'',link:null,origin:'page'}],roles:[]}};
                if (name === 'api.cells' || name === 'api.scores' || name === 'api.attributions' || name === 'api.agent-judges') return {ok:[]};
                if (name === 'api.worklist') return {ok: args.taker === 'self' ?
                  [{subject:'item',dimension:'d',need:'rate',reason:'unrated',priority:1000,lens:args.lens,'decided-by':null}] : []};
                if (name === 'api.rate-as') return {err:'self_state_not_granted'};
                return {err:'not_found'};
              }
            };"""
            for width in (375, 1280):
                view = browser.new_page(viewport={'width': width, 'height': 850})
                view.route('**/watane.js', lambda route: route.fulfill(
                    status=200, content_type='application/javascript', body=mock_watane))
                view.goto(url)
                view.get_by_role('button', name='S628 example ·').click()
                panel = view.locator('.rate-panel')
                panel.get_by_role('button', name='7', exact=True).click()
                panel.locator('.approval-note').wait_for()
                panel.screenshot(path=str(OUT / f'approval-{width}.png'), animations='disabled')
                view.close()
            browser.close()
    print('screenshots_S628: ten page captures at 375 and 1280 px')


if __name__ == '__main__':
    main()
