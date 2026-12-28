/** S642 r3: Escape in a page field must leave focus there while an inspection is open (design/TECHNICAL.md section 6). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; history.replaceState(null, '', '/'); });
function mount() {
  const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
  const rates: unknown[] = [];
  window.watane = { on: () => undefined, call: (async (name: string, args: any) => {
    if (name === 'api.page-scales') return { ok: [{ id: 's', frame, entries: 1, 'own-rated': 0, ratings: null, splits: null }] };
    if (name === 'api.run-demo') return { err: 'not_demo' };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions: [{ id: 'd', name: 'Impact', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }], entries: [{ id: 'e', subject: 'item', title: 'Crossing', body: '', link: null, origin: 'page' }], roles: [] } };
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? [{ subject: 'item', dimension: 'd', need: 'rate', reason: '', priority: 1 }] : [] };
    if (name === 'api.inspect' || name === 'api.cells' || name === 'api.scores' || name === 'api.attributions' || name === 'api.agent-judges') return { ok: [] };
    if (name === 'api.rate-as') { rates.push(args); return { ok: 'mine' }; }
    return { err: 'unexpected call' };
  }) as Window['watane']['call'] };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  return { root, rates: () => rates };
}
const openScale = async (root: HTMLElement) => {
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.cell button')).not.toBeNull());
};
const type = (input: HTMLInputElement, value: string) => { input.value = value; input.dispatchEvent(new Event('input', { bubbles: true })); };

test('regress_S642_r3_escape_in_a_field_with_an_inspection_open_keeps_focus_and_a_digit_does_not_rate', async () => {
  const { root, rates } = mount();
  await openScale(root);
  (root.querySelector('.cell button') as HTMLButtonElement).click();
  await vi.waitFor(() => expect(root.querySelector('.inspection')).not.toBeNull());
  const title = Array.from(root.querySelectorAll('label')).find(row => row.textContent?.trim().startsWith('Title'))!.querySelector('input') as HTMLInputElement;
  title.focus(); type(title, 'Ab');
  title.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await new Promise(resolve => setTimeout(resolve, 50));
  expect(document.activeElement).toBe(title);
  (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: '8', bubbles: true }));
  await new Promise(resolve => setTimeout(resolve, 50));
  expect(rates()).toHaveLength(0);
});

test('regress_S642_r4_escape_on_the_page_body_closes_the_inspection', async () => {
  const { root } = mount();
  await openScale(root);
  (root.querySelector('.cell button') as HTMLButtonElement).click();
  await vi.waitFor(() => expect(root.querySelector('.inspection')).not.toBeNull());
  (document.activeElement as HTMLElement).blur();
  expect(document.activeElement).toBe(document.body);
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await vi.waitFor(() => expect(root.querySelector('.inspection')).toBeNull());
});

test('s645_f_pag_9_escape_on_a_matrix_cell_closes_its_inspection', async () => {
  const { root } = mount();
  await openScale(root);
  const cell = root.querySelector('.cell button') as HTMLButtonElement;
  cell.click();
  await vi.waitFor(() => expect(root.querySelector('.inspection')).not.toBeNull());
  cell.focus();
  cell.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await vi.waitFor(() => expect(root.querySelector('.inspection')).toBeNull());
  expect(document.activeElement).toBe(cell);
});

test('regress_S642_r4_back_from_the_rating_slider_moves_focus_to_the_list_heading', async () => {
  const { root } = mount();
  await openScale(root);
  await vi.waitFor(() => expect(root.querySelector('.rate-panel input[type="range"]')).not.toBeNull());
  const slider = root.querySelector('.rate-panel input[type="range"]') as HTMLInputElement;
  slider.focus();
  history.replaceState(null, '', '/?space=default');
  window.dispatchEvent(new PopStateEvent('popstate'));
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).toBeNull());
  await new Promise(resolve => setTimeout(resolve, 50));
  expect(document.activeElement?.tagName).toBe('H2');
});
