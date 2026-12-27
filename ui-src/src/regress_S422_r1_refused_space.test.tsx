/** Review F1.1: a refused read names, and links, the space whose read was refused, not the open scale's (F-SHA-1; design/TECHNICAL.md section 6, Shared spaces). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; });

const OPEN = 'shared:aaaaaaaa.0011';
const OTHER = 'shared:bbbbbbbb.0022';
const frame = { title: 'Shared', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };

test('s422_r1_F1.1_refusal_after_switching_space_names_and_links_the_refused_space', async () => {
  window.watane = { on: () => undefined, call: (async (name: string, args: any) => {
    // Rating is approved in OPEN; in OTHER the member has not approved it yet.
    if ((name === 'api.scales' || name === 'api.page-scales')) return args.space === OPEN ? { ok: [{ id: 'sc', frame, entries: 0, ratings: 0, splits: 0 }] } : { err: 'not_granted' };
    if (name === 'api.run-demo') return { ok: { scale: 'sc', done: 0, total: 0 } };
    if (name === 'api.members') return { ok: [] };
    if (name === 'api.get') return { ok: { id: 'sc', space: OPEN, creator: 'page', frame, dimensions: [], entries: [], roles: [] } };
    if (['api.cells', 'api.scores', 'api.worklist'].includes(name)) return { ok: [] };
    return { err: 'unexpected call' };
  }) as Window['watane']['call'] };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  const input = root.querySelector('.controls input') as HTMLInputElement;
  const show = () => Array.from(root.querySelectorAll('button')).find(b => b.textContent === 'Show scales')?.click();
  input.value = OPEN; input.dispatchEvent(new InputEvent('input', { bubbles: true })); show();
  await vi.waitFor(() => expect(root.textContent).toContain('0 entries'));
  Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes('0 entries'))?.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Matrix and scores'));
  // With OPEN's scale open, the member types another joined space and shows its scales.
  input.value = OTHER; input.dispatchEvent(new InputEvent('input', { bubbles: true })); show();
  await vi.waitFor(() => expect(root.querySelector('[role="alert"]')).not.toBeNull());
  const alert = root.querySelector('[role="alert"]')!;
  expect(alert.textContent).toContain(`“${OTHER}”`);
  expect(alert.textContent).not.toContain(OPEN);
  const link = alert.querySelector('a') as HTMLAnchorElement;
  expect(new URL(link.href).searchParams.get('space')).toBe(OTHER);
});
