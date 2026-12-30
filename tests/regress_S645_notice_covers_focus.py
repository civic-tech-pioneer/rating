"""S645 r4: a compact sticky refusal notice keeps focused rating controls visible (TECHNICAL 6)."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
import sys
import time

from playwright.sync_api import sync_playwright
from regress_S645_inspect_order import opened

ROOT = Path(__file__).resolve().parents[1]

COVERED = '''(() => {
  const notice = document.querySelector('.rating-refusals');
  if (!notice) return [];
  const n = notice.getBoundingClientRect();
  const inspection = document.querySelector('.inspection');
  const parts = {focus: document.activeElement,
    heading: inspection?.querySelector('h3'),
    close: [...(inspection?.querySelectorAll('button') ?? [])].find(b => b.textContent === 'Close'),
    yourRating: inspection?.querySelector('.inspect-rate p'),
    slider: inspection?.querySelector('.inspect-rate input[type=range]'),
    ...Object.fromEntries([...(inspection?.querySelectorAll('.inspect-rate button[data-digit]') ?? [])]
      .map(b => [`digit ${b.textContent}`, b]))};
  return Object.entries(parts).filter(([, el]) => el && el !== document.body && !notice.contains(el)).flatMap(([name, el]) => {
    const r = el.getBoundingClientRect();
    const hidden = Math.max(0, Math.min(r.bottom, n.bottom) - Math.max(r.top, n.top));
    return hidden > r.height / 2 ? [`${name} ${Math.round(r.top)}-${Math.round(r.bottom)} under notice ${Math.round(n.top)}-${Math.round(n.bottom)}`] : [];
  });
})()'''


def check(view, step, width, count):
    covered = view.evaluate(COVERED)
    assert not covered, (width, count, step, covered)


def refusal_arrives_near_top(browser, url, width):
    view = opened(browser, url, width)
    try:
        cell = lambda i: f'tr[data-subject="item{i}"] button[data-dimension="d"]'
        view.evaluate("window.probe.setDelays(0,600)")
        view.evaluate("window.probe.failNextRate('item1','entry_missing')")
        view.locator(cell(1)).focus(); view.keyboard.press('4')
        view.wait_for_timeout(50)
        view.locator(cell(0)).focus(); view.keyboard.press('3')  # inspection moves to item0
        view.wait_for_timeout(100)
        view.evaluate(f"(() => {{ const el=document.querySelector('{cell(2)}'); el.focus({{preventScroll:true}}); window.scrollBy(0, el.getBoundingClientRect().top - 30); }})()")
        view.wait_for_function('document.querySelectorAll(".rating-refusals .rating-refusal").length === 1')
        view.wait_for_timeout(100)
        check(view, 'refusal arrives near top', width, 1)
    finally:
        view.close()


def refusal_does_not_scroll_visible_or_unfocused(browser, url, width):
    for focused in (True, False):
        view = opened(browser, url, width)
        try:
            view.evaluate("document.documentElement.style.overflowAnchor='none'; document.body.style.overflowAnchor='none'")
            view.evaluate("window.probe.setDelays(0,350)")
            view.evaluate("window.probe.failNextRate('item0','entry_missing')")
            view.locator('.rate-panel .actions button').first.click()
            if focused:
                cell = view.locator('tr[data-subject="item2"] button[data-dimension="d"]')
                cell.focus()
                cell.evaluate("el => el.scrollIntoView({block:'center'})")
            else:
                view.evaluate('document.activeElement?.blur()')
                assert view.evaluate('document.activeElement === document.body')
            before = view.evaluate('window.scrollY')
            view.wait_for_function('document.querySelectorAll(".rating-refusals .rating-refusal").length === 1')
            view.wait_for_timeout(100)
            assert view.evaluate('window.scrollY') == before, (width, focused, before, view.evaluate('window.scrollY'))
        finally:
            view.close()


def refused_then_next(browser, url, width, count, screenshots):
    view = opened(browser, url, width, scale=2 if screenshots else 1)
    try:
        cell = lambda i: view.locator(f'tr[data-subject="item{i}"] button[data-dimension="d"]')
        for i in range(count):
            view.evaluate(f"window.probe.failNextRate('item{i}','entry_missing')")
            cell(i).focus()
            view.keyboard.press('4')
            view.wait_for_function('(n) => document.querySelectorAll(".rating-refusal").length >= n', arg=i + 1)
        cell(count).focus()
        view.keyboard.press('6')
        view.locator('h3', has_text=f'Ratings behind Entry {count}').wait_for()
        view.wait_for_function('(n) => document.querySelectorAll(".rating-refusals .rating-refusal").length === n', arg=count)
        assert view.locator('.rating-refusals').evaluate('(el) => el.getBoundingClientRect().height <= 104')
        assert view.evaluate('parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)') >= 112
        if count > 1:
            assert view.locator('.rating-refusal-count').inner_text() == f'{count} ratings not saved'
        if count == 5:
            assert view.locator('.rating-refusals').evaluate('(el) => el.scrollHeight > el.clientHeight')
        check(view, 'after digit', width, count)
        if count == 2:
            view.locator('.work-panel aside button[data-subject]').first.click()
            check(view, 'after worklist pick', width, count)
        view.locator('.rate-panel').focus()
        check(view, 'rate panel focus', width, count)
        cell(count).focus()
        check(view, 'matrix cell focus', width, count)
        cell(count).click()  # Pointer opening the same inspection also scrolls it into view.
        view.locator('h3', has_text=f'Ratings behind Entry {count}').wait_for()
        check(view, 'pointer opening', width, count)
        view.keyboard.press('Shift+Tab')
        check(view, 'Shift+Tab to Close', width, count)
        view.keyboard.press('Tab')
        check(view, 'Tab to slider', width, count)
        view.locator('.inspect-rate button[data-digit="1"]').focus()
        check(view, 'digit focus', width, count)
        view.locator('.inspect-rate input[type=range]').focus()
        if screenshots and count in (1, 5):
            path = Path(ROOT) / 'factory' / 'screenshots' / 'S645' / f'notice-{width}-{count}.png'
            path.parent.mkdir(parents=True, exist_ok=True)
            view.screenshot(path=str(path))
        if count == 5:
            view.locator('.rating-refusals').evaluate('(el) => { el.scrollTop = el.scrollHeight; }')
            view.locator('.rating-refusals .rating-refusal button').last.focus()
            view.keyboard.press('Shift+Tab')
            overlap = view.evaluate('''() => {
              const focus = document.activeElement.getBoundingClientRect();
              const count = document.querySelector('.rating-refusal-count').getBoundingClientRect();
              return Math.max(0, Math.min(focus.bottom, count.bottom) - Math.max(focus.top, count.top)) / focus.height;
            }''')
            assert overlap <= 1 / 3, (width, 'count covers Dismiss', overlap)
        if count == 1:
            view.locator('.rating-refusals .rating-refusal button').click()
            assert view.evaluate('getComputedStyle(document.documentElement).scrollPaddingTop') == 'auto'
            before = view.evaluate('window.probe.own')
            view.keyboard.press('7')
            focused = view.evaluate('document.activeElement?.closest("tr")?.dataset.subject')
            if focused:
                view.wait_for_function('(subject) => window.probe.own[subject] === 7000', arg=focused)
                assert view.evaluate('window.probe.own') == {**before, focused: 7000}, (width, focused)
            else:
                assert view.evaluate('window.probe.own') == before, width
            cell(2).focus()
            view.keyboard.press('8')
            view.wait_for_function("window.probe.own.item2 === 8000")
            assert view.evaluate('window.probe.own') == {**before, **({focused: 7000} if focused else {}), 'item2': 8000}, width
    finally:
        view.close()


def main():
    start = time.monotonic()
    screenshots = '--screenshots' in sys.argv
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(ROOT / 'ui')))
    Thread(target=server.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{server.server_port}/'
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM'), args=['--no-sandbox'])
            for width in (375, 1280):
                for count in (1, 2, 5):
                    refused_then_next(browser, url, width, count, screenshots)
                refusal_arrives_near_top(browser, url, width)
                refusal_does_not_scroll_visible_or_unfocused(browser, url, width)
            browser.close()
    finally:
        server.shutdown()
    elapsed = time.monotonic() - start
    if not screenshots:
        assert elapsed < 15, f'notice focus proof took {elapsed:.1f}s (limit 15s)'
    print(f'regress_S645_notice_covers_focus: ok ({elapsed:.1f}s)')


if __name__ == '__main__':
    main()
