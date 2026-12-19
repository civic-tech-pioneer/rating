# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

## Sketched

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

## Done

### Initiative part: async-first / M3b (copied 2026-12-08 by Deputy Rock): not ready
Ledger: https://github.com/civic-tech-pioneer/watane-mods/blob/main/initiatives/async-first.md (commit 2a0a530). Builds on: M3a. Status: agreed 2026-12-08 (round 1 ACCEPT); waits on M3a.
Part, verbatim: "M3b: agent raters on attitudes' one-call role turn; the version bump; C2 unchanged in meaning"
Story AF2, verbatim: "Alice runs agent roles in her apps: rating's agent raters and ranking's comparer agents finish their work, and a context-editor utterance lands its changes; each turn's answer arrives without the app reading in a loop". Demo: "rating's and ranking's showcase one-click demos, context-editor's page".
Contract C-host2 (provider watane), verbatim: "`watane:host@0.2.0`, S434 section 1.3: host streams, `stream-sink`, `stream-producer` and `https-stream` removed; `wasi:http@0.3` to the exact hosts of a mod's grants and account-bound HTTPS for an account the host holds; sessions and toolsets as host resources with today's owner checks; `state.commit`; `timers` kept, `timer-sink.fired` async; collect and subscription functions stay sync. The memory limit only". Contract tests: "watane-dev's Harness fakes and contract tests for async functions (A5); A1's record for the concurrency, cancellation and grant-check facts of D-AF1 and D-AF4".
Contract C1-roles (provider attitudes), verbatim: "an agent's role turn as one awaited call that returns the attitude id it stated, or a typed failure (refused, unavailable, failed); `run-role` and `complete-role` fold into it; a scripted path for tests and demos; C1's other calls unchanged in meaning". Contract tests: "owned by attitudes: C1's conformance suite, extended for the role call".
Hold (ledger Decisions, binds this project now): "**the hold** binds every mod part of this initiative. Until its own migration part starts, a project builds no new work on host streams, `https-stream`, host durable requests, or timers used to poll for an answer. Work in flight may finish; timers for other uses stay. Reason: under the clean break the human accepted (C1, watane#528), each such use is rewritten in that project's part; this carries watane's own hold (watane PLAN, 2026-12-08) to the mods. No consult found work in flight that it stops."

## Deputy decisions
- 2026-12-19 (Deputy Scissors, rung 1) S593 BLOCKED (obsolete live test: 64 sequential completed role turns hit the session cap): replaced by a focused session-limit mapping test. Attitudes frees completed sessions via C5 delete (S540, attitudes#179), so the cap is still enforced and tested concurrently in attitudes; not a weakened check. Undo: cheap (a live 65-concurrent check, if the preview ever admits it).
- 2026-12-19 (Deputy Scissors) S593 sketched from ready ledger part without its own spec-check (the decompose consults read the handler and its TECHNICAL section; contract C1-SP as built by attitudes#212). Undo: cheap.
- 2026-12-16 (Deputy Scissors) S573 sketched as rating upkeep without a spec-check. Undo: cheap.
- 2026-12-16 (Deputy Scissors) S562 sketched as rating upkeep without a spec-check (tests only). Undo: cheap.
- 2026-12-15 (Deputy Paper) S537 r1: P1.1 accepted as a limit (C2 role-turn failure cases are pinned by the live tests/role_flow.py, not by Harness fakes; user-sim REJECTED on that alone, graded polish); merged. Undo: #116.
- 2026-12-13 (Deputy Scissors) S498 r2: R2.1 accepted (a share sent but whose state save fails is re-sent; needs a host state failure in a narrow window, a repeated self statement supersedes itself); line via #102. Undo: #102.
- S422 r2 (Paper, 2026-12-07): accepted the review's risk: editing the space field while a read is pending can make a later refusal name the newer space (needs overlapping input; the sequential ST5 path is tested). Undo: tie the message to the request's space.
- S401 merge (Paper, 2026-12-06): r2 user-sim line INCONCLUSIVE (outcomes 1 and 3 unreachable through fakes; 2 and 4 held where reachable) taken as accepted under the F2.1 ruling; merged rating#82. The ST5 demo on real installs checks them. Undo: a fix slice if the demo fails.
- S401 r2 F2.1 (Rock, 2026-12-06): "live outcomes unverified (preview has no identity)" accepted as the recorded limit (attitudes TECHNICAL 8.8: a real three-home run is ST5's acceptance), as for attitudes S397; the user-sim reruns outcomes 1 to 4 through watane-dev fakes and handed-in golden batches. The three-home run on real installs moves to the ST5 demo (after watane P21 and 0.1.5). Undo: a later review round on real installs.
- S401 (Rock, 2026-12-06): rating FUNCTIONAL 2.7 F-SHA-1 to F-SHA-5 written from the agreed ledger part P20 (spec-change, LOG.md); its VISION parent is the Why and A7, the Order-of-work step is proposed. Undo: retire the ids before S401 merges.
- S377 (Rock, 2026-12-05): the toolset is built drafts-only; an outside agent's own voice and a judge service wait (spec-check found C1 cannot stamp an outside caller). FUNCTIONAL wording narrowed in the slice; VISION wording proposed to the human. undo: a later slice adds own voice once C1 checks delegation.
- S324 F1.2 (Scissors, 2026-12-04): C2's public records (wit/world.wit scale-row and every record other mods import) stay as on main; the demo mark lives inside rating's C1 frame value. The sketch had allowed an optional field, but a WIT record change breaks triage. Undo: none needed.

- 2026-12-01 (Deputy Paper, S248 sketch): design/TECHNICAL.md Q1 to Q3 ruled for S248, cheap to undo (a lens weight, a stat, a page default): Q1 each agent voice weighs as one author (F-AGT-4: two agents are two authors; the people/agents lens keeps them apart); Q2 the spread stays unweighted, as ComputeNet's scores@1; Q3 keep F-RAT-3, no creator-revealed board.

## Human answers

- **2026-12-07 ~07:00 CET, the human (relayed by the sync session): rating#84 (a).** Quoting "(a) By hand now, on your Mac": "that's fine". The ST5 demo runs by hand now: two app homes on the Mac and a VM, each member on its own public static host, attitudes and rating from source with watane-dev on watane v0.1.5-rc.1. The deputy sends the step list and records the result in the collective-stack ledger. #80 (kit sync) still rides the next rating slice.
- 2026-12-05 ~08:45 UTC (via the sync session; the human cleared all gates as recommended): outside agents' own voice: (a) drafts only now; the deputy drafts the VISION step 3 reword ("own voice and judge service come later") as a proposal, the human vetoes.

- **2026-12-04 ~17:45 CET, the human (relayed by the sync session): rating#7 allow-kind stays; the non-goal is about which way rating depends.** "I don't understand. Rating doesn't depend on rankings/deliberations, is the idea. Triage can depend on ratings just fine." Rating depends on nothing built above it (ranking, deliberation, triage). Showing subjects that other mods made on a scale (`allow-kind`, F-SCL-6) is fine and stays. The VISION A6 sentence "Rating reads no other capability" is reworded to say this, as a vision proposal in the human's words. Never ask again.
- 2026-12-01 (via Deputy Paper), on a capability page stating as the person: "This is primarily a capability layer. We have to offer other mods the ability to write statements, either from agents or from the humans. Guarantees that the source is one particular (ai/human) agent don't have to live in one particular mod. They just need to be guaranteed _somewhere_ , and that somewhere isn't yet defined." Direction (b); the home of the authorship guarantee is open design (collective-stack); S248 built on (a) drafts as interim.

## Waiting on the human

- **Proposed VISION edit (Deputy Rock, 2026-12-06; veto to stop it):** Order of work gains step 4: "Several people. In an attitudes shared space each member rates the same scale on their own home and shares; every home shows every member's ratings, the same scores, and who has not shared (stage 5)." It follows the human's ST5 choice (2026-12-05: "rating, ranking and deliberation already serve several people"). FUNCTIONAL 2.7 (F-SHA-1 to F-SHA-5) is committed; S401 builds it.

- **Proposed VISION edit (own voice, the human's answer (a), 2026-12-05; veto to stop it):** step 3 "The toolset" becomes: "The interface served to outside agents over MCP: a coding agent rates as drafts that its person confirms, and the page shows them, labelled, as they arrive. An agent rating in its own voice and a judge service stating assessments come later." Applied with the spec-change skill at the next rating sketch unless vetoed.

## Friction
- 2026-12-05 (Deputy Paper): S377 put DELIVERED in the PR body only (again, as S276/S277 on 2026-12-02 in ranking): the slice waited ~50 min unseen. Proposed to the human as a factory fix (watch-all also wakes on a PR body that starts with DELIVERED).

## Suite time
