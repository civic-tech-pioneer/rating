/** S642 page wording at the hidden-score boundary and on an empty scale (design/TECHNICAL.md section 6). */
// @vitest-environment jsdom
import { expect, test } from 'vitest';
import { memberState } from './App';
import { progressText } from './progress';

test('s642_F-SHA-4_hidden_members_do_not_disclose_a_share_or_silence', () => {
  const member = { key: 'other', convener: false, 'this-home': false, state: 'missing', seq: null, seen: null, reason: null } as Parameters<typeof memberState>[0];
  expect(memberState(member, false)).toBe('');
  expect(memberState({ ...member, state: 'shared', seq: 2, seen: Date.now() }, false)).toBe('');
  expect(memberState({ ...member, state: 'silent', reason: 'three days' }, false)).toBe('');
  expect(memberState({ ...member, state: 'excluded' }, false)).toBe('excluded');
});

test('s642_F-PAG-1_empty_scale_has_plain_progress_wording', () => {
  expect(progressText({ rated: 0, total: 0 })).toBe('0 entries yet');
});
