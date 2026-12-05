/** S381-3 (#7 P2.10): the page wording items done on main stay done: weight in units, entry links, role buttons, refusal sentences, plurals, listeners (F-PAG-1 to F-PAG-9; design/TECHNICAL.md section 6). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App, { readable } from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; });

const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
type Call = { name: string; args: any };

async function open() {
  const calls: Call[] = [];
  window.watane = { on: () => undefined, call: async (name, args: any) => {
    calls.push({ name, args });
    if (name === 'api.scales') return { ok: [{ id: 's', frame, entries: 1, ratings: 1, splits: 1 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, roles: [],
      dimensions: [{ id: 'd', name: 'urgency', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }],
      entries: [{ id: 'e', subject: 'item', title: 'Alpha', body: 'Why\nhttps://example.org/alpha', link: 'https://example.org/alpha', origin: 'page' }] } };
    if (name === 'api.cells' || name === 'api.scores') return { ok: [] };
    if (name === 'api.worklist') return { ok: args.taker === null ? [] : [{ subject: 'item', dimension: 'd', need: 'rate', reason: '', priority: 1000 }] };
    if (name === 'api.set-dim') return { ok: 'd' };
    if (name === 'api.rate') return { ok: 'draft' };
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  const list = root.textContent ?? '';
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))?.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Your next ratings'));
  return { root, calls, list };
}

const pickFirst = async (root: HTMLElement) => {
  (root.querySelector('aside button') as HTMLButtonElement).click();
  await vi.waitFor(() => expect(root.querySelector('[role="status"]')?.textContent).toContain('urgency'));
};

test('ac1_the_weight_reads_and_saves_in_units', async () => {
  const { root, calls } = await open();
  const row = Array.from(root.querySelectorAll('.form-row')).find(form => form.querySelector('input')?.value === 'urgency')!;
  const weight = Array.from(row.querySelectorAll('label')).find(label => label.textContent?.startsWith('Weight'))!.querySelector('input')!;
  expect(weight.value).toBe('1'); // F-PAG-2: weight 1000 milli reads as 1
  weight.value = '2'; weight.dispatchEvent(new InputEvent('input', { bubbles: true }));
  const saved = Array.from(root.querySelectorAll('.form-row')).find(form => form.querySelector('input')?.value === 'urgency')!; // the row re-renders on input
  (Array.from(saved.querySelectorAll('button')).find(button => button.textContent === 'Save dimension') as HTMLButtonElement).click();
  await vi.waitFor(() => expect(calls.find(call => call.name === 'api.set-dim')?.args.dimension.weight).toBe(2000)); // F-PAG-2
});

test('ac2_an_entry_shows_its_link', async () => {
  const { root } = await open();
  const anchor = root.querySelector('tr[data-subject="item"] a[href="https://example.org/alpha"]');
  expect(anchor?.textContent).toBe('link'); // F-PAG-3: the entry's link shows, apart from its body
});

test('ac3_no_role_button_without_a_declared_role', async () => {
  const { root } = await open();
  await pickFirst(root);
  expect(root.querySelector('[role="status"]')?.textContent).not.toContain('Start rater-one role'); // F-PAG-2
  expect(root.querySelector('[role="status"]')?.textContent).not.toContain('Collect role answer');
});

test('ac4_each_mapped_refusal_has_its_own_sentence', () => {
  const generic = readable('some_unknown_code');
  const codes = ['not_granted', 'creator_only', 'title_required', 'entry_missing', 'dimension_missing', 'role_not_configured',
    'session_refused', 'call exhausted its fuel', 'too many page calls'];
  const sentences = codes.map(code => readable(code, 'team'));
  for (const sentence of sentences) {
    expect(sentence).not.toBe(generic); // F-PAG-1: a mapped refusal never falls back to generic advice
    expect(sentence).not.toMatch(/Check approval/);
  }
  expect(new Set(sentences).size).toBe(codes.length);
});

test('ac5_one_reads_singular', async () => {
  const { list } = await open();
  expect(list).toContain('1 entry · 1 rating · 1 split'); // F-PAG-1: no "1 ratings"
});

test('ac6_after_unmount_a_key_rates_nothing', async () => {
  const { root, calls } = await open();
  await pickFirst(root);
  dispose?.(); dispose = undefined;
  window.dispatchEvent(new KeyboardEvent('keydown', { key: '4' }));
  await new Promise(resolve => setTimeout(resolve, 20));
  expect(calls.filter(call => call.name === 'api.rate')).toEqual([]); // F-PAG-9: the key listener goes with the page
});
