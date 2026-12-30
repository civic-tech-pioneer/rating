/** Page interaction checks, owned by design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

vi.mock('./kit', async importOriginal => {
  const kit = await importOriginal<typeof import('./kit')>();
  return { ...kit, LensSwitch: (props: Parameters<typeof kit.LensSwitch>[0]) => <div data-kit-lens-switch><kit.LensSwitch {...props} /></div> };
});

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; });

test('s600_3_ac1_page_offers_people_first_to_all_lens_reads', async () => {
  const calls: { name: string; args: any }[] = [];
  const frame = { title: 'What next', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
  window.watane = { on: () => undefined, call: async (name, args) => {
    calls.push({ name, args });
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: 1, ratings: 2, splits: 0 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions: [{ id: 'd', name: 'importance', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }], entries: [{ id: 'e', subject: 'item', title: 'Item', body: '', link: null, origin: 'page' }], roles: [] } };
    const lens = (args as { lens?: { population: string; basis: string }; taker?: string | null }).lens;
    const decider = lens?.population === 'people-first' && lens.basis === 'both' ? 'people' : 'agents';
    if (name === 'api.cells') return { ok: [{ subject: 'item', dimension: 'd', count: 1, mean: decider === 'people' ? 3 : 8, spread: 0, split: false, divergence: true, ratings: [], lens, 'decided-by': decider }] };
    if (name === 'api.scores') return { ok: [{ subject: 'item', score: decider === 'people' ? 3 : 8, 'override-value': null, place: 1, value: decider === 'people' ? 3 : 8, factor: null, cost: null, parts: [], missing: [], splits: [], divergences: [], quadrant: null, lens }] };
    if (name === 'api.worklist') return { ok: (args as { taker: string | null }).taker === 'self' ? [{ subject: 'item', dimension: 'd', need: 'rate', reason: 'Your rating is missing', priority: 1000, lens, 'decided-by': null }] : [] };
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))?.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Matrix and scores'));
  const select = root.querySelector<HTMLSelectElement>('select[aria-label="Voices"]');
  expect(root.querySelector('[data-kit-lens-switch]')).not.toBeNull(); // F-PF-2: S604-2 AC1 uses the shared kit switch
  expect(Array.from(select?.options ?? []).map(option => option.value)).toContain('people-first'); // F-PF-2: the page offers the lens
  if (select) { select.value = 'people-first'; select.dispatchEvent(new Event('change', { bubbles: true })); }
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.scores' && call.args.lens.population === 'people-first')).toBe(true)); // F-PF-2: C2 receives it
  expect(calls.some(call => call.name === 'api.cells' && call.args.lens.population === 'people-first')).toBe(true);
  expect(calls.some(call => call.name === 'api.worklist' && call.args.lens.population === 'people-first')).toBe(true);
  expect(root.textContent).not.toContain('People decided'); // F-RAT-3: the decider stays hidden with scores
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Show scores')?.click();
  await vi.waitFor(() => expect(root.textContent).toContain('People decided')); // F-PF-2: a visible cell names its deciding population
  expect(root.querySelector('.score')?.textContent).toContain('3.00'); // F-PF-2: the people-first score is shown
  const basis = root.querySelector<HTMLSelectElement>('select[aria-label="Basis"]');
  if (basis) { basis.value = 'assessment'; basis.dispatchEvent(new Event('change', { bubbles: true })); }
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.cells' && call.args.lens.population === 'people-first' && call.args.lens.basis === 'assessments')).toBe(true)); // F-PF-1: the basis reaches C2
  await vi.waitFor(() => expect(root.textContent).toContain('Agents decided')); // F-PF-2: the label follows the returned decider
  if (select) { select.value = 'both'; select.dispatchEvent(new Event('change', { bubbles: true })); }
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.cells' && call.args.lens.population === 'both' && call.args.lens.basis === 'assessments')).toBe(true));
  await vi.waitFor(() => expect(root.textContent).not.toContain('Agents decided')); // F-PF-2: a non-people-first lens does not show the precedence label
});

test('ac1_scale_creation_passes_eisenhower_frame_and_opens_scale', async () => {
  const calls: { name: string; args: unknown }[] = [];
  window.watane = {
    on: () => undefined,
    call: async (name, args) => {
      calls.push({ name, args });
      if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [] };
      if (name === 'api.open-scale') return { ok: 'scale:1' };
      if (name === 'api.get') return { ok: { id: 'scale:1', space: 'default', creator: 'page', frame: { title: 'What next', purpose: '', 'open-entries': true, preset: 'eisenhower', archived: false, muted: [] }, dimensions: [], entries: [], roles: [] } };
      if (name === 'api.cells' || name === 'api.scores' || name === 'api.worklist') return { ok: [] };
      return { err: 'unexpected call' };
    },
  };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.querySelector('button')?.textContent).toContain('Show scales'));
  await vi.waitFor(() => expect(calls.some(item => item.name === 'api.page-scales')).toBe(true));
  const button = () => Array.from(root.querySelectorAll('button')).find(item => item.textContent?.includes('Open Eisenhower scale'));
  await vi.waitFor(() => expect(button()?.disabled).toBe(false));
  button()?.click();
  await vi.waitFor(() => expect(calls.some(item => item.name === 'api.open-scale')).toBe(true)); // F-SCL-1: the page opens a scale
  await vi.waitFor(() => expect(root.textContent).toContain('Matrix and scores'), { timeout: 2000 });
  expect(calls.find(item => item.name === 'api.open-scale')?.args).toMatchObject({ space: 'default', frame: { preset: 'eisenhower' }, dimensions: [] }); // F-SCL-5: preset opens the scale
});

test('r1_event_refreshes_and_quick_keys_rate_distinct_cells', async () => {
  const calls: { name: string; args: any }[] = [];
  let emit: (event: { type: string; function?: string; args?: { scale?: string } }) => void = () => undefined;
  const releases: (() => void)[] = [];
  const dim = ['d1', 'd2'];
  const frame = { title: 'What next', purpose: '', 'open-entries': true, preset: 'eisenhower', archived: false, muted: [] };
  window.watane = {
    on: handler => { emit = handler; },
    call: async (name, args: any) => {
      calls.push({ name, args });
      if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: 1, ratings: 0, splits: 0 }] };
      if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame,
        dimensions: dim.map(id => ({ id, name: id, description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false })),
        entries: [{ id: 'e', subject: 'item', title: 'Idea', body: '', link: null, origin: 'page' }], roles: [] } };
      if (name === 'api.cells' || name === 'api.scores') return { ok: [] };
      if (name === 'api.worklist') return { ok: dim.map(dimension => ({ subject: 'item', dimension, need: 'rate', reason: '', priority: 1000 })) };
      if (name === 'api.rate-as') return new Promise(resolve => releases.push(() => resolve({ ok: 'draft' })));
      return { err: 'unexpected call' };
    },
  };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry · 0 ratings'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))?.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Matrix and scores'));
  const before = calls.filter(call => call.name === 'api.scores').length;
  emit({ type: 'event', function: 'scores-changed', args: { scale: 's' } });
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.scores').length).toBeGreaterThan(before));
  window.dispatchEvent(new KeyboardEvent('keydown', { key: '3' }));
  window.dispatchEvent(new KeyboardEvent('keydown', { key: '5' }));
  await vi.waitFor(() => expect(releases.length).toBe(1));
  expect(root.textContent).toContain('Saving 2 ratings');
  expect((Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'All scales') as HTMLButtonElement).disabled).toBe(true);
  const closing = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(closing);
  expect(closing.defaultPrevented).toBe(true);
  releases.shift()?.();
  await vi.waitFor(() => expect(releases.length).toBe(1));
  releases.shift()?.();
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.rate-as').length).toBe(2));
  await vi.waitFor(() => expect(root.textContent).not.toContain('Saving 2 ratings'));
  expect(new Set(calls.filter(call => call.name === 'api.rate-as').map(call => call.args.dimension)).size).toBe(2); // F-PAG-9: consecutive keys rate distinct cells
});

test('r1_score_rows_show_place_override_computed_missing_and_quadrants', async () => {
  const frame = { title: 'What next', purpose: '', 'open-entries': true, preset: 'eisenhower', archived: false, muted: [] };
  const entries = ['A', 'B', 'C', 'D'].map((title, index) => ({ id: `e${index === 2 ? 3 : index === 3 ? 2 : index}`, subject: title, title, body: '', link: null, origin: 'page' }));
  window.watane = { on: () => undefined, call: async name => {
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: 4, ratings: 7, splits: 1 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, entries, dimensions: [{ id: 'd', name: 'importance', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }], roles: [] } };
    if (name === 'api.cells') return { ok: [{ subject: 'A', dimension: 'd', count: 3, mean: 5, spread: 2, split: true, divergence: false,
      ratings: [1, 3, 7].map((value, i) => ({ id: `r${i}`, author: `author${i}`, voice: i ? `agent:x${i}` : 'self', basis: 'opinion', state: 'stated', value: value * 1000, source: 'test', seq: i })) }] };
    if (name === 'api.inspect') return { ok: [1, 3, 7].map((value, i) => ({ id: `r${i}`, author: `author${i}`, voice: i ? `agent:x${i}` : 'self', basis: 'opinion', state: 'stated', value: value * 1000, source: 'test', seq: i })) };
    if (name === 'api.attributions') return { ok: [{ id: 'r0', 'stated-by': 'local/rating', 'named-mod': 'local/triage' }, { id: 'r1', 'stated-by': 'local/rating', 'named-mod': 'local/triage' }] };
    if (name === 'api.scores') return { ok: [
      { subject: 'A', score: 0.75, 'override-value': 2000, place: 2, value: 3, factor: null, cost: null, parts: [], missing: [], splits: [], divergences: [], quadrant: 'schedule' },
      { subject: 'B', score: 4, 'override-value': null, place: 1, value: 4, factor: null, cost: null, parts: [], missing: [], splits: [], divergences: [], quadrant: 'do' },
      { subject: 'C', score: null, 'override-value': null, place: null, value: 3, factor: null, cost: null, parts: [], missing: ['cost'], splits: [], divergences: [], quadrant: null },
      { subject: 'D', score: null, 'override-value': null, place: null, value: 3, factor: null, cost: null, parts: [], missing: ['cost'], splits: [], divergences: [], quadrant: null },
    ] };
    if (name === 'api.worklist') return { ok: [] };
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('4 entries · 7 ratings')); // F-PAG-1: the page lists entry and rating counts
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('4 entries'))?.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Matrix and scores'));
  const rows = root.querySelectorAll('tbody tr');
  expect(rows[0]?.textContent).toContain('B'); // the score order places B first
  expect(rows[1]?.textContent).toContain('2.00'); // F-SCO-5: the override is shown
  expect(rows[1]?.textContent).toContain('0.75'); // F-SCO-5: the computed score stays visible
  expect(rows[2]?.textContent).toMatch(/missing: cost/); // F-SCO-4: the missing side is named
  expect(rows[2]?.textContent).toContain('C');
  expect(rows[3]?.textContent).toContain('D');
  expect(rows[1]?.querySelectorAll('[data-voice]').length).toBe(3);
  (rows[1]?.querySelector('.cell button') as HTMLButtonElement)?.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Lower camp:'));
  expect(root.textContent).toContain('You, through local/triage'); // F-AGT-6: the C1 attribution names the mod for a self statement
  expect(root.textContent).toContain('local/triage, agent'); // F-AGT-6: the agent statement names its mod
  expect(rows[1]?.querySelector('.dot[title*="local/triage"]')).not.toBeNull(); // F-AGT-6: cell dots also name the mod
  expect(root.textContent).toContain('Upper camp:'); // F-PAG-6: the split opens to both camps
  const [lower, upper] = Array.from(root.querySelectorAll('.camps p')).map(p => p.textContent ?? '');
  expect(lower).toContain('You, through local/triage'); expect(lower).toContain('local/triage, agent'); expect(lower).not.toContain('author2'); // F-PAG-6 F-AGT-6: the lower camp names the attributed mod
  expect(upper).toContain('author2 (agent:x2)'); expect(upper).not.toContain('author1');
  expect(root.querySelector('svg[aria-label="Eisenhower quadrant plot"]')?.textContent).toMatch(/do.*schedule.*delegate.*drop|schedule.*do.*drop.*delegate/); // F-PAG-8: the quadrants are labelled
});

test('r2_key_and_button_rate_the_visible_cell_once', async () => {
  const calls: { name: string; args: any }[] = [];
  const frame = { title: 'What next', purpose: '', 'open-entries': true, preset: 'eisenhower', archived: false, muted: [] };
  window.watane = { on: () => undefined, call: async (name, args: any) => {
    calls.push({ name, args });
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: 1, ratings: 0, splits: 0 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame,
      dimensions: ['d1','d2','d3'].map(id => ({ id, name: id, description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false })),
      entries: [{ id: 'e', subject: 'item', title: 'Idea', body: '', link: null, origin: 'page' }], roles: [] } };
    if (name === 'api.cells' || name === 'api.scores') return { ok: [] };
    if (name === 'api.worklist') return { ok: args.taker === null
      ? [{ subject: 'item', dimension: 'd3', need: 'split', reason: '', priority: 700 }]
      : ['d1','d2','d3'].map(dimension => ({ subject: 'item', dimension, need: 'rate', reason: '', priority: 1000 })) };
    if (name === 'api.rate-as') return { ok: 'draft' };
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))?.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Your next ratings'));
  (Array.from(root.querySelectorAll('aside button')).find(button => button.textContent?.includes('d3')) as HTMLButtonElement)?.click();
  await vi.waitFor(() => expect(root.querySelector('[role="status"]')?.textContent).toContain('d3'));
  const assessment = Array.from(root.querySelectorAll('[role="status"] label')).find(label => label.textContent?.includes('Assessment'))?.querySelector('input') as HTMLInputElement;
  expect(assessment).toBeTruthy();
  assessment.click();
  assessment.dispatchEvent(new KeyboardEvent('keydown', { key: '4', bubbles: true }));
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.rate-as').length).toBe(1)); // F-RAT-1: the key commits one rating
  expect(calls.filter(call => call.name === 'api.rate-as').map(call => call.args.dimension)).toEqual(['d3']);
  expect(calls.find(call => call.name === 'api.rate-as')?.args).toMatchObject({ voice: 'self', basis: 'assessment' }); // F-AGT-6: a page key states for the person now
  expect(calls.find(call => call.name === 'api.rate-as')?.args.basis).toBe('assessment'); // F-RAT-5: a person may choose assessment
  const next = root.querySelector('[role="status"]')?.textContent;
  (Array.from(root.querySelectorAll('[role="status"] button')).find(button => button.textContent === '5') as HTMLButtonElement)?.click();
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.rate-as').length).toBe(2));
  expect(calls.filter(call => call.name === 'api.rate-as').map(call => call.args.dimension)).toEqual(['d3', next?.match(/d[123]/)?.[0]]);
  // Second looks show only once scores show.
  (Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Show scores') as HTMLButtonElement).click();
  (Array.from(root.querySelectorAll('aside button')).filter(button => button.textContent?.includes('d3')).pop() as HTMLButtonElement).click();
  window.dispatchEvent(new KeyboardEvent('keydown', { key: '6' }));
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.rate-as').length).toBe(3));
  expect(calls.filter(call => call.name === 'api.rate-as').at(-1)?.args.dimension).toBe('d3');
  (Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'All scales') as HTMLButtonElement).click();
  window.dispatchEvent(new KeyboardEvent('keydown', { key: '7' }));
  expect(calls.filter(call => call.name === 'api.rate-as').length).toBe(3);
  expect(root.querySelector('[role="status"]')).toBeNull();
});

test('r2_all_role_jobs_keep_page_calls_below_host_limit', async () => {
  const frame = { title: 'What next', purpose: '', 'open-entries': true, preset: 'eisenhower', archived: false, muted: [] };
  const entries = Array.from({ length: 12 }, (_, i) => ({ id: `e${i}`, subject: `item${i}`, title: `Idea ${i}`, body: '', link: null, origin: 'page' }));
  const roles = ['r1','r2','judge'].map(name => ({ name, profile: name, dimension: 'd', judge: name === 'judge' }));
  let inFlight = 0, highWater = 0, starts = 0;
  window.watane = { on: () => undefined, call: async name => {
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: 12, ratings: 0, splits: 0 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, entries, roles, dimensions: [{ id: 'd', name: 'd', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }] } };
    if (name === 'api.cells' || name === 'api.scores' || name === 'api.worklist') return { ok: [] };
    if (name === 'api.role-turn') {
      starts += 1; inFlight += 1; highWater = Math.max(highWater, inFlight);
      if (inFlight > 32) { inFlight -= 1; return { err: 'too many page calls' }; }
      await new Promise(resolve => setTimeout(resolve, 2));
      inFlight -= 1; return { ok: 'a:role-rating' };
    }
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('12 entries'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('12 entries'))?.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Run all role ratings'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('Run all role ratings'))?.click();
  await vi.waitFor(() => expect(starts).toBe(36)); // F-PAG-2: one awaited turn per role and entry.
  await vi.waitFor(() => expect(inFlight).toBe(0));
  expect(highWater).toBeLessThanOrEqual(8);
  expect(root.querySelector('[role="alert"]')).toBeNull();
});

test('s498_role_turns_refresh_scores_after_the_last_turn', async () => {
  const frame = { title: 'What next', purpose: '', 'open-entries': true, preset: 'eisenhower', archived: false, muted: [] };
  const entries = [{ id: 'e', subject: 'item', title: 'Idea', body: '', link: null, origin: 'page' }];
  const roles = [{ name: 'rater', profile: 'p', dimension: 'd', judge: false }];
  const log: string[] = [];
  const sent: unknown[] = [];
  window.watane = { on: () => undefined, call: async (name, args) => {
    log.push(name);
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: 1, ratings: 0, splits: 0 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, entries, roles, dimensions: [{ id: 'd', name: 'd', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }] } };
    if (name === 'api.cells' || name === 'api.scores' || name === 'api.worklist') return { ok: [] };
    if (name === 'api.role-turn') { sent.push(args); return { ok: 'a:role-rating' }; }
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes('1 entry'))?.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Run all role ratings'));
  Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes('Run all role ratings'))?.click();
  await vi.waitFor(() => expect(log).toContain('api.role-turn'));
  await vi.waitFor(() => expect(log.slice(log.lastIndexOf('api.role-turn'))).toContain('api.scores')); // F-PAG-2: refresh after the awaited role result.
  expect(sent).toEqual([{ scale: 's', name: 'rater', subject: 'item', dimension: 'd' }]); // F-PAG-2: bulk jobs send the selected cell.
});

test.each([
  ['refused', 'Role turn refused. Check creator access, the role, entry and dimension, and approval on the attitudes page.'],
  ['unavailable', 'Role turn unavailable. The agent service is unavailable; try again later.'],
  ['failed', 'Role turn failed. It could not finish; try again.'],
  ['claim-held', 'Role turn claim held. Another turn is rating this entry; try again after it finishes.'],
  ['session-limit', 'Role turn session limit reached. Try again after another agent session finishes.'],
])('ac1_s537_f_pag_3_per_entry_%s_turn_names_reason_and_next_step', async (code, message) => {
  const frame = { title: 'What next', purpose: '', 'open-entries': true, preset: 'eisenhower', archived: false, muted: [] };
  const log: string[] = [];
  let sent: unknown;
  let release: ((value: { err: string }) => void) | undefined;
  window.watane = { on: () => undefined, call: async (name, args) => {
    log.push(name);
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: 1, ratings: 0, splits: 0 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame,
      entries: [{ id: 'e', subject: 'item', title: 'Idea', body: '', link: null, origin: 'page' }],
      roles: [{ name: 'rater-one', profile: 'p', dimension: 'd', judge: false }],
      dimensions: [{ id: 'd', name: 'importance', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }] } };
    if (name === 'api.worklist') return { ok: [{ subject: 'item', dimension: 'd', need: 'rate', reason: '', priority: 1 }] };
    if (name === 'api.cells' || name === 'api.scores') return { ok: [] };
    if (name === 'api.role-turn') { sent = args; return new Promise(resolve => { release = resolve; }); }
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes('1 entry'))?.click();
  const turn = () => Array.from(root.querySelectorAll('button')).find(b => b.textContent === 'Run rater-one role turn') as HTMLButtonElement;
  await vi.waitFor(() => expect(turn()).toBeTruthy());
  turn().click();
  await vi.waitFor(() => expect(release).toBeTruthy());
  expect(sent).toEqual({ scale: 's', name: 'rater-one', subject: 'item', dimension: 'd' }); // F-PAG-2
  const at = log.lastIndexOf('api.role-turn');
  await new Promise(resolve => setTimeout(resolve, 50));
  expect(log.slice(at)).not.toContain('api.scores');
  expect(turn().disabled).toBe(true);
  release?.({ err: code });
  await vi.waitFor(() => expect(root.querySelector('[role="alert"]')?.textContent).toContain(message)); // F-PAG-3; #109 P1.1 pins the full failed sentence.
  // S593 AC5: including C5's session-limit, a refused turn keeps the previous score state.
  expect(log.slice(at + 1)).not.toContain('api.scores'); // F-API-1: no score refresh on a failed turn.
});

test('s498_per_entry_role_turn_refreshes_scores', async () => {
  const frame = { title: 'What next', purpose: '', 'open-entries': true, preset: 'eisenhower', archived: false, muted: [] };
  const entries = [{ id: 'e', subject: 'item', title: 'Idea', body: '', link: null, origin: 'page' }];
  const roles = [{ name: 'rater-one', profile: 'p', dimension: 'd', judge: false }];
  const log: string[] = [];
  window.watane = { on: () => undefined, call: async name => {
    log.push(name);
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: 1, ratings: 0, splits: 0 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, entries, roles, dimensions: [{ id: 'd', name: 'importance', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }] } };
    if (name === 'api.worklist') return { ok: [{ subject: 'item', dimension: 'd', need: 'rate', reason: '', priority: 1 }] };
    if (name === 'api.cells' || name === 'api.scores') return { ok: [] };
    if (name === 'api.role-turn') return { ok: 'a:role-rating' };
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes('1 entry'))?.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Run rater-one role turn'));
  Array.from(root.querySelectorAll('button')).find(b => b.textContent === 'Run rater-one role turn')?.click();
  await vi.waitFor(() => expect(log).toContain('api.role-turn'));
  await vi.waitFor(() => expect(log.slice(log.lastIndexOf('api.role-turn'))).toContain('api.scores')); // F-PAG-2: per-entry action refreshes.
});

test.each([
  ['refused', 'Role turn refused. Check creator access, the role, entry and dimension, and approval on the attitudes page.'],
  ['unavailable', 'Role turn unavailable. The agent service is unavailable; try again later.'],
  ['failed', 'Role turn failed. It could not finish; try again.'],
  ['claim-held', 'Role turn claim held. Another turn is rating this entry; try again after it finishes.'],
  ['session-limit', 'Role turn session limit reached. Try again after another agent session finishes.'],
])('ac1_s550_f_pag_3_bulk_%s_turn_refresh_keeps_busy_and_named_error', async (code, phrase) => {
  const frame = { title: 'What next', purpose: '', 'open-entries': true, preset: 'eisenhower', archived: false, muted: [] };
  let emit: (event: { type: string; function?: string; args?: { scale?: string } }) => void = () => undefined;
  let release: ((value: { err: string }) => void) | undefined;
  window.watane = { on: handler => { emit = handler; }, call: async name => {
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: 1, ratings: 0, splits: 0 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame,
      entries: [{ id: 'e', subject: 'item', title: 'Idea', body: '', link: null, origin: 'page' }],
      dimensions: [{ id: 'd', name: 'importance', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }],
      roles: [{ name: 'rater', profile: 'p', dimension: 'd', judge: false }] } };
    if (name === 'api.cells' || name === 'api.scores' || name === 'api.worklist') return { ok: [] };
    if (name === 'api.role-turn') return new Promise(resolve => { release = resolve; });
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))?.click();
  const start = () => Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Run all role ratings') as HTMLButtonElement;
  await vi.waitFor(() => expect(start()).toBeTruthy());
  start().click();
  await vi.waitFor(() => expect(release).toBeTruthy());
  emit({ type: 'event', function: 'scores-changed', args: { scale: 's' } });
  await new Promise(resolve => setTimeout(resolve, 180));
  expect(start().disabled).toBe(true);
  release?.({ err: code });
  await vi.waitFor(() => expect(root.querySelector('[role="alert"]')?.textContent).toContain(phrase));
  // F-PAG-2 F-PAG-3: every bulk failure gives the same exact next step as a per-entry turn.
  expect(root.querySelector('[role="alert"]')?.textContent).toContain('1 role turn did not finish');
  emit({ type: 'event', function: 'scores-changed', args: { scale: 's' } });
  await new Promise(resolve => setTimeout(resolve, 180));
  expect(root.querySelector('[role="alert"]')?.textContent).toContain(phrase);
});

test('r5_second_looks_stay_hidden_until_scores_open', async () => {
  const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: 'eisenhower', archived: false, muted: [] };
  window.watane = { on: () => undefined, call: async (name, args: any) => {
    if (name === 'api.attributions') return { ok: [] };
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: 1, ratings: 1, splits: 1 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame,
      dimensions: [{ id: 'd', name: 'importance', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }],
      entries: [{ id: 'e', subject: 'item', title: 'Idea', body: '', link: null, origin: 'page' }], roles: [] } };
    if (name === 'api.cells') return { ok: [{ subject: 'item', dimension: 'd', count: 1, mean: 9, spread: 0, split: true, divergence: true,
      ratings: [{ id: 'r', author: 'agent', voice: 'agent:rater', basis: 'opinion', state: 'stated', value: 9000, source: 'test', seq: 1 }] }] };
    if (name === 'api.scores') return { ok: [] };
    if (name === 'api.inspect') return { ok: [{ id: 'r', author: 'agent', voice: 'agent:rater', basis: 'opinion', state: 'stated', value: 9000, source: 'test', seq: 1 }] };
    if (name === 'api.worklist') return { ok: [args.taker === 'self'
      ? { subject: 'item', dimension: 'd', need: 'rate', reason: '', priority: 1000 }
      : { subject: 'item', dimension: 'd', need: 'split', reason: 'Spread 4.95', priority: 700 }] };
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))?.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Matrix and scores'));
  expect(root.querySelector('table')?.textContent).not.toContain('9.00'); // F-RAT-3: another author's number stays hidden
  expect(root.querySelector('table')?.textContent).not.toContain('Split');
  // Another author's rating leaves no trace while hidden: the cell reads as unrated, no second look.
  expect(root.querySelector('.cell button')?.textContent).toBe('— · 0 ratings');
  expect(root.querySelector('aside')?.textContent).not.toContain('split');
  expect(root.querySelector('aside')?.textContent).not.toContain('Spread 4.95');
  expect(root.querySelector('table')?.querySelectorAll('[data-voice]').length).toBe(0);
  (root.querySelector('.cell button') as HTMLButtonElement).click();
  await vi.waitFor(() => expect(root.textContent).toContain('Ratings behind'));
  expect(root.textContent).not.toContain('stated · 9');
  expect(root.textContent).not.toContain('Lower camp');
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Show scores')?.click();
  expect(root.querySelector('table')?.textContent).toContain('9.00');
  expect(root.querySelector('aside')?.textContent).toContain('Spread 4.95');
});

test('r4_reveal_and_prompt_follow_the_opened_scale', async () => {
  const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: 'eisenhower', archived: false, muted: [] };
  window.watane = { on: () => undefined, call: async (name, args: any) => {
    if (name === 'api.attributions') return { ok: [] };
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: ['A', 'B'].map(id => ({ id, frame: { ...frame, title: 'Scale ' + id }, entries: 1, ratings: 1, splits: 1 })) };
    if (name === 'api.get') return { ok: { id: args.scale, space: 'default', creator: 'page', frame, roles: [],
      dimensions: [{ id: 'd', name: 'importance', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }],
      entries: [{ id: 'e', subject: 'item' + args.scale, title: args.scale === 'A' ? 'Alpha' : 'Beta', body: '', link: null, origin: 'page' }] } };
    if (name === 'api.cells') return { ok: [{ subject: 'item' + args.scale, dimension: 'd', count: 1, mean: 4.5, spread: 0, split: true, divergence: false,
      ratings: [{ id: 'r', author: 'agent', voice: 'agent:rater', basis: 'opinion', state: 'stated', value: 8000, source: 'test', seq: 1 }] }] };
    if (name === 'api.scores') return { ok: [] };
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? [{ subject: 'item' + args.scale, dimension: 'd', need: 'rate', reason: '', priority: 1000 }] : [] };
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  const button = (text: string) => Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes(text)) as HTMLButtonElement | undefined;
  await vi.waitFor(() => expect(button('Scale A ·')).toBeTruthy());
  button('Scale A ·')?.click();
  await vi.waitFor(() => expect(root.querySelector('[role="status"]')?.textContent).toContain('Rate Alpha'));
  button('Show scores')?.click();
  expect(root.querySelector('table')?.textContent).toContain('4.50');
  button('All scales')?.click();
  await vi.waitFor(() => expect(button('Scale B ·')).toBeTruthy());
  button('Scale B ·')?.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Beta'));
  expect(root.querySelector('table')?.textContent).not.toContain('4.50');
  expect(root.querySelector('[role="status"]')?.textContent).toContain('Rate Beta');
});

test('regress_S248_hidden_inspect_shows_own_pending_draft', async () => {
  let includeOwnDraft = true;
  const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: 'eisenhower', archived: false, muted: [] };
  const agent = { id: 'a:28', author: 'self', voice: 'agent:local/rating/rater-one/mock-rater-a', basis: 'opinion', state: 'stated', value: 8000, source: 'session:mock-1', seq: 28 };
  const decline = { id: 'a:29', author: 'self', voice: 'agent:local/rating/rater-two/mock-rater-b', basis: 'opinion', state: 'stated', value: null, source: 'session:mock-2', seq: 29 };
  const own = { id: 'a:50', author: 'self', voice: 'agent:local/rating', basis: 'opinion', state: 'draft', value: 5000, source: 'rating page', seq: 50 };
  window.watane = { on: () => undefined, call: async name => {
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: 2, ratings: 1, splits: 0 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, roles: [],
      dimensions: [{ id: 'd', name: 'urgency', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }],
      entries: [{ id: 'e', subject: 'item', title: 'Bravo one', body: '', link: null, origin: 'page' },
                { id: 'f', subject: 'item2', title: 'Bravo two', body: '', link: null, origin: 'page' }] } };
    if (name === 'api.cells') return { ok: [{ subject: 'item', dimension: 'd', count: 1, mean: 8, spread: 0, split: false, divergence: false, ratings: [agent] }] };
    if (name === 'api.scores') return { ok: [] };
    if (name === 'api.inspect') return { ok: includeOwnDraft ? [agent, decline, own] : [agent] };
    if (name === 'api.worklist') return { ok: [{ subject: 'item2', dimension: 'd', need: 'rate', reason: '', priority: 1000 }] };
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('2 entries'));
  Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes('2 entries'))?.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Matrix and scores'));
  (root.querySelector('.cell button') as HTMLButtonElement).click();
  await vi.waitFor(() => expect(root.textContent).toContain('Ratings behind'));
  expect(root.textContent).not.toContain('stated · 8');
  expect(root.textContent).toContain('Your draft, pending confirmation');
  expect(root.textContent).toContain('draft · 5');
  (Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Show scores') as HTMLButtonElement).click();
  const records = Array.from(root.querySelectorAll('section.panel article')).map(article => article.textContent ?? '');
  expect(records).toEqual(expect.arrayContaining([
    expect.stringContaining('selfAgent voice · agent:local/rating/rater-one/mock-rater-aopinion · stated · 8session:mock-1'),
    expect.stringContaining('selfAgent voice · agent:local/rating/rater-two/mock-rater-bopinion · stated · declinedsession:mock-2'),
    expect.stringContaining('Your draft, pending confirmationselfAgent voice · agent:local/ratingopinion · draft · 5rating page'),
  ])); // F-PAG-4: current stated and pending draft show author, voice, basis, state and provenance (S342: facts on their own line)
  (Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Hide scores') as HTMLButtonElement).click();
  includeOwnDraft = false;
  (root.querySelector('.cell button') as HTMLButtonElement).click();
  await vi.waitFor(() => expect(root.textContent).toContain('Other ratings are hidden until you rate every entry or show scores.'));
  expect(root.textContent).not.toContain('stated · 8');
});
