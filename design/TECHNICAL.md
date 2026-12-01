# Rating: technical

How rating does what `FUNCTIONAL.md` says. Interface names are proposals
until the mod is adopted; section 8 holds the open questions. Store,
drafts and lenses are `../attitudes`' (its `TECHNICAL.md`). Rating's
worklist is read-only in S248; it does not take C1 claims.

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
once the taker rated every cell it may rate. Claim-taking is outside S248.

## 5. Roles and agents

- **`rater`** states `rating.score` in its own agent voice, basis
  `opinion`, for `rate` items. It stands in for a participant's view of
  what matters, which is an opinion, not a finding. Each ask holds the
  scale's title, one entry and the live dims, never another entry or any
  rating: no echo of the room. An absent dim is `declined`.
- **`judge`** states `rating.score` in its own voice, basis `assessment`,
  for `rate` items on the dims the frame gives it, with the same blind ask.
  The creator enables it per scale in the frame (F-AGT-2).
- **Outside agents and mods** call C2 under a grant. Under C1's current
  caller-voice rule, their calls through rating can submit drafts for the
  participant to confirm; C1 will not let rating state as the external
  caller. A requested stated rating returns `caller_requires_draft`. A
  future C1 caller-chain rule (attitudes TECHNICAL 7, Q6) can enable their
  own agent voices without allowing rating to impersonate them.

## 6. The interface

`wit/world.wit` is C2 as built. Watane serves it to rating's page and to
granted mods. The MCP toolset is outside S248. The page calls C2 only;
its links hand the participant to attitudes for approval and confirmation.

- `scales(space, archived: bool) -> list<scale-row>`: title, entries,
  ratings, split cells.
- `open-scale(space, frame, dimensions) -> scale`; the frame carries the
  optional `preset` and the dimension list supplies custom dimensions.
  `get(scale) -> scale-view` includes frame, dimensions, entries and roles.
- `set-frame(scale, frame)` renames and edits purpose, entry policy and muted
  voices; `archive(scale, on: bool)` changes the archived flag. Creator only.
- `set-dim(scale, dim) -> dim`, creator only.
- `add(scale, list<subject>)`, `create(scale, title, body, link?) -> subject`,
  `remove(scale, list<subject>)`; `allow-kind(scale, kind)` asks C1 for a
  participant-approved read grant before an external subject may be added.
  Re-adding a subject reuses its entry and ratings. An unreadable source
  keeps its entry's copied title until removed.
- `rate(scale, subject, dim, milli | declined, basis, draft, source?) -> id`;
  `retract(scale, subject, dim)`. A caller cannot choose a voice. Rating's
  page and outside callers submit drafts for confirmation on attitudes; a
  caller may not use rating's agent voice for a stated rating. The person's
  confirmed retraction also happens on attitudes. C1 does not let rating
  retract another caller's voice.
- `override(scale, subject, milli?)`, creator only.
- `scores(scale, lens) -> list<row>`; `cells(scale, lens)`;
  `worklist(scale, lens, taker?)`.
- `inspect(scale, subject, dim?) -> list<rating-history>`: current stated
  ratings and pending drafts, with author, voice, basis, state, source and
  sequence. Full history awaits attitudes#29.
- `configure-role(scale, name, profile, dimension, judge)` declares the C1
  role and records its dimension in the scale, creator only.
  `prepare-role-item(scale, name, subject, dimension) -> item` writes its
  blind ask; `run-role` starts and `complete-role` collects that C1 role.
  Preparing and running require rating's own page or the scale creator.
- event `scores-changed(scale)`.

Drafts are confirmed in the attitudes page, never through this interface
(`../attitudes` F-APP-5).

### C2 records and role wiring

All calls return `result<_, string>` with stable error codes. This follows
C1's string errors and retains dependency-specific codes (`not_granted`,
`creator_only`, `not_found`, `invalid_rating`, `caller_requires_draft`, etc.)
without flattening them into the five proposed error classes.
Scale, dimension, entry and subject IDs are strings, as in C1. A rating
`milli` is a `u32` in [1000, 9000]; an override accepts [1, 9000]. A frame
contains title, purpose, entry policy, optional preset, archived flag and
muted agent voices. `scale-view.roles` carries each rater or judge's name,
profile, dimension and judge flag because C1 role declarations are separate
from frame facts. A dimension contains name, description, low/high anchors, direction
(VALUE/FACTOR/COST), positive milli weight and dropped flag. A lens selects
people/agents/both and opinions/assessments/both.

`scale-row` has a frame, entry count, rating count and split count. `scale-view`
has frame, dimensions, entries and origins. `score-row` has subject, score,
override, place, value, factor, cost, dimension contributions, missing sides,
splits, divergences and quadrant. `cell-row` has count, mean, sample spread,
split, divergence and authored dots. `work-item` has cell, need, reason and
priority. `inspect` includes current stated ratings and pending drafts,
including current declines.
`scores-changed(scale)` follows an effective change or a C1 `changed()`
re-read of the scale; it includes no private ratings. Rating keeps only an
operational index of known scale IDs in host state so the no-argument C1
callback can re-read their checked C1 records and re-emit its own event.
Scale facts, ratings and aggregates remain in C1.
S248's local deployment uses `local/rating` as its C1 kind owner and role
identity. A published identity needs canonical kinds derived at deployment;
the hard-coded identity is a known deployment limit.

For its own roles, rating uses the C1 role pattern: `declare-role` names an
approved harness profile, worklist, item kind, `rating.score` output kind,
basis (`opinion` rater or `assessment` judge) and `stated` mode. The
participant enables each role per space on the attitudes page. Rating calls
`run-role` and later `complete-role`; attitudes starts C5 and writes the
result in verified `agent:<rating identity>/<role>/<profile>` voice. Rating
does not import C5 sessions or pass a role voice to `state`. One role item
represents one entry and dimension so the answer is one rating. Rating writes
its blind ask into that C1 item's title and body: the scale title, this
entry's title/body/link, the dimension name, description, 1 and 9 anchors,
and instructions for a number 1–9 or decline. It contains no other entry,
rating or score. Attitudes S250 sends this item's stored type, title and
body, plus referenced subject titles, to the role session. Until S250 merges,
role sessions receive only the opaque item ID.

Known C1 limit (attitudes#29): `current` returns only the latest stated
attitude per author/voice/subject/kind and `drafts` returns pending drafts.
`inspect` can show those records, including a current declined value, but
cannot show superseded or retracted ratings or a per-cell history. C1 also
allows only its own page to retract `self`; rating's page links to the
attitudes page for a person's confirmed rating retraction. Rating can call
C1 `retract` for its own mod voice. These limits narrow F-PAG-4 and F-RAT-6
for S248. Attitudes issue #29 tracks full history and capability-page
self-retraction.

Known demo limit (attitudes#31): C1 `owner.demo-space` and `owner.replay`
accept only the attitudes page as caller. Rating ships recorded cassettes in
the C1 replay format and its page hands the participant to the attitudes page
to mark the demo space and replay them. Returning to rating shows that live
space and the three recorded role voices. Rating cannot invoke those owner
calls directly; attitudes issue #31 tracks a direct handoff capability.


## 7. What rating needs

| # | From | Need | Today |
|---|---|---|---|
| N1 | attitudes | `current`, `state`, `draft`, basis, lenses` | built (`attitudes.wit`) |
| N2 | attitudes-agg | the contract and recompute engine | proposed |
| N3 | attitudes' role pattern | C1 starts a tool-less C5 session for each approved role and writes its verified voice | built on attitudes main; S250 supplies blind ask content |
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
