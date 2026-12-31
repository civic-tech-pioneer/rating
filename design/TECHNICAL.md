# Rating: technical

How rating does what `FUNCTIONAL.md` says. Section 6 is the C2 contract;
the Decisions table holds the ruled questions. Store, drafts and lenses are
attitudes'. Rating's worklist is read-only; it does not take C1 claims.

## 1. The model

Realises: F-SCL-6, F-RAT-7

Rating declares subject types and kinds. Which ratings a lens counts is
`attitudes-agg`'s rule, from a copy of it (`logic/src/attitudes_agg/`, pinned to an
attitudes commit and checked by the gate with `copy-agg.py`); the cell statistics and
the score arithmetic of section 3 are rating's own (`logic/src/math.rs`), since
attitudes-agg has no engine for them (N2). The scale, cell and role-item indexes live in host state; scale facts and
ratings live in C1. Contract tests are fixtures. Its aggregates read only its own kinds
(attitudes `F-AGG-4`): every `current` read of cells, scores, worklist and divergence names
`rating.*` kinds only. Another mod's subjects are read only as subjects, read-only, because a
person may put any subject in the space on a scale (F-SCL-6): once the creator names its kind with
`allow-kind`, rating declares that kind as a C1 read for the participant to approve, and then `add`
reads the subject to check its space and copy its title into the entry, and `get` reads it for
the entry's title and link. No attitude of another kind is read, and none feeds an aggregate.

```
current(rating.*) ─► rating.cells (n, mean, stdev, split per entry × dim, under a lens)
                       ├─► rating.scores (value × factor ÷ cost, override, place)
                       ├─► rating.quadrant, rating.divergence
                       └─► rating.worklist
```

## 2. Subjects and kinds

Realises: F-SCL-1, F-SCL-2, F-SCL-4, F-SCL-5, F-SCL-6, F-SCL-7, F-SCL-8, F-RAT-2, F-RAT-4, F-RAT-5, F-RAT-7, F-SCO-5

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
| `rating.frame` | scale | title, purpose, entry policy, preset, muted voices, archived, creator identity, role configs and external agent judge grants stored alongside frame fields | its author is the scale's creator |
| `rating.dim` | dimension | name, description, low, high, direction, weight (milli > 0), dropped | the creator |
| `rating.include` | entry | in or out | `add` and `create` allow any granted caller when the entry policy is open; `remove` is creator only |
| `rating.score` | cell | milli 1000..9000, or `declined` | entry in, dimension live, voice not muted; role and other-mod agent assessments count only on the creator's configured judge dimension; direct local C2 statements count at once and legacy drafts await confirmation |
| `rating.override` | entry | milli in (0, 9000] | the creator |

Every attitude carries its basis (`../attitudes` TECHNICAL section 3). A
person's assessment always counts; the judge rule above keeps an outside
agent from claiming judge weight the creator did not give it. A value from
elsewhere is a `rating.score` with its source in `prov` (F-RAT-7).
The legacy C2 `rate` call still submits drafts for mods and toolset agents.
Their draft source includes the actual `caller::identity()`, and the
participant confirms it on the attitudes page. In a local space, `rate-as`
uses C1 `state-as` for a page self rating or another mod's chosen `self` or
`agent` rating. A toolset agent cannot use it. C1 names rating as the
authenticated stater and the immediate mod caller as its unchecked named mod.

## 3. The aggregates

Realises: F-SCO-1, F-SCO-2, F-SCO-3, F-SCO-4, F-SCO-5, F-SCO-6, F-SCL-3, F-PF-1, F-PF-2, F-PF-3, F-PF-4

Ported exactly from `../computenet` `demo/alignment` (`Alignment.rankBatch`,
`AlignmentApp.aggregateJson`). The lens (voices, basis, weights, dropped
authors) filters and weighs the counted `rating.score`s before any of them.

For `people-first` (F-PF-1 to F-PF-4), first apply the basis, state, mute and
judge checks to each current rating. Per entry and live dimension, choose the
people's numeric ratings if any remain, otherwise the agents' numeric ratings.
Declines never decide precedence. The cell's counted ratings and statistics use
that choice; people and agents are still compared separately for divergence,
and the full current ratings remain available through inspection. C2 names the
requested lens on each aggregate row and the deciding population on cells,
dimension parts and worklist items; an empty cell has no decider. Existing lens
arithmetic and shared-space grouping are unchanged.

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
  subject id. Then entries without one, by agents-only score when the lens
  hides agents (none = −1), then subject id: ComputeNet's machine order.
- **`rating.divergence@1`.** Reads cells under the people-only and the
  agents-only lens, each with the reader's basis; a dim whose two means
  differ by ≥ 2.0 diverges.
- **`rating.quadrant@1`.** Null unless importance and urgency are both
  rated; mean ≥ 5 is high, so 5/5 reads `do`. High/high `do`, high/low
  `schedule`, low/high `delegate`, low/low `drop`.

Fixtures: `AlignmentPipelineTest`'s hand-computed cases, e.g. value 7 ×
factor g = 0.5 ÷ cost 2 = 1.75. Any change of arithmetic is `@2`.

## 4. The worklist

Realises: F-WRK-1, F-WRK-2, F-PF-2, F-PF-3

`rating.worklist@1` gives `(cell, need, reason, priority)`: `rate` for a
cell with n < 2 under the lens (priority 1000/(1+n), reason "Fewer than
two ratings"), `split` (700, reason "Spread <s>" to two decimals) and
`divergence` (600, reason "People and agents differ by at least 2"). The
people-first lens uses the deciding population's count for n on each cell.
Each item names its entry and dimension; the reason does not repeat them.
Items sort by priority, then subject id (the entry's C1 subject), then
dimension id.

A taker's view (F-WRK-2) keeps the taker's own unrated cells of live
dimensions only (the lens does not apply to it), each
`rate` with reason "Your rating is missing" and priority 1000/(1+c),
where c is the taker's own coverage of that entry: entries the taker
covered least come first. Ties go by subject id, then dimension id:
deterministic, and no score, mean or other author in it. An empty list
means the taker is done. Who the taker is follows from the caller: the
page takes as `self`, a mod as `agent:<identity>`, an agent through the
toolset as its host identity `agent:<handle>` (section 6, The toolset);
any other taker is `taker_mismatch`. A cell is the page's when the
participant holds a current `self` rating in it or a pending page draft
(source `rating page`). An outside caller drafts for the participant, so a
cell is its own when the participant holds a current `self` rating in it
(a confirmed draft is one) or this caller holds a pending draft there
(source starting `caller:<identity>; `); another caller's draft does not
count. A draft the participant declines puts the cell back on the list.
Rating's worklist takes no claims.

## 5. Roles and agents

Realises: F-AGT-1, F-AGT-2, F-AGT-3, F-AGT-4, F-AGT-6

- **`rater`** states `rating.score` in its own agent voice, basis
  `opinion`, for `rate` items. It stands in for a participant's view of
  what matters, which is an opinion, not a finding. Each ask holds the
  scale's title, one entry and the live dims, never another entry or any
  rating: no echo of the room. An absent dim is `declined`.
- **`judge`** states `rating.score` in its own voice, basis `assessment`,
  for `rate` items on the dims the frame gives it, with the same blind ask.
  The creator enables it per scale in the frame (F-AGT-2).
- **Outside agents and mods** call C2 under a grant (a mod) or through
  the toolset (an agent, section 6). `rate` stays a draft path; its draft
  source is prefixed with the host's caller identity. `rate-as` takes a
  mod's `self` or `agent` choice in a local space, never from a toolset
  agent. Rating passes the immediate host mod identity as C1 `named-mod`;
  a C2 argument cannot choose it. A mod's source is prefixed with its host
  identity, as in the draft path. C1's self-state approval may refuse an older
  write grant with `self_state_not_granted`; a missing write grant returns
  `not_granted`. Those codes reach C2 and create no draft.
  An agent assessment needs a creator grant for that mod and dimension;
  opinions need none. The frame holds these grants as `agent_judges` and
  preserves them on `set-frame`. Muting uses C1's actual agent voice
  `agent:<installed rating identity>/for:<mod>` in the frame's `muted` list.

## 6. The interface

Realises: F-API-1, F-API-2, F-AGT-2, F-AGT-3, F-AGT-5, F-AGT-6, F-RAT-1, F-RAT-3, F-RAT-6, F-PAG-1, F-PAG-2, F-PAG-3, F-PAG-4, F-PAG-5, F-PAG-6, F-PAG-7, F-PAG-8, F-PAG-9, F-SHA-1, F-SHA-2, F-SHA-3, F-SHA-4, F-SHA-5, F-PF-2

`wit/world.wit` is C2 at `mods:rating@0.3.1`: every callable function is async, as are the matching change outlets. S628 adds `rate-as`, `configure-agent-judge`, `agent-judges` and `attributions`; S655 adds `own-identity`, `page-scales` and `page-scale-row`. Neither changes an existing function or record, so compiled consumers keep working. A C2 shape change bumps the minor version and consumers re-pin. All calls except `role-turn` retain `result<_, string>` errors. It consumes attitudes C1-async. `role-turn` returns the attitude ID or attitudes' `role-failure-detailed` type from C1's `role-turn-detailed`: `refused`, `unavailable`, `failed`, `claim-held`, `session-limit`. A new C1 case needs an explicit C2 change. Dropping the call cancels the turn and releases its C1 claim; rating offers no rejoin.
Rating's own validation and grant refusal before that C1 call returns `refused`; a local storage failure returns `failed`. The creator rule belongs to the whole turn. `prepare-role-item` is a separate creator call, and `run-demo` advances in bounded steps.

Watane serves C2 to rating's page, to
granted mods, and to agents as an MCP toolset (The toolset, below). The
caller rules below hold for every caller (narrowed in a shared space: Shared spaces, below); the third column says "outside
caller" for a mod or an agent alike. The page calls C2 only;
its links hand the participant to attitudes for approval and confirmation.

| C2 call | Return | Caller rule |
|---|---|---|
| `own-identity()` | installed mod identity | Any C2 caller may read rating's installed `publisher/slug` or `local/slug`; the page uses it for voice labels and cassette binding. |
| `scales(space, archived)` | `list<scale-row>` | Any granted C2 caller; rating's C1 read grant governs the space. |
| `page-scales(space, archived, opened)` | `list<page-scale-row>` | Page only. The page names scales whose scores the person opened on purpose. Each row has own-rated entries; ratings and splits are absent until the person finished or deliberately opened its scores. Hide scores removes that disclosure from the page list, even for a finished scale. The ordinary `scales` call is unchanged for other callers. |
| `open-scale(space, frame, dimensions)` | scale ID | Any granted caller with rating's C1 write approval becomes the creator, whether page or mod. Preset is in `frame`; custom dimensions are supplied in the list. |
| `get(scale)` | `scale-view` | Any granted caller. |
| `set-frame(scale, frame)` | unit | Scale creator only; changes title, purpose, entry policy, preset, archived flag and muted voices, preserving role configs and external kinds. |
| `archive(scale, on)` | unit | Scale creator only. |
| `set-dim(scale, dimension)` | dimension ID | Scale creator only. |
| `add(scale, subjects)` | unit | Creator, or any granted caller when `open-entries` is true. Re-add reuses the existing entry and ratings. |
| `allow-kind(scale, kind)` | unit | Creator only; declares another mod's subject kind as a C1 read, for the participant to approve, so `add` and `get` can read those subjects (titles and links only, section 1); `invalid_kind` unless it names `<mod>#<kind>`. |
| `create(scale, title, body, link?)` | subject ID | Creator, or any granted caller when `open-entries` is true. |
| `remove(scale, subjects)` | unit | Creator only. |
| `rate(scale, subject, dimension, value, basis, draft, source?)` | attitude ID | Any granted caller may submit a draft. `draft=false` returns `caller_requires_draft` for page and outside callers. A caller cannot select a voice. Outside drafts prefix their source with the actual caller identity. |
| `rate-as(scale, subject, dimension, value, basis, voice, source?)` | attitude ID | Local space only. The page chooses `self`; a mod chooses `self` or `agent`. The host identity, never an argument, supplies C1's named mod and prefixes a mod's source. A toolset agent gets `caller_requires_draft`; an unconfigured agent assessment gets `judge_not_configured`. C1 self-state consent refusal passes through as `self_state_not_granted`; `invalid_source` and missing write grant `not_granted` also pass through. |
| `configure-agent-judge(scale, mod, dimension, on)` | unit | Creator only, local space: grant or remove a mod agent's assessment on that dimension. The mod must be a `publisher/slug` or `local/slug` identity. |
| `agent-judges(scale)` | `list<agent-judge>` | Any granted reader sees the configured mod and dimension pairs. |
| `retract(scale, subject, dimension)` | unit | In a local space, the page calls C1 `retract-as` with voice `self` under the same consent as `rate-as`; rating can retract its own mod voice. A peer gets `caller_voice_not_supported`; shared spaces refuse retraction here. |
| `override(scale, subject, milli?)` | unit | Creator only. |
| `scores(scale, lens)` | `list<score-row>` | Any granted caller. |
| `cells(scale, lens)` | `list<cell-row>` | Any granted caller. |
| `worklist(scale, lens, taker?)` | `list<work-item>` | Any granted caller without `taker`; with `taker`, page may ask for `self`, a mod for its derived `agent:<caller identity>`, a toolset agent for its own identity `agent:<handle>`; others get `taker_mismatch` (section 4). |
| `inspect(scale, subject, dimension?)` | `list<rating-history>` | Any granted caller; current stated ratings and pending drafts only. |
| `attributions(scale, ids)` | `list<statement-attribution>` | Any granted caller gets C1's authenticated `stated-by` and unchecked `named-mod` only for current `rating.score` statements on this scale's cells and pending drafts visible through `inspect`. Other IDs yield no row and no error. The page uses this with `inspect` and cell dots; `rating-history` retains its shape and source. |
| `configure-role(scale, name, profile, dimension, judge)` | unit | Creator only; declares the C1 role and stores the dimension/role config. |
| `prepare-role-item(scale, name, subject, dimension)` | item ID | Creator only; writes the blind ask. |
| `role-turn(scale, name, subject, dimension)` | attitude ID or attitudes' `role-failure-detailed` (`refused`, `unavailable`, `failed`, `claim-held`, `session-limit`) | Creator only; awaits C1's detailed one-call role turn for the approved role, passing its failure through by type. In a shared space, returns `refused`. |
| `run-demo(space, answers)` | `demo-run` (scale ID, steps done, steps in all) | Any granted caller, page or mod, becomes the demo scale's creator (as with `open-scale`); runs the next steps of seeding the demo scale in `space` and replaying all 36 `demo-answer`s (idea, role, cassette value) through C1 `api.replay`; the caller calls again until done equals the total (Demo, below). |
| `members(space)` | `list<member-row>` (key, convener, this-home, state, seq, seen, reason) | Any granted caller; attitudes' `sharing.members`, which needs a read of one of rating's kinds in the space; a local space gives `not_shared` (Shared spaces, below). |
| `share(space)` | `share-result` (seq, ratings, written) | Page only (`shared_page_only`); sends this home's staged ratings of a shared space in one `sharing.share`; `not_shared`, `nothing_to_share`, or attitudes' refusal with the ratings still staged (Shared spaces, below). |

`changes.scores-changed(scale)` is the C2 event. All calls except
`role-turn` return `result<_, string>`; string error codes include, among others, `not_granted`,
`creator_only`, `not_found`, `invalid_rating`, `invalid_voice`, `invalid_mod`, `invalid_source`, `self_state_not_granted`, `judge_not_configured`, `caller_requires_draft`,
`caller_voice_not_supported`, `taker_mismatch`,
`not_shared`, `shared_page_only`, `page_only`, `nothing_to_share`, `not_in_shared_space`,
`caller_unavailable` and `state_unavailable`,
plus dependency-specific C1 errors.

A vanished source keeps its entry's copied title until removed. The page
links to attitudes for approval, draft confirmation and shared-space retraction;
the confirm link carries the space and the drafts view
(`?space=<space>#drafts`), which the attitudes page opens on (section 7,
N6); it does not call attitudes directly. Drafts are confirmed in the attitudes page, never through this interface
(attitudes `F-APP-5`).

### The toolset

Watane serves C2 to agents (F-API-2, F-AGT-5); rating adds no code for it.
The participant names toolset entries in the watane app: `rating:api`
(every function) or `rating:api.<function>` (one); the host makes a tool
of each function an entry names, at `/mcp/<toolset>`, and only for a
token the app issued (watane W6, W12; host section 10). Rating's caller
rules above hold whatever an entry names: they, not the toolset, keep an
agent from stating, retracting or governing a scale it did not open.

**Which functions are tools.** The toolset a participant gives a person's
coding agent names these twenty:

| Tool | Why |
|---|---|
| `scales`, `get`, `scores`, `cells`, `inspect`, `attributions`, `agent-judges`, `members` | reading, as the page reads |
| `worklist` | taking work, with taker `agent:<handle>` (section 4) |
| `add`, `create` | adding entries, where the scale is open to entries |
| `rate` | drafts only; `draft=false` is `caller_requires_draft` |
| `open-scale` | an agent may open a scale for its own work (a backlog to triage); it becomes that scale's creator as `agent:<handle>` |
| `set-frame`, `archive`, `set-dim`, `allow-kind`, `remove`, `override`, `configure-agent-judge` | creator calls: an agent may govern a scale it opened; on any other scale they are `creator_only` |

And leaves these nine out:

| Not a tool | Why |
|---|---|
| `own-identity` | installed mod metadata for the page; an agent does not need it to work with a scale |
| `page-scales` | page-only private list (`page_only` for an agent); agents use `scales` |
| `retract` | no outside caller can succeed (`caller_voice_not_supported`, F-RAT-6); a person retracts locally on rating's page or on Attitudes |
| `rate-as` | a person's coding agent is always `agent:<handle>` and receives `caller_requires_draft`; only an actual mod or page can state directly |
| `configure-role`, `prepare-role-item`, `role-turn` | role wiring and the one awaited C1 role turn; the creator does it in the frame editor (F-PAG-2), where the participant enables each role |
| `share` | page only (`shared_page_only`): it signs the person's staged ratings into their batch, so only the page that staged them asks for it (Shared spaces, below) |
| `run-demo` | the page's one click: it needs the 36 cassettes shipped with the page and makes its caller the demo's creator |

An entry `rating:api` also serves these nine. The three role calls require the
scale's creator; `retract` and `share` refuse every outside caller, while
`run-demo` makes its caller the new scale's creator (tests/toolset_flow.py). A watane preview's
implicit toolset `preview` holds every function of every enabled mod,
attitudes' `owner` included: a development convenience, never a
participant's toolset, which never names `attitudes:owner` (confirmation
is the participant's, attitudes `F-APP-5`).

**Identity.** The host calls rating for a `tools/call` as
`Caller::Agent(<handle>)`, so `watane:host/caller.identity()` is
`agent:<handle>`: the handle the app bound to the token (`preview` in a
preview). Rating treats it as any outside caller. A scale it opens records
creator `agent:<handle>`; a draft's source is `caller:agent:<handle>;
<source>` (`source` defaults to `rating` for a local install and to the installed rating identity under a publisher); its `worklist` taker is
`agent:<handle>` itself, not `agent:agent:<handle>`. C1 sees rating:
the draft is in voice `agent:<installed rating identity>`, and the participant's
confirmation makes it their `self` rating with source
`agent-assisted:<draft id>`. Two handles are two callers; rating cannot
tell which person or model stands behind a handle. The coding agent cannot
use `rate-as` to state; it still drafts through `rate` and the participant
confirms it on Attitudes.
If the host cannot supply caller identity, C2 returns `caller_unavailable`
instead of recording or accepting an empty creator; a role turn maps it to
`role-failure-detailed.failed`.

**Arguments and results.** One JSON encoding for `/call` and MCP (host
section 6.9). Arguments are an object by parameter name; record fields
keep their WIT names (`open-entries`); an enum is its case name
(`"cost"`, `"both"`); `rating-value` is `{"milli": 7000}` or
`"declined"`; an `option` is `null` or left out; a `list` is an array.
Every C2 function except `role-turn` returns `result<T, string>`;
`role-turn` returns attitudes' `role-failure-detailed`. The host turns results into
one text item (host section 10.3): `ok` gives an id as plain text, a
record or list as compact JSON, and unit as the empty text; `err` gives
rating's error code (section 6, above) with `isError: true`; a host
failure (`not_granted` of a withdrawn grant, a trap) gives `<code>:
<message>` with `isError: true`. A tool's description is its WIT
signature: rating's WIT has no doc comments, since adding them changes the
WIT bytes other mods vendor (triage); they wait for a WIT change that
needs one anyway.

**Names.** A tool is `<local>_api_<function>`. The host gives no tool for a
name over 64 bytes. Rating's longest function, `prepare-role-item`, gives
`rating_api_prepare-role-item` (28 bytes); with the longest local name
watane allows (24 bytes) it is 46, so every function fits under any local
name.

**Consent.** Two layers refuse a call outside it, and neither writes: the
host (no token or an unknown one is 401; another toolset's route, or a
request with an `Origin`, is 403; a tool the toolset does not name is
JSON-RPC error `-32602`), and C1 (rating's kinds not approved in the
space: `not_granted`). Tests: `tests/toolset_flow.py` drives both with a
scripted MCP client on a real watane preview; a named toolset narrower
than `preview` exists only in the app, and watane's own tests cover it.

### C2 records and role wiring

Scale, dimension, entry and subject IDs are strings, as in C1. A rating
`milli` is a `u32` in [1000, 9000]; an override accepts [1, 9000]. A frame
contains title, purpose, entry policy, optional preset, archived flag and
muted agent voices. `agent-judges` reads the external mod and dimension pairs
stored alongside it without changing `scale-view`. `scale-view.roles` carries each rater or judge's name,
profile, dimension and judge flag because C1 role declarations are separate
from frame facts. A dimension contains name, description, low/high anchors, direction
(VALUE/FACTOR/COST), positive milli weight and dropped flag. A lens selects
people/agents/both/people-first and opinions/assessments/both.

`scale-row` has id, frame, entry count, rating count and split count. A C2
shape change bumps the minor version; consumers re-pin (triage in T3).
`page-scale-row` adds own-rated and optional rating and split counts. It is
computed for every scale in one pass over the space's entries, dimensions, drafts and ratings. An unopened
unfinished scale has neither aggregate field in the reply; the list displays
"N of M entries rated". Choosing Show scores adds its id to the page's opened set; Hide scores removes it and masks counts on the page even when the scale is finished.
The recorded seed writes `demo: true`
inside rating's C1 frame value. The page opens a live-space handoff with the
private `rating-demo-handoff` preset; `open-scale` stores the same internal
mark and returns the ordinary Eisenhower preset. Older frames omit the mark.
The page asks `run-demo(space, [])` for the marked scale ID; that read checks
C1's space grant and returns `demo_answers_missing` if none exists. It checks
the ID against `scales` and then the 36-rating completion count. The list
marks that ID as a demo independently of title. A person's same-title scale
is never marked.
`scale-view` has id, space, creator, frame, dimensions, entries (each with
id, subject, title, body, link and origin; `body` is the stored body, so its
last line is the link when one was given, and `link` repeats it) and roles (name, profile,
dimension, judge). `rating-history` has id, author, voice, basis, state,
optional milli value, source and sequence. `score-row` has subject, score,
override, place, value, factor, cost, dimension contributions, missing sides,
splits, divergences, quadrant and lens. Each `dimension-part` names the
deciding population or none for an empty cell. `cell-row` has count, mean,
sample spread, split, divergence, authored dots, lens and deciding population.
`work-item` has cell, need, reason, priority, lens and deciding population;
a taker's unrated item has no decider. `inspect` includes current stated ratings and pending drafts,
including current declines. `attributions` reads C1's attribution only for
the current scale's inspected rating IDs, for cell dots and inspection rows, keeping `stated-by` distinct from the
unchecked `named-mod`. The page sends one request; rating reads the cell index before and after resolving legacy cells, filters and deduplicates IDs against current cells and checked draft subjects, then asks C1 in batches of 1024. The page says “You, through <mod>” or “<mod>, agent”
only when C1 returns a named mod.
While scores are hidden (F-RAT-3), the page filters `inspect` results to the
person's ratings and pending page drafts, shows each cell with only the
person's own dots, mean and count, keeps entry order, leaves out the split and
divergence items of the worklist, and animates nothing; it counts the person's
progress from the `self` taker worklist (an entry with no item left is rated)
and shows no count until that worklist is read for the open scale. The count
shows once, under the scale's title; each hidden score cell reads the same
"hidden".
The page address uses `?space=<space>&scale=<scale-id>&entry=<subject-id>&dimension=<dimension-id>`;
`dimension` is optional and focuses the entry when absent. A full link reads the scale and checks
that it belongs to that space and includes the entry and live dimension before focusing the row or
cell. An invalid, missing or ungranted link gives the same one-line message and clears its target;
a temporary store or caller failure gives a readable refusal and Try again. The URL uses the open
scale's space and follows navigation, and a linked
cell still uses the hidden inspection filter until the person finishes or chooses Show scores.
An inspected own rating can be replaced through `rate-as` (or staged through `rate` in a shared
space, whose note says it awaits sharing). In a local space, the inspection also offers a quiet
Retract action through C2 `retract`; its “Taken back.” note persists until the next person action.
A shared space links to Attitudes for retraction. The current value button has a visible pressed
outline and `aria-pressed`. The inspection scrolls into view and takes focus when opened; Close
returns focus to its cell. A refusal and a pending save appear beside the control. Retract returns
focus to the slider and resets any unsaved choice.
The inspection holds its typed choice and “Counts now.” note independently of event refreshes;
an earlier save reply cannot replace a choice made while it was in flight. One refresh read runs
at a time, with at most one waiting read that coalesces change events. The waiting read targets
the scale last requested by navigation. Events never cancel a read; a later navigation alone
prevents an old scale's reply from changing the page.
The frame and existing dimension editors keep each changed field with its last
read baseline while refreshes merge untouched fields from the latest `get`.
When a changed field also changes elsewhere, its field shows the new remote
value and "Saving replaces it." The first Save press after a fresh conflict
says "Not saved" beside that button and field, names and focuses the field; a second
press replaces it. Every frame and dimension editor write reads the newest
record before writing and reads back the changed fields after writing. A
competing write found before the reply also says "Not saved" and leaves the
person's draft in place. Mute and unmute use this path with only the muted list
changed over the newest stored frame, without submitting editor drafts.
A dimension dropped elsewhere warns beside Save: saving again changes its text while it stays dropped, or Restore clears the drop.
Saving uses the displayed values, and clears only fields whose values the
person has not changed again while the call ran.
The entry form is local until submission, so refresh never replaces it.
A digit rates only from a focused cell,
worklist button, inspection or rate panel, and rates that control's cell. Focus anywhere else,
including the page body, makes the digit do nothing. Rating from the panel or a worklist button returns focus to the panel,
or to the scale heading when no work remains. Reads never move focus to the panel; when a read
reorders a focused row, it restores focus to that same control if it is still on the page.
Picking a worklist item focuses the rating panel and brings it into view at every width. Demo, opening a scale, Create, All scales, Back and Forward move focus after loading only if the person has not moved it since starting navigation; Back and Forward never move focus out of a field the person was typing in. If the person moves to a place that leaves the page, focus stays on the body and a digit does nothing. When focus does move, it reaches the rating panel or scale heading inside a scale, or the list heading outside one, and scrolls into view. The list stays in place while a scale loads. Remove focuses the scale heading when its control disappears; the rating slider keeps focus as work advances. Restore hides scores before its save call.
Escape closes an inspection only while focus is inside it, on a matrix cell, or on the page body, and never moves focus out of another field.
Scores show after the person finishes or chooses Show scores for that scale; that choice holds in the list and when the scale reopens until Hide scores or a reload. Hide scores holds for that scale until Show scores or a reload. Scores hide again, including
in an open inspection, when the worklist becomes unfinished and the person did not choose to show them.
Once scores show, a moved row's "from #n" names its place before the latest
change; a change that moves no row clears it (F-PAG-7). Showing scores reveals
the rows in their new order, each 30 ms after the one above; a lens switch
re-reads and reorders but is not a change: no row glides, no "from #n" shows,
and it drops any mark of the change before it.
Under reduced motion nothing animates.
On `scores-changed` for the open scale the page re-reads it, and an open
inspection with it, so a draft confirmed on the attitudes page shows as
stated; with no scale open, any `scores-changed` re-reads the page scale list
and its own progress. An unopened unfinished scale's list row receives no rating
or split counts; a scale's own view
shows them once its scores show (F-RAT-3). Each inspection row reads author, then
basis, state and value, then provenance, each on its own line.
The calls still return every voice; this is a bias guard in the page, not a
confidentiality boundary.
`scores-changed(scale)` follows an effective change or a C1 `changed()`
that moved its space's print (Event volume, below); it includes no private ratings. Rating keeps operational indexes of known scale IDs, cell refs and role-item refs in host state so the no-argument C1
callback can re-read their checked C1 records and re-emit its own event.
Scale facts and ratings remain in C1; aggregates are computed per call.
`scores` reads each C1 kind once per call, never once per entry, because a
C1 `current` reads the whole space. An entry's override is its newest `rating.override` by `seq`,
whatever C1's order; `milli` null clears it.
`add` keeps a per-scale subject-to-entry index in host state. A newly opened scale starts with an
empty index; an older scale builds its index once from C1's current inclusions, including removed
entries. Each add reads the named subject from C1; a known subject also rechecks its entry and
current inclusion through C1 before deciding whether to reuse or reinclude it. A new subject
does not walk existing inclusions. A batch saves the new lookups once before writing any
inclusions, so a failed later write can retry through the same entries. The index is complete for
a scale after creation or a one-time migration; it supplies candidate entry IDs, while the entry's
kind, space, refs and current inclusion are checked through C1 on a hit. `open-scale` and `allow-kind`
keep the last full declared read and write kind sets in host state and call C1 `declare` when they change; the
shared-space joined-member path still declares after C1 returns `not_declared`.
Every C2 call reads the executing mod's installed name from host
`caller.self-identity`, separately from the immediate caller's identity. It
refuses if the read fails. Owned kinds, role and external agent voices, the default provenance source,
and the C1 declaration payload use that name; the local source remains `rating`; the payload in host state is compared
before reuse, so a changed name cannot reuse the previous declaration. A local
install still uses the exact `local/rating` names held by existing homes. No
record or approval is renamed when an install moves to a publisher.

Not protected:

- A stale entry index can block `add` for that subject until a provider reset if C1 loses or
  reuses its entry ID; the C1 recheck refuses the stale candidate.
- The declaration cache can be stale if attitudes forgets a declaration while rating's state
  survives, or if an `allow-kind` frame write fails after caching its kinds. Recovery needs
  a provider reset or a later `force_declare` path for the forgotten declaration.
- C1 itself can take longer as a space grows: each C1 read and write covers
  the whole space. Rating's `add` no longer multiplies that cost by the number
  of existing entries. The host sets no fuel or time limit on a call (watane
  host section 6.3), so a large space can still be slow, not refused.
- Ratings still queued in the page are lost if Dana leaves despite the
  browser's leave warning; the page blocks changing scale until
  they are saved.
- A mod granted C2 reads every space rating may read; rating does not police
  callers per space. The participant's grant of rating's interface is the
  boundary (R2.1).
- A mod granted C2 can rate as the person through rating once the person
  allows rating to state as them. Rating checks the immediate host caller
  identity but does not check that the person acted. Attitudes authenticates
  rating as stater; the named mod is rating's claim, not checked by attitudes.

For its own roles, rating uses the C1 role pattern: `declare-role` names an
approved harness profile, worklist, item kind, `rating.score` output kind,
basis (`opinion` rater or `assessment` judge) and `stated` mode. The
participant enables each role per space on the attitudes page. Rating calls
`role-turn-detailed` once; attitudes awaits C5 and writes the
result in verified `agent:<rating identity>/<role>/<profile>` voice. Rating
does not import C5 sessions or pass a role voice to `state`. One role item
represents one entry and dimension so the answer is one rating. Rating writes
its blind ask into that C1 item's title and body: the scale title, this
entry's title/body/link, the dimension name, description, 1 and 9 anchors,
and instructions for a number 1–9 or decline. It contains no other entry,
rating or score. Attitudes sends this item's stored type, title and body,
plus referenced subject titles, to the role session.
Tests use attitudes' C1-async scripted mock: `agent.script.install`,
`script.allow` and `script.outage` reach C2 `role-turn` through C1, as
`tests/role_flow.py` shows. Cancel-on-drop is not shown for page callers or
mod callers: a cut page HTTP call does not cancel its turn.

Contract-test limit (#116): the Harness gives one static answer per imported
function in a test file. `role-turn` needs `api.get` to resolve the scale,
entry, dimension and role item as different subjects before it reaches
`role-turn-detailed`; a single `get` fake cannot do that. An isolated S562
trial gave a local scale, a current frame, and an included entry to a fixture
whose `role-turn-detailed` fake returned `claim-held`; `role-turn` returned
`refused` before that fake, both with and without the inclusion. A scale-shaped
`get` answer cannot also resolve the entry as an entry. The live
`tests/role_flow.py` pins C2's refused, unavailable, failed and claim-held
results through C1, including a held claim. Attitudes main deletes completed
C5 sessions (S540, attitudes#179), so sequential turns do not test the live
session cap. Attitudes' concurrent-cap check is
`tests/role_mock.py` S540 AC2 `role-cap-held`: 64 held role turns make the 65th
return `session-limit`. Rating's
`s593_r1_role_turn_call_site_preserves_c5_session_limit` stubs that C1 result
at the rating import seam and calls C2's `role-turn` itself: the one call site
shared by raters and the judge passes the exact `session-limit` code without a
score signal. `ui-src/src/App.test.tsx` pins the exact caller message and no score
refresh. A static contract fake would stop at `wrong_kind` or a missing entry
before it could reach C1's role failure.
S573 repeated the local-scale trial with a frame whose creator is `page`, a
configured rater, an entry argument and a fake
`role-turn-detailed` returning `claim-held`; C2 still returned `refused`
before calling that fake. The Harness fixture was discarded. This keeps #116
covered by `tests/role_flow.py`'s live checks and the focused rating cap test,
not by a static contract fake.

Known limit: `inspect` reads C1 `current`, which returns only the latest
stated attitude per author/voice/subject/kind, and `drafts`, which returns
pending drafts. It shows those records, including a current declined value,
but not superseded or retracted ratings or a per-cell history. C1 permits
Rating to call `retract-as` for `self` with the person's consent, so rating's
page can retract a person's local rating. Shared spaces link to Attitudes.
Rating can call C1 `retract` for its own mod voice. The history limit narrows F-PAG-4.

### Demo

The page's one click runs the "rate twelve ideas" demo in a space the
participant names (`rating-demo` by default) through `run-demo`. The page
reads its 36 shipped cassettes (`ui/cassettes/idea-<n>-<role>.json`, C1's
replay format) and sends each as a `demo-answer`: the idea's title, the
role, and the recorded answer bytes. Rating calls C1 `api.replay(space,
role, item, value)` for each, as the capability that made the item; C1 stamps the result `recorded` in that role's verified voice and opens
no session.

C1 refuses a capability replay once the space holds a live attitude, and
rating's own frame, dimension, inclusion and role-item records are live
attitudes. So a demo run works in this order (`logic/src/demo.rs`): check
the answers on every call (`demo_idea_unknown`, `demo_role_unknown`,
`demo_answer_twice`, and `demo_answers_missing` unless all 36 idea and role
pairs are answered, since a partial run would make the space live with no
way to add the rest); on a fresh run, declare rating's kinds and the three
demo roles, and refuse with `live_attitudes_present` if a rating frame is
already current in the space; create all the subjects, which are not
attitudes (the scale, its dimensions, every item and entry, every role
item); then replay every answer; then write the dimensions, the inclusions
and the role-item markers, and the frame (with its three role configs)
last, since the frame is what lists the scale.

Every C1 write rewrites C1's whole store (reads are sharded per space), so a
write costs more as the app holds more. One `run-demo` call runs at most 12
of the 152 steps and keeps its place in rating's host state
(`rating-demo-run:<space>`, after every step); it returns how many steps are
done, and the page calls again until they all are. A call that stops,
refused by C1 or failing a write, continues where it stopped on the next
call, with the subjects already made. The host sets no fuel or time limit
on a call (watane host section 6.3), so a call does not stop for its cost.
The page still treats the error text `call exhausted its fuel`, which this
host never returns, as a stop of `run-demo`: it retries once, and after a
second stop says the app has grown past the demo; the same text from any
other call reads as an ordinary refusal, and the page counts the role items
it prepares for a handoff. After the last step the demo scale's own records
make the space live, so a further run there returns `live_attitudes_present`
at once; the page opens the existing demo scale instead of replaying when it
holds all 36 ratings.

The participant's consent stays on the attitudes page, where C1 keeps it:
approving rating's kinds for the space (`not_granted`) and enabling
`demo-rater-one`, `demo-rater-two` and `demo-effort-judge` there
(`role_disabled`; `run-demo` declares them first, so they are listed). The
page turns each C1 refusal into a sentence that says what to do and links
the attitudes page only when the step is there. In a space that holds a
live attitude but no scale other than its demo scale, the page says why the replay cannot run, prepares the 36
role items, and lists them with their cassettes: the attitudes-page path,
where the owner marks the space as a demo and replays them (C1
`owner.demo-space`, `owner.replay`). If the space already lists a personal
scale, the refusal leaves that list unchanged and directs the person to an
empty demo space; it does not create a handoff scale. A demo scale with fewer than 36
ratings is such a handoff in progress, so the page keeps listing its
cassettes after a partial replay.

Not protected: a stopped run leaves everything before the stop behind,
never a listed scale, since the frame is the last write. The subjects made
and the answers replayed stay in C1; the next call continues from there. A
call that fails after its C1 write but before it keeps its place repeats
that step on the next call: an orphan subject no scale lists, or a second
recorded answer in the same voice, which `current` folds into one. The run
grows with the app, as C1's writes do: a run takes longer the more the app
holds.

Event volume: C1's `changed()` carries no space. On that signal rating calls
`api.changed-spaces` with its last opaque marker (C1-SP, attitudes store section 7).
The marker and the known scale-to-space index live in rating's host state.
For a valid marker, rating reads one print only for each named readable space
(two C1 reads: `current` over the frame, dimension, inclusion, score and
override kinds, and `drafts`; the print is their count and a hash of each id,
seq and state). It keeps the print in host state (`rating-space-print:<space>`)
and re-emits `scores-changed` only for scales in a space whose print moved.
The checked list is the authority for which spaces the scoped path may touch;
an old index entry cannot expand it. A missing, malformed or old marker, a
`reread-all` answer, or a failed C1-SP read takes the full-walk path. The full
walk still checks each print before it emits, and skips spaces it cannot read.
The marker advances only after the walk and its state writes succeed. Within
one space the event is still per space, not per scale (that needs an index
from dimensions and entries to their scale), and rating's own calls emit for
their scale at once, so their callback may emit once more. For each non-empty
scale-list refresh the page makes one
read-only `run-demo(space, [])` call to find the stored demo mark; it makes
none for an empty list. This single C1 frame read is inside the event
budget above, and neither creates a scale nor replays an answer.

A transient frame-read failure for one tracked scale leaves that scale in a
per-space unread set. A changed print still emits for other readable scales;
when the failed frame becomes readable and matches the checked space, the
pending scale emits even if the space print has not moved again. The marker
stays held on an incomplete walk. A stored unread id alone never authorizes
an emission. When a shared space's scale listing fails, its print stays old;
checked scales may emit now and unopened scales emit when the listing recovers.
Each per-space step plans its events and state writes from checked reads. The
handler sends the events before writing the unread list and then the print;
a stop before those writes leaves the old print for the next walk.
On the page, the earlier slow path awaited a complete refresh
after *each* queued rating. An outside `scores-changed` event could already
have a read in flight, so each digit waited behind C1 reads of the scale,
cells, scores and worklists. The one write queue now drains panel, matrix and inspection ratings and inspection retractions in the order given
and reconciles in one final refresh. Event reads may finish in any order
relative to the write reply; local work choices and editor drafts survive
those reads, and progress says saving until the final reconciliation. The queue
tells every refused rating or Retract once in that cell's open inspection, or at
page level under its last known entry title; only another action on that cell,
dismissal or leaving the scale removes it. A later successful write or read
cannot erase that refusal, and the inspection shows stored ratings plus the
save's note when it opens on its own cell. A grant refusal on the active cell
appears in the rate panel unless that cell's inspection is open. Grant refusals
in one space share one page-level line and one approval link when several
cells need the same grant, except that the active panel cell and the open
inspection cell each show their own note and link beside their control.
Only the remaining cells share the page-level line.

Not protected (Event volume): host state can retain an old
`rating-space-print:<space>` key and a marker that names a withdrawn space.
If the host interleaves a member frame write between a listing read and its print read, the print can advance before that listing sees the new scale.
If `sharing::spaces` omits a still-readable indexed shared space, a full walk can save its print without discovering an unopened scale there.
Those values were saved while readable; the checked C1-SP set gates every
later use, and rating does not return the stored values to a caller.
With a missing or damaged scale-space index and a transient frame failure in the same full walk, a neighbor can advance the print before that scale's event is recorded.
An unread scale id may remain in `rating-space-unread:<space>` after deletion, movement or a lasting grant withdrawal; its size is bounded by tracked scales and it never emits without a checked read.
A frame retracted and then restored for the same scale id through a hand-made
raw `api.state` call stays out of the index until a full walk; ordinary page
actions do not restore an internal rating frame. A tracked scale whose frame
read returns `not_granted` holds the marker and makes later events repeat the
full walk until access returns. A withdrawn space, a partial read grant without
the frame kind, or a lost index can cause this. No score change is missed, but
the scoped cost bound does not hold while the read remains unavailable.


### Shared spaces

FUNCTIONAL 2.7 (F-SHA-1 to F-SHA-5) on attitudes' C10 (N7; attitudes
section 8). A space is shared when its id starts with `shared:`; every
other space keeps the rules above unchanged. Rating runs no server, relay,
publishing or signing: attitudes builds, signs, checks and holds every batch.

**What rating reads.** On a shared space C1 `current` returns only the
attitudes of the members' accepted batches, each with `author` the member's
key, voice `self` and `seq` its batch (attitudes 8.5); `get` resolves a
subject from its maker's batch; subject ids are `<kind>:<maker key>.<n>`.
Nothing pending enters (attitudes D6), so two homes that hold the same
batches and exclude the same members read the same list, and rating's
arithmetic (section 3) over it gives the same numbers to the last digit
(V7). Rating adds nothing home-specific to a number.
Under people-first, a person's pending rating counts nowhere until shared;
the last accepted batch still decides the cell.

**Who frames.** The scale's creator is the key in its subject id (its
maker). A `rating.frame`, `rating.dim`, `rating.include` or
`rating.override` counts only when its author is that key, and a
dimension or entry only when it refers to that scale; another member's
record on the creator's scale is ignored, whatever it says (F-SHA-1). The
frame value's `creator` field is not read there; `scale-view.creator` is
the maker key. A member who joins later reads the scale, its dimensions and
entries from the creator's newest batch, since subjects travel with their
maker (attitudes `F-SHR-9`). Entries are the creator's: a member's own
entry on an open scale is not designed yet.

**Ratings, keyed by member.** Each member rates on a `rating.cell`
subject of their own (C1 mints it with their key), with refs (entry,
dimension). Cells therefore group by refs, not by id: every `rating.score`
on a cell subject whose refs name (entry, dimension) belongs to that cell,
newest per (author, voice). A member has one current rating per cell, the
one in their newest accepted batch; a member with no batch has none, so
their cells are empty, never a middle value (F-SHA-4, F-RAT-2). Only `self`
voices travel, so every rating in a shared space is a person's; the
agents-only lens shows none there.

**Creator calls share at once.** C1 refuses a capability's own voice in a
shared space (`agent_voice_not_shared`), and only `sharing.share` states
`self` for a capability. So in a shared space `open-scale`, `set-frame`,
`archive`, `set-dim`, `add`, `create`, `remove` and `override` create their
subjects with C1 `subject` (local until shared), then send their records
as `self` statements in one `sharing.share`: one confirmation per call in
the watane app. Each creator call holds its own batch across the confirmation,
so another call cannot replace it. Only the page calls them there (`shared_page_only` for any
other caller), because the share signs as the person, and only on the
creator's home (`creator_only` when this home's key is not the maker key).
A refused share returns its code and changes nothing that travels; the
subjects it made stay local and unshared. `allow-kind`, `configure-role`,
`prepare-role-item` and `run-demo` return `not_in_shared_space`; `role-turn`
returns `role-failure-detailed.refused`: roles state in agent voices, which do not travel
(attitudes Q2).

**Rating, then sharing.** In a shared space the page's `rate` stores the
rating in rating's host state on this home (`rating-staged:<space>`, keyed
by entry and dimension; the newest replaces the older, `declined` too) and
returns `staged:<entry>:<dimension>`. Nothing reaches C1 or another home.
`share(space)` (C2, page only) sends every staged rating of the space in
one `sharing.share`: for each, this home's own cell subject (made now if
it has none) and a `self` statement of `rating.score` with its basis and
source `rating page`. The person gives one confirmation in the watane app
(F-SHA-2). On success only the ratings sent in that confirmation are cleared;
ratings staged while it was open remain on this home. Each scale the sent ratings
belong to emits `scores-changed`; on any error (`refused`, `no_identity`,
`batch_too_large`, ...) the staged ratings stay as they were and nothing
leaves the home. `share` with nothing staged is `nothing_to_share`. An
outside caller's `rate` in a shared space is `shared_page_only`, with either
`draft` value (this check comes before `caller_requires_draft`): an agent's
draft there is refused while agent voices in shared spaces are open in
attitudes (its Q2).

**Where batches come from.** Rating fetches nothing and reads only what
attitudes holds. Attitudes fetches each member's batch from the host the
person explicitly followed for that member's key, with watane's
`followed-read` (attitudes section 8.4), or takes it from
`owner.offer` on the attitudes page (attitudes `F-SHR-5`); either way it
checks the batch before rating's reads see it.

**A member who only joined.** A home that joined a shared space may have
made no call that declares rating's kinds (`open-scale`, `allow-kind`,
`run-demo`), and C1 refuses an undeclared capability (`not_declared`). So
in a shared space `scales`, and `get` of a shared scale id, declare
rating's kinds on that answer and read once more. The declaration
grants nothing (attitudes `F-SAF-1`): the read then answers `not_granted` until
the person approves rating's installed identity for that space on the attitudes page
(Approve all requested), and the page says so, with what the approval lets
rating read and keep, and a link there. A local space keeps its answer: a
fresh home there lists no scales. After that one approval the
person rates and shares as above, in one confirmation per share.
`tests/joined_flow.py` checks the declaration and approval on a preview with
attitudes' real logic; a preview cannot join a space, so seeing the
creator's scale is checked by `tests/shared.json` and on real installs.

The page starts its navigation and list reads before `own-identity` returns.
Until that read completes, a published install can briefly show the wrong
mute label, omit an external assessment's “not counted” note, or hide its own
agent draft; those labels correct themselves when the name arrives. Approval
instructions that need the installed name appear after that read. Judge and
mute actions explain why they cannot run while it is pending, and a failed
name read stays visible across later list reads. A cassette click shows that
it is waiting for the name before binding the download.

A staged rating is the person's own and is shown only on this home: in
`cells` and `inspect` as a row with state `pending`, author this home's
key, voice `self`, source `rating page`, never in a count, mean, spread,
split, divergence or score; and in the `self` taker worklist, as covering
its cell. This home's key comes from `sharing.members` (the member with
`this-home`).

**Members.** `members(space)` (C2) returns attitudes' `sharing.members`
list as `member-row`s: key, convener, this-home, state (`shared`,
`silent`, `missing` or `excluded`), the batch `seq`, `seen` (when this home
received that batch, attitudes' clock) and attitudes' reason. Each rating
row of `cells` and `inspect` carries its batch `seq`, so a page names the
batch it used per member (F-SHA-3). A local space returns `not_shared`.

**Events.** Attitudes emits `changed()` when a share or a check stores a
batch. Rating's callback reads one print per shared space it may read
(`sharing.spaces()`), besides its tracked scales, and emits
`scores-changed` for each scale whose frame that space holds, so a member
who never opened a scale still hears of a new batch (F-SHA-5). The page
re-reads on it; while the person's scores are hidden it shows only their
own ratings and neutral member rows (who, this home, convener and excluded),
as F-RAT-3 and F-SHA-4 say (section 6, above), so another member's batch
changes nothing visible. The list always uses these neutral member rows.

**Tests.** C1's contract fakes give one answer per function, so the
three-member reads are unit tests in `logic/src/shared.rs` over C1
records shaped as attitudes' C10 contract tests return them (fixture homes
of three keys); `tests/shared.json` covers the calls and refusals that one
answer per function can show. A watane preview has no identity, so no
shared space opens there; a run on three real installs is the user-sim's.
For creator refusal checks, `add` names a subject the fake can resolve and
`remove` checks both an empty list and a nonempty list. Without its guard,
`add` reaches `wrong_kind` because the static `get` fake returns the scale
instead of the added subject; empty-list `remove` succeeds. Moving `remove`'s
guard after its loop makes the nonempty case reach `entry_missing` first.
`override` uses an invalid milli value, so removing its guard
returns `invalid_override` before the unreachable entry lookup. This pins the
creator check but does not exercise a valid override: that path needs `get` to
resolve both a scale and a distinct entry, which one static fake cannot provide (#118).

Not protected: the person's yes covers a digest, not the values (attitudes
S2); a static host can withhold a newer batch (attitudes S1); a refused
share leaves the cell subjects it made in C1, where the next share of any
of rating's kinds carries them (titles name an entry and a dimension, no
value). If sharing succeeds but loading or saving the staged-state update
fails, the ratings remain staged and the next share sends them again; the
repeated `self` statement supersedes itself.

## 7. What rating needs

Realises: – (what rating relies on from attitudes and watane)

| # | From | Need | How rating uses it |
|---|---|---|---|
| N1 | attitudes | `current`, `state`, `state-as`, `attributions`, `draft`, basis, lenses, `role-turn-detailed` with five typed failures | through `attitudes.wit` |
| N2 | attitudes-agg | the contract and recompute engine | the lens rule is copied from attitudes (`copy-agg.py`, checked by the gate); cell statistics and scores are rating's own, in `math.rs`, as attitudes-agg has no engine for them |
| N3 | attitudes' role pattern | C1 starts a tool-less C5 session for each approved role and writes its verified voice, and distinguishes held claims and session caps | `role-turn`, with the blind ask of section 6 |
| N4 | watane | mod-to-mod calls, and a mod's toolset over MCP at `/mcp/<toolset>` | CI pins watane v0.2.0, and `wit/deps/watane-host/host.wit` is attitudes' byte for byte (`check.sh` compares them) (host section 10); rating's toolset is section 6, The toolset |
| N5 | attitudes | the UI kit and demo seed (its section 6) | rating copies the kit (`copy-ui-kit.py`, checked by the gate) and replays its cassettes |
| N6 | attitudes | its page opens on the space a link names (`?space=<space>`) and on its pending drafts (`#drafts`), so rating's confirm link lands where the person confirms | rating's confirm link carries both |
| N7 | attitudes | a shared space through C10: its members and their state, each member's current attitudes with real authors, a share in one confirmation, and an event when a batch arrives (FUNCTIONAL 2.7) | section 6, Shared spaces |

Proven in ComputeNet: section 3, two populations, a real Eisenhower triage
(`demo/alignment/TRIAGE.md`). New: lens weights and basis, agent voices,
judges, own entries.

## 8. Security boundaries

Realises: F-RAT-3, F-AGT-1, F-AGT-2, F-AGT-3, F-AGT-6, F-SHA-3, F-SHA-5, F-API-1

The section `factory/config.toml` `boundaries` names. It restates what the code already does and
must keep doing; it adds no promise beyond sections 5 and 6.

1. **Read authority.** Everything rating returns, shows or emits (scores, cells, worklists,
   `inspect` rows, member rows, `scores-changed`) is computed from attitudes that C1's checked reads
   return to the caller: `current`, `drafts`, `state` and C10's `members` and `spaces`
   (`sharing.spaces()` lists only the spaces the caller may read). A space or scale the caller may
   not read is never read or emitted from the index, named, counted or hashed into a print.
   IDs kept in host state from an earlier grant are not output. The `changed()` handler reads a
   print only for a space it obtained through those calls; a scale whose frame or print it cannot read
   emits nothing and holds the marker (section 6), never widening a read. Another member's ratings reach a page or caller only through C10 and only
   once F-RAT-3 lets the person's scores show. Files: `logic/src/c1.rs`, `logic/src/shared.rs`,
   `logic/src/lib.rs` (`changed`, `read_space_print`, `shared_scales`, the read calls of section 6).
2. **Agent role turns.** A rater or judge rates only through one awaited C1 `role-turn-detailed`
   (C5 session), in a local space (`local_only`), for a role the scale's frame enables
   (F-AGT-1, F-AGT-2), under its blind ask: the scale's title, one entry and the live dimensions,
   never another entry or rating. C1's `refused`, `unavailable`, `failed`, `claim-held` and
   `session-limit` are passed on as they are. A toolset caller outside the roles can only draft; its
   source is prefixed with its identity and the person confirms (F-AGT-3). Files:
   `logic/src/lib.rs` (`role_turn`, `ensure_role_item`, `local_only`, the draft path of `rate`),
   `logic/src/c1.rs` (`role_turn_detailed`, `declare_role`, `draft`).
3. **Direct rating authority.** `rate-as` refuses toolset agents and shared spaces before
   creating a rating; in a local space it passes only a host mod identity to C1 as `named-mod`,
   and passes `self_state_not_granted` from C1's older-grant self-state refusal unchanged. A mod agent's
   assessment needs the creator's current judge grant on that dimension; its
   opinion does not. C1 `attributions`, not source text, supplies the page's mod
   labels. The page's hidden state still filters all other voices (F-RAT-3).
   Files: `wit/world.wit`, `logic/src/lib.rs` (`rate_as`, `direct_rate_refusal`,
   `accepted`, `configure_agent_judge`, `attributions`), `logic/src/c1.rs`,
   `ui-src/src/App.tsx`, `tests/consumer_flow.py`, `tests/toolset_flow.py`.

Not protected or known limits:

- The old C2 `scales` response still includes rating and split counts for a shared scale for any granted C2 caller; the page uses `page-scales` for its hidden list.
- C2 `members` also carries each member's batch seq and received time to any granted caller; the page masks these until scores show inside a scale.
- Back accepts typed frame and dimension text loss as All scales does; while a rating is saving, Back waits for that save.
- A click on empty page space during a load is not recorded as a focus move; the loaded view can then focus its rating panel, where a digit rates the shown cell.
- A list field chosen during a scale load can leave the page when that scale opens, losing text typed there after the navigation began; no rating is stored.
- Back and Forward can reset text typed in the Space field from the address, as All scales does for typed frame and dimension text.
- Member batch detail is space-wide: with scores shown on one scale, it may change when a member shares only on another scale.
- `excluded` in a hidden member row can hint that a member shared conflicting batches, without revealing whether either batch held ratings.
- Refreshes can rebuild the creator's frame controls and role-dimension selector when any member's batch changes; this does not identify a rating.
- A scale with every dimension dropped counts as finished, and a “You, through <mod>” rating counts as the person's own; both match the open view's progress rule.
- The demo path still checks the old C2 `scales` count of at least 36 ratings to recognize a completed demo in the demo space.
- A frame or dimension save reads the newest record immediately before writing and checks its changed fields afterward, but C1 has no compare-and-set. A competing write after that check can still replace it without this page seeing the race until an event arrives.

- A refused `rate-as` can leave a cell subject and its index entry, while scales, cells, progress and worklists remain unchanged because no `rating.score` was recorded.
- A read through `attributions` or `inspect` may rebuild and write rating's operational cell index. This index holds checked cell references, not a rating or score, and the same grant still guards every read.
- A pending draft has no authenticated `named-mod` in C1. Its source may name a caller, but the page does not turn that text into an authenticated mod label.
- The `self_state_not_granted` pass-through in `rate-as` is checked by reading the `?` return path in C2. Fresh C1 approvals grant self state; only legacy stored grants can refuse, and watane-dev's single-answer-per-function fakes cannot provide the successive `get` answers needed to reach that refusal in a contract test. Sequenced fakes in watane-dev would allow that test (#153 P2.2).

`logic/src/attitudes_agg/` only computes over the attitudes it is handed and reads nothing itself,
so it is not a boundary.

## Decisions

Realises: F-SCO-6, F-RAT-3

| Rule in force | Reason | Cost to undo |
|---|---|---|
| Q1 Agent weight: each agent voice weighs as one author. | An agent voice is an author like any other; the lens sets its weight. | Low: a lens default. |
| Q2 Weighted spread: spread uses the included rating values, without lens weights. | The split marker says whether authors disagree, whatever their weight. | Low: a new `rating.cells` version. |
| Q3 Reveal: F-RAT-3 holds; the page reveals others after Dana rates every entry or deliberately opens scores. | A person rates before seeing others, so the room does not echo. | Medium: the page's hidden state. |

## Not designed yet

- A member's own entry on an open scale in a shared space (section 6, Shared spaces): not designed yet; the slice that needs it designs it.
