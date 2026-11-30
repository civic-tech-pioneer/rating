# Rating: technical

How rating does what `FUNCTIONAL.md` says. Interface names are proposals
until the mod is adopted; section 8 holds the open questions. Store,
drafts, lenses and claims are `../attitudes`' (its `TECHNICAL.md`).

## 1. The model

Rating declares subject types and kinds and computes its aggregates with
`attitudes-agg`. No state of its own (A7); contract tests are fixtures.

```
current(rating.*) ─► rating.cells (n, mean, stdev, split per entry × dim, under a lens)
   inputs (F-AGG-4) ─┤
                     ├─► rating.scores (value × factor ÷ cost, override, place)
                     ├─► rating.quadrant, rating.divergence
                     └─► rating.worklist
rating.scores ─► ../ranking (its prior); rating reads nothing of ranking
```

## 2. Subjects and kinds

Keys are the first 128 bits of BLAKE3 in base32 (26 characters).

| Subject type | refs | key |
|---|---|---|
| `rating.scale` | none | H(creator key, nonce); the nonce in the body, so the id names its creator |
| `rating.dimension` | [scale] | random |
| `rating.entry` | [scale, subject] | H(scale, subject): the same subject is the same entry (F-SCL-6) |
| `rating.cell` | [entry, dimension] | H(entry, dimension), so authors meet on it |

| Kind | Subject | Value | Counts when |
|---|---|---|---|
| `rating.frame` | scale | title, purpose, entry policy, preset | its author is the scale's creator |
| `rating.dim` | dimension | name, description, low, high, direction, weight (milli > 0), input?, dropped | the creator |
| `rating.include` | entry | in or out | the creator, or any author when the policy is open |
| `rating.score` | cell | milli 1000..9000, or `declined` | entry in, dimension live and not an input |
| `rating.override` | entry | milli in (0, 9000] | the creator |

An input is `{aggregate: name@version, subject, map}`; the map turns the
aggregate's per-mille output `p` into milli `1000 + 8p` (a credence of
0.5 reads 5). A frame that would close a cycle between aggregates is
refused (`../attitudes` TECHNICAL section 4, the DAG).

## 3. The aggregates

Ported exactly from `../computenet` `demo/alignment` (`Alignment.rankBatch`,
`AlignmentApp.aggregateJson`).

- **`rating.cells@1`.** Ratings are integer thousandths, `v` in [1, 9]
  rounded half-up. Per (entry, live dim): `mean = Σx/(1000n)`, sample
  `stdev = sqrt((n·Σx² − (Σx)²)/(n(n−1)))/1000`, 0 when n < 2; sums exact
  in 64 bits. `split` when n ≥ 2 and stdev ≥ 2.0: {3, 7} splits, {5, 7}
  not. A lens weight `w` (milli) makes `mean = Σwx/Σw`; stdev stays over
  the authors with w > 0. With every weight 1000 this is the port. An input
  dim takes its mapped value as mean, its own count as n, and no split.
- **`rating.scores@1`.** `value = Σ_V w·mean / Σ_V w`; `cost` the same over
  C; null when the side has no rated dim. `factor = Π_F ((mean − 1)/8)^(w /
  Σ_F w)`, folded with `pow` in ascending dim id order, never `exp(Σ ln)`;
  it lies in [0, 1]. `score` is null when value is, or when the scale has a
  FACTOR (COST) dim and factor (cost) is null; else value × factor if F ÷
  cost if C (cost ≥ 1). A zero weight sum gives null, never NaN. Per value
  dim, `contribution = w·mean/Σ_V w × (factor or 1)/(cost or 1)`.
- **Place.** By `override or score` descending, then Σn descending, then
  entry id. Then entries without one, by agents-only score when the lens
  hides agents (none = −1), then id: the old "machine order".
- **`rating.divergence@1`.** Reads cells under the people-only and the
  agents-only lens; a dim whose two means differ by ≥ 2.0 diverges.
- **`rating.quadrant@1`.** Null unless importance and urgency are both
  rated; mean ≥ 5 is high, so 5/5 reads `do`. High/high `do`, high/low
  `schedule`, low/high `delegate`, low/low `drop`.

Fixtures: `AlignmentPipelineTest`'s hand-computed cases, e.g. value 7 ×
factor g = 0.5 ÷ cost 2 = 1.75. Any change of arithmetic is `@2`.

## 4. The worklist

`rating.worklist@1` gives `(cell, need, reason, priority)`: `rate` for a
cell with n < 2 under the lens (priority 1000/(1+n)), `split` (700) and
`divergence` (600), reason naming the dim and spread. A taker's view
(F-WRK-2) keeps their own unrated cells only, entries by own coverage
ascending, ties ordered by H(taker, cell): deterministic, and no score,
mean or other author in it. `done` once the taker rated every live cell.

## 5. Roles

The `rater` role states `rating.score` in its own agent voice for `rate`
items. Each ask holds the scale's title, one entry and the live dims, never
another entry or any rating: no echo of the room. An absent dim is
`declined`. A person's coding agent calls `rate` in its own voice, or with
`draft` when the person wants the ratings as theirs (F-AGT-2). This
resolves the old Q4: the voice marks the population, and the lens reads it.

## 6. The interface

`rating.wit` (proposal):

- `open-scale(space, frame, preset?) -> scale`; `set-dim(scale, dim) -> dim`.
- `add(scale, list<subject>)`, `remove(scale, list<subject>)`: unchanged
  entries write nothing; a vanished source keeps its entry until removed.
- `rate(scale, subject, dim, milli | declined, voice | draft)`.
- `scores(scale, lens) -> list<row>`; `worklist(scale, lens, taker?)`;
  event `scores-changed(scale)`.
- `override(scale, subject, milli?)`, creator only.

Triage and the showcase page use these calls; `../ranking` reads
`rating.scores@1` for its prior.

## 7. What rating needs

| # | From | Need | Today |
|---|---|---|---|
| N1 | attitudes | `current`, `state`, `draft`, lenses, claims | proposed (`attitudes.wit`) |
| N2 | attitudes-agg | the contract and recompute engine | proposed |
| N3 | agent layer | a tool-less session a mod starts for a role | `../agentic-harness` |
| N4 | an input's capability | its aggregate crate, linked | deliberation, stage 4 |

Proven in ComputeNet: section 3, two populations, a real Eisenhower triage
(`demo/alignment/TRIAGE.md`). New: lens weights, inputs, agent voices.

## 8. Open questions

- **Q1 Agent weight by default.** Each agent voice weighs as one person, or
  all of a person's agents together as one? Two profiles now outvote her.
- **Q2 Weighted spread.** Should lens weights enter the stdev too?
- **Q3 Reveal.** Port ComputeNet's creator-revealed board, or keep F-RAT-3?
- **Q4 Input maps.** Only the linear per-mille map, or one per input kind?
- From `alignment`: Q1, Q4, Q5, Q6 resolved (versioned aggregates; voice,
  F-AGT-2; F-AGT-3; entry key). Q2, Q3 moved to `../attitudes` stage 5.
