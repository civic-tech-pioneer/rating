/** The score board's reading of a row: parts and shares, moves and changes (F-SCO-2, F-PAG-7; design/TECHNICAL.md sections 3 and 6). */
export type Part = { dimension: string; count: number; mean: number | null; spread: number; part: number | null };
export type Dim = { id: string; name: string; direction: 'value' | 'factor' | 'cost'; dropped: boolean };
export type ScoreLike = { subject: string; score: number | null; place: number | null; value: number | null; factor: number | null; cost: number | null; parts: Part[] };
export type RowPart = { id: string; name: string; direction: Dim['direction']; count: number; mean: number | null; spread: number; share: number | null };

/** Per live dimension its count, mean and spread; a VALUE dimension's share is its `contribution` over the score (TECHNICAL 3). */
export function rowParts(row: ScoreLike | undefined, dims: Dim[]): RowPart[] {
  return dims.filter(dim => !dim.dropped).map(dim => {
    const part = row?.parts.find(item => item.dimension === dim.id);
    const score = row?.score ?? null;
    const share = dim.direction === 'value' && score !== null && score > 0 && part?.part != null ? part.part / score : null;
    return { id: dim.id, name: dim.name, direction: dim.direction, count: part?.count ?? 0, mean: part?.mean ?? null, spread: part?.spread ?? 0, share };
  });
}
export const percent = (share: number) => `${Math.round(share * 100)}%`;

/** Entries whose place changed between two reads, with the place they came from. */
export function moves(before: Map<string, number | null>, after: ScoreLike[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const row of after) {
    const was = before.get(row.subject);
    if (was != null && row.place != null && was !== row.place) out.set(row.subject, was);
  }
  return out;
}

/** Keys whose number changed between two reads; a key new in `after` is not a change. */
export function changes(before: Map<string, number | null>, after: Map<string, number | null>): Set<string> {
  const out = new Set<string>();
  for (const [key, value] of after) if (before.has(key) && before.get(key) !== value) out.add(key);
  return out;
}
