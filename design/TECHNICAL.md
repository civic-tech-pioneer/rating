# Rating: technical

How rating does what `FUNCTIONAL.md` says. Interface names are proposals
until the mod is adopted; section 8 holds the open questions. Store,
drafts, lenses and claims are `../attitudes`' (its `TECHNICAL.md`).

## 1. The model

Rating declares subject types and kinds and computes its aggregates with
`attitudes-agg`. No state of its own (A7); contract tests are fixtures. It
reads only its own kinds (`../attitudes` F-AGG-4).

```
current(rating.*) ─► rating.cells (n, mean, stdev, split per entry × dim, under a lens)
                       ├─► rating.scores (value × factor ÷ cost, override, place)
                       ├─► rating.quadrant, rating.divergence
                       └─► rating.worklist
```

## 2. Subjects and kinds

Keys are the first 128 bits of BLAKE3 in base32 (26 characters).

| Subject type | refs | key |
|---|---|---|
| `rating.scale` | none | H(creator key, nonce); the nonce in the body, so the id names its creator |
| `rating.dimension` | [scale] | random |
| `rating.item` | [scale] | random; title, and a body with the text and, on its last line, the link (F-SCL-7) |
| `rating.entry` | [scale, subject] | H(scale, subject): the same subject is the same entry (F-SCL-6) |
| `rating.cell` | [entry, dimension] | H(entry, dimension), so authors meet on it |

An own entry is a `rating.item` plus its `rating.entry`, written together.
Any other mod can refer to a `rating.item` as a subject.

| Kind | Subject | Value | Counts when |
|---|---|---|---|
| `rating.frame` | scale | title, purpose, entry policy, preset, raters, judges (voice or profile, dims), muted voices, archived | its author is the scale's creator |
| `rating.dim` | dimension | name, description, low, high, direction, weight (milli > 0), dropped | the creator |
| `rating.include` | entry | in or out | the creator, or any author when the policy is open |
| `rating.score` | cell | milli 1000..9000, or `declined` | entry in, dimension live, voice not muted; an agent voice's assessment only when the frame names it judge of that dim |
| `rating.override` | entry | milli in (0, 9000] | the creator |

Every attitude carries its basis (`../attitudes` TECHNICAL section 3). A
person's assessment always counts; the judge rule above keeps an outside
agent from claiming judge weight the creator did not give it. A value from
elsewhere is a `rating.score` with its source in `prov` (F-RAT-7).

## 3. The aggregates

Ported exactly from `../computenet` `demo/alignment` (`Alignment.rankBatch`,
`AlignmentApp.aggregateJson`). The lens (voices, basis, weights, dropped
authors) filters and weighs the counted `rating.score`s before any of them.

- **`rating.cells@1`.** Ratings are integer thousandths, `v` in [1, 9]
  rounded half-up. Per (entry, live dim): `mean = Σx/(1000n)`, sample
  `stdev = sqrt((n·Σx² − (Σx)²)/(n(n−1)))/1000`, 0 when n < 2; sums exact
  in 64 bits. `split` when n ≥ 2 and stdev ≥ 2.0: {3, 7} splits, {5, 7}
  not. A lens weight `w` (milli) makes `mean = Σwx/Σw`; stdev stays over
  the authors with w > 0. With every weight 1000 this is the port.
- **`rating.scores@1`.** `value = Σ_V w·mean / Σ_V w`; `cost` the same over
  C; null when the side has no rated dim. `factor = Π_F ((mean − 1)/8)^(w /
  Σ_F w)`, folded with `pow` in ascending dim id order, never `exp(Σ ln)`;
  it lies in [0, 1]. `score` is null when value is, or when the scale has a
  FACTOR (COST) dim and factor (cost) is null; else value × factor if F ÷
  cost if C (cost ≥ 1). A zero weight sum gives null, never NaN. Per value
  dim, `contribution = w·mean/Σ_V w × (factor or 1)/(cost or 1)`.
- **Place.** By `override or score` descending, then Σn descending, then
  entry id. Then entries without one, by agents-only score when the lens
  hides agents (none = −1), then id: ComputeNet's machine order.
- **`rating.divergence@1`.** Reads cells under the people-only and the
  agents-only lens, each with the reader's basis; a dim whose two means
  differ by ≥ 2.0 diverges.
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
mean or other author in it. A judge's view keeps only its dims. `done`
once the taker rated every cell it may rate.

## 5. Roles and agents

- **`rater`** states `rating.score` in its own agent voice, basis
  `opinion`, for `rate` items. It stands in for a participant's view of
  what matters, which is an opinion, not a finding. Each ask holds the
  scale's title, one entry and the live dims, never another entry or any
  rating: no echo of the room. An absent dim is `declined`.
- **`judge`** states `rating.score` in its own voice, basis `assessment`,
  for `rate` items on the dims the frame gives it, with the same blind ask.
  The creator enables it per scale in the frame (F-AGT-2).
- **Outside agents** call the toolset (section 6). A coding agent rates in
  its own voice, or with `draft` when the person wants the ratings as
  theirs (F-AGT-3); it picks the basis. A judge service states assessments
  in its own voice and counts once the frame names it judge. The voice
  marks the population, and the lens reads it.

## 6. The interface

`rating.wit` (proposal). Served three ways (`../attitudes` TECHNICAL
section 7): to rating's page, to other mods by mod-to-mod calls, and to
agents as the MCP toolset `rating`, within the participant's consent. The
page calls nothing else (F-API-1).

- `scales(space, archived: bool) -> list<scale-row>`: title, entries,
  ratings, split cells.
- `open-scale(space, frame, preset?) -> scale`; `get(scale) -> scale-view`
  (frame, dims, entries with origin).
- `set-frame(scale, frame)`: rename, purpose, entry policy, raters,
  judges, muted voices; `archive(scale, on: bool)`. Creator only.
- `set-dim(scale, dim) -> dim`, creator only.
- `add(scale, list<subject>)`, `create(scale, title, body?, link?) ->
  subject`, `remove(scale, list<subject>)`: unchanged entries write
  nothing; a vanished source keeps its entry until removed.
- `rate(scale, subject, dim, milli | declined, basis, voice | draft,
  prov?)`; `retract(scale, subject, dim, voice)`.
- `override(scale, subject, milli?)`, creator only.
- `scores(scale, lens) -> list<row>`; `cells(scale, lens)`;
  `worklist(scale, lens, taker?)`.
- `inspect(scale, subject, dim?) -> list<attitude>`: every rating behind a
  cell or entry, with author, voice, basis, state, provenance and history.
- event `scores-changed(scale)`.

Drafts are confirmed in the attitudes page, never through this interface
(`../attitudes` F-APP-5).

## 7. What rating needs

| # | From | Need | Today |
|---|---|---|---|
| N1 | attitudes | `current`, `state`, `draft`, basis, lenses, claims | proposed (`attitudes.wit`) |
| N2 | attitudes-agg | the contract and recompute engine | proposed |
| N3 | agent layer | a tool-less session a mod starts for a role | `../agentic-harness` |
| N4 | watane | mod-to-mod calls, and a mod's toolset over MCP at `/mcp/<toolset>` | `spec/TECHNICAL.md`, agent to host |
| N5 | attitudes | the UI kit and demo seed (its TECHNICAL section 6) | proposed |

Proven in ComputeNet: section 3, two populations, a real Eisenhower triage
(`demo/alignment/TRIAGE.md`). New: lens weights and basis, agent voices,
judges, own entries.

## 8. Open questions

- **Q1 Agent weight by default.** Each agent voice weighs as one person, or
  all of a person's agents together as one? Two profiles now outvote her.
- **Q2 Weighted spread.** Should lens weights enter the stdev too?
- **Q3 Reveal.** Port ComputeNet's creator-revealed board, or keep F-RAT-3?
