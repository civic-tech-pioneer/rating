# S248 C2 design for deputy decision

Status: blocked before code. The proposed public contract below follows `design/TECHNICAL.md` 6 and the S248 sketch. Names are provisional until the C1 voice issue below is resolved.

## Proposed `mods:rating@0.1.0` API

All calls return `result<_, error>`. `error` distinguishes invalid input, not found, permission denied, unapproved attitudes kinds, and dependency failure. Scale, dimension, entry, and subject IDs are strings, matching C1. `milli` is `u32` in [1000, 9000] for ratings; overrides accept [1, 9000]. The frame has title, purpose, entry policy, optional preset, archived flag, rater profiles, judges with profile and dimension IDs, and muted agent voices. A dimension has name, description, low/high anchors, direction (value/factor/cost), weight in positive milli, and dropped flag. A lens selects people/agents/both and opinions/assessments/both.

| Call | Inputs → output | Authority |
|---|---|---|
| `scales` | `(space, archived) → list<scale-row>` | readable space |
| `open-scale` | `(space, frame, preset?) → scale-id` | caller becomes creator |
| `get` | `(scale-id) → scale-view` | readable scale |
| `set-frame`, `archive` | `(scale-id, frame)`; `(scale-id, bool)` | creator |
| `set-dim` | `(scale-id, dimension) → dimension-id` | creator; dropped flag retains history |
| `add`, `create`, `remove` | `(scale-id, list<subject-id>)`; `(scale-id, title, body?, link?) → subject-id`; `(scale-id, list<subject-id>)` | entry policy; remove by creator |
| `rate`, `retract` | `(scale-id, subject-id, dimension-id, rating-or-declined, basis, mode, source?)`; `(scale-id, subject-id, dimension-id, mode)` | caller identity checked; `mode` is state or draft, never arbitrary voice |
| `override` | `(scale-id, subject-id, milli?)` | creator |
| `scores`, `cells`, `worklist` | `(scale-id, lens) → list<score-row>`; `(scale-id, lens) → list<cell-row>`; `(scale-id, lens, taker?) → list<work-item>` | checked reads; taker must be the caller identity |
| `inspect` | `(scale-id, subject-id, dimension-id?) → list<rating-history>` | checked read; includes declines, retractions, pending drafts |

`score-row` contains subject, score/override/place, value/factor/cost, per-dimension contributions, missing sides, splits, divergences, and quadrant. `cell-row` contains count, mean, sample spread, split and divergence, with authored dots. `work-item` contains cell, need, reason, priority. `scores-changed(scale-id)` is emitted after a successful effective change and after the C1 `changed()` callback re-reads the affected scale; it carries no private ratings. The page and other mods call the same exported API. The world imports C1 `api` and `changes` and C5 `sessions`, plus the host caller/state interfaces. The page submits person ratings as C1 drafts and links to the attitudes page for confirmation.

## Blocking C1/C2 mismatch

S248 requires two rater profiles and an effort judge to rate in **three distinct agent voices**, each shown separately and counted as a separate author. C1 as built (`../attitudes/wit/attitudes.wit`, `../attitudes/design/TECHNICAL.md` 7) accepts `state(..., voice)` only when `voice` is derived from the immediate authenticated host caller. All calls made by rating to attitudes therefore have the same `agent:<rating identity>` voice. A caller-supplied profile name or source provenance does not change author or voice. C1 deliberately prevents impersonation. The C2 `rate(..., voice)` proposal cannot be implemented as written on C1, and using provenance to split voices would weaken the C1 identity guarantee and give incorrect lens/author semantics.

**Question:** Which cross-project contract should represent the two raters and judge as distinct authenticated authors? Recommendation: add an attitudes-owned role/agent voice delegation contract, bound to approved profiles and the rating mod, with host-verifiable session identity; then rating imports that new C1 operation. This costs a C1 revision and an attitudes slice, but keeps author and voice trustworthy. Alternative: one rating mod voice with profile in source provenance, which is cheap in code but loses the required independent authors, agent counts, and per-judge voice, so it changes S248's outcomes. Do not silently use that alternative.

Once the deputy fixes that contract, the exact WIT records can be frozen in `design/TECHNICAL.md` 6 and `wit/world.wit` before implementation. The rest of the design stays open to either resolution.
