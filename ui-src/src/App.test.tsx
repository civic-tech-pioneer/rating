/** Page interaction checks, owned by design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; });

test('ac1_scale_creation_passes_eisenhower_frame_and_opens_scale', async () => {
  const calls: { name: string; args: unknown }[] = [];
  window.watane = {
    on: () => undefined,
    call: async (name, args) => {
      calls.push({ name, args });
      if (name === 'api.scales') return { ok: [] };
      if (name === 'api.open-scale') return { ok: 'scale:1' };
      if (name === 'api.get') return { ok: { id: 'scale:1', space: 'default', creator: 'page', frame: { title: 'What next', purpose: '', 'open-entries': true, preset: 'eisenhower', archived: false, muted: [] }, dimensions: [], entries: [], roles: [] } };
      if (name === 'api.cells' || name === 'api.scores' || name === 'api.worklist') return { ok: [] };
      return { err: 'unexpected call' };
    },
  };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.querySelector('button')?.textContent).toContain('Show scales'));
  const button = Array.from(root.querySelectorAll('button')).find(item => item.textContent?.includes('Open Eisenhower scale'));
  await vi.waitFor(() => expect(button?.disabled).toBe(false));
  button?.click();
  await vi.waitFor(() => expect(calls.some(item => item.name === 'api.open-scale')).toBe(true));
  await vi.waitFor(() => expect(root.textContent).toContain('Matrix and scores'), { timeout: 2000 });
  expect(calls.find(item => item.name === 'api.open-scale')?.args).toMatchObject({ space: 'default', frame: { preset: 'eisenhower' }, dimensions: [] });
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
      if (name === 'api.scales') return { ok: [{ id: 's', frame, entries: 1, ratings: 0, splits: 0 }] };
      if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame,
        dimensions: dim.map(id => ({ id, name: id, description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false })),
        entries: [{ id: 'e', subject: 'item', title: 'Idea', body: '', link: null, origin: 'page' }], roles: [] } };
      if (name === 'api.cells' || name === 'api.scores') return { ok: [] };
      if (name === 'api.worklist') return { ok: dim.map(dimension => ({ subject: 'item', dimension, need: 'rate', reason: '', priority: 1000 })) };
      if (name === 'api.rate') return new Promise(resolve => releases.push(() => resolve({ ok: 'draft' })));
      return { err: 'unexpected call' };
    },
  };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('1 entries · 0 ratings'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entries'))?.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Matrix and scores'));
  const before = calls.filter(call => call.name === 'api.scores').length;
  emit({ type: 'event', function: 'scores-changed', args: { scale: 's' } });
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.scores').length).toBeGreaterThan(before));
  window.dispatchEvent(new KeyboardEvent('keydown', { key: '3' }));
  window.dispatchEvent(new KeyboardEvent('keydown', { key: '5' }));
  await vi.waitFor(() => expect(releases.length).toBe(1));
  releases.shift()?.();
  await vi.waitFor(() => expect(releases.length).toBe(1));
  releases.shift()?.();
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.rate').length).toBe(2));
  expect(new Set(calls.filter(call => call.name === 'api.rate').map(call => call.args.dimension)).size).toBe(2);
});

test('r1_score_rows_show_place_override_computed_missing_and_quadrants', async () => {
  const frame = { title: 'What next', purpose: '', 'open-entries': true, preset: 'eisenhower', archived: false, muted: [] };
  const entries = ['A', 'B', 'C'].map((title, index) => ({ id: `e${index}`, subject: title, title, body: '', link: null, origin: 'page' }));
  window.watane = { on: () => undefined, call: async name => {
    if (name === 'api.scales') return { ok: [{ id: 's', frame, entries: 3, ratings: 7, splits: 1 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, entries, dimensions: [{ id: 'd', name: 'importance', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }], roles: [] } };
    if (name === 'api.cells') return { ok: [{ subject: 'A', dimension: 'd', count: 3, mean: 5, spread: 2, split: true, divergence: false,
      ratings: [1, 3, 7].map((value, i) => ({ id: `r${i}`, author: `author${i}`, voice: i ? `agent:x${i}` : 'self', basis: 'opinion', state: 'stated', value: value * 1000, source: 'test', seq: i })) }] };
    if (name === 'api.inspect') return { ok: [1, 3, 7].map((value, i) => ({ id: `r${i}`, author: `author${i}`, voice: i ? `agent:x${i}` : 'self', basis: 'opinion', state: 'stated', value: value * 1000, source: 'test', seq: i })) };
    if (name === 'api.scores') return { ok: [
      { subject: 'A', score: 0.75, 'override-value': 2000, place: 2, value: 3, factor: null, cost: null, parts: [], missing: [], splits: [], divergences: [], quadrant: 'schedule' },
      { subject: 'B', score: 4, 'override-value': null, place: 1, value: 4, factor: null, cost: null, parts: [], missing: [], splits: [], divergences: [], quadrant: 'do' },
      { subject: 'C', score: null, 'override-value': null, place: null, value: 3, factor: null, cost: null, parts: [], missing: ['cost'], splits: [], divergences: [], quadrant: null },
    ] };
    if (name === 'api.worklist') return { ok: [] };
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('3 entries · 7 ratings'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('3 entries'))?.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Matrix and scores'));
  const rows = root.querySelectorAll('tbody tr');
  expect(rows[0]?.textContent).toContain('B');
  expect(rows[1]?.textContent).toContain('2.00');
  expect(rows[1]?.textContent).toContain('0.75');
  expect(rows[2]?.textContent).toMatch(/missing: cost/);
  expect(rows[1]?.querySelectorAll('[data-voice]').length).toBe(3);
  (rows[1]?.querySelector('.cell button') as HTMLButtonElement)?.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Lower camp:'));
  expect(root.textContent).toContain('Upper camp:');
  expect(root.querySelector('svg[aria-label="Eisenhower quadrant plot"]')?.textContent).toMatch(/do.*schedule.*delegate.*drop|schedule.*do.*drop.*delegate/);
});
