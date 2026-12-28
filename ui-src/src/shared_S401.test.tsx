/** Rating on a shared space: members, own ratings by key, sharing (F-SHA-1..5, F-RAT-3; design/TECHNICAL.md section 6, Shared spaces). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
const unmount = () => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; };
afterEach(unmount);

const ME = 'aaaaaaaa11112222';
const BOB = 'bbbbbbbb33334444';
const DAN = 'dddddddd55556666';
const frame = { title: 'Shared', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
const dims = [{ id: 'd1', name: 'd1', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }];
const entries = [{ id: 'e0', subject: 's0', title: 'Idea 0', body: '', link: null, origin: 'page' }];
const row = (author: string, value: number, state = 'stated', seq: number | null = 3) => ({ id: `${author}-${state}`, author, voice: 'self', basis: 'opinion', state, value, source: 'rating page', seq });
const members = [
  { key: ME, convener: false, 'this-home': true, state: 'shared', seq: 2, seen: Date.UTC(2026, 0, 1, 12, 0, 0), reason: null },
  { key: BOB, convener: true, 'this-home': false, state: 'missing', seq: null, seen: null, reason: null },
  { key: DAN, convener: false, 'this-home': false, state: 'silent', seq: null, seen: null, reason: 'no batch for 3 days' },
  { key: 'eeeeeeee77778888', convener: false, 'this-home': false, state: 'excluded', seq: null, seen: null, reason: 'left the space' },
];
type Opts = { space?: string; creator?: string; ratings?: unknown[]; share?: () => unknown; listed?: { ratings: number; splits: number }; work?: unknown[] };
function mount(opts: Opts = {}) {
  const space = opts.space ?? 'shared:team';
  const calls: { name: string; args: any }[] = [];
  const ratings = opts.ratings ?? [row(ME, 7000), row(ME, 3000, 'pending', null), row(BOB, 9000)];
  window.watane = { on: () => undefined, call: (async (name: string, args: any) => {
    calls.push({ name, args });
    if (name === 'api.attributions') return { ok: [] };
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 'sc', frame, entries: 1, ...(name === 'api.page-scales' && !args.opened.includes('sc') ? { 'own-rated': 0, ratings: null, splits: null } : { 'own-rated': 0, ...(opts.listed ?? { ratings: 3, splits: 0 }) }) }] };
    if (name === 'api.run-demo') return { ok: { scale: 'sc', done: 0, total: 0 } };
    if (name === 'api.members') return { ok: members };
    if (name === 'api.get') return { ok: { id: 'sc', space, creator: opts.creator ?? BOB, frame, dimensions: dims, entries, roles: [] } };
    if (name === 'api.cells') return { ok: [{ subject: 's0', dimension: 'd1', count: 2, mean: 8, spread: 2, split: true, divergence: true, ratings }] };
    if (name === 'api.inspect') return { ok: ratings };
    if (name === 'api.scores') return { ok: [{ subject: 's0', score: 1, 'override-value': null, place: 1, value: 1, factor: null, cost: null, parts: [], missing: [], splits: [], divergences: [], quadrant: null }] };
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? [{ subject: 's0', dimension: 'd1', need: 'rate', reason: '', priority: 1 }] : opts.work ?? [] };
    if (name === 'api.share') return (opts.share ?? (() => ({ ok: { seq: 4, ratings: 1, written: 2 } })))();
    if (name === 'api.rate') return { ok: 'staged:s0:d1' };
    return { err: 'unexpected call' };
  }) as Window['watane']['call'] };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  // The person types the space and shows its scales.
  const input = root.querySelector('.controls input') as HTMLInputElement;
  input.value = space; input.dispatchEvent(new InputEvent('input', { bubbles: true }));
  Array.from(root.querySelectorAll('button')).find(b => b.textContent === 'Show scales')?.click();
  return { root, calls };
}
const open = async (root: HTMLElement) => {
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes('1 entry'))?.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Matrix and scores'));
};
const click = (root: HTMLElement, text: string) => (Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes(text)) as HTMLButtonElement).click();
const cellButton = (root: HTMLElement) => root.querySelector('.cell button') as HTMLButtonElement;
const dots = (root: HTMLElement) => Array.from(root.querySelectorAll('.dot'));

test('ac1_F-SHA-4_members_listed_in_words_for_a_shared_space_only', async () => {
  const { root, calls } = mount();
  await vi.waitFor(() => expect(root.querySelector('.members-panel')?.textContent).toContain('aaaaaaaa…'));
  const text = root.querySelector('.members-panel')!.textContent!;
  expect(calls.find(c => c.name === 'api.members')?.args).toEqual({ space: 'shared:team' });
  expect(text).toContain('you');
  expect(text).toContain('What members shared shows inside a scale once its scores show.'); // F-SHA-4: C2 cannot separate reachability from rating.
  expect(text).not.toContain('shared, batch');
  expect(text).not.toContain('batch 2'); // F-RAT-3: hidden scores disclose no batch detail.
  expect(text).not.toContain('received');
  expect(text).toContain('convener');
  expect(text).not.toContain('missing');
  expect(text).not.toContain('silent');
  expect(text).toContain('excluded');
  expect(text).not.toContain('3 days'); // F-RAT-3: reason text can reveal timing too.
  expect(root.querySelector('.members-panel code')?.getAttribute('title')).toBe(ME);
  const before = calls.filter(c => c.name === 'api.members').length;
  await open(root);
  expect(calls.filter(c => c.name === 'api.members').length).toBeGreaterThan(before);
  click(root, 'Show scores');
  expect(root.querySelector('.members-panel')!.textContent).toContain('batch 2, received'); // F-SHA-4
  expect(root.querySelector('.members-panel')!.textContent).toContain('silent: no batch for 3 days');
});

test('ac1_F-SHA-4_a_local_space_calls_no_members', async () => {
  const { root, calls } = mount({ space: 'default' });
  await open(root);
  expect(calls.some(c => c.name === 'api.members')).toBe(false);
  expect(root.querySelector('.members-panel')).toBeNull();
});

test('ac2_F-RAT-3_F-SHA-5_hidden_scores_show_only_this_homes_ratings', async () => {
  const { root } = mount({ ratings: [row(ME, 7000), row(ME, 3000, 'pending', null), row(BOB, 9000), row(DAN, 1000)] });
  await open(root);
  expect(dots(root).length).toBe(2);
  expect(dots(root).every(dot => !(dot.getAttribute('title') ?? '').includes(BOB) && !(dot.getAttribute('title') ?? '').includes(DAN))).toBe(true);
  const cell = root.querySelector('.cell')!;
  expect(cell.textContent).toContain('7.00 · 1 rating');
  expect(cell.textContent).not.toContain('Split');
  expect(cell.textContent).not.toContain('People');
  cellButton(root).click();
  await vi.waitFor(() => expect(root.textContent).toContain('Ratings behind'));
  const inspect = Array.from(root.querySelectorAll('.inspect-row')).map(el => el.textContent).join(' ');
  expect(inspect).not.toContain(BOB);
  expect(inspect).not.toContain(DAN);
  expect(inspect).toContain(ME);
  expect(root.querySelector('.members-panel')!.textContent).not.toMatch(/\d\.\d/);
});

test('ac2_F-SHA-3_shown_scores_show_every_member_with_the_batch_number', async () => {
  const { root } = mount();
  await open(root);
  click(root, 'Show scores');
  await vi.waitFor(() => expect(dots(root).length).toBe(3));
  cellButton(root).click();
  await vi.waitFor(() => expect(root.textContent).toContain(BOB));
  expect(root.querySelector('.inspect-batch')?.textContent).toContain('batch 3');
});

test('ac4_F-SHA-3_a_pending_rating_is_an_own_dot_marked_pending_and_not_counted', async () => {
  const { root } = mount();
  await open(root);
  const pending = root.querySelector('.dot.pending')!;
  expect(pending.getAttribute('title')).toContain('pending');
  expect(pending.classList.contains('person')).toBe(true);
  expect(root.querySelector('.cell')!.textContent).toContain('7.00 · 1 rating');
  cellButton(root).click();
  await vi.waitFor(() => expect(root.textContent).toContain('pending: on this home until you share it'));
});

test('ac3_F-SHA-2_rate_panel_says_ratings_stay_home_and_share_shows_the_batch', async () => {
  const { root, calls } = mount();
  await open(root);
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
  const panel = root.querySelector('.rate-panel')!;
  expect(panel.textContent).toContain('Your ratings stay on this home until you share them.');
  expect(panel.textContent).not.toContain('Ratings are drafts');
  expect(panel.querySelector('a[href*="drafts"]')).toBeNull();
  expect(panel.textContent).toContain('1 rating waiting to be shared');
  click(root, 'Share my ratings');
  await vi.waitFor(() => expect(root.textContent).toContain('Shared batch 4: 1 rating.'));
  expect(calls.find(c => c.name === 'api.share')?.args).toEqual({ space: 'shared:team' });
});

test('ac3_F-SHA-2_each_share_refusal_reads_as_a_sentence_saying_nothing_left', async () => {
  for (const code of ['refused', 'no_identity', 'nothing_to_share', 'shared_page_only', 'not_in_shared_space', 'creator_only']) {
    const { root } = mount({ share: () => ({ err: code }) });
    await open(root);
    await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
    click(root, 'Share my ratings');
    await vi.waitFor(() => expect(root.querySelector('[role="alert"]')).not.toBeNull());
    expect(root.querySelector('[role="alert"]')!.textContent).toContain('nothing left this home');
    unmount();
  }
});

test('ac5_F-SHA-1_the_entry_form_shows_only_to_the_scales_creator', async () => {
  const other = mount({ creator: BOB });
  await open(other.root);
  await vi.waitFor(() => expect(other.root.querySelector('.members-panel')?.textContent).toContain('aaaaaaaa…'));
  expect(other.root.textContent).toContain('Only the creator of this scale adds entries.');
  unmount();
  const mine = mount({ creator: ME });
  await open(mine.root);
  await vi.waitFor(() => expect(mine.root.textContent).toContain('Create entry'));
  expect(mine.root.textContent).not.toContain('Only the creator of this scale adds entries.');
});

test('r1_F1.1_F-RAT-3_the_shared_scale_list_shows_no_counts_of_other_members_while_scores_are_hidden', async () => {
  // Bob and Dan rated: the list's counts are theirs, and this home has not shown scores.
  const { root } = mount({ listed: { ratings: 5, splits: 2 }, ratings: [row(BOB, 9000), row(DAN, 1000)],
    work: [{ subject: 's0', dimension: 'd1', need: 'split', reason: 'Bob and Dan disagree', priority: 9 }] });
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  const listed = () => Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes('1 entry'))!.textContent!;
  expect(listed()).not.toMatch(/\d+ ratings?\b/);
  expect(listed()).not.toMatch(/\d+ splits?\b/);
  expect(listed()).toContain('0 of 1 entry rated');
  // Inside, the split worklist and the cell count stay hidden too.
  await open(root);
  expect(root.querySelector('.cell')!.textContent).toContain('0 ratings');
  expect(root.textContent).not.toContain('Bob and Dan disagree');
  expect(root.textContent).not.toContain('Splits and second looks');
  // Opening the scale does not open its scores.
  click(root, 'All scales');
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  expect(listed()).not.toContain('5 ratings');
  await open(root);
  click(root, 'Show scores');
  click(root, 'All scales');
  await vi.waitFor(() => expect(listed()).toContain('5 ratings'));
});

test('r1_F1.0_a_local_scale_list_reveals_counts_only_after_show_scores', async () => {
  const { root } = mount({ space: 'default', listed: { ratings: 5, splits: 2 } });
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  const listed = () => Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes('1 entry'))!.textContent!;
  expect(listed()).not.toContain('5 ratings');
  await open(root);
  click(root, 'Show scores');
  click(root, 'All scales');
  await vi.waitFor(() => expect(listed()).toContain('5 ratings'));
  expect(listed()).toContain('2 splits');
});
