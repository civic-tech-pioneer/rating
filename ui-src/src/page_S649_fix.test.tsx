/** Installed-name timing and action feedback, per design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.(); dispose = undefined;
  document.body.innerHTML = '';
  history.replaceState(null, '', '/');
  Reflect.deleteProperty(window, '__testOwnIdentity');
  vi.unstubAllGlobals();
});

test('s649_fix_p2_1_first_refusal_names_publisher_after_identity_read', async () => {
  history.replaceState(null, '', '/?space=shared:demo');
  let release!: (identity: string) => void;
  Reflect.set(window, '__testOwnIdentity', new Promise<string>(resolve => { release = resolve; }));
  let listed = false;
  window.watane = { on: () => undefined, call: async name => {
    if (name === 'api.page-scales') { listed = true; return { err: 'not_granted' }; }
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(listed).toBe(true));
  await new Promise(resolve => setTimeout(resolve, 20)); // Let the refused list read settle before the name arrives.
  release('publisher/rating');
  await vi.waitFor(() => expect(root.textContent).toContain('find publisher/rating for')); // P2.1: first refusal names the installed mod.
});

test('regress_S649_fix_local_refusal_keeps_instruction_while_name_pending', async () => {
  history.replaceState(null, '', '/?space=default');
  Reflect.set(window, '__testOwnIdentity', new Promise<string>(() => {}));
  window.watane = { on: () => undefined, call: async name => name === 'api.page-scales'
    ? { err: 'not_granted' } : { err: 'unexpected call' } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('Rating may not use “default” yet. On the attitudes page, approve rating’s kinds'));
  expect(Array.from(root.querySelectorAll('a')).some(link => link.textContent === 'Open the attitudes page')).toBe(true);
});

test('regress_S649_fix_shared_refusal_keeps_attitudes_link_while_name_pending', async () => {
  history.replaceState(null, '', '/?space=shared:demo');
  Reflect.set(window, '__testOwnIdentity', new Promise<string>(() => {}));
  let listed = false;
  window.watane = { on: () => undefined, call: async name => {
    if (name === 'api.page-scales') { listed = true; return { err: 'not_granted' }; }
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(listed).toBe(true));
  await vi.waitFor(() => expect(Array.from(root.querySelectorAll('a')).some(link => link.textContent === 'Open the attitudes page')).toBe(true));
});

test('s649_fix_p2_2_failed_identity_read_survives_successful_list_read', async () => {
  Reflect.set(window, '__testOwnIdentity', Promise.reject(new Error('self_identity_unavailable')));
  let releaseList!: () => void;
  const list = new Promise<{ ok: [] }>(resolve => { releaseList = () => resolve({ ok: [] }); });
  window.watane = { on: () => undefined, call: async name => name === 'api.page-scales'
    ? list : { err: 'unexpected call' } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('Rating could not learn its installed name'));
  releaseList();
  await new Promise(resolve => setTimeout(resolve, 20)); // Let the successful list read settle after the identity failure.
  expect(root.textContent).toContain('Rating could not learn its installed name'); // P2.2: list success cannot clear identity failure.
});

test.each(['.mute-agent-judge', '.remove-agent-judge', '.allow-agent-judge'])('s649_fix_p2_1_%s_explains_pending_identity', async selector => {
  history.replaceState(null, '', '/?space=default&scale=s');
  let release!: (identity: string) => void;
  Reflect.set(window, '__testOwnIdentity', new Promise<string>(resolve => { release = resolve; }));
  const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: ['agent:publisher/rating/for:local/triage'] };
  const dimension = { id: 'd', name: 'Impact', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false };
  const calls: string[] = [];
  window.watane = { on: () => undefined, call: async name => {
    calls.push(name);
    if (name === 'api.page-scales') return { ok: [{ id: 's', frame, entries: 1, 'own-rated': 1, ratings: 1, splits: 0 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions: [dimension], entries: [{ id: 'e', subject: 'item', title: 'Item', body: '', link: null, origin: 'page' }], roles: [] } };
    if (name === 'api.agent-judges') return { ok: [{ mod: 'local/triage', dimension: 'd' }] };
    if (name === 'api.cells' || name === 'api.scores' || name === 'api.worklist' || name === 'api.attributions') return { ok: [] };
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.querySelector('.agent-judges')).not.toBeNull());
  const details = root.querySelector<HTMLDetailsElement>('.agent-judges')!;
  details.open = true; details.dispatchEvent(new Event('toggle'));
  await vi.waitFor(() => expect(root.querySelector('.mute-agent-judge')).not.toBeNull());
  const input = root.querySelector<HTMLInputElement>('input[aria-label="Agent mod"]')!;
  input.value = 'local/triage'; input.dispatchEvent(new Event('input', { bubbles: true }));
  expect(root.textContent).not.toContain('Wait for the name, then try again.');
  root.querySelector<HTMLButtonElement>(selector)!.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Wait for the name, then try again.')); // P1.2: each control must explain its own refusal.
  expect(calls).not.toContain('api.set-frame');
  expect(calls).not.toContain('api.configure-agent-judge');
  release('publisher/rating');
  await vi.waitFor(() => expect(root.textContent).not.toContain('Wait for the name, then try again.')); // P1.1: stale pending advice clears.
});

test('s649_fix_r1_failed_name_read_and_judge_action_show_one_alert', async () => {
  history.replaceState(null, '', '/?space=default&scale=s');
  Reflect.set(window, '__testOwnIdentity', Promise.reject(new Error('self_identity_unavailable')));
  const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
  const dimension = { id: 'd', name: 'Impact', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false };
  window.watane = { on: () => undefined, call: async name => {
    if (name === 'api.page-scales') return { ok: [{ id: 's', frame, entries: 1, 'own-rated': 1, ratings: 1, splits: 0 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions: [dimension], entries: [{ id: 'e', subject: 'item', title: 'Item', body: '', link: null, origin: 'page' }], roles: [] } };
    if (name === 'api.agent-judges') return { ok: [{ mod: 'local/triage', dimension: 'd' }] };
    if (name === 'api.cells' || name === 'api.scores' || name === 'api.worklist' || name === 'api.attributions') return { ok: [] };
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.querySelector('.agent-judges')).not.toBeNull());
  const details = root.querySelector<HTMLDetailsElement>('.agent-judges')!;
  details.open = true; details.dispatchEvent(new Event('toggle'));
  await vi.waitFor(() => expect(root.querySelector('.mute-agent-judge')).not.toBeNull());
  await vi.waitFor(() => expect(root.querySelectorAll('[role="alert"].identity-error')).toHaveLength(1));
  root.querySelector<HTMLButtonElement>('.mute-agent-judge')!.click();
  expect(Array.from(root.querySelectorAll('[role="alert"]')).filter(alert => alert.textContent?.includes('could not learn its installed name'))).toHaveLength(1);
});

test('s649_fix_p2_4_cassette_click_shows_wait_for_installed_name', async () => {
  Reflect.set(window, '__testOwnIdentity', new Promise<string>(() => {}));
  vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => ({ role: 'demo-rater-one', answer: [56] }) }));
  const frame = { title: 'Demo', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
  const dimensions = ['importance', 'urgency', 'effort'].map(name => ({ id: name, name, description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }));
  window.watane = { on: () => undefined, call: async name => {
    if (name === 'api.page-scales' || name === 'api.scales') return { ok: [] };
    if (name === 'api.run-demo') return { err: 'live_attitudes_present' };
    if (name === 'api.open-scale') return { ok: 's' };
    if (name === 'api.get') return { ok: { id: 's', space: 'rating-demo', creator: 'page', frame, dimensions,
      entries: [{ id: 'e', subject: 'item', title: 'Better bus stops', body: '', link: null, origin: 'page' }], roles: [] } };
    if (name === 'api.prepare-role-item') return { ok: 'todo' };
    if (name === 'api.create') return { ok: 'item' };
    if (name === 'api.configure-role') return { ok: null };
    if (name === 'api.cells' || name === 'api.scores' || name === 'api.worklist') return { ok: [] };
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  const demo = Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('Rate twelve ideas'))!;
  await vi.waitFor(() => expect(demo.disabled).toBe(false));
  demo.click();
  await vi.waitFor(() => expect(root.querySelector('a[download]')).not.toBeNull());
  root.querySelector<HTMLAnchorElement>('a[download]')!.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Waiting for rating’s installed name to prepare the download')); // P2.4: pending cassette has visible feedback.
});
