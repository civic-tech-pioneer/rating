"""Exercise the built rating page against C1 in headless Chromium (TECHNICAL 6)."""
import os
import subprocess
import tempfile
import shutil
from pathlib import Path
import time
from playwright.sync_api import sync_playwright
from role_flow import command, ok, page

ROOT = os.path.dirname(os.path.dirname(__file__))
SPACE = 'rating-page-flow'


def main():
    shutil.rmtree(Path(ROOT) / 'ui-src/node_modules', ignore_errors=True)
    with tempfile.TemporaryDirectory(prefix='rating-page-') as home:
        env = dict(os.environ, WATANE_HOME=home)
        preview = None
        try:
            started = command('watane-dev', 'serve', '--json', env=env)
            assert started['ok'], started
            preview = started['result']
            frame = {'title': 'Starter', 'purpose': '', 'open-entries': True,
                     'preset': 'eisenhower', 'archived': False, 'muted': []}
            assert page(preview, 'rating', 'api.open-scale', {'space': SPACE,
                'frame': frame, 'dimensions': []}) == {'err': 'not_granted'}
            grant = next(row for row in ok(preview, 'attitudes', 'owner.access', {'space': SPACE})
                         if row['identity'] == 'local/rating')
            ok(preview, 'attitudes', 'owner.approve', {'space': SPACE,
                'identity': grant['identity'], 'reads': grant['declared-reads'],
                'writes': grant['declared-writes']})
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM'), args=['--no-sandbox'])
                window = browser.new_page(viewport={'width': 1280, 'height': 850})
                errors = []
                window.on('pageerror', lambda error: errors.append(str(error)))
                url = next(row['url'] for row in preview['pages'] if row['local'] == 'rating')
                window.goto(url)
                window.get_by_label('Space', exact=True).fill(SPACE)
                window.get_by_role('button', name='Show scales').click()
                window.get_by_role('button', name='Open Eisenhower scale').click()
                window.get_by_text('Matrix and scores').wait_for()
                window.get_by_label('Title', exact=True).fill('Fix buses')
                window.get_by_role('button', name='Create entry').click()
                window.get_by_text('Fix buses').first.wait_for()
                personal = ok(preview, 'rating', 'api.scales', {'space': SPACE, 'archived': False})[0]
                personal_view = ok(preview, 'rating', 'api.get', {'scale': personal['id']})
                ok(preview, 'rating', 'api.configure-role', {'scale': personal['id'],
                    'name': 'rater-one', 'profile': 'personal-rater',
                    'dimension': personal_view['dimensions'][0]['id'], 'judge': False})
                window.keyboard.press('1')
                drafts = []
                for _ in range(30):
                    drafts = ok(preview, 'attitudes', 'api.drafts', {'space': SPACE})
                    if drafts:
                        break
                    time.sleep(0.1)
                assert len(drafts) == 1, drafts
                ok(preview, 'attitudes', 'owner.confirm', {'space': SPACE,
                    'decisions': [{'id': drafts[0]['id'], 'action': 'confirm', 'value': None}]})
                window.get_by_role('button', name='Show scores').click()
                window.get_by_text('Value').first.wait_for()
                demo_space = 'rating-demo'
                demo_button = window.get_by_role('button', name='Rate twelve ideas · demo')
                demo_button.click()
                window.get_by_role('alert').filter(has_text='approve rating’s kinds').wait_for()
                grant = next(row for row in ok(preview, 'attitudes', 'owner.access', {'space': demo_space})
                             if row['identity'] == 'local/rating')
                ok(preview, 'attitudes', 'owner.approve', {'space': demo_space,
                    'identity': grant['identity'], 'reads': grant['declared-reads'],
                    'writes': grant['declared-writes']})
                demo_button.click()
                window.get_by_role('alert').filter(has_text='enable demo-rater-one').wait_for()
                for name in ['demo-rater-one', 'demo-rater-two', 'demo-effort-judge']:
                    ok(preview, 'attitudes', 'owner.enable-role', {'space': demo_space,
                        'identity': 'local/rating', 'name': name, 'enabled': True})
                demo_button.click()
                window.get_by_text('Demo ready in “rating-demo”: 36 recorded role ratings.').wait_for(timeout=60000)
                assert window.get_by_text('Recorded demo handoff').count() == 0
                demo = ok(preview, 'rating', 'api.scales', {'space': demo_space, 'archived': False})[0]
                view = ok(preview, 'rating', 'api.get', {'scale': demo['id']})
                assert len(view['entries']) == 12, len(view['entries'])
                records = ok(preview, 'rating', 'api.inspect', {'scale': demo['id'],
                    'subject': view['entries'][0]['subject'], 'dimension': None})
                assert len(records) == 3 and all(record['source'] == 'recorded' for record in records), records
                importance = next(dim['id'] for dim in view['dimensions'] if dim['name'] == 'importance')
                ok(preview, 'rating', 'api.rate', {'scale': demo['id'],
                    'subject': view['entries'][0]['subject'], 'dimension': importance,
                    'value': {'milli': 1000}, 'basis': 'opinion', 'draft': True,
                    'source': 'rating page'})
                pending = ok(preview, 'attitudes', 'api.drafts', {'space': demo_space})
                ok(preview, 'attitudes', 'owner.confirm', {'space': demo_space,
                    'decisions': [{'id': row['id'], 'action': 'confirm', 'value': None} for row in pending]})
                first_cell = next(row for row in ok(preview, 'rating', 'api.cells',
                    {'scale': demo['id'], 'lens': {'population': 'both', 'basis': 'both'}})
                    if row['subject'] == view['entries'][0]['subject'] and row['dimension'] == importance)
                assert first_cell['split'] and first_cell['divergence'], first_cell
                for name in ['demo-rater-one', 'demo-rater-two', 'demo-effort-judge']:
                    ok(preview, 'attitudes', 'owner.enable-role', {'space': SPACE,
                        'identity': 'local/rating', 'name': name, 'enabled': True})
                window.get_by_role('button', name='All scales').click()
                window.get_by_label('Demo space').fill(SPACE)
                demo_button.click()
                window.get_by_text('Recorded demo handoff').wait_for(timeout=60000)
                alert = window.get_by_role('alert').text_content()
                assert 'already holds live attitudes' in alert and 'live_attitudes_present' not in alert, alert
                handoff = window.locator('section').filter(has_text='Recorded demo handoff').first
                assert handoff.locator('a[download]').count() == 36
                assert not errors, errors
                browser.close()
            print('page_flow: page rating, one-click demo with readable refusals, handoff in a live space')
        finally:
            if preview:
                command('watane-dev', 'serve', '--stop', '--json', env=env)


if __name__ == '__main__':
    main()
