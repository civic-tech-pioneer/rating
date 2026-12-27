/** External agent judge controls, owned by design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App, { readable } from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; });

test('s628_r1_invalid_mod_explains_the_accepted_identity', () => {
  expect(readable('invalid_mod')).toContain('local/triage');
});

test('s628_ac3_creator_grants_mutes_and_removes_a_mod_agent_judge', async () => {
  const calls: { name: string; args: any }[] = [];
  const frame = { title: 'What next', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] as string[] };
  let judges: { mod: string; dimension: string }[] = [];
  const rating = { id: 'a1', author: 'self', voice: 'agent:local/rating/for:local/triage', basis: 'assessment', state: 'stated', value: 7000, source: 'triage', seq: 1 };
  window.watane = { on: () => undefined, call: async (name, args: any) => {
    calls.push({ name, args });
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: 1, ratings: 1, splits: 0 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions: [{ id: 'd', name: 'Effort', description: '', low: 'low', high: 'high', direction: 'cost', weight: 1000, dropped: false }], entries: [{ id: 'e', subject: 'item', title: 'Item', body: '', link: null, origin: 'page' }], roles: [] } };
    if (name === 'api.cells') return { ok: [{ subject: 'item', dimension: 'd', count: 1, mean: 7, spread: 0, split: false, divergence: false, ratings: [rating], lens: args.lens, 'decided-by': 'agents' }] };
    if (name === 'api.attributions') return { ok: [{ id: 'a1', 'stated-by': 'local/rating', 'named-mod': 'local/triage' }] };
    if (name === 'api.inspect') return { ok: [rating] };
    if (name === 'api.scores' || name === 'api.worklist') return { ok: [] };
    if (name === 'api.agent-judges') return { ok: judges };
    if (name === 'api.configure-agent-judge') { judges = args.on ? [{ mod: args.mod, dimension: args.dimension }] : []; return { ok: null }; }
    if (name === 'api.set-frame') { frame.muted = args.frame.muted; return { ok: null }; }
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))?.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Frame and roles'));
  const details = root.querySelector<HTMLDetailsElement>('.agent-judges')!;
  expect(details).not.toBeNull();
  details.open = true; details.dispatchEvent(new Event('toggle'));
  await vi.waitFor(() => expect((root.querySelector('[aria-label="Agent mod"]') as HTMLInputElement).value).toBe('local/triage')); // F-AGT-2: a mod that rated appears as a judge candidate
  (root.querySelector('[aria-label="Judge dimension"]') as HTMLSelectElement).value = 'd';
  root.querySelector<HTMLButtonElement>('.allow-agent-judge')!.click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.configure-agent-judge' && call.args.mod === 'local/triage' && call.args.dimension === 'd' && call.args.on)).toBe(true)); // F-AGT-2
  await vi.waitFor(() => expect(root.textContent).toContain('local/triage · Effort'));
  root.querySelector<HTMLButtonElement>('.mute-agent-judge')!.click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.set-frame' && call.args.frame.muted.includes('agent:local/rating/for:local/triage'))).toBe(true)); // F-AGT-2
  root.querySelector<HTMLButtonElement>('.remove-agent-judge')!.click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.configure-agent-judge' && call.args.on === false)).toBe(true)); // F-AGT-2
  (root.querySelector('.cell button') as HTMLButtonElement).click();
  await vi.waitFor(() => expect(root.querySelector('.inspect-row')?.textContent).toContain('not counted')); // P1.10: a past de-judged assessment remains inspectable but does not count
});
