/** A member who only joined a shared space: the page says what to approve for rating (F-SHA-1; design/TECHNICAL.md section 6, Shared spaces). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App, { readable } from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; });

const SPACE = 'shared:8iybxo9e.0011';
function mount(space: string) {
  const calls: string[] = [];
  window.watane = { on: () => undefined, call: (async (name: string) => {
    calls.push(name);
    // Rating declared its kinds on this first read; the person has not approved them yet.
    if ((name === 'api.scales' || name === 'api.page-scales')) return { err: 'not_granted' };
    if (name === 'api.members') return { err: 'not_granted' };
    return { err: 'unexpected call' };
  }) as Window['watane']['call'] };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  const input = root.querySelector('.controls input') as HTMLInputElement;
  input.value = space; input.dispatchEvent(new InputEvent('input', { bubbles: true }));
  Array.from(root.querySelectorAll('button')).find(b => b.textContent === 'Show scales')?.click();
  return { root, calls };
}

test('s422_2_ac5_F-SHA-1_joined_member_is_told_what_to_approve_on_the_attitudes_page', async () => {
  const { root } = mount(SPACE);
  await vi.waitFor(() => expect(root.querySelector('[role="alert"]')).not.toBeNull());
  const alert = root.querySelector('[role="alert"]')!;
  // What the person approves: rating's identity, the space, the button, and what the kinds allow.
  expect(alert.textContent).toContain('local/rating');
  expect(alert.textContent).toContain(`“${SPACE}”`);
  expect(alert.textContent).toContain('Approve all requested');
  expect(alert.textContent).toContain('only when you share');
  const link = alert.querySelector('a') as HTMLAnchorElement;
  expect(link.textContent).toBe('Open the attitudes page');
  expect(new URL(link.href).searchParams.get('space')).toBe(SPACE);
});

test('s422_2_ac5_a_local_space_keeps_its_not_granted_sentence', () => {
  expect(readable('not_granted', 'team')).toBe('Rating may not use “team” yet. On the attitudes page, approve rating’s kinds for “team”, then try again.');
});
