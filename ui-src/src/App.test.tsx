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
