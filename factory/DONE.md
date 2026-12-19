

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
