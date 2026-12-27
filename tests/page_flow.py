"""Exercise the built rating page against C1 in headless Chromium (TECHNICAL 6)."""
import os
import re
import time
from playwright.sync_api import sync_playwright
from flow import ok, page, served

SPACE = 'rating-page-flow'


def inside_under_row(view):
    """D3.2: the inside view opens right under the row that opened it, and takes focus."""
    row = view.locator('tbody tr[data-subject]').nth(3)
    row.locator('.parts > button').click()
    view.locator('.inside-panel').wait_for()
    where = view.evaluate("""() => {
        const row = document.querySelectorAll('tbody tr[data-subject]')[3].getBoundingClientRect();
        const panel = document.querySelector('.inside-panel');
        return [panel.getBoundingClientRect().top - row.bottom, document.activeElement === panel];
    }""")
    assert 0 <= where[0] <= 24 and where[1], where
    view.locator('.inside-panel').get_by_role('button', name='Close').click()


def main():
    with served('rating-page-') as (env, preview):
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
            assert window.get_by_label('1 means').first.is_visible()  # F-PAG-2: the frame editor exposes the low anchor
            window.get_by_label('Title', exact=True).fill('Fix buses')
            window.get_by_role('button', name='Create entry').click()
            window.get_by_text('Fix buses').first.wait_for()  # F-PAG-3: a created entry appears on the page
            personal = ok(preview, 'rating', 'api.scales', {'space': SPACE, 'archived': False})[0]
            personal_view = ok(preview, 'rating', 'api.get', {'scale': personal['id']})
            ok(preview, 'rating', 'api.configure-role', {'scale': personal['id'],
                'name': 'rater-one', 'profile': 'personal-rater',
                'dimension': personal_view['dimensions'][0]['id'], 'judge': False})
            window.locator('.rate-panel').focus()
            window.keyboard.press('1')
            stated = []
            for _ in range(30):
                stated = ok(preview, 'rating', 'api.inspect', {'scale': personal['id'],
                    'subject': personal_view['entries'][0]['subject'],
                    'dimension': personal_view['dimensions'][0]['id']})
                if any(row['voice'] == 'self' and row['value'] == 1000 and row['state'] == 'stated'
                       for row in stated):
                    break
                time.sleep(0.1)
            assert any(row['voice'] == 'self' and row['value'] == 1000 and row['state'] == 'stated'
                       for row in stated), stated  # F-AGT-6: the page key counts immediately
            assert not ok(preview, 'attitudes', 'api.drafts', {'space': SPACE})  # F-AGT-6: no confirmation trip
            window.get_by_role('button', name='Show scores').click()
            window.get_by_text('Value').first.wait_for()
            demo_space = 'rating-demo'
            demo_button = window.get_by_role('button', name='Rate twelve ideas · demo', exact=True)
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
            # S291: the demo opens hidden with Alice's progress; at phone width in dark, nothing scrolls sideways.
            window.get_by_text('0 of 12 entries rated').first.wait_for()
            phone = browser.new_page(viewport={'width': 375, 'height': 800}, color_scheme='dark')
            phone.on('pageerror', lambda error: errors.append(str(error)))
            phone.goto(url)
            phone.get_by_label('Space', exact=True).fill(demo_space)
            phone.get_by_role('button', name='Show scales').click()
            phone.get_by_role('button', name='Rate twelve ideas ·').click()
            phone.get_by_text('0 of 12 entries rated').first.wait_for()
            width = phone.evaluate('[document.documentElement.scrollWidth, innerWidth]')
            assert width[0] <= width[1], width  # F-PAG-5: the phone matrix needs no sideways scrolling
            assert phone.evaluate("getComputedStyle(document.documentElement).backgroundColor") == 'rgb(11, 13, 24)'
            # The scale list now shows own progress too; wait for the opened panel,
            # rather than treating the list's progress text as proof it rendered.
            phone.locator('.rate-panel').get_by_role('button', name='9', exact=True).wait_for()
            # S291 r3 (D3.1): on a phone the rating panel is the first thing under the header.
            gap = phone.evaluate("document.querySelector('.rate-panel').getBoundingClientRect().top"
                                 " - document.querySelector('header').getBoundingClientRect().bottom")
            assert 0 <= gap <= 40, gap
            # D3.3: once scores show, a card shows score and shares and folds the rest.
            phone.get_by_role('button', name='Show scores').click()
            phone.locator('tbody tr[data-subject] .share-bar').first.wait_for()
            heights = phone.evaluate("[...document.querySelectorAll('tbody tr[data-subject]')]"
                                     ".map(row => row.getBoundingClientRect().height)")
            assert len(heights) == 12 and max(heights) <= 520, heights
            # S291 r4 (F3.1): each value dimension's share stays visible as text on a phone card.
            card = phone.locator('tbody tr[data-subject]').first
            assert card.locator('.part-list li').filter(
                has_text=re.compile(r'importance.*\d+% of score')
            ).first.is_visible()
            inside_under_row(phone)
            width = phone.evaluate('[document.documentElement.scrollWidth, innerWidth]')
            assert width[0] <= width[1], width
            phone.close()
            # D3.2 at 1280 px: the inside view opens under its row too.
            window.get_by_role('button', name='Show scores').click()
            window.locator('tbody tr[data-subject] .share-bar').first.wait_for()
            inside_under_row(window)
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
            before = ok(preview, 'rating', 'api.scales', {'space': SPACE, 'archived': False})
            demo_button.click()
            window.get_by_role('alert').filter(has_text='already holds live attitudes').wait_for(timeout=60000)
            alert = window.get_by_role('alert').text_content()
            assert 'Choose an empty demo space' in alert and 'live_attitudes_present' not in alert, alert
            assert window.get_by_text('Recorded demo handoff').count() == 0
            after = ok(preview, 'rating', 'api.scales', {'space': SPACE, 'archived': False})
            assert after == before and len(after) == 1, (before, after)  # #56 F-PAG-1: refusal adds no demo scale
            assert not errors, errors
            browser.close()
        print('page_flow: page rating, one-click demo and unchanged personal scale on refusal')


if __name__ == '__main__':
    main()
