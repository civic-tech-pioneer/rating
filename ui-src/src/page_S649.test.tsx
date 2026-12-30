/** Published identity page checks, per design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; Reflect.deleteProperty(window, '__testOwnIdentity'); });

test('s649_ac3_published_page_labels_and_mutes_the_installed_voice', async () => {
  Reflect.set(window, '__testOwnIdentity', 'publisher/rating');
  const calls: { name: string; args: any }[] = [];
  const frame = { title: 'What next', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] as string[] };
  const rating = { id: 'a1', author: 'self', voice: 'agent:publisher/rating/for:local/triage', basis: 'assessment', state: 'stated', value: 7000, source: 'triage', seq: 1 };
  window.watane = { on: () => undefined, call: async (name, args: any) => {
    calls.push({ name, args });
    if (name === 'api.page-scales' || name === 'api.scales') return { ok: [{ id: 's', frame, entries: 1, ratings: 1, splits: 0 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions: [{ id: 'd', name: 'Effort', description: '', low: 'low', high: 'high', direction: 'cost', weight: 1000, dropped: false }], entries: [{ id: 'e', subject: 'item', title: 'Item', body: '', link: null, origin: 'publisher/rating' }], roles: [] } };
    if (name === 'api.cells') return { ok: [{ subject: 'item', dimension: 'd', count: 1, mean: 7, spread: 0, split: false, divergence: false, ratings: [rating], lens: args.lens, 'decided-by': 'agents' }] };
    if (name === 'api.attributions') return { ok: [{ id: 'a1', 'stated-by': 'publisher/rating', 'named-mod': 'local/triage' }] };
    if (name === 'api.agent-judges') return { ok: [{ mod: 'local/triage', dimension: 'd' }] };
    if (name === 'api.set-frame') { frame.muted = args.frame.muted; return { ok: null }; }
    if (name === 'api.scores' || name === 'api.worklist') return { ok: [] };
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))?.click();
  await vi.waitFor(() => expect(root.querySelector('.agent-judges')).not.toBeNull());
  const details = root.querySelector<HTMLDetailsElement>('.agent-judges')!;
  details.open = true; details.dispatchEvent(new Event('toggle'));
  await vi.waitFor(() => expect(root.textContent).toContain('local/triage · Effort'));
  root.querySelector<HTMLButtonElement>('.mute-agent-judge')!.click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.set-frame' && call.args.frame.muted.includes('agent:publisher/rating/for:local/triage'))).toBe(true)); // F-AGT-2, F-PAG-2
});
