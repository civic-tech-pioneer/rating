"""Capture S659's linked matrix, inspection and worklist at both page widths (TECHNICAL 6)."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os

from playwright.sync_api import sync_playwright
from screenshots_S633 import MOCK

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'factory/screenshots/S659'
DELAYED = MOCK + r"""
let sendChange;
window.watane.on = handler => { sendChange = handler; };
const originalCall = window.watane.call;
window.watane.call = async (name, args) => {
  if (name === 'api.cells' && !window.firstCellsReturned) {
    await new Promise(resolve => { window.releaseCells = resolve; });
    window.firstCellsReturned = true;
  }
  return originalCall(name, args);
};
window.change = () => sendChange?.({type:'event', function:'scores-changed', args:{scale:'s'}});
"""


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(ROOT / 'ui')))
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM', '/usr/bin/chromium'), args=['--no-sandbox'])
            try:
                for width in (375, 1280):
                    view = browser.new_page(viewport={'width': width, 'height': 850})
                    view.route('**/watane.js', lambda route: route.fulfill(status=200, content_type='application/javascript', body=DELAYED))
                    view.goto(f'http://127.0.0.1:{server.server_port}/?space=default&scale=s')
                    cell = view.locator('tr[data-subject="item"] button[data-dimension="d"]')
                    cell.click()
                    view.locator('.inspection').wait_for()
                    view.wait_for_function('typeof window.releaseCells === "function"')
                    view.evaluate('window.change()')
                    view.evaluate('window.releaseCells()')
                    view.locator('.work-panel button[data-subject="later"]').wait_for()
                    view.locator('.table-scroll').screenshot(path=str(OUT / f'linked-matrix-{width}.png'), animations='disabled')
                    view.locator('.work-panel').screenshot(path=str(OUT / f'worklist-{width}.png'), animations='disabled')
                    view.locator('.inspect-rate button[data-digit="4"]').click()
                    view.get_by_text('Counts now.').wait_for()
                    view.evaluate('window.change()')
                    view.locator('.inspection').screenshot(path=str(OUT / f'inspection-{width}.png'), animations='disabled')
                    view.close()
            finally:
                browser.close()
    finally:
        server.shutdown()
    print(f'Captured {len(list(OUT.glob("*.png")))} screenshots in {OUT}')


if __name__ == '__main__':
    main()
