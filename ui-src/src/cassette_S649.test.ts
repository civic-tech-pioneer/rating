/** Published demo cassette checks, per design/TECHNICAL.md section 6 (Demo). */
import { expect, test } from 'vitest';
import { bindCassette } from './cassette';

const template = { identity: 'local/rating', subject: { kind: 'local/rating#rating.todo', title: 'Rate Better bus stops' }, answer: [56], mock_answer: [{ text: '[56]' }], foreign: 'local/triage' };

test('s649_ac2_demo_binds_only_owned_fields_and_preserves_answer_bytes', () => {
  const published = bindCassette(template, 'publisher/rating');
  expect(published).toEqual({ ...template, identity: 'publisher/rating', subject: { ...template.subject, kind: 'publisher/rating#rating.todo' } }); // F-PAG-1: the recording keeps its answer bytes while binding owned fields.
  expect(template.identity).toBe('local/rating');
  expect(bindCassette(template, 'local/rating')).toEqual(template);
});

test('s649_ac2_demo_refuses_unexpected_template_fields', () => {
  expect(() => bindCassette({ ...template, subject: { kind: 'local/other#rating.todo' } }, 'publisher/rating')).toThrow('invalid_demo_template');
});
