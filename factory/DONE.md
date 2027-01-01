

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

### S628: a rating counts at once, and other mods can rate as the person or as an agent (Initiative part: dogfood-triage / R4, done)
Main line (story DT3). Sketched 2026-12-26 by Deputy Scissors. Builder Codex, reviewer Claude. The adversary runs: it changes who may state (the security section of design/TECHNICAL.md). No spec-check of its own: a consult read the owning sections; what it found is under outcome 6.
Ledger: https://github.com/civic-tech-pioneer/watane-mods/blob/main/initiatives/dogfood-triage.md. Part R4; builds on attitudes A4 (S626, attitudes#237); triage T10 builds on this slice.
Story and demo: Merlijn scores a cell on triage's board and it counts at once as his; the "holds up" answers triage carries over count at once as triage's. This slice gives triage the rating calls for that, and does the same on rating's own page.
Contract C-state (provider attitudes), verbatim: "In a local space, a mod approved to write a kind can state and retract attitudes of that kind as the participant's or as an agent's, as it says, and each counts at once. When it acts for another mod it can name that mod; the participant and every reader see both. The named mod is the caller's word, not checked. Agent statements made for different mods on one subject and kind stay current side by side. An approval given before this exists does not allow statements as the participant's until the participant, told what it means, allows that; what it allowed before still works. A shared space refuses direct statements by mods as today. Existing calls and compiled consumers are unchanged."
Contract C-rate-state (provider: this slice), verbatim: "Another mod states and replaces a rating through rating's interface as the person's or as an agent's, as it says; it counts at once and names that mod. An agent's assessment counts only on a dimension the creator gave that voice to judge, and the creator can give it. A person's coding agent through the toolset still drafts. Shared spaces: F-SHA-2. (Retract narrowed out: F-RAT-6, and no story needs it.)" Contract tests: person and agent, two mods side by side, judge named and not named, toolset still drafts, shared refusal.

Outcomes:
1. On rating's page a rating counts at once as the person's, by number key, button or slider, with no visit to Attitudes; rating the cell again replaces it, and the progress and hidden-score rules hold as today (F-AGT-6, F-RAT-1, F-RAT-3).
2. Another mod granted rating's interface states and replaces a rating as the person's or as an agent's, as it says; it counts at once. The mod named to attitudes is the caller identity the host gives rating, never an argument. Two mods' agent ratings on one cell both count and each replaces only its own; inspect, cells and history show the voice and the mod (F-AGT-6).
3. The creator can give another mod's agent voice a dimension to judge, and take it back, on the page and through the interface. That mod's assessment counts only there; its opinions count without it. The creator can mute the voice (F-AGT-2).
4. A person's coding agent through the toolset still only drafts: asking to state is refused and stores nothing. In a shared space every other mod is refused, as today (F-AGT-3, F-SHA-2).
5. When attitudes refuses because the participant has not yet let rating state as them, the call returns that refusal by name and stores nothing, never a silent draft. The page says so, keeps the chosen number, and links to the approval on Attitudes. Drafts made before this slice stay pending and confirmable (F-AGT-6).
6. design/TECHNICAL.md says what the code does; today it still says outside callers submit drafts only, that `draft=false` returns `caller_requires_draft`, and that F-AGT-6 is not designed yet. Its security section gains a Not protected line: a mod granted rating's interface can rate as the person through rating once rating may, and rating does not check that the person acted. A consumer compiled against the current WIT runs unchanged, draft calls included (F-AGT-6).

- Rulings: a mod's agent rating counts as one agent rating of the cell in the worklist's counts; it never marks the entry as rated by the person (F-WRK-1, F-WRK-2, F-RAT-3).
- Design (`deputy compares`; the page's existing panel, kit and tokens, no new layout). Who: a person rating a list by keyboard. After a rating the panel moves on as it does today and the cell reads as rated, not as a draft; no text tells them to confirm. When rating may not state yet: "Rating can't state as you yet. Allow it on Attitudes, then rate again." with the link. Judges: the existing judge list also takes a mod that has rated this scale, by name, with its dimension. A rating by another mod reads "You, through <mod>" or "<mod>, agent". Works at 375 px and by keyboard.
- Touches: `wit/world.wit`, `wit/deps/attitudes/`, `logic/src/`, `ui-src/`, `ui/`, `tests/`, `design/TECHNICAL.md`, `check.sh`, `.github/workflows/factory-ci.yml` (watane pin 0.1.5-rc.9 to the published 0.2.0, Linux archive digest `4c96781a9c88bc3dfa56696dcef1fea3f3130f13dde118fee3573a761cbb9d68`).
- Constraints: additive to C2, so triage's compiled copy keeps working until T10; changing `rate`, `role-config` or `scale-view` breaks it, so add calls instead. How a caller says whose rating it is, is yours to design, as small as it can be and close to attitudes' `state-as`. Until attitudes#237 merges, pin its branch commit; the last commit before merge pins attitudes' `main`. No proof that the person acted, no per-action prompt. Leaves out: retract from another mod, and any change in attitudes, ranking or triage.
- Done 2026-12-26 (PR #151, rebase 819694d7; builder Codex, reviewer Claude; 2 rounds: r1 1/11, r2 0/6; gate about 20 minutes; 4.9 hours in flight).
Digest: a rating on rating's page counts at once; another mod can rate as you or as its own agent, and is named; you can let a mod's agent judge one dimension, take that back or mute it.

### S633: a person changes a rating on rating's page, and a link opens the right cell (#154, #155, #153, #152) — done
Main line: gaps in F-RAT-1, F-AGT-6 and F-API-1 that the first weeks of dogfooding meet, one of them asked for by triage. Sketched 2026-12-27 by Deputy Scissors. Builder Codex, reviewer Claude. No spec-check of its own: no requirement changes. The adversary runs on one question: does a link or a re-rate show a score that F-RAT-3 hides?
Story: Merlijn follows "from triage: rating score" to the item it came from, sees his own rating there, and changes it on the spot.

Outcomes:
1. On rating's page a person changes or takes back their own rating of any cell they rated, where they see it, by number key, button or slider; it counts at once and replaces the old one, with no visit to Attitudes (F-RAT-1, F-AGT-6).
2. An address with a space, a scale and an entry opens that scale at that entry; with a dimension too, that cell. An unknown or unreadable space, scale or entry says so in one line, without telling which exist, and leaves the page usable. The address follows what the person opens, so it can be copied (F-API-1).
3. Neither shows anything F-RAT-3 hides: for a person who has not finished rating, the link lands on their own rating or on the empty cell, never on scores, counts or other people's ratings, and opening them stays a choice (F-RAT-3).
4. The creator mutes any mod or voice that has rated the scale, also one with opinions only, from the page (#152, F-AGT-2).
5. The points of #153, its two accepted risks recorded in TECHNICAL 8 included.

- Design (`deputy compares`; the page's existing panel, inspection, kit and tokens, no new layout). Who: a person who changed their mind about one number. The inspection of a cell opens with "Your rating: 7" and the same 1 to 9 control as the worklist, set to that value, with a quiet Retract; after a change the row reads the new value and "Counts now." stands by the control until the next action. A linked entry is scrolled into view, marked with the kit's focus ring and has focus. Works at 375 px and by keyboard.
- Touches: `ui-src/`, `ui/`, `logic/src/`, `tests/`, `design/TECHNICAL.md`. `wit/` only if the page cannot learn something it needs, and then as an added call.
- Constraints: C2 stays as it is for its callers (triage compiles against it). The address form follows the one attitudes and deliberation use (`?space=…`); say in the PR body what triage should link to. Leaves out: any change in triage or attitudes.
- PR body: `Fixes #154`, `Fixes #155`, `Fixes #153`, `Fixes #152`; `Refs` with what is open for one fixed in part.
- Done 2026-12-27 (PR #157, rebase e0105770; builder Codex, reviewer Claude; 5 rounds: r1 4/11, r2 1/8, r3 1/8, r4 1/4, r5 0/6; gate 16 minutes; 9 hours from PR to merge). Digest: a person changes or takes back a rating on rating's page, a link opens the right cell, any mod that rated can be muted, and a whole scale can be rated by number keys while others rate too.

### S637: a creator can edit a scale while others rate it, and the list of scales gives nothing away (#160, #158, #159, #133) — done, #133 not reproduced
Main line: gaps in F-SCL-3, F-SCL-8, F-PAG-2 and F-RAT-3 that dogfooding meets as soon as agents rate beside a person. Sketched 2026-12-27 by Deputy Scissors. Builder Codex, reviewer Claude. The adversary runs on one question: does the list, or any event or reply behind it, tell a person who has not finished a scale that others rated it (F-RAT-3)?
Story: Merlijn rewords a dimension while two agents are rating his scale. What he typed is still there when he presses save. In the list he sees how far he is on each scale, and nothing about the others until he is done.

Outcomes:
1. While ratings of others arrive every second, a person types in any field of the frame editor, an existing dimension or the entry form, and neither text, choice, caret nor focus is lost; saving stores exactly what the field shows. A field they did not change still takes a new value from elsewhere. When someone else changed the same field meanwhile, the person's text stays and the page says so in one line before it is overwritten (#160, F-SCL-3, F-PAG-2).
2. The list shows ratings and split cells only for a scale the person finished or opened on purpose; for any other it shows "3 of 12 entries rated", their own progress. The page does not receive more than it shows if C2 can leave it out without changing for its other callers (#158, F-RAT-3).
3. Opening a scale by link puts focus on the rate panel, as opening it from the list does, except when the link names an entry (#159 P5.1). A person who rates with the slider keeps it after each rating (P5.3).
4. `scores-changed` names only scales a caller was given (#133).
5. The other points of #159; its accepted risk R5.1 is fixed by hiding before the call, not recorded.

- Ruling: F-PAG-1 (the list shows counts) and F-RAT-3 (nothing reveals others' ratings) contradict each other for an unfinished scale. F-RAT-3 wins, as the page of the scale already does; this slice words F-PAG-1 to match.
- Design (`deputy compares`; the page as it is, no new layout). Who: a creator who edits in the middle of traffic. The only new text is the progress in a list row, in the same place and style as the counts, and one hint line under a field that changed elsewhere: "Changed elsewhere to <value>. Saving replaces it." Works at 375 px and by keyboard.
- Touches: `ui-src/`, `ui/`, `logic/src/`, `tests/`, `design/FUNCTIONAL.md` (F-PAG-1), `design/TECHNICAL.md`. `wit/` only as an added field or call.
- Constraints: C2 stays as it is for its callers (triage compiles against it). One rule for all fields, not a guard per field; the digit rule of S633 stays as it is: a digit rates only where focus is. The test of outcome 1 runs on the real page with events in every order against the replies. Leaves out: #134 and any change in triage or attitudes.
- PR body: `Fixes #160`, `Fixes #158`, `Fixes #159`, `Fixes #133`; `Refs` with what is open for one fixed in part.
- Done 2026-12-27 (PR #162, rebase 4a8a7337; builder Codex, reviewer Claude; 2 rounds: r1 7/11, r2 0/7; 4 hours from PR to merge). Digest: a creator edits a scale while others rate and loses nothing, an open scale catches up in a fifth of a second, and the list of scales shows only the person's own progress until they finished or opened the scores.

### S642: rating never stores or drops an edit without a word, and the members panel gives nothing away (#164, #163) — done
Main line: gaps in F-SCL-3, F-SCL-8, F-PAG-2 and F-RAT-3 found in use of S637. Sketched 2026-12-27 by Deputy Scissors. Builder Codex, reviewer Claude. The adversary runs on one question: does the members panel tell a person whose scores are hidden that a member rated (F-RAT-3, F-SHA-5)?
Story: Merlijn mutes an agent while a new title is half typed; the title stays a draft. When a colleague's change stops his save, the button says so.

Outcomes:
1. Mute and unmute change the muted list and nothing else, over the newest stored frame (#164 P2.1).
2. A save that did not store says so at the button, names the field, and takes the person to it; a second press stores it. A save that lost a race to another tab says the same instead of showing a field that flips back (P2.2, P2.7).
3. After the demo jump, All scales and Back, focus is where F-PAG-9 and TECHNICAL 6 want it; nothing flashes while a scale loads; a picked cell's panel is in view at every width (P2.3, P2.4).
4. While a person's scores are hidden, the members panel shows who the members are and whether each home was reached, without batch number and time; both show with the scores. F-SHA-4 says so (#163).
5. The other points of #164. Showing scores holds for a scale until Hide scores or a reload, in the list and in the scale alike (P2.5).

- Ruling: F-SHA-4 and F-RAT-3 contradict each other while scores are hidden; F-RAT-3 wins, as it did for the list (S637).
- Design (`deputy compares`; the page as it is, no new layout). Who: a creator in the middle of other people's traffic. Beside the pressed button, in the page's alert style: "Not saved: Purpose changed elsewhere. Press Save again to replace it." A list row reads "Backlog · 1 of 2 entries rated", the entry count once. Works at 375 px and by keyboard.
- Touches: `ui-src/`, `ui/`, `logic/src/`, `tests/`, `design/FUNCTIONAL.md` (F-SHA-4), `design/TECHNICAL.md`.
- Constraints: C2 stays as it is. One save path for every write of a frame or a dimension, no guard per button. The digit rule of S633 and the draft rule of S637 stay. The agent mock is pinned at 1b0843a34f35e7d85a48fede5907d140e78e5060 of civic-tech-pioneer/agentic-harness wherever a test names it. Leaves out: compare-and-set in attitudes.
- PR body: `Fixes #164`, `Fixes #163`; `Refs` with what is open for one fixed in part.
- Done 2026-12-28 (PR #166; builder Codex, reviewer Claude; 5 rounds: r1 2/15, r2 1/11, r3 2/6, r4 0/4, r5 0/0; 8 hours from PR to merge). Digest: a save that did not store says so at the button and the field, muting an agent leaves a half-typed title alone, loading never takes the cursor from the person, and the members panel does not give away who rated. Leftovers #167.

### S645: ratings keep saving fast while others rate, and the last small gaps on rating's page (#167, #134, #135, #140, #146, #147)
Upkeep, within the cap (after S628, S633, S637 and S642). Sketched 2026-12-28 by Deputy Scissors. Builder Codex, reviewer Claude. The adversary does not run: no boundary changes.
Story: Merlijn rates eight cells with the number keys while a colleague rates too. His ratings are stored as fast as when he is alone, and after the last one he sees where he is.

Outcomes:
1. Eight ratings typed in a row, with one outside rating a second, are all stored within twice the time they take on a quiet scale (today about 50 s). Find the cause first and write it in TECHNICAL; a kept probe measures both. None is lost or stored twice, and the page still shows the outside ratings.
2. The rated count never says all entries are rated while ratings are still being saved.
3. After the last digit of a scale, the heading that gets the focus is in view at 375 and 1280 px.
4. A dimension that was dropped in another tab while it is edited: Save says so beside its button and stores nothing until the person presses again or restores it.
5. When one scale's read fails for a moment, its change still reaches the subscribers on the retry, also when another scale of the same space was read (#134).
6. The rest of #167, except the check in a headed browser (r2 P2.9) and the ids of `openedScales`; the missing tests of #135, #140, #146 and #147.

- Design (`deputy compares`; the page as it is, no new layout). Works at 375 px and by keyboard.
- Touches: `ui-src/`, `ui/`, `logic/src/`, `tests/`, `design/TECHNICAL.md`.
- Constraints: C2 stays as it is. The digit rule of S633, the draft rule of S637, and the focus and Escape rules of S642 stay: change no line of them unless an outcome needs it, and say so in the PR. Order: a rating the person typed later on the same cell wins. Leaves out: any change in attitudes; if outcome 1 needs one, stop and say what.
- PR body: `Fixes #134`, `Fixes #135`, `Fixes #140`, `Fixes #146`, `Fixes #147`, `Refs #167` with what stays open.

Digest: rating#169, b9689880, 2026-12-28. Eight ratings in a row are stored in 0.42 to 0.57 s on the real programs, alone or with an outside rater (main 0.94 to 1.16 s); a refused rating stays told under its entry's title; a failed read no longer loses a scale's change. Closed #134, #135, #140, #146, #147; #167 stays open for the headed browser check and the ids of `openedScales`; leftovers #170.

### S649: rating works when installed from a publisher (for dogfood-triage / T13)
Main line, ahead of the rest: no published version of triage, rating, ranking or deliberation can write to Attitudes, so no published install can hold a board. A mod from a folder runs as `local/<slug>`, one from a publisher as `<publisher key>/<slug>`, and the mods write `local/<slug>` as a constant; attitudes refuses a kind its caller does not own (`kind_not_owned`). Sketched 2026-12-30 by Deputy Scissors. Builder Codex, reviewer Claude. The adversary runs. No spec-check of its own. Why this way, with the traps found: https://github.com/civic-tech-pioneer/ranking/blob/main/factory/decisions/D003-own-identity.md

Outcomes:
1. Every kind, voice, role and source rating owns carries its installed name: scales, entries, scores, drafts, judges, muted voices, the worklist, what it declares to attitudes (C1), and the caches of what it declared.
2. Under a publisher's name a person opens a scale and rates; a role rates; another mod rates in its own voice; the creator lets a mod judge, mutes a voice and takes a score back; the counts are right after each step (served).
3. The page shows, filters and labels voices the same under both names. It gets rating's name from rating's own logic, not from an address or a build setting.
4. The recorded demo runs under both names: only the fields that name the mod and its kinds are bound, the recorded answers stay as they are.
5. As `local/rating` nothing changes: a home made by the version before this slice opens, reads and counts as before.

- Rulings: the own name comes only from the host's `caller.self-identity`, read through one helper; when it fails the call refuses, it never falls back to `local/`. Who called (`caller.identity`) stays a separate question. Names under `local/<slug>` stay byte for byte as they are, so a home that runs the mod from a folder keeps reading its data. No stored record, id or approval is rewritten. Moving data from a `local/` install to a published one is not part of this.
- Served check: attitudes S648 builds a small runner that installs built mods as signed releases under a throwaway key, headless on Linux. When it is on attitudes' `main` or passes on `slice/S648`, use it for the outcome marked (served); otherwise land the unit tests, say so in the PR, and do not build a second runner.
- Known places: `logic/src/model.rs` 6 to 18; `logic/src/lib.rs` 119, 592, 938, 944, 2204, 2215, 2314, 2325; `ui-src/src/App.tsx` 212, 291, 299, 988; `ui-src/public/cassettes/`. Look for more. A check in the gate fails on a new `local/rating` outside tests and recordings.
- Touches: `logic/src/`, `wit/` (at most one added read), `ui-src/`, `ui/`, `tests/`, `design/TECHNICAL.md` (the known limit goes), `design/LOG.md`.
- Leaves out: other mods, publishing, a version bump.
- Done 2026-12-30 (PR #173, rebase a3cca048; builder Codex, reviewer Claude; 2 rounds: r1 1/7, r2 0/4; about 6.8 hours in flight).
Digest: rating works when installed from a publisher; scales made as `local/rating` open as before.

### S653: rating's checks finish well within their limit again (upkeep, guard: rating#171)
Outside the upkeep cap: `gate` on `main` was cancelled at its 30 minute limit after S649 (run 52787438094) and after #169, with no failing test. On a slow runner the same checks take 1.5 times as long, so any merge can turn `main` red. Sketched 2026-12-30 by Deputy Scissors. Builder Codex, reviewer Claude. No adversary: no boundary is touched. No spec-check: no contract changes.

Outcomes:
1. Every test and check that runs today still runs on every pull request and every push to `main`, none skipped, shortened or loosened. The PR lists each step of today's `check.sh` with the job that runs it now, and a check in the gate fails when a `tests/*_flow.py`, `regress_*.py`, `adv_*.py` or `served_*.py` file runs in no job.
2. The longest job takes at most about 12 minutes on a normal runner and under 20 on a slow one, measured on at least three CI runs.
3. `./check.sh` without arguments still runs everything in order, for a person and for a builder's machine; `./check.sh <group>` runs one group.
4. A red group is as visible as a red gate: its own check with a name that says what it covers, and one job that is green only when every group is.

- How, unless you find better: the served proofs as parallel groups in a workflow file of their own, as triage's `s355-proof.yml` does; `gate` keeps the fast checks, the contract tests and the page tests. The mods are built once per job, not once per proof, where the proofs allow it. The time tests (S351, S593, S637, S645 fast rate) run alone in their job, so that a neighbour cannot slow them.
- Touches: `check.sh`, `.github/workflows/` (a new file; in `factory-ci.yml` only rating's own steps), `AGENTS.md`, a small check in `tests/`. Not `tests/served_S649.py`, `ui-src/` or `logic/`: slice/S649-fix edits those.
- Leaves out: raising a limit, caching that the factory should own, other repositories.
- PR body: `Fixes #171`.
- Done 2026-12-30 (PR #177, b5a79e26; builder Codex, reviewer Claude; 2 rounds: r1 2/5, r2 0/3; about 2 hours in flight).
Digest: rating's checks take about 7 minutes instead of 20 to 30; every one still runs, and a red one still blocks a merge.

### S649-fix: the served proof failed by chance on main, and the page while its name is not known (#175)
- Done 2026-12-30 (PR #178, squash d56fe794; builder Codex, reviewer Claude; 2 rounds: r1 1/3, r2 0/1).
Digest: the proof failed 6 of 36 runs before and 0 of 36 after; on a slow start the page says at once how to give access.

### S655: rating 0.3.1, ready to publish (for dogfood-triage / T13)
Main line: the second step of the releases that bring the fix for installs from a publisher to people; attitudes 0.2.1 (S654, attitudes#251) goes first, triage 0.2.1 follows. What people have installed is rating 0.3.0 as published on 2026-12-26 at 08:44 UTC, from commit a8c3ecf; everything merged since comes with this version. Sketched 2026-12-30 by Deputy Scissors. Builder Codex, reviewer Claude. No adversary: no boundary changes. Small on purpose.

Outcomes:
1. rating's own package is `mods:rating@0.3.1` everywhere it names itself, and its provider copies in `wit/deps/` are the exact current versions (agent 0.2.0, attitudes 0.2.1), so that `watane-dev publish` accepts it. It can only be installed with an attitudes that has the calls it uses.
2. A mod built against the 0.3.0 of a8c3ecf still links and runs, unchanged. Compare that interface with today's and list the differences in the PR: anything not purely added goes to the deputy first.
3. A home written by a8c3ecf together with the attitudes of that day (16a2c0d) opens after both are updated: every object, statement, draft, approval and enabled role a person had reads the same, as `local/rating` and under one publisher key, with the runner's `--home`. What the person must do once after the update is found by this check and named, not guessed.
4. Nothing else changes: no call, no stored format, no page.
5. The release text: what is new since a8c3ecf, for a person who has it installed, in plain words and at most ten lines, with what they have to do once; two more lines for makers of mods. In the PR body and `design/LOG.md`.

- Constraints: name test files after what they check, not after the slice; no test asserts a version number that the next release changes. The published check runs in its own job as now; pin the runner and attitudes at S654's commit.
- Touches: `wit/`, `logic/` where the version is named, `tests/`, `design/`, the pins in `.github/workflows/`.
- Leaves out: publishing (the human's), the other mods, any other fix.
- Done 2027-01-01 (PR #183, rebase 1dad15fe; builder Codex, reviewer Claude; 4 rounds: r1 2/10, r2 3/6, r3 3/5, r4 0/4; leftovers #184). Outcome 4 ("no page") gave way: a refused number could land on another cell, the waiting drafts had lost their link, and Enter after a drag saved a 5 nobody chose.
Digest: rating 0.3.1 is ready to publish; a home of the published 0.3.0 reads the same after the update, and it works when installed from a publisher.
