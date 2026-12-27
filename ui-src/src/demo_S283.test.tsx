/** The one-click demo, readable refusals and S283's page polish, owned by design/TECHNICAL.md section 6 (Demo). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App, { demoReadable, plural, readable } from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const frame = { title: 'Rate twelve ideas', purpose: '', 'open-entries': true, preset: 'eisenhower', archived: false, muted: [] };
const dims = ['importance', 'urgency', 'effort'].map(name => ({ id: name, name, description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }));
const view = { id: 'demo', space: 'rating-demo', creator: 'page', frame, dimensions: dims,
  entries: [{ id: 'e', subject: 'item', title: 'Better bus stops', body: '', link: null, origin: 'local/rating' }], roles: [] };
const cassetteFetch = () => vi.fn(async (url: string) => {
  const suffix = /idea-\d+-(.+)\.json$/.exec(url)?.[1] ?? '';
  const role = { 'rater-one': 'demo-rater-one', 'rater-two': 'demo-rater-two', 'effort-judge': 'demo-effort-judge' }[suffix];
  return { ok: Boolean(role), json: async () => ({ role, answer: [55] }) } as unknown as Response;
});

async function mount(handler: (name: string, args: any) => unknown) {
  const calls: { name: string; args: any }[] = [];
  window.watane = { on: () => undefined, call: async (name, args: any) => {
    calls.push({ name, args });
    const answer = handler(name, args);
    if (answer !== undefined) return answer as any;
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [] };
    if (name === 'api.cells' || name === 'api.scores' || name === 'api.worklist') return { ok: [] };
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('Rate twelve ideas · demo'));
  return { root, calls };
}

async function click(root: HTMLElement, text: string) {
  const button = () => Array.from(root.querySelectorAll('button')).find(item => item.textContent === text);
  await vi.waitFor(() => expect(button()?.disabled).toBe(false));
  button()?.click();
}
const clickDemo = (root: HTMLElement) => click(root, 'Rate twelve ideas · demo');

test('ac1_one_click_replays_36_cassettes_from_rating_without_the_attitudes_page', async () => {
  vi.stubGlobal('fetch', cassetteFetch());
  const opened = vi.spyOn(window, 'open').mockImplementation(() => null);
  const { root, calls } = await mount(name => {
    if (name === 'api.run-demo') return { ok: { scale: 'demo', done: 152, total: 152 } };
    if (name === 'api.get') return { ok: view };
    return undefined;
  });
  await clickDemo(root);
  await vi.waitFor(() => expect(root.textContent).toContain('Demo ready in “rating-demo”: 36 recorded role ratings.'));
  const run = calls.find(item => item.name === 'api.run-demo');
  expect(run?.args.space).toBe('rating-demo');
  expect(run?.args.answers).toHaveLength(36);
  expect(run?.args.answers[0]).toEqual({ idea: 'Better bus stops', role: 'demo-rater-one', value: [55] });
  expect(new Set(run?.args.answers.map((answer: { role: string }) => answer.role))).toEqual(new Set(['demo-rater-one', 'demo-rater-two', 'demo-effort-judge']));
  expect(opened).not.toHaveBeenCalled();
  expect(calls.some(item => item.name === 'api.prepare-role-item')).toBe(false);
  await vi.waitFor(() => expect(root.textContent).toContain('Matrix and scores'));
  expect(root.textContent).not.toContain('Recorded demo handoff');
});

test('ac1_demo_runs_in_the_demo_space_the_person_names', async () => {
  vi.stubGlobal('fetch', cassetteFetch());
  const { root, calls } = await mount(name => {
    if (name === 'api.run-demo') return { ok: { scale: 'demo', done: 152, total: 152 } };
    if (name === 'api.get') return { ok: view };
    return undefined;
  });
  const field = Array.from(root.querySelectorAll('label')).find(label => label.textContent?.startsWith('Demo space'))?.querySelector('input') as HTMLInputElement;
  field.value = 'my-demo'; field.dispatchEvent(new Event('input', { bubbles: true }));
  await clickDemo(root);
  await vi.waitFor(() => expect(calls.some(item => item.name === 'api.run-demo')).toBe(true));
  expect(calls.find(item => item.name === 'api.run-demo')?.args.space).toBe('my-demo');
});

test('ac1_refused_demo_leaves_a_personal_scale_as_the_only_scale', async () => {
  vi.stubGlobal('fetch', cassetteFetch());
  const { root, calls } = await mount((name, args) => {
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 'personal', frame, entries: 12, ratings: 0, splits: 0 }] };
    if (name === 'api.run-demo') return args.answers.length ? { err: 'live_attitudes_present' } : { err: 'demo_answers_missing' };
    return undefined;
  });
  await clickDemo(root);
  await vi.waitFor(() => expect(root.querySelector('[role="alert"]')?.textContent).toContain('already holds live attitudes'));
  expect(calls.filter(item => item.name === 'api.open-scale')).toHaveLength(0);
  expect(calls.filter(item => item.name === 'api.prepare-role-item')).toHaveLength(0);
  expect(root.textContent).not.toContain('Recorded demo handoff');
  expect(root.textContent).toContain('12 entries'); // F-PAG-1: the existing personal scale remains listed
  expect(root.textContent).not.toContain('Rate twelve ideas · Demo');
  const alert = root.querySelector('[role="alert"]')?.textContent ?? '';
  expect(alert).toContain('Choose an empty demo space');
  expect(alert).toContain('the scales in “rating-demo” have not changed');
  expect(alert).not.toMatch(/cassettes|attitudes page|replay/);
});

test('ac2_same_title_user_scale_is_not_a_completed_demo', async () => {
  vi.stubGlobal('fetch', cassetteFetch());
  const { root, calls } = await mount(name => {
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 'personal', frame, entries: 12, ratings: 36, splits: 0 }] };
    if (name === 'api.run-demo') return { ok: { scale: 'demo', done: 152, total: 152 } };
    if (name === 'api.get') return { ok: view };
    return undefined;
  });
  await clickDemo(root);
  await vi.waitFor(() => expect(root.textContent).toContain('Demo ready in “rating-demo”')); // #38: title alone does not identify a finished demo
  expect(calls.some(item => item.name === 'api.run-demo' && item.args.answers.length === 36)).toBe(true);
  expect(root.textContent).not.toContain('The demo already ran');
});

test('ac1_marked_finished_demo_is_recognized', async () => {
  const { root, calls } = await mount(name => {
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 'demo', frame, entries: 12, ratings: 36, splits: 0 }] };
    if (name === 'api.run-demo') return { ok: { scale: 'demo', done: 0, total: 0 } };
    if (name === 'api.get') return { ok: view };
    return undefined;
  });
  await clickDemo(root);
  await vi.waitFor(() => expect(root.textContent).toContain('The demo already ran')); // #38: the persisted mark identifies a completed demo
  const reads = calls.filter(item => item.name === 'api.run-demo');
  expect(reads.length).toBeGreaterThan(0); // the stored mark is read
  expect(reads.every(item => item.args.answers.length === 0)).toBe(true); // a finished demo is never replayed
});

test('ac2_live_space_refusal_does_not_create_a_demo_scale', async () => {
  vi.stubGlobal('fetch', cassetteFetch());
  const { root, calls } = await mount(name => {
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 'personal', frame, entries: 12, ratings: 1, splits: 0 }] };
    if (name === 'api.run-demo') return { err: 'live_attitudes_present' };
    if (name === 'api.open-scale') return { ok: 'handoff' };
    if (name === 'api.get') return { err: 'stop_after_open' };
    return undefined;
  });
  await clickDemo(root);
  await vi.waitFor(() => expect(root.querySelector('[role="alert"]')?.textContent).toContain('already holds live attitudes'));
  expect(calls.some(item => item.name === 'api.open-scale')).toBe(false); // #56: refusal leaves the personal scale list alone
  expect(calls.some(item => item.name === 'api.get' && item.args.scale === 'personal')).toBe(false);
});

test('ac2_live_space_says_why_and_offers_the_attitudes_page_path', async () => {
  vi.stubGlobal('fetch', cassetteFetch());
  let prepared = 0;
  const { root, calls } = await mount((name, args) => {
    if (name === 'api.run-demo') return { err: 'live_attitudes_present' };
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [] };
    if (name === 'api.open-scale') return { ok: 'demo' };
    if (name === 'api.get') return { ok: view };
    if (name === 'api.create' || name === 'api.configure-role') return { ok: null };
    if (name === 'api.prepare-role-item') return { ok: `todo-${args.name}-${prepared++}` };
    return undefined;
  });
  await clickDemo(root);
  await vi.waitFor(() => expect(root.textContent).toContain('Recorded demo handoff'));
  const alert = root.querySelector('[role="alert"]')?.textContent ?? '';
  expect(alert).toContain('Space “rating-demo” already holds live attitudes');
  expect(alert).toContain('mark this space as a demo');
  expect(alert).not.toContain('live_attitudes_present');
  expect(root.querySelector('[role="alert"] a')?.textContent).toBe('Open the attitudes page');
  expect(root.querySelectorAll('a[download]').length).toBe(3);
  expect(calls.filter(item => item.name === 'api.prepare-role-item')).toHaveLength(3);
});

test('ac3_refusals_show_sentences_not_codes', async () => {
  for (const [code, words] of [['not_granted', 'approve rating’s kinds for “rating-demo”'], ['role_disabled', 'enable demo-rater-one, demo-rater-two and demo-effort-judge']]) {
    vi.stubGlobal('fetch', cassetteFetch());
    const { root, calls } = await mount(name => name === 'api.run-demo' ? { err: code } : undefined);
    await clickDemo(root);
    await vi.waitFor(() => expect(root.querySelector('[role="alert"]')?.textContent).toContain(words));
    expect(root.querySelector('[role="alert"]')?.textContent).not.toContain(code);
    expect(calls.some(item => item.name === 'api.prepare-role-item')).toBe(false);
    dispose?.(); document.body.innerHTML = '';
  }
  for (const code of ['not_granted', 'role_disabled', 'role_missing', 'live_attitudes_present', 'item_not_owned', 'subject_missing', 'not_declared', 'caller_not_mod', 'value_too_large', 'some_new_code'])
    expect(readable(code, 'x')).not.toContain(code);
  expect(readable('some_new_code')).toBe('Rating could not do that. Reload the page and try again; if it is refused again, check this space on the attitudes page.');
  expect(readable('some_new_code')).not.toContain('some');
});

test('p25_counts_are_singular_and_approval_advice_only_where_it_applies', async () => {
  expect(plural(1, 'rating')).toBe('1 rating');
  expect(plural(2, 'entry', 'entries')).toBe('2 entries');
  const { root } = await mount(name => name === 'api.open-scale' ? { err: 'title_required' } : undefined);
  await click(root, 'Open Eisenhower scale');
  await vi.waitFor(() => expect(root.querySelector('[role="alert"]')?.textContent).toBe('Give it a title first.'));
});

test('p24_number_keys_rate_on_the_slider_and_focus_returns_after_enter', async () => {
  const scaleFrame = { ...frame, title: 'What next' };
  const rates: number[] = [];
  const { root } = await mount((name, args) => {
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame: scaleFrame, entries: 1, ratings: 0, splits: 0 }] };
    if (name === 'api.get') return { ok: { ...view, id: 's', frame: scaleFrame } };
    if (name === 'api.worklist') return { ok: dims.map(dim => ({ subject: 'item', dimension: dim.id, need: 'rate', reason: '', priority: 1000 })) };
    if (name === 'api.rate-as') { rates.push(args.value.milli); return { ok: 'draft' }; }
    return undefined;
  });
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry · 0 ratings'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))?.click();
  const slider = () => root.querySelector('input[type="range"]') as HTMLInputElement;
  await vi.waitFor(() => expect(slider()).not.toBeNull());
  slider().focus();
  slider().dispatchEvent(new KeyboardEvent('keydown', { key: '3', bubbles: true }));
  await vi.waitFor(() => expect(rates).toEqual([3000]));
  await vi.waitFor(() => expect(document.activeElement).toBe(slider()));
  slider().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await vi.waitFor(() => expect(rates).toEqual([3000, 5000])); // F-RAT-1: Enter commits the chosen slider value
  await vi.waitFor(() => expect(root.textContent).toContain('effort · Select this panel to press 1–9'));
  expect(document.activeElement).toBe(slider());
});

test('p24_quadrant_plot_names_its_axes', async () => {
  const { root } = await mount(name => {
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: 1, ratings: 2, splits: 0 }] };
    if (name === 'api.get') return { ok: { ...view, id: 's' } };
    if (name === 'api.scores') return { ok: [{ subject: 'item', score: 1, 'override-value': null, place: 1, value: 1, factor: 1, cost: 1, parts: [], missing: [], splits: [], divergences: [], quadrant: 'do' }] };
    return undefined;
  });
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry · 2 ratings'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))?.click();
  await vi.waitFor(() => expect(root.querySelector('svg.quadrants')).not.toBeNull());
  const axes = Array.from(root.querySelectorAll('svg.quadrants text.axis')).map(text => text.textContent);
  expect(axes).toEqual(['urgency →', '↑ importance']); // F-PAG-8: both preset axes are named
});

test('p7_weight_in_units_entry_link_shown_inspector_names_dimension_role_buttons_need_a_role', async () => {
  const scaleFrame = { ...frame, title: 'What next' };
  const { root } = await mount(name => {
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame: scaleFrame, entries: 1, ratings: 0, splits: 0 }] };
    if (name === 'api.get') return { ok: { ...view, id: 's', frame: scaleFrame, entries: [{ ...view.entries[0], link: 'https://example.org/bus' }] } };
    if (name === 'api.worklist') return { ok: [{ subject: 'item', dimension: 'urgency', need: 'rate', reason: '', priority: 1000 }] };
    if (name === 'api.inspect') return { ok: [] };
    return undefined;
  });
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry · 0 ratings'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))?.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Matrix and scores'));
  const weight = Array.from(root.querySelectorAll('label')).find(label => label.textContent === 'Weight')?.querySelector('input') as HTMLInputElement;
  expect(weight.value).toBe('1');
  expect(root.querySelector('a[href="https://example.org/bus"]')?.textContent).toBe('link');
  await vi.waitFor(() => expect(root.textContent).toContain('urgency · Select this panel to press 1–9'));
  expect(root.textContent).not.toContain('Start rater-one role');
  Array.from(root.querySelectorAll('td .cell button'))[1]?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  await vi.waitFor(() => expect(root.textContent).toContain('Ratings behind Better bus stops · urgency'));
});

test('r2_f2_1_page_calls_run_demo_until_done_and_reads_a_fuel_stop', async () => {
  vi.stubGlobal('fetch', cassetteFetch());
  let done = 0;
  const { root, calls } = await mount(name => {
    if (name === 'api.run-demo') { done = Math.min(done + 12, 152); return { ok: { scale: 'demo', done, total: 152 } }; }
    if (name === 'api.get') return { ok: view };
    return undefined;
  });
  await clickDemo(root);
  await vi.waitFor(() => expect(root.textContent).toContain('Demo ready in “rating-demo”'));
  expect(calls.filter(item => item.name === 'api.run-demo')).toHaveLength(13);
  // S297 (#37, #39.1): run-demo retries a fuel stop itself; any other one is ordinary and promises nothing.
  expect(demoReadable('call exhausted its fuel')).not.toContain('continues where it stopped');
  expect(readable('call exhausted its fuel')).not.toContain('Run the demo again');
});
