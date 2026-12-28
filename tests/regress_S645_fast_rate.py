"""Compare eight page saves with and without one same-scale outside update per second (TECHNICAL 6)."""
import os
import re
import threading
import time

from playwright.sync_api import sync_playwright
from flow import ok, page, served

FRAME = {'title': 'Fast ratings', 'purpose': '', 'open-entries': True,
         'preset': 'eisenhower', 'archived': False, 'muted': []}


def prepare(preview, space):
    args = {'space': space, 'frame': FRAME, 'dimensions': []}
    assert page(preview, 'rating', 'api.open-scale', args) == {'err': 'not_granted'}
    grant = next(row for row in ok(preview, 'attitudes', 'owner.access', {'space': space})
                 if row['identity'] == 'local/rating')
    ok(preview, 'attitudes', 'owner.approve', {'space': space,
        'identity': grant['identity'], 'reads': grant['declared-reads'],
        'writes': grant['declared-writes']})
    scale = ok(preview, 'rating', 'api.open-scale', args)
    subjects = [ok(preview, 'rating', 'api.create', {'scale': scale,
        'title': f'Entry {i}', 'body': '', 'link': None}) for i in range(5)]
    dims = [dim['id'] for dim in ok(preview, 'rating', 'api.get', {'scale': scale})['dimensions']]
    assert len(dims) == 2
    for dim in dims:
        ok(preview, 'rating', 'api.rate-as', {'scale': scale, 'subject': subjects[4],
            'dimension': dim, 'value': {'milli': 5000}, 'basis': 'opinion',
            'voice': 'self', 'source': 'probe setup'})
    return scale, subjects, dims


def measure(preview, browser, space, active):
    scale, subjects, dims = prepare(preview, space)
    dim_by_name = {row['name']: row['id'] for row in ok(preview, 'rating', 'api.get', {'scale': scale})['dimensions']}
    origin = next(row['url'] for row in preview['pages'] if row['local'] == 'rating')
    view = browser.new_page(viewport={'width': 1280, 'height': 850})
    stop = threading.Event()
    failures = []
    outside_writes = []

    def outside():
        value = 6000
        while not stop.is_set():
            try:
                ok(preview, 'rating', 'api.rate-as', {'scale': scale, 'subject': subjects[4],
                    'dimension': dims[0], 'value': {'milli': value}, 'basis': 'opinion',
                    'voice': 'self', 'source': 'probe outside update'})
                outside_writes.append(value)
                value = 7000 if value == 6000 else 6000
            except Exception as error:
                failures.append(error)
                break
            stop.wait(1)

    updater = threading.Thread(target=outside, daemon=True)
    try:
        view.goto(origin)
        view.get_by_label('Space', exact=True).fill(space)
        view.get_by_role('button', name='Show scales').click()
        view.get_by_role('button', name=re.compile('Fast ratings')).click()
        view.locator('.rate-panel').wait_for()
        if active:
            updater.start()
        started = time.monotonic()
        typed = {}
        for digit in range(1, 9):
            panel = view.locator('.rate-panel')
            panel.focus()
            title = panel.locator('strong').inner_text().removeprefix('Rate ')
            name = panel.locator('p').first.inner_text().split(' · ')[0]
            subject = subjects[int(title.removeprefix('Entry '))]
            typed[(subject, dim_by_name[name])] = digit * 1000
            view.keyboard.press(str(digit))
        view.get_by_role('button', name='Hide scores').wait_for(timeout=120000)
        elapsed = time.monotonic() - started
        assert len(typed) == 8, typed
        for (subject, dim), value in typed.items():
            records = ok(preview, 'rating', 'api.inspect', {'scale': scale,
                'subject': subject, 'dimension': dim})
            assert sum(row['voice'] == 'self' and row['state'] == 'stated'
                       and row['value'] == value for row in records) == 1, (subject, dim, records)
        assert not failures, failures
        if active:
            assert outside_writes, 'the active run must overlap at least one outside rating'
        return elapsed
    finally:
        stop.set()
        if updater.is_alive():
            updater.join(timeout=10)
        view.close()


def main():
    with served('rating-s645-fast-') as (_, preview):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM', '/usr/bin/chromium'), args=['--no-sandbox'])
            try:
                quiet = measure(preview, browser, 'rating-s645-quiet', False)
                active = measure(preview, browser, 'rating-s645-events', True)
            finally:
                browser.close()
        assert active <= 2 * quiet, (quiet, active)
        print(f'regress_S645_fast_rate: quiet={quiet:.2f}s outside={active:.2f}s ratio={active / quiet:.2f}')


if __name__ == '__main__':
    main()
