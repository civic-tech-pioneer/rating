/** S342-1 (#59): each inspection row stacks author, facts and provenance, and rows stand apart (F-PAG-4, F-PAG-5; design/TECHNICAL.md section 6). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';
import page from './styles.css?raw';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; });

const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
const stated = { id: 'a:1', author: 'self', voice: 'self', basis: 'opinion', state: 'stated', value: 3000, source: 'attitudes page', seq: 1 };
const draft = (seq: number, value: number | null) => ({ id: `a:${seq}`, author: 'self', voice: 'agent:local/rating', basis: 'opinion', state: 'draft', value, source: 'rating page', seq });

function mount() {
  window.watane = { on: () => undefined, call: async name => {
    if (name === 'api.attributions') return { ok: [] };
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: 1, ratings: 3, splits: 0 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, roles: [],
      dimensions: [{ id: 'd', name: 'urgency', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }],
      entries: [{ id: 'e', subject: 'item', title: 'Alpha', body: '', link: null, origin: 'page' }] } };
    if (name === 'api.cells') return { ok: [] };
    if (name === 'api.scores') return { ok: [] };
    if (name === 'api.inspect') return { ok: [stated, draft(2, 5000), draft(3, null)] };
    if (name === 'api.worklist') return { ok: [] };
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  return root;
}
const openInspection = async (root: HTMLElement) => {
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes('1 entry'))?.click();
  await vi.waitFor(() => expect(root.querySelector('.cell button')).not.toBeNull());
  (root.querySelector('.cell button') as HTMLButtonElement).click();
  await vi.waitFor(() => expect(root.querySelectorAll('.inspect-row').length).toBe(3));
  return Array.from(root.querySelectorAll('.inspect-row')) as HTMLElement[];
};
/** The row's children that carry text, in order: each is its own line. */
const lines = (row: HTMLElement) => Array.from(row.children).filter(child => child.tagName !== 'BR').map(child => child.className || child.tagName);

test('ac1_an_inspection_row_puts_basis_state_and_value_on_their_own_line_under_the_author', async () => {
  const [row] = await openInspection(mount());
  const facts = row.querySelector('.inspect-facts') as HTMLElement;
  expect(facts.textContent).toBe('opinion · stated · 3'); // F-PAG-4: basis, state and value
  expect(facts.parentElement).toBe(row);
  expect(facts.closest('.kit-voice, .kit-author')).toBeNull();
  const author = row.querySelector('.inspect-author') as HTMLElement;
  expect(author.textContent).toContain('self');
  expect(author.textContent).not.toContain('opinion');
  expect(lines(row)).toEqual(['inspect-author', 'inspect-facts', 'inspect-source']);
  expect(row.querySelector('.inspect-source')?.textContent).toBe('attitudes page'); // F-PAG-4: provenance on its own line
});

test('ac2_the_page_draft_keeps_its_note_above_the_author_and_the_same_lines', async () => {
  const [, first, second] = await openInspection(mount());
  for (const row of [first, second]) {
    expect(lines(row)).toEqual(['inspect-author', 'inspect-facts', 'inspect-source']);
    expect(row.querySelector('.inspect-author')?.textContent?.startsWith('Your draft, pending confirmation')).toBe(true);
  }
  expect(first.querySelector('.inspect-facts')?.textContent).toBe('opinion · draft · 5');
  expect(second.querySelector('.inspect-facts')?.textContent).toBe('opinion · draft · declined'); // F-PAG-4: a current decline
  expect(second.querySelector('.inspect-source')?.textContent).toBe('rating page');
});

test('ac3_consecutive_inspection_rows_stand_apart_in_kit_tokens', () => {
  const css = page.replace(/\/\*[\s\S]*?\*\//g, '');
  const rule = (selector: string) => new RegExp(`(^|[},])\\s*${selector.replace(/[.+]/g, m => `\\${m}`)}\\s*\\{([^}]*)\\}`, 'm').exec(css)?.[2] ?? '';
  expect(rule('.inspect-row + .inspect-row')).toMatch(/margin-top:\s*\.75rem/);
  expect(rule('.inspect-row + .inspect-row')).toMatch(/border-top:\s*1px solid var\(--kit-border\)/); // F-PAG-4: two drafts never run together
  expect(rule('.inspect-facts')).toMatch(/display:\s*block/);
});
