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

test('s649_ac3_published_own_draft_is_visible_while_scores_are_hidden', async () => {
  Reflect.set(window, '__testOwnIdentity', 'publisher/rating');
  const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
  const draft = { id: 'a1', author: 'self', voice: 'agent:publisher/rating', basis: 'opinion',
    state: 'draft', value: 7000, source: 'rating page', seq: null };
  window.watane = { on: () => undefined, call: async (name, args: any) => {
    if (name === 'api.page-scales') return { ok: [{ id: 's', frame, entries: 1, 'own-rated': 0, ratings: null, splits: null }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame,
      dimensions: [{ id: 'd', name: 'Impact', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }],
      entries: [{ id: 'e', subject: 'item', title: 'Item', body: '', link: null, origin: 'page' }], roles: [] } };
    if (name === 'api.cells') return { ok: [{ subject: 'item', dimension: 'd', count: 0, mean: null, spread: 0,
      split: false, divergence: false, ratings: [], lens: args.lens, 'decided-by': null }] };
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? [{ subject: 'item', dimension: 'd', need: 'rate', reason: '', priority: 1 }] : [] };
    if (name === 'api.inspect') return { ok: [draft] };
    if (name === 'api.scores' || name === 'api.attributions' || name === 'api.agent-judges') return { ok: [] };
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.cell button')).not.toBeNull());
  expect(root.textContent).toContain('Show scores');
  root.querySelector<HTMLButtonElement>('.cell button')!.click();
  await vi.waitFor(() => expect(root.querySelector('.inspect-row')?.textContent).toContain('Your draft, pending confirmation')); // F-PAG-2: installed voice is still own while scores hide
});

test('s649_r1_slow_identity_read_keeps_the_space_the_person_chose', async () => {
  let release!: (identity: string) => void;
  Reflect.set(window, '__testOwnIdentity', new Promise<string>(resolve => { release = resolve; }));
  const calls: { name: string; args: any }[] = [];
  window.watane = { on: () => undefined, call: async (name, args: any) => {
    calls.push({ name, args });
    if (name === 'api.page-scales') return { ok: [] };
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.page-scales')).toBe(true));
  const space = Array.from(root.querySelectorAll('label')).find(label => label.textContent?.startsWith('Space'))!.querySelector('input')!;
  space.focus(); space.value = 'chosen'; space.dispatchEvent(new Event('input', { bubbles: true }));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Show scales')!.click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.page-scales' && call.args.space === 'chosen')).toBe(true));
  const reads = calls.filter(call => call.name === 'api.page-scales').length;
  release('publisher/rating');
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(space.value).toBe('chosen');
  expect(document.activeElement).toBe(root.querySelector('h2'));
  expect(calls.filter(call => call.name === 'api.page-scales')).toHaveLength(reads);
  expect(location.search).toContain('space=chosen'); // F-PAG-9: late identity may change labels, not the person's navigation
});
