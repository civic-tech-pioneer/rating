"""A refused matrix digit stays told after a cell switch or failed inspect (TECHNICAL 6)."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import os
import time

from playwright.sync_api import sync_playwright
from regress_S645_inspect_order import MOCK, ROOT, opened

REFUSAL = 'That entry is no longer on this scale.'


def refused_digit(browser, url, width, then):
    view = opened(browser, url, width)
    view.evaluate('window.probe.setDelays(100,50)')
    view.evaluate("window.probe.failNextRate('item1','entry_missing')")
    if then == 'read fails':
        view.evaluate('window.probe.setFailInspect(true)')
    first = view.locator('tr[data-subject="item1"] button[data-dimension="d"]')
    first.focus()
    view.keyboard.press('4')
    if then == 'click':
        view.locator('tr[data-subject="item2"] button[data-dimension="d"]').click()
    elif then == 'type':
        second = view.locator('tr[data-subject="item2"] button[data-dimension="d"]')
        second.focus()
        view.keyboard.press('6')
    refusal = view.locator('.rating-refusals .rating-refusal')
    refusal.wait_for()
    view.wait_for_timeout(200)  # Past the second inspect reply and successful write.
    assert refusal.count() == 1, (width, then, view.locator('.rating-refusal').all_inner_texts())
    assert 'Entry 1 · Impact: ' + REFUSAL in refusal.inner_text(), (width, then, refusal.inner_text())
    assert 'item1' not in refusal.inner_text()
    view.evaluate('window.scrollTo(0, document.body.scrollHeight)')
    box = refusal.bounding_box()
    assert box and box['y'] >= 0 and box['y'] + box['height'] <= 850, (width, then, box)
    view.close()


def main():
    start = time.monotonic()
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(ROOT / 'ui')))
    Thread(target=server.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{server.server_port}/'
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM'), args=['--no-sandbox'])
            for width in (375, 1280):
                for then in ('click', 'type', 'read fails'):
                    refused_digit(browser, url, width, then)
            browser.close()
    finally:
        server.shutdown()
    print(f'regress_S645_matrix_refusal_told: ok ({time.monotonic() - start:.1f}s)')


if __name__ == '__main__':
    main()
