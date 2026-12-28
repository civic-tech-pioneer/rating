"""S645 r4: the sticky refusal notice never covers the control that has the focus or the open inspection's heading and Close (TECHNICAL 6)."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import sync_playwright
from regress_S645_inspect_order import ROOT, opened

COVERED = '''(() => {
  const notice = document.querySelector('.rating-refusals');
  if (!notice) return [];
  const n = notice.getBoundingClientRect();
  const h3 = [...document.querySelectorAll('h3')].find(h => /Ratings behind/.test(h.textContent));
  const parts = {focus: document.activeElement, heading: h3,
                 close: h3 && [...h3.parentElement.querySelectorAll('button')].find(b => b.textContent === 'Close')};
  return Object.entries(parts).filter(([, el]) => el && el !== document.body && !notice.contains(el)).flatMap(([name, el]) => {
    const r = el.getBoundingClientRect();
    const hidden = Math.max(0, Math.min(r.bottom, n.bottom) - Math.max(r.top, n.top));
    return hidden > r.height / 2 ? [`${name} ${Math.round(r.top)}-${Math.round(r.bottom)} under notice ${Math.round(n.top)}-${Math.round(n.bottom)}`] : [];
  });
})()'''


def two_refused_then_next(browser, url):
    view = opened(browser, url, 375)
    for subject in ('item0', 'item1'):
        view.evaluate(f"window.probe.failNextRate('{subject}','entry_missing')")
        view.locator(f'tr[data-subject="{subject}"] button[data-dimension="d"]').focus()
        view.keyboard.press('4')
        view.wait_for_timeout(150)
    view.locator('tr[data-subject="item2"] button[data-dimension="d"]').focus()
    view.keyboard.press('6')
    view.locator('h3', has_text='Ratings behind Entry 2').wait_for()
    view.locator('.rating-refusals .rating-refusal').nth(1).wait_for()
    view.wait_for_timeout(300)
    seen = {'after digit': view.evaluate(COVERED)}
    view.keyboard.press('Shift+Tab')  # From the slider back to Close.
    seen['Shift+Tab to Close'] = view.evaluate(COVERED)
    view.close()
    return {step: rows for step, rows in seen.items() if rows}


def main():
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(ROOT / 'ui')))
    Thread(target=server.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{server.server_port}/'
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(args=['--no-sandbox'])
            covered = two_refused_then_next(browser, url)
            browser.close()
    finally:
        server.shutdown()
    assert not covered, ('the sticky notice hides what the person works with', covered)
    print('regress_S645_notice_covers_focus: ok')


if __name__ == '__main__':
    main()
