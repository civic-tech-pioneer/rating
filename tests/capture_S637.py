"""Capture S637's changed page sections at phone and desktop widths (TECHNICAL 6)."""
import re
from pathlib import Path

from playwright.sync_api import sync_playwright
from flow import ok, page, served

SPACE = 'rating-s637-screenshots'
OUT = Path(__file__).resolve().parent.parent / 'factory/screenshots/S637'


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with served('rating-s637-shot-') as (_, preview):
        frame = {'title': 'Backlog', 'purpose': 'What matters this month?',
                 'open-entries': True, 'preset': 'eisenhower', 'archived': False, 'muted': []}
        args = {'space': SPACE, 'frame': frame, 'dimensions': []}
        assert page(preview, 'rating', 'api.open-scale', args) == {'err': 'not_granted'}
        grant = next(row for row in ok(preview, 'attitudes', 'owner.access', {'space': SPACE})
                     if row['identity'] == 'local/rating')
        ok(preview, 'attitudes', 'owner.approve', {'space': SPACE,
           'identity': grant['identity'], 'reads': grant['declared-reads'],
           'writes': grant['declared-writes']})
        scale = ok(preview, 'rating', 'api.open-scale', args)
        items = [ok(preview, 'rating', 'api.create', {'scale': scale, 'title': title,
                 'body': '', 'link': None}) for title in ('Safer crossings', 'Library hours')]
        dimensions = ok(preview, 'rating', 'api.get', {'scale': scale})['dimensions']
        for dim in dimensions:
            ok(preview, 'rating', 'api.rate-as', {'scale': scale, 'subject': items[0],
               'dimension': dim['id'], 'value': {'milli': 7000}, 'basis': 'opinion',
               'voice': 'self', 'source': 'screenshot'})
        url = next(row['url'] for row in preview['pages'] if row['local'] == 'rating')
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
            for width in (375, 1280):
                view = browser.new_page(viewport={'width': width, 'height': 850}, device_scale_factor=1)
                errors = []
                view.on('pageerror', lambda error: errors.append(str(error)))
                view.goto(url)
                view.get_by_label('Space', exact=True).fill(SPACE)
                view.get_by_role('button', name='Show scales').click()
                listing = view.locator('section.panel').filter(has=view.get_by_role('heading', name='Your scales'))
                listing.get_by_text('1 of 2 entries rated').wait_for()
                listing.screenshot(path=str(OUT / f'list-{width}.png'))

                listing.get_by_role('button', name=re.compile('Backlog.*2 entries')).click()
                panel = view.locator('.rate-panel')
                panel.wait_for()
                view.get_by_role('button', name='Show scores').click()
                view.get_by_role('button', name='All scales').click()
                listing.get_by_text(re.compile(r'\d+ ratings?')).wait_for()
                listing.screenshot(path=str(OUT / f'list-scores-shown-{width}.png'))
                listing.get_by_role('button', name=re.compile('Backlog.*2 entries')).click()
                panel.wait_for()
                view.get_by_role('button', name='Show scores').click()
                view.get_by_role('button', name='Hide scores').click()
                view.get_by_role('button', name='All scales').click()
                listing.get_by_text('1 of 2 entries rated').wait_for()
                listing.screenshot(path=str(OUT / f'list-scores-hidden-{width}.png'))
                listing.get_by_role('button', name=re.compile('Backlog.*2 entries')).click()
                panel.wait_for()
                panel.focus()
                panel.screenshot(path=str(OUT / f'rate-panel-{width}.png'))

                editor = view.locator('section.panel').filter(has=view.get_by_role('heading', name='Frame and roles'))
                editor.get_by_label('Scale title').fill('My Backlog')
                remote = ok(preview, 'rating', 'api.get', {'scale': scale})['frame']
                remote['title'] = f'Team Backlog {width}'
                remote['purpose'] = 'Purpose changed by a teammate'
                ok(preview, 'rating', 'api.set-frame', {'scale': scale, 'frame': remote})
                editor.get_by_text(re.compile('Changed elsewhere to Team Backlog')).wait_for()
                editor.locator('.form-row').first.screenshot(path=str(OUT / f'frame-editor-{width}.png'))

                dimrow = editor.locator('.form-row').nth(1)
                original_name = dimrow.get_by_label('Name').input_value()
                dimrow.get_by_label('Name').fill('My importance')
                remote_dim = next(row for row in ok(preview, 'rating', 'api.get', {'scale': scale})['dimensions']
                                  if row['name'] == original_name)
                remote_dim['name'] = f'Team importance {width}'
                remote_dim['description'] = 'Updated elsewhere'
                ok(preview, 'rating', 'api.set-dim', {'scale': scale, 'dimension': remote_dim})
                # The lens read gives the screenshot a settled view if host events are still coalescing.
                view.get_by_label('Voices', exact=True).select_option('people')
                dimrow.get_by_text(re.compile('Changed elsewhere to Team importance')).wait_for()
                dimrow.screenshot(path=str(OUT / f'dimension-editor-{width}.png'))
                dimrow.get_by_label('Weight').fill('')
                dimrow.get_by_text('Weight must be greater than 0.').wait_for()
                dimrow.screenshot(path=str(OUT / f'weight-error-{width}.png'))

                entries = view.locator('section.panel').filter(has=view.get_by_role('heading', name='Entries'))
                entries.get_by_label('Title', exact=True).fill('Unsent entry')
                entries.get_by_label('Body', exact=True).fill('This draft stays while ratings arrive.')
                entries.screenshot(path=str(OUT / f'entry-form-{width}.png'))

                view.locator('tr[data-subject]').first.locator('.cell button').first.click()
                inspection = view.locator('.inspect-rate')
                inspection.wait_for()
                inspection.locator('button[data-digit="4"]').click()
                inspection.get_by_text('Counts now.').wait_for()
                inspection.screenshot(path=str(OUT / f'inspection-note-{width}.png'))
                inspection.locator('input[type="range"]').evaluate("el => { el.value = '6'; el.dispatchEvent(new Event('input', { bubbles: true })); }")
                inspection.get_by_text('not saved').wait_for()
                inspection.screenshot(path=str(OUT / f'inspection-choice-{width}.png'))
                assert not errors, errors
                view.close()
            browser.close()
    print(f'Captured {len(list(OUT.glob("*.png")))} screenshots in {OUT}')


if __name__ == '__main__':
    main()
