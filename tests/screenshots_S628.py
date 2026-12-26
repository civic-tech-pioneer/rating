"""Capture S628's changed page parts at phone and desktop widths (TECHNICAL 6)."""
import os
import time
from pathlib import Path
from playwright.sync_api import sync_playwright
from flow import ok, page, served

SPACE = 'rating-s628-screenshots'
OUT = Path(__file__).resolve().parents[1] / 'factory' / 'screenshots' / 'S628'


def open_scale(view, url):
    view.goto(url)
    view.get_by_label('Space', exact=True).fill(SPACE)
    view.get_by_role('button', name='Show scales').click()
    view.get_by_role('button', name='S628 example ·').click()
    view.get_by_text('Matrix and scores').wait_for()


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with served('rating-s628-capture-', 'tests/consumer') as (_, preview):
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
            'mod': 'local/rating-consumer', 'dimension': dim, 'on': True})
        ok(preview, 'rating-consumer', 'api.try-rate-as', {'scale': scale,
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
            for width, view in views.items():
                view.reload()
                open_scale(view, url)
                view.get_by_role('button', name='Hide scores').wait_for()
                details = view.locator('.agent-judges')
                details.locator('summary').click()
                details.get_by_text('local/rating-consumer · Effort').wait_for()
                details.screenshot(path=str(OUT / f'judges-{width}.png'), animations='disabled')
                view.locator('.cell button').first.click()
                inspection = view.locator('section').filter(has=view.get_by_role('heading', name='Ratings behind Safer school crossings · Effort'))
                inspection.get_by_text('local/rating-consumer, agent').wait_for()
                inspection.screenshot(path=str(OUT / f'inspect-{width}.png'), animations='disabled')
                if width == 375:
                    scroll, window = view.evaluate('[document.documentElement.scrollWidth, innerWidth]')
                    assert scroll <= window, (scroll, window)
                view.close()
            browser.close()
    print('screenshots_S628: six page captures at 375 and 1280 px')


if __name__ == '__main__':
    main()
