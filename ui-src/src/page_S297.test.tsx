/** S297 page upkeep: one progress count, the staggered reveal, no change mark on a lens switch, no false "continues" (F-RAT-3, F-PAG-7; design/TECHNICAL.md section 6). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App, { demoReadable, readable } from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const frame = { title: 'Board', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
const dims = [{ id: 'i', name: 'importance', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }];
const entries = ['A', 'B', 'C'].map(title => ({ id: `e${title}`, subject: title, title, body: '', link: null, origin: 'page' }));
const row = (subject: string, place: number, score: number) => ({ subject, score, 'override-value': null, place, value: score, factor: null, cost: null,
  parts: [{ dimension: 'i', count: 2, mean: score, spread: 0, part: score }], missing: [], splits: [], divergences: [], quadrant: null });

/** Three entries; Alice rated A only. The people lens reads other numbers than both; with `swap` it also trades A's and B's places. */
function mount(reduced = false, swap = false, finishOnNext = false) {
  let emit: (event: { type: string; function?: string; args?: { scale?: string } }) => void = () => undefined;
  let round = 0;
  const animated: { el: Element; keyframes: unknown; options: KeyframeAnimationOptions }[] = [];
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduced && query.includes('reduce'), media: query, addEventListener() {}, removeEventListener() {} }));
  Element.prototype.animate = vi.fn(function (this: Element, keyframes: unknown, options: KeyframeAnimationOptions) {
    animated.push({ el: this, keyframes, options }); return {} as Animation;
  }) as unknown as Element['animate'];
  window.watane = { on: handler => { emit = handler; }, call: async (name, args: any): Promise<any> => {
    const people = args?.lens?.population === 'people';
    const bump = (people ? 3 : 0) + round;
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 'sc', frame, entries: 3, ratings: 6, splits: 0 }] };
    if (name === 'api.get') return { ok: { id: 'sc', space: 'default', creator: 'page', frame, dimensions: dims, entries, roles: [] } };
    if (name === 'api.cells') return { ok: [{ subject: 'A', dimension: 'i', count: 2, mean: 6 + bump, spread: 0, split: false, divergence: false, ratings: [] }] };
    if (name === 'api.scores') return { ok: swap && people ? [row('B', 1, 4 + bump), row('A', 2, 2), row('C', 3, 1)] : [row('A', 1, 6 + bump), row('B', 2, 4), row('C', 3, 2)] };
    if (name === 'api.worklist') return { ok: args.taker === 'self' && !(finishOnNext && round > 0) ? [{ subject: 'B', dimension: 'i', need: 'rate', reason: '', priority: 1 }, { subject: 'C', dimension: 'i', need: 'rate', reason: '', priority: 1 }] : [] };
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  return { root, animated, next: () => { round += 1; emit({ type: 'event', function: 'scores-changed', args: { scale: 'sc' } }); } };
}
const button = (root: HTMLElement, text: string) => Array.from(root.querySelectorAll('button')).find(b => b.textContent === text) as HTMLButtonElement;
const open = async (root: HTMLElement) => {
  await vi.waitFor(() => expect(root.textContent).toContain('3 entries'));
  Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes('3 entries'))?.click();
  await vi.waitFor(() => expect(root.querySelector('.progress-count')?.textContent).toContain('1 of 3 entries rated'));
};
const show = async (root: HTMLElement) => {
  button(root, 'Show scores').click();
  await vi.waitFor(() => expect(root.querySelector('.score')).not.toBeNull());
};

test('ac1_no_text_promises_that_the_demo_continues', () => {
  expect(demoReadable('call exhausted its fuel')).toBe(readable('call exhausted its fuel'));
  for (const code of ['call exhausted its fuel', 'demo_unfinished', 'demo_past_limit'])
    expect(demoReadable(code, 'rating-demo')).not.toContain('continues where it stopped');
  expect(readable('demo_unfinished', 'rating-demo')).toContain('rating-demo');
});

test('ac2_the_count_shows_once_under_the_title_and_hidden_cells_read_alike', async () => {
  const { root } = mount(); await open(root);
  expect((root.textContent ?? '').split('1 of 3 entries rated').length - 1).toBe(1);
  const count = root.querySelector('.progress-count')!;
  expect(count.previousElementSibling?.tagName === 'H2' || count.parentElement?.querySelector('h2') !== null).toBe(true);
  const cells = Array.from(root.querySelectorAll('tbody tr')).map(tr => tr.lastElementChild?.textContent ?? '');
  expect(cells).toHaveLength(3);
  expect(new Set(cells).size).toBe(1);
  expect(cells[0]).not.toMatch(/\d/);
});

test('ac3_show_scores_reveals_the_rows_with_a_short_stagger', async () => {
  const { root, animated } = mount(); await open(root);
  expect(animated).toHaveLength(0); // F-RAT-3: nothing moves while hidden
  await show(root);
  await vi.waitFor(() => expect(animated.length).toBe(3));
  const rows = Array.from(root.querySelectorAll('tbody tr'));
  const delays = rows.map(tr => Number(animated.find(item => item.el === tr)?.options.delay));
  expect(delays[0]).toBe(0);
  for (let i = 1; i < delays.length; i++) {
    expect(delays[i]).toBeGreaterThan(delays[i - 1]);
    expect(delays[i] - delays[i - 1]).toBeLessThanOrEqual(40);
  }
  animated.length = 0;
  button(root, 'Hide scores').click();
  await vi.waitFor(() => expect(button(root, 'Show scores')).toBeDefined());
  expect(animated).toHaveLength(0);
});

test('ac3_reduced_motion_reveals_at_once', async () => {
  const { root, animated } = mount(true); await open(root);
  await show(root);
  expect(animated).toHaveLength(0);
});

test('r3_automatic_score_reveal_fades_without_change_marks_or_glide', async () => {
  const { root, animated, next } = mount(false, false, true);
  await open(root);
  next();
  await vi.waitFor(() => expect(root.querySelector('.score')).not.toBeNull());
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(root.querySelectorAll('.moved, .changed').length).toBe(0);
  expect(animated.filter(item => JSON.stringify(item.keyframes).includes('translateY'))).toHaveLength(0);
});

test('ac4_a_lens_switch_marks_no_change_but_an_event_still_does', async () => {
  const { root, next } = mount(); await open(root);
  await show(root);
  const voices = root.querySelector('select[aria-label="Voices"]') as HTMLSelectElement;
  voices.value = 'people'; voices.dispatchEvent(new Event('change', { bubbles: true }));
  await vi.waitFor(() => expect(root.querySelector('tr[data-subject="A"] .score')?.textContent).toContain('9.00'));
  expect(root.querySelectorAll('.changed').length).toBe(0);
  next();
  await vi.waitFor(() => expect(root.querySelectorAll('.changed').length).toBeGreaterThan(0));
});

test('ac4_a_lens_switch_that_reorders_rows_shows_no_change_effects', async () => {
  // Row tops follow the rows' order in the table, so a reorder would glide (F1.1).
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const index = this.parentElement ? Array.from(this.parentElement.children).indexOf(this) : 0;
    return { top: index * 50, bottom: index * 50 + 40, left: 0, right: 100, width: 100, height: 40, x: 0, y: index * 50, toJSON: () => ({}) } as DOMRect;
  });
  const { root, animated, next } = mount(false, true); await open(root);
  await show(root);
  next(); // a real change: its highlight is still on when the lens switches
  await vi.waitFor(() => expect(root.querySelectorAll('.changed').length).toBeGreaterThan(0));
  animated.length = 0;
  const voices = root.querySelector('select[aria-label="Voices"]') as HTMLSelectElement;
  voices.value = 'people'; voices.dispatchEvent(new Event('change', { bubbles: true }));
  await vi.waitFor(() => expect(Array.from(root.querySelectorAll('tbody tr')).map(tr => tr.getAttribute('data-subject'))).toEqual(['B', 'A', 'C']));
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(root.querySelectorAll('.moved').length).toBe(0);
  expect(root.querySelectorAll('.changed').length).toBe(0);
  expect(animated.filter(item => JSON.stringify(item.keyframes).includes('translateY'))).toHaveLength(0);
});
