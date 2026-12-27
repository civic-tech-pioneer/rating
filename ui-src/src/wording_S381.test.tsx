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
    if (name === 'api.attributions') return { ok: [] };
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: 1, ratings: 1, splits: 1 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, roles: [],
      dimensions: [{ id: 'd', name: 'urgency', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }],
      entries: [{ id: 'e', subject: 'item', title: 'Alpha', body: 'Why\nhttps://example.org/alpha', link: 'https://example.org/alpha', origin: 'page' }] } };
    if (name === 'api.cells') return { ok: [{ subject: 'item', dimension: 'd', count: 1, mean: 4, spread: 0, split: false, divergence: false,
      ratings: [{ id: 'r', author: 'me', voice: 'self', basis: 'opinion', state: 'live', value: 4000, source: 'rating page', seq: 1 }] }] };
    if (name === 'api.scores') return { ok: [] };
    if (name === 'api.worklist') return { ok: args.taker === null ? [] : [{ subject: 'item', dimension: 'd', need: 'rate', reason: '', priority: 1000 }] };
    if (name === 'api.set-dim') return { ok: 'd' };
    if (name === 'api.rate-as') return { ok: 'draft' };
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

// Every code `readable` maps, each with a phrase only its own sentence holds (F-PAG-1).
const mapped: [string, string][] = [
  ['not_granted', 'Rating may not use “team” yet'],
  ['role_disabled', 'The demo roles are not enabled in “team”'],
  ['role_missing', 'The demo roles are not declared yet'],
  ['live_attitudes_present', 'Space “team” already holds live attitudes'],
  ['item_not_owned', 'A demo item was not made by rating'],
  ['subject_missing', 'A demo item is missing in this space'],
  ['not_declared', 'Rating has not declared the kinds the demo needs'],
  ['caller_not_mod', 'Only rating itself can replay its cassettes'],
  ['value_too_large', 'A recorded answer is too large to replay'],
  ['demo_answers_missing', 'The recorded demo answers could not all be loaded'],
  ['demo_idea_unknown', 'names an idea the demo does not seed'],
  ['demo_role_unknown', 'names a role the demo does not declare'],
  ['demo_answer_twice', 'holds two answers for one idea and role'],
  ['demo_unfinished', 'The demo in “team” stopped before it finished'],
  ['demo_past_limit', 'too much for one step of the demo'],
  ['call exhausted its fuel', 'ran out of room before it finished'],
  ['too many page calls', 'The page asked for too much at once'],
  ['creator_only', 'Only the creator of this scale can change it'],
  ['title_required', 'Give it a title first'],
  ['entry_missing', 'That entry is no longer on this scale'],
  ['dimension_missing', 'That dimension is no longer on this scale'],
  ['role_not_configured', 'Declare that role on this scale first'],
];

test.each(mapped)('ac4_mapped_refusal_%s_has_its_own_sentence', (code, phrase) => {
  expect(readable(code, 'team')).toContain(phrase); // F-PAG-1: a mapped refusal never falls back to generic advice
});

test('ac4_each_mapped_refusal_has_a_distinct_sentence', () => {
  const sentences = mapped.map(([code]) => readable(code, 'team'));
  expect(sentences).not.toContain(readable('some_unknown_code'));
  expect(new Set(sentences).size).toBe(mapped.length);
});

test('ac5_one_reads_singular', async () => {
  const { root, list } = await open();
  expect(list).toContain('1 entry · 1 rating · 1 split'); // F-PAG-1: no "1 ratings"
  const cell = root.querySelector('tr[data-subject="item"] td[data-label="urgency"] .cell button');
  expect(cell?.textContent).toBe('4.00 · 1 rating'); // F-PAG-1: a matrix cell with count 1 reads singular
});

test('ac6_after_unmount_a_key_rates_nothing', async () => {
  const { root, calls } = await open();
  await pickFirst(root);
  dispose?.(); dispose = undefined;
  window.dispatchEvent(new KeyboardEvent('keydown', { key: '4' }));
  await new Promise(resolve => setTimeout(resolve, 20));
  expect(calls.filter(call => call.name === 'api.rate-as')).toEqual([]); // F-PAG-9: the key listener goes with the page
});
