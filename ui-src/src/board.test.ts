/** Score board readings (design/TECHNICAL.md sections 3 and 6). */
import { expect, test } from 'vitest';
import { changes, moves, rowParts } from './board';

const dims = [
  { id: 'i', name: 'importance', direction: 'value' as const, dropped: false },
  { id: 'u', name: 'urgency', direction: 'value' as const, dropped: false },
  { id: 'e', name: 'effort', direction: 'cost' as const, dropped: false },
  { id: 'x', name: 'gone', direction: 'value' as const, dropped: true },
];
const parts = [
  { dimension: 'i', count: 3, mean: 6, spread: 1, part: 1.5 },
  { dimension: 'u', count: 2, mean: 2, spread: 0.5, part: 0.5 },
  { dimension: 'e', count: 1, mean: 2, spread: 0, part: 2 },
];

test('ac1_value_dims_carry_their_share_cost_dims_none', () => {
  // value 4 = (6 + 2) / 2, cost 2: score 2 = 1.5 + 0.5.
  const out = rowParts({ subject: 's', score: 2, place: 1, value: 4, factor: null, cost: 2, parts }, dims);
  expect(out.map(p => [p.name, p.count, p.mean, p.spread, p.share])).toEqual([
    ['importance', 3, 6, 1, 0.75], ['urgency', 2, 2, 0.5, 0.25], ['effort', 1, 2, 0, null]]); // F-SCO-2: parts show count, mean, spread and VALUE shares
});

test('ac1_a_null_score_shows_no_share', () => {
  const out = rowParts({ subject: 's', score: null, place: null, value: 4, factor: null, cost: null, parts }, dims);
  expect(out.every(p => p.share === null)).toBe(true);
  expect(out[0].mean).toBe(6);
});

test('ac2_moves_name_the_place_an_entry_came_from', () => {
  const before = new Map<string, number | null>([['a', 1], ['b', 3], ['c', null]]);
  const after = [{ subject: 'a', place: 2 }, { subject: 'b', place: 1 }, { subject: 'c', place: 3 }, { subject: 'd', place: 4 }]
    .map(row => ({ ...row, score: 1, value: 1, factor: null, cost: null, parts: [] }));
  expect([...moves(before, after)]).toEqual([['a', 1], ['b', 3]]);
});

test('ac3_changes_skip_first_reads', () => {
  expect([...changes(new Map([['a', 1], ['b', 2]]), new Map([['a', 1], ['b', 3], ['c', 4]]))]).toEqual(['b']);
});
