/** Who sees the entry forms (design/TECHNICAL.md section 6, `add` and `create`). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; });

async function open(openEntries: boolean, creator: string) {
  const frame = { title: 'Policy', purpose: '', 'open-entries': openEntries, preset: null, archived: false, muted: [] };
  window.watane = { on: () => undefined, call: async (name): Promise<any> => {
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 'sc', frame, entries: 0, ratings: 0, splits: 0 }] };
    if (name === 'api.get') return { ok: { id: 'sc', space: 'default', creator, frame, dimensions: [], entries: [], roles: [] } };
    if (['api.cells', 'api.scores', 'api.worklist'].includes(name)) return { ok: [] };
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('0 entries'));
  Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes('0 entries'))?.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Matrix and scores'));
  const buttons = Array.from(root.querySelectorAll('button')).map(b => b.textContent);
  return { root, forms: ['Create entry', 'Add subject', 'Request read access'].filter(name => buttons.includes(name)) };
}

test('ac1_closed_scale_hides_the_forms_from_everyone_but_the_creator', async () => {
  const { root, forms } = await open(false, 'mods/triage');
  expect(forms).toEqual([]); // F-SCL-4: a closed scale hides entry forms from a non-creator
  expect(root.textContent).toContain('Only the creator of this scale adds entries.');
});

test('ac2_open_scale_or_creator_sees_the_forms', async () => {
  expect((await open(true, 'mods/triage')).forms.length).toBe(3); // F-SCL-4: an open scale lets another author add entries
  dispose?.(); document.body.innerHTML = '';
  const creator = await open(false, 'page');
  expect(creator.forms.length).toBe(3);
  expect(creator.root.textContent).not.toContain('Only the creator');
});
