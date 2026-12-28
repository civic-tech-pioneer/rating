"""A refused matrix digit stays told when the person moves on or the inspect read fails (TECHNICAL 6)."""
import os
import sys
import time

sys.path.insert(0, os.path.join(os.environ.get('RATING', '/home/user/rating'), 'tests'))
from playwright.sync_api import sync_playwright
from flow import ok, page, served

FRAME = {'title': 'Refusals', 'purpose': '', 'open-entries': True,
         'preset': 'eisenhower', 'archived': False, 'muted': []}
REFUSAL = 'That entry is no longer on this scale.'
# Hold writes 1.5 s and inspect reads 3 s; window.__failInspect makes inspect reads fail.
HOLD = """(() => { let inner; Object.defineProperty(window, 'watane', { configurable: true,
  get() { return inner; },
  set(v) { const real = v.call.bind(v); inner = Object.freeze({ ...v, async call(fn, args) {
    const d = fn === 'api.inspect' ? 3000 : ['api.rate-as', 'api.rate', 'api.retract'].includes(fn) ? 1500 : 0;
    if (d) await new Promise(r => setTimeout(r, d));
    if (fn === 'api.inspect' && window.__failInspect) throw new Error('connection lost');
    return real(fn, args); } }); } }); })();"""


def prepare(preview, space):
    args = {'space': space, 'frame': FRAME, 'dimensions': []}
    assert page(preview, 'rating', 'api.open-scale', args) == {'err': 'not_granted'}
    grant = next(row for row in ok(preview, 'attitudes', 'owner.access', {'space': space})
                 if row['identity'] == 'local/rating')
    ok(preview, 'attitudes', 'owner.approve', {'space': space, 'identity': grant['identity'],
        'reads': grant['declared-reads'], 'writes': grant['declared-writes']})
    scale = ok(preview, 'rating', 'api.open-scale', args)
    subjects = [ok(preview, 'rating', 'api.create', {'scale': scale, 'title': f'Entry {i}',
        'body': '', 'link': None}) for i in range(3)]
    dims = [d['id'] for d in ok(preview, 'rating', 'api.get', {'scale': scale})['dimensions']]
    return scale, subjects, dims


def refused_digit(preview, browser, space, width, then):
    scale, subjects, dims = prepare(preview, space)
    origin = next(row['url'] for row in preview['pages'] if row['local'] == 'rating')
    view = browser.new_page(viewport={'width': width, 'height': 800})
    view.add_init_script(HOLD)
    try:
        view.goto(origin)
        view.get_by_label('Space', exact=True).fill(space)
        view.get_by_role('button', name='Show scales').click()
        view.get_by_role('button', name='Refusals').click()
        view.locator('.rate-panel').wait_for()
        cell = lambda s, d: view.locator(f'tbody tr[data-subject="{s}"] button[data-dimension="{d}"]')
        if then == 'read fails':
            view.evaluate('window.__failInspect = true')
        cell(subjects[1], dims[0]).focus()
        view.keyboard.press('4')                      # held 1.5 s ...
        time.sleep(0.3)
        ok(preview, 'rating', 'api.remove', {'scale': scale, 'subjects': [subjects[1]]})  # ... so it is refused
        if then == 'click':
            cell(subjects[2], dims[1]).click()
        elif then == 'type':
            cell(subjects[2], dims[1]).focus()
            view.keyboard.press('6')
        seen = []
        for _ in range(80):                            # 8 s: past every held write and read
            seen.append(view.get_by_text(REFUSAL).count() > 0)
            time.sleep(0.1)
        return seen
    finally:
        view.close()


def main():
    failures = []
    with served('rating-s645-refusal-') as (_, preview):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM'), args=['--no-sandbox'])
            try:
                for width in (375, 1280):
                    for then in ('click', 'type', 'read fails'):
                        seen = refused_digit(preview, browser, f'rating-s645-ref-{width}-{then.replace(" ", "-")}', width, then)
                        if not seen[-1]:
                            failures.append(f'{width}px, {then}: refusal shown {sum(seen) / 10:.1f}s of 8s, gone at the end')
            finally:
                browser.close()
    assert not failures, failures
    print('regress_S645_matrix_refusal_told: a refused matrix digit stays told')


if __name__ == '__main__':
    main()
