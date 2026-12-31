/** While scores are hidden: own progress and no trace of another author (F-RAT-3; design/TECHNICAL.md section 6). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';
import { ownProgress } from './progress';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; });

const frame = { title: 'Twelve', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
const dims = ['d1', 'd2'].map(id => ({ id, name: id, description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }));
const entries = Array.from({ length: 12 }, (_, i) => ({ id: `e${i}`, subject: `s${i}`, title: `Idea ${i}`, body: '', link: null, origin: 'page' }));
const other = (subject: string, dimension: string) => ({ subject, dimension, count: 1, mean: 8, spread: 3, split: true, divergence: true,
  ratings: [{ id: 'x', author: 'bob', voice: 'agent:bob', basis: 'opinion', state: 'stated', value: 8000, source: 't', seq: 1 }] });

/** Alice rated both dims of s0..s2 and d1 of s3; everyone else's ratings are in every cell. */
function mount(opts: { rate?: () => Promise<any>; scales?: unknown[]; self?: Promise<void> } = {}) {
  const ownWork = entries.slice(3).flatMap(entry => dims.filter(dim => !(entry.subject === 's3' && dim.id === 'd1'))
    .map(dim => ({ subject: entry.subject, dimension: dim.id, need: 'rate', reason: '', priority: 1000 })));
  window.watane = { on: () => undefined, call: async (name, args: any) => {
    if (name === 'api.attributions') return { ok: [] };
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: opts.scales ?? [{ id: 'sc', frame, entries: 12, ratings: 30, splits: 4 }] };
    if (name === 'api.run-demo') return { ok: { scale: 'sc', done: 0, total: 0 } };
    if (name === 'api.get') return { ok: { id: 'sc', space: 'default', creator: 'page', frame, dimensions: dims, entries, roles: [] } };
    if (name === 'api.cells') return { ok: entries.flatMap(entry => dims.map(dim => other(entry.subject, dim.id))) };
    if (name === 'api.scores') return { ok: entries.map((entry, i) => ({ subject: entry.subject, score: 12 - i, 'override-value': null, place: 12 - i,
      value: 1, factor: null, cost: null, parts: [], missing: [], splits: ['d1'], divergences: [], quadrant: null })) };
    if (name === 'api.worklist' && args.taker === 'self' && opts.self) await opts.self;
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? ownWork
      : [{ subject: 's0', dimension: 'd1', need: 'split', reason: 'Spread 3', priority: 700 }, { subject: 's1', dimension: 'd2', need: 'divergence', reason: 'People 2, agents 8', priority: 600 }] };
    if (name === 'api.rate-as') return opts.rate ? opts.rate() : { ok: 'draft' };
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  return root;
}
const open = async (root: HTMLElement) => {
  await vi.waitFor(() => expect(root.textContent).toContain('12 entries'));
  Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes('12 entries'))?.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Matrix and scores'));
};

test('ac1_progress_shows_once_and_the_hidden_score_column_reads_alike', async () => {
  const root = mount(); await open(root);
  // S297 (#44): one prominent count under the title, not one per row.
  expect(root.querySelector('.progress-count')?.textContent).toContain('3 of 12 entries rated');
  expect((root.textContent ?? '').split('3 of 12 entries rated').length - 1).toBe(1);
  const scoreCells = Array.from(root.querySelectorAll('tbody tr')).map(row => row.lastElementChild?.textContent ?? '');
  expect(scoreCells.length).toBe(12);
  expect(scoreCells.every(text => text === scoreCells[0] && !/\d/.test(text))).toBe(true);
});

test('ac2_half_rated_entry_is_unrated_and_a_queued_rating_counts_at_once', async () => {
  expect(ownProgress([{ subject: 'a' }, { subject: 'b' }], [{ subject: 'b' }])).toEqual({ rated: 1, total: 2 });
  const root = mount({ rate: () => new Promise(() => undefined) }); await open(root);
  // s3 has d1 rated, d2 open: not rated yet. Rating its last cell makes it count before the save returns.
  (Array.from(root.querySelectorAll('aside button')).find(b => b.textContent === 'Idea 3 · d2') as HTMLButtonElement).click();
  window.dispatchEvent(new KeyboardEvent('keydown', { key: '4' }));
  await vi.waitFor(() => expect(root.querySelector('.progress-count')?.textContent).toContain('4 of 12 entries rated')); // F-RAT-3: progress counts a fully rated entry
});

test('s628_ac2_self_state_refusal_keeps_the_chosen_number_and_approval_link', async () => {
  const root = mount({ rate: async () => ({ err: 'self_state_not_granted' }) });
  await open(root);
  const panel = root.querySelector('.rate-panel')!;
  (Array.from(panel.querySelectorAll('button')).find(button => button.textContent === '7') as HTMLButtonElement).click();
  await vi.waitFor(() => expect(panel.textContent).toContain('Rating was refused when stating as you in “default”. On the attitudes page, allow Rating to state as you, then rate again.')); // F-AGT-6
  expect(panel.querySelector('button[aria-pressed="true"]')?.textContent).toBe('7'); // F-AGT-6: the choice remains ready to retry
  expect(panel.querySelector('a')?.href).toContain('attitudes');
  expect(panel.textContent?.split('allow Rating to state as you').length).toBe(2);
  expect(root.querySelector('[role="alert"]')).toBeNull();
  expect(root.querySelector('.progress-count')?.textContent).toContain('3 of 12 entries rated'); // F-RAT-3: refusal never counts
});

test('s628_r1_plain_missing_grant_keeps_its_kind_approval_message', async () => {
  const root = mount({ rate: async () => ({ err: 'not_granted' }) });
  await open(root);
  (Array.from(root.querySelectorAll('.rate-panel button')).find(button => button.textContent === '7') as HTMLButtonElement).click();
  await vi.waitFor(() => expect(root.querySelector('[role="alert"]')?.textContent).toContain('approve rating’s kinds'));
  expect(root.querySelector('.approval-note')).toBeNull();
});

test('s649_fix_r1_local_rating_refusal_keeps_approval_link_while_name_pending', async () => {
  Reflect.set(window, '__testOwnIdentity', new Promise<string>(() => {}));
  try {
    const root = mount({ rate: async () => ({ err: 'not_granted' }) });
    await open(root);
    (Array.from(root.querySelectorAll('.rate-panel button')).find(button => button.textContent === '7') as HTMLButtonElement).click();
    await vi.waitFor(() => expect(root.textContent).toContain('Rating may not use “default” yet. On the attitudes page, approve rating’s kinds'));
    expect(Array.from(root.querySelectorAll('a')).some(link => link.textContent === 'Open approval on Attitudes')).toBe(true);
  } finally { Reflect.deleteProperty(window, '__testOwnIdentity'); }
});

test('ac3_ac4_ac5_nothing_reveals_another_author_while_hidden', async () => {
  const root = mount(); await open(root);
  const table = root.querySelector('table')!;
  // Every cell reads like an unrated one: no other number, count, dot or mark.
  expect(Array.from(table.querySelectorAll('.cell button')).map(b => b.textContent)).toEqual(Array(24).fill('— · 0 ratings'));
  expect(table.querySelectorAll('[data-voice]').length).toBe(0);
  expect(table.textContent).not.toMatch(/Split|People ↔ agents|8\.00|#\d/);
  // No second looks: they name splits and divergences.
  expect(root.querySelector('aside')?.textContent).not.toMatch(/split|divergence|Spread|agents 8/i);
  // Entry order, not the score's (scores place s11 first).
  expect(Array.from(table.querySelectorAll('tbody tr')).map(row => row.querySelector('strong')?.textContent)).toEqual(entries.map(e => e.title));
  expect(root.querySelectorAll('.moved, .changed').length).toBe(0);
});

test('ac6_the_demo_opens_hidden_like_any_scale', async () => {
  const demoFrame = { ...frame, title: 'Rate twelve ideas' };
  const root = mount({ scales: [{ id: 'sc', frame: demoFrame, entries: 12, ratings: 36, splits: 4 }] });
  await vi.waitFor(() => expect(root.textContent).toContain('Rate twelve ideas'));
  const demo = () => Array.from(root.querySelectorAll('button')).find(b => b.textContent === 'Rate twelve ideas · demo') as HTMLButtonElement;
  await vi.waitFor(() => expect(demo().disabled).toBe(false));
  demo().click();
  await vi.waitFor(() => expect(root.textContent).toContain('The demo already ran'));
  await vi.waitFor(() => expect(root.textContent).toContain('Matrix and scores'));
  expect(Array.from(root.querySelectorAll('button')).some(b => b.textContent === 'Show scores')).toBe(true);
  expect(root.querySelector('.progress-count')?.textContent).toContain('3 of 12 entries rated');
});

test('r1_F1_1_progress_waits_for_the_own_worklist', async () => {
  let release: () => void = () => undefined;
  const root = mount({ self: new Promise<void>(resolve => { release = resolve; }) });
  const seen: string[] = [];
  const watch = new MutationObserver(() => seen.push(root.textContent ?? ''));
  watch.observe(root, { subtree: true, childList: true, characterData: true });
  await vi.waitFor(() => expect(root.textContent).toContain('12 entries'));
  Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes('12 entries'))?.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Matrix and scores'));
  seen.push(root.textContent ?? '');
  release();
  await vi.waitFor(() => expect(root.querySelector('.progress-count')?.textContent).toContain('3 of 12 entries rated'));
  watch.disconnect();
  // Only a count read from her own worklist ever shows: never the empty list's "12 of 12".
  expect(seen.some(text => /\d+ of 12 entries rated/.test(text) && !text.includes('3 of 12'))).toBe(false);
});
