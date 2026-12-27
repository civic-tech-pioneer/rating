/** Adversary S633 r2: a failed read after a take-back or new entry keeps scores shown (design/TECHNICAL.md section 8, F-RAT-3). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; history.replaceState(null, '', '/'); });
const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] as string[] };
const dimension = { id: 'd', name: 'Impact', description: '', low: 'lo', high: 'hi', direction: 'value', weight: 1000, dropped: false };

function mount(titles: string[], mine: Map<string, number>) {
  const entries = titles.map(title => ({ id: `e-${title}`, subject: title, title, body: '', link: null, origin: 'page' }));
  const failOnce = new Set<string>();
  const agent = (subject: string) => ({ id: `ag-${subject}`, author: 'agent', voice: 'agent:local/rating', basis: 'opinion', state: 'stated', value: 9000, source: 'x', seq: 2 });
  const own = (subject: string) => ({ id: `me-${subject}`, author: 'self', voice: 'self', basis: 'opinion', state: 'stated', value: mine.get(subject)!, source: 'rating page', seq: 1 });
  const records = (subject: string) => [...(mine.has(subject) ? [own(subject)] : []), agent(subject)];
  window.watane = { on: () => undefined, call: async (name: string, args: any) => {
    if (failOnce.delete(name)) return { err: 'state_unavailable' };
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: entries.length, ratings: 0, splits: 0 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions: [dimension], entries, roles: [] } };
    if (name === 'api.cells') return { ok: entries.map(e => { const rs = records(e.subject); return { subject: e.subject, dimension: 'd', count: rs.length, mean: rs.reduce((a, r) => a + r.value, 0) / rs.length / 1000, spread: 0, split: false, divergence: false, ratings: rs, lens: args.lens, 'decided-by': null }; }) };
    if (name === 'api.scores') return { ok: entries.map((e, i) => ({ subject: e.subject, score: 9, 'override-value': null, place: i + 1, value: 9, factor: 1, cost: 1, parts: [], missing: [], splits: [], divergences: [], quadrant: null, lens: args.lens })) };
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? entries.filter(e => !mine.has(e.subject)).map(e => ({ subject: e.subject, dimension: 'd', need: 'rate', reason: 'unrated', priority: 1, lens: args.lens, 'decided-by': null })) : [] };
    if (name === 'api.inspect') return { ok: records(args.subject) };
    if (name === 'api.retract') { mine.delete(args.subject); return { ok: null }; }
    if (name === 'api.create') { entries.push({ id: `e-${args.title}`, subject: args.title, title: args.title, body: '', link: null, origin: 'page' }); return { ok: args.title }; }
    if (name === 'api.attributions' || name === 'api.agent-judges') return { ok: [] };
    return { err: 'not_found' };
  } } as any;
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  return { root, failOnce };
}
const button = (root: HTMLElement, text: string) => Array.from(root.querySelectorAll('button')).find(item => item.textContent?.includes(text));
const agentRows = (root: HTMLElement) => Array.from(root.querySelectorAll('.inspect-row')).filter(row => row.textContent?.includes('agent'));
async function openFinished(root: HTMLElement, label: string) {
  await vi.waitFor(() => expect(button(root, label)).toBeDefined());
  button(root, label)!.click();
  await vi.waitFor(() => expect(root.querySelector('.score')).not.toBeNull());
}

test('adv_S633_retract_then_failed_read_keeps_scores_shown', async () => {
  const { root, failOnce } = mount(['Crossing'], new Map([['Crossing', 3000]]));
  await openFinished(root, '1 entry');
  root.querySelector<HTMLButtonElement>('tr[data-subject="Crossing"] .cell button')!.click();
  await vi.waitFor(() => expect(root.querySelector('.retract-own')).not.toBeNull());
  failOnce.add('api.cells');
  root.querySelector<HTMLButtonElement>('.retract-own')!.click();
  await vi.waitFor(() => expect(root.textContent).toContain('could not be read just now'));
  expect(root.querySelector('.hidden-score')).not.toBeNull();
  expect(agentRows(root).length).toBe(0);
});

test('adv_S633_new_entry_after_failed_read_shows_others_ratings', async () => {
  const { root, failOnce } = mount(['Crossing'], new Map([['Crossing', 3000]]));
  await openFinished(root, '1 entry');
  const titleInput = Array.from(root.querySelectorAll('label')).find(l => l.textContent?.startsWith('Title'))!.querySelector('input')!;
  titleInput.value = 'Library'; titleInput.dispatchEvent(new Event('input', { bubbles: true }));
  failOnce.add('api.cells');
  button(root, 'Create entry')!.click();
  await vi.waitFor(() => expect(root.querySelector('tr[data-subject="Library"] .cell button')).not.toBeNull());
  await vi.waitFor(() => expect(root.textContent).toContain('could not be read just now'));
  root.querySelector<HTMLButtonElement>('tr[data-subject="Library"] .cell button')!.click();
  await new Promise(resolve => setTimeout(resolve, 100));
  expect(agentRows(root).length).toBe(0);
  expect(root.querySelector('.hidden-score')).not.toBeNull();
});
