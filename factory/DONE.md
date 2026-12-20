

### S506 rating upkeep: S498 follow-ups (#102, #103)
Sketched 2026-12-13 by Deputy Scissors. Upkeep lane (size rule exempt): rating has no slice in flight. Builder Codex, reviewer Claude.
1. The per-entry role turn is pinned: it awaits the call, sends the right cell, keeps its button disabled until the answer, and names a refusal in the new words; the bulk action's arguments are pinned; P1.6's kept progress write is pinned (#102 P2.1, P2.2).
2. TECHNICAL lists `caller_unavailable` and `state_unavailable` among C2's codes, the `failed` message is neutral, and R2.1 has its known-limit line in TECHNICAL 6, Shared spaces (#102 P2.3, P2.4, R2.1).
3. Each api function has a contract step, or TECHNICAL names why one needs none (#103).
- Touches: `ui-src/`, `logic/src/demo.rs` tests, `tests/` (contract steps), `design/TECHNICAL.md`. Interfaces: none (C2-async unchanged).
- Constraints: each issue's text is its check; PR body `Fixes #102 #103` (Refs for any left in part).
Done 2026-12-14 (PR #105, 0a265768 rebase; builder Codex, reviewer Claude, 1 round: 0/6; ~1.2 h in flight). Digest: the per-entry and bulk role turns, the demo's progress save and every api function have tests that pin them; C2's new codes and R2.1 are in TECHNICAL. Fixes #102 #103; polish #106.

### S519: rating upkeep (#106)
Upkeep lane (exempt from the size rule). Builder Codex, reviewer Claude. Sketched 2026-12-14 by Deputy Rock, without its own spec-check (upkeep only).
1. Every item of rating#106 is done, or closed with why: P1.1 the demo comment and S506-2 brief cite TECHNICAL 6, Demo, not F-PAG-2; P1.3 the refusal assertion checks the whole sentence; P1.4 a contract step per shared-space refusal (`creator_only`, `not_in_shared_space`) in `tests/shared.json`, each red when its check is removed; P1.2 and P1.6 where cheap (P1.6 text change only); P1.5 needs nothing (polish).
- Touches: `logic/src/demo.rs`, `ui-src/src/App.tsx`, `ui-src/src/App.test.tsx`, `tests/shared.json`, `spec` TECHNICAL text (P1.6), `factory/tasks/S506-2.md`.
- Constraints: no new work on host streams, `https-stream`, durable requests or polling timers (the hold, above). PR body: `Fixes #106`.
Done 2026-12-14: rating#108 merged (Fixes #106). Demo cites TECHNICAL 6, the role alert reads once, the refusal sentence is pinned, and 9 shared-space refusal steps each catch their removed guard. Builder Codex, reviewer Claude, 1 round (0/2). Polish: S519 polish issue.

### S537: agent raters say why a turn could not start (async-first M3b2) + upkeep #112 #109
spec-check 7a4e1ab9 (Sonnet subagent, scoped to agent raters and C2: no contradiction beyond the lines this slice rewrites).
Story (AF5, ledger verbatim): "Alice updates to the watane release that drops `watane:host@0.1.0`, and every mod of the collection still works". Demo: "`demo/up.py --check` green on the new release". This part unblocks triage T, the last mod part.

Initiative part: async-first / M3b2 (copied 2026-12-15 by Deputy Rock): done. Ledger: https://github.com/civic-tech-pioneer/watane-mods/blob/c2eab85/initiatives/async-first.md. Builds on: M3a2 (done, attitudes S533).
Part, verbatim: "M3b2 (new 2026-12-15, D-AF5c): rating's agent rater turn reports attitudes' two new cases, `claim-held` and `session-limit`, to its caller apart from every other refusal, unavailability or failure, under the same names; scores, grants and its other behaviour unchanged; its contract tests pin each case".
Contract C1-async change (2026-12-14), provider attitudes, verbatim: "in addition to C1-async: a new role-turn form beside `role-turn` (amended 2026-12-15, S533 r1: `role-turn` and its 3-case `role-failure` stay unchanged so compiled consumers still link) returns a role failure with two more cases, `claim-held` (the role's claim on that item is held by a turn in flight; no second claim taken) and `session-limit` (the participant's live-session cap, from C5's `session-limit` code); every other refusal, unavailability or failure stays as it is; rating passes them through by type (C2-async), ranking under the same names (Cr-async)". Contract tests: "owned by attitudes: C1's conformance suite, one test per case". On attitudes main: `role-turn-detailed` returning `role-failure-detailed { refused, unavailable, failed, claim-held, session-limit }`.
Contract C2-async change (2026-12-15), provider rating, consumer triage, verbatim: "in addition to C2-async, replacing its pass-through promise for this case: rating's agent rater turn reports attitudes' `claim-held` and `session-limit` apart from every other failure, under those names; a case attitudes adds later needs a rating change again. Rating may change its role-turn failure in place at `mods:rating/api@0.2.0`: no compiled 0.2.0 consumer imports it (triage is on `mods:rating/api@0.1.0` until T; rating's own `tests/consumer` fixture moves with it)". Contract tests: "owned by rating: its contract tests, one per case".

Outcomes:
1. An agent rater's turn whose role claim on that entry is already held by a turn in flight fails as `claim-held` to a calling mod, and no second claim is taken; the page names it in a sentence that says what to do (F-AGT-1, F-PAG-3).
2. A turn refused because the participant's live-session cap is reached fails as `session-limit`, to a calling mod and on the page, apart from `unavailable` (F-AGT-1, F-PAG-3).
3. Every other refused, unavailable or failed turn, every score and every grant behaves exactly as on main; judges' turns (F-AGT-2) get the same two cases.
4. Upkeep: #112 (F-AGT-1 re-checked against its changed words, a test names it) and #109 (S519 polish P1.1, P1.2) closed by the PR.

Touches: wit/, logic/, ui-src/, tests/ (contract tests, `tests/consumer` fixture), design/FUNCTIONAL.md (F-AGT-1, F-PAG-3 wording: name the two cases), design/TECHNICAL.md (the C2 role-turn lines ~147, 177, 252, 259, 528 and the attitudes pin N1/N3). Interface changed: `mods:rating/api@0.2.0` role-turn failure, in place (C2-async change above).
Constraints: no new rating function beside `role-turn` (the consult's design: one name, one failure type); the two cases are mapped from attitudes' `role-failure-detailed` one for one; attitudes faked through watane-dev's Harness with all five cases. Size: small (~500 lines); reason: it unblocks triage T, the last mod part before release R, and carries rating's two open upkeep issues.
Done 2026-12-15: rating#115 merged (87e33810 rebase). An app calling rating's agent rater turn now hears `claim-held` and `session-limit` apart from every other failure, and the page says what to do; async-first M3b2 done. Fixes #112 #109 (P1.4 -> 118). Builder Codex (+F0.ci pin bump), reviewer Claude, 1 round (0/4); ~2.6 h in flight. Polish #116 (P1.1 accepted limit) #117 #118; attitudes#179 (session-limit wording).

### S550: rating upkeep (#116, #118, #117)
Upkeep lane. Sketched 2026-12-15 by Deputy Scissors, without a spec-check (upkeep: each item is its issue's own check). Builder Codex, reviewer Claude. Rating's main line waits: #60 (F-AGT-4, F-AGT-5) and #36 need a spec rule first.
1. Core first: #116 (contract tests pin role-turn's five failure cases with Harness fakes) and #118 (the `shared.json` add, remove and override refusals must fail for the creator-guard reason, not by accident).
2. Then #117 (the bulk role-turn test gets `claim-held` and `session-limit` rows).
- Touches: rating's tests and contract tests; `logic/` only if a pin shows a real gap. Interfaces: none changed.
- Protects: core (#116, #118), else polish.
- PR body: `Fixes #<n>` for each issue fixed, `Refs #<n>` for one fixed in part.
- Done 2026-12-15 (PR #122, rebase 94dd4bf5; builder Codex, reviewer Claude, 2 rounds: r1 1/4, r2 0/0; adversary not run (no boundaries), user-sim ACCEPTED). Fixes #117; Refs #116 (limit recorded), #118 (override limit recorded, TECHNICAL.md 606-608). Deputy decision: the narrowing in 6d67185 (add and remove only, plus AC2 for the override limit) accepted. Polish P1.1-P1.3 were commit and brief hygiene only, nothing filed.

### S562: rating upkeep (#118, #116)
Upkeep lane. Sketched 2026-12-16 by Deputy Scissors, without a spec-check (upkeep: each item is its issue's own check). Builder Codex, reviewer Claude. Small by nature (tests only): upkeep is exempt from the size rule.
1. #118: `tests/shared.json` add (step 10), remove (12) and override (13) each fail on their own result when the creator guard is removed, as S537-3 did for archive, set-dim and create.
2. #116: a Harness fake of `mods:attitudes/api.role-turn-detailed` pins each of rating's five C2 role-turn failure cases, if the Harness can reach the turn with a local scale; otherwise record the limit in `design/TECHNICAL.md` 6 "Role turn" and say so on #116.
- Touches: rating `tests/` (Harness fixtures), `design/TECHNICAL.md` only if #116 is recorded. Interfaces: none changed.
- Protects: core (test strength).
- PR body: `Fixes #<n>` for each issue fixed, `Refs #<n>` for one fixed in part (comment the parts still open on the issue).
- Done 2026-12-16 (PR #125, rebase ce63d4b9; builder Codex, reviewer Claude, 1 round: r1 0/4; user-sim ACCEPTED; adversary not run, boundaries empty). Fixes #118; Refs #116 (Harness limit recorded in design/TECHNICAL.md, C2 records and role wiring). rating's shared-space tests now fail on their own step when a creator guard is removed. Polish #126. ~1.5 h in flight.

### S573: rating upkeep: pin role-turn's five failure cases, remove's creator guard (#116, #126)
Upkeep lane. Sketched 2026-12-16 by Deputy Scissors, without a spec-check (upkeep: each item is its issue's own check). Builder Codex, reviewer Claude.
1. Guard first (#116): a test fakes attitudes' `role-turn-detailed` for each of its five failure cases and fails if rating reports any of them as another (claim-held as failed, say). If the Harness cannot reach the turn with a local scale, record the limit in `design/TECHNICAL.md` 6 "Role turn" instead and say so on #116.
2. #126: pin `ensure_creator` before the loop in `api.remove` (a test fails when it moves after it), and P1.2 to P1.4.
- Touches: rating `tests/`, `design/TECHNICAL.md`, `logic/src/lib.rs` only if a pin finds a bug. Interfaces: none changed.
- Protects: guard (#116), else polish.
- PR body: `Fixes #<n>` for each issue fixed, `Refs #<n>` for one fixed in part (comment the parts still open on the issue).
- Done 2026-12-16 (PR #129, rebase c0a990cf; builder Codex, reviewer Claude; 1 round: r1 0/3, adversary not run (boundaries empty), user-sim ACCEPTED; about 1 h in flight). Digest: `api.remove` keeps its creator guard before the loop, pinned by a test; the five role-turn failure cases stay pinned live by `tests/role_flow.py`, and why no Harness fake can reach them is recorded. Fixes #126; #116 closed by its fallback. Polish #130. Note (P1.3): the sketch's pointer "TECHNICAL 6 Role turn" should have read "C2 records and role wiring".

### S593: rating re-reads only the spaces that changed (initiative collective-stack, part P31)
Sketched 2026-12-19 (Deputy Scissors). Initiative part: collective-stack / P31, ready 2026-12-19 (ledger https://github.com/civic-tech-pioneer/watane-mods/blob/main/initiatives/collective-stack.md, story ST14, contract C1-SP; builds on P30, done 2026-12-19 in attitudes#212). Builder Codex, reviewer Claude; adversary on C1-SP use (the handler must never act on, store or emit anything about a space the caller may not read). Spec-check skipped: the decompose consults read this handler and its TECHNICAL section; the first task brings TECHNICAL to C1-SP before code.
Story ST14, verbatim: "Alice imports a 30-item backlog into triage on an app she has used for weeks (16 or more spaces with boards and imports), and it finishes about as fast as on a fresh app: work in her other spaces does not slow it". Demo (later, triage P29): triage's import page on a built-up preview.
Contract C1-SP, verbatim from the ledger: "C1 change, need level (attitudes designs it): a checked read tells the caller which of the spaces it may read changed since its last marker; never a space it may not read; an unknown or too-old marker answers \"re-read everything\". The bare `changed` event is unchanged." Contract tests: "owned by attitudes: a changed readable space is never omitted, also when writes coalesce; an unreadable space is never reported; an unknown or old marker answers re-read all". As built by S590 (attitudes#212, ed09c9d2): `api.changed-spaces: async func(marker: option<string>) -> result<change-set, string>`, `change-set { marker, spaces, reread-all }`, attitudes design/store/TECHNICAL.md 7 (:436-456).
Ledger part, verbatim: "rating scopes its handling of `changed` to the readable spaces that changed (C1-SP), falling back to the full walk when told to re-read everything; scores and `scores-changed` the same with and without scoping; C2 unchanged"
1. On C1's `changed`, rating calls `changed-spaces` with its stored marker and re-reads only the spaces it names; on `reread-all` (or a failed read) it falls back to today's full walk. A write into one space in a home with 16+ other spaces costs rating's handler work in proportion to that one space (a slow test with a stated tolerance, beside the full-walk case).
2. Same answers with and without scoping: scores and the `scores-changed` events (C2 unchanged) are the same as with the full walk, over a run of writes across several spaces, including coalesced writes and an unknown or old marker.
3. The marker is kept per capability in host state; a lost, malformed or old marker only costs one full walk, never a missed change.
4. rating runs its own C1 suites against the real attitudes `ed09c9d2` build, and they stay green (deputy ruling on review r1, P1.5).
- Touches: rating `logic/src/lib.rs` (`changed` handler, :50, :2009, the space print), the C1 contract test wiring, `design/TECHNICAL.md` (Event volume, :478).
- Leaves out: any change to C1, C1-SP or attitudes; the triage demo and regression (P29).
- Protects: core (no missed change after scoping).
- PR body: Refs the ST14 issue if any; on merge the deputy writes done on this part's line.
- Done 2026-12-19 (PR #132, rebase 9c6df8a8; builder Codex, reviewer Claude; 3 rounds: r1 4/7, r2 1/3 (stalled, ruled), r3 0/2; adversary BREACHED r1 (index ahead of marker, fixed), BREACHED r2 (restored frame, accepted R2.1), HELD r3 under new TECHNICAL 8; user-sim ACCEPTED r3; R2.1 R2.2 accepted (TECHNICAL 6 Not protected); follow-ups #133 #134 #135, attitudes#215; section 8 fix #137; about 11 h in flight). Digest: a write in one space no longer makes rating re-read every space: it re-reads only the spaces changed-spaces names (about 10x faster on a 17-space home), with a full walk on a lost or old marker. P31 done.

### S600: people first in rating: a person's rating replaces the agents' on that cell (Initiative part: dogfood-triage / R1, done)
Main line (dogfood-triage is the main line until the first real triage session, target Wed 2026-12-23; the human, ledger Intent). Sketched 2026-12-19 ~18:30 UTC by Deputy Scissors. Builder Codex, reviewer Claude. No spec-check of its own: the decompose round 1 consults (ranking, rating, triage, attitudes) read the owning sections; the first task writes the new requirement ids. Must merge before triage T3 builds (a new lens enum case). The adversary runs if the diff touches design/TECHNICAL.md section 8's files.
Ledger: https://github.com/civic-tech-pioneer/watane-mods/blob/main/initiatives/dogfood-triage.md. Story, verbatim:
| 4 | DT3: Merlijn drags two items and pins a top item; the order is the agents' order with the fewest moves keeping his relations, the pin stays first while agents work, his score replaces the agents' on that cell, strong agent disagreement shows as a worklist question; people-first is the board's default lens | triage's page, Attitudes to confirm | K1 (ranking), R1 (rating), A1 (attitudes lens name and switch), T3 (triage) | agreed; K1a, R1, A1 ready now (beside DT1: no shared part); T3 after K1a, R1, T1 |
Part, verbatim:
| DT3 | rating | R1: a people-first lens beside people, agents and both, for every caller: on each entry and dimension where a person has a current rating, only people's ratings count; else the agents'. Divergence and its worklist item stay | V3 "Disagreement is a result"; "which of them count is the reader's lens, never a mode"; V6 "One interface, three callers" | none | no | ready; must merge before T3 builds (new enum case) | |
Contract, verbatim (the ledger is its one home):
| C-pf-rate | rating | triage, any mod or toolset agent | Wherever rating reads through a lens (scores, cells, splits, divergences, quadrants, the worklist, the ratings behind a number) it offers a people-first lens beside people, agents and both. On each entry and dimension where a person has a current rating within the lens's basis, only people's ratings count there; where none has, the agents' ratings count. Every result says which lens it used and, per cell, whether people or agents decided it. The agents' ratings stay readable behind the number. A divergence of 2 or more stays a divergence and a worklist item. A person's decline on a cell is not a rating, so the agents' ratings still count there. The same attitudes give the same numbers on every home. | rating: core suite (one person and two agents, agents only, mixed cells, divergence row), shared suite, consumer fixture | agreed 2026-12-18 (round 1, rating and triage) |
| C-pf-lens | attitudes | ranking, rating, triage | A reader can choose a "people first" lens; each aggregate reports it as the lens it used; what precedence means is that capability's own aggregate; the shared lens switch offers it, alike on every page that asks; compiled consumers keep linking. | attitudes-agg (the lens named in results), a ui-kit page test for the switch | agreed 2026-12-18 (round 1, attitudes; ranking and rating need it only for their pages) |

Outcomes:
1. Under a people-first lens, on an entry and dimension where a person has a current rating, the score is the people's; where none has, the agents'; every result says the lens it used and, per cell, whether people or agents decided it (C-pf-rate, new F ids).
2. The lens is offered wherever rating reads through a lens: scores, cells, splits, divergences, quadrants, the worklist and the ratings behind a number; the agents' ratings stay readable behind the number (C-pf-rate).
3. A divergence of 2 or more stays a divergence and a worklist item; a person's decline on a cell is not a rating, so the agents' still count there (C-pf-rate).
4. The core suite (one person and two agents, agents only, mixed cells, divergence row), the shared suite and the consumer fixture pass; existing lenses give the same numbers as before, and the same attitudes give the same numbers on every home.

- Touches: rating `logic/`, `wit/` (C2: an additive lens case), `ui-src/`/`ui/` only if the page offers the lens, tests and the consumer fixture, `design/FUNCTIONAL.md`, `design/TECHNICAL.md`. Interfaces: C2 additive (consumers: triage T3, any mod or toolset agent).
- Constraints: R1b (stating as the person's under A2's allowance) and the shared lens switch (A1) are not in this slice.
- Done 2026-12-19 (PR #139, rebase 5ed06dd2; builder Codex, reviewer Claude; r1 2/9, r2 0/3 approve; C2 is now mods:rating@0.3.0 (triage re-pins in T3); adversary HELD, user-sim ACCEPTED; ~2 h in flight). Under the people-first lens a person's rating on a cell replaces the agents' there, in score, quadrant and worklist, and every result says which lens and who decided. Polish: #140.

### S604: rating's page offers "people first" through the shared kit's lens switch (upkeep, polish; C-pf-lens; attitudes#225)
Sketched 2026-12-19 ~21:10 UTC by Deputy Rock. Upkeep lane: S600 (R1) accepted a hand-written lens switch "until A1" (S600 r1 P1.6); attitudes S602 (A1) merged f7ff9064, so the kit switch now offers people first. Builder Codex, reviewer Claude. No spec-check of its own (Deputy decisions).
1. rating's page copies the shared UI kit from attitudes at f7ff9064 or later (`scripts/copy-ui-kit.py`), and `copy-ui-kit.py --check` passes for rating's copy against attitudes main; the CI pin of attitudes moves to that commit.
2. The page's Voices choice is the kit's `LensSwitch`, with "People first" selected and shown exactly as on Attitudes' page; the local switch and its A1 comment are gone; "People decided" / "Agents decided" still shows per cell under people first once scores show (F-RAT-3 unchanged).
3. The page tests that killed S600's four mutants still pass on the kit switch.
- Touches: `ui-src/` (kit copy, App.tsx, tests), `ui/` (rebuilt), CI's attitudes pin. Interfaces: none.
- Constraints: no logic or WIT change; no visual change beyond the switch now being the kit's (the design is the kit's own page test and Attitudes' page).
- Done 2026-12-20 (rating#142, 870924dd): rating's page Voices switch is the shared kit's LensSwitch, offering People first exactly as Attitudes does. Builder Codex, reviewer Claude, 1 round (0/1). ~12 h in flight (2026-12-19 21:20 to 12-20 09:20 UTC). Polish rating#143.

### S609: adding items costs reads for the items added, not for the whole scale
Main line. Sketched 2026-12-20 by Deputy Scissors, no separate spec-check: it changes cost, no FUNCTIONAL text, and C2 is unchanged. Builder Codex, reviewer Claude.
Initiative part: collective-stack / P36 ([ledger](https://github.com/civic-tech-pioneer/watane-mods/blob/main/initiatives/collective-stack.md), line P36). Ledger verbatim: "P36: adding items to a scale costs attitudes reads in proportion to the items added, not to the items already on it; opening a scale or allowing a kind declares to attitudes only when its declared kinds change; scores identical (D29; C2 unchanged)". Story ST14: "Alice imports a 30-item backlog into triage on an app she has used for weeks (16 or more spaces with boards and imports), and it finishes about as fast as on a fresh app: work in her other spaces does not slow it". Builds on P34 (triage S607 spike, triage#161: `rating.add` makes ~1,900 `attitudes.get` for 30 subjects; `matching_entry` walks `entries()` per subject, `ensure_kind` loops INCLUDEs again; `open_scale` and `allow_kind` re-declare each time). Contracts: C2 unchanged; C1 as consumer. The demo also needs attitudes P35 (later slice).

Outcomes:
1. Adding 30 new items to a scale that already holds 30 makes attitudes reads in proportion to the 30 added, not to the 60 on the scale; a kept test counts the attitudes calls of `add` at two scale sizes and fails when the count grows with the existing entries (V4).
2. Adding an existing subject still finds its entry (no duplicate), and every score, quadrant and `scores-changed` is identical to main's for the same attitudes (V7, F-RAT ids the change touches).
3. Opening a scale or allowing a kind whose declared kinds did not change makes no `attitudes.declare` call; a change still declares.
4. The PR body gives `add`'s attitudes call count and time for 30 items fresh, before and after.

Touches: rating `logic/` (add, entries lookup, ensure_kind, open_scale, allow_kind), `tests/`, `design/TECHNICAL.md` (the add cost line).
Constraints: no C2 change; edit no provider file; an attitudes bug goes to attitudes as an issue.
- Done 2026-12-20 (rating#145, ce075139): adding items to a scale costs attitudes reads for the items added, not the whole scale (93 calls for 30 items, was 1,458 / 4,158 on main), and opening a scale or allowing a kind declares only when its kinds change. Builder Codex, reviewer Claude, 2 rounds (r1 1/3, r2 0/2). Accepted R1.1-R1.3 (TECHNICAL 6, 8.1). Polish #146-#148. ~10 h in flight.
