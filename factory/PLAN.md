# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

### S637: a creator can edit a scale while others rate it, and the list of scales gives nothing away (#160, #158, #159, #133)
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


## Sketched

## Done

### Initiative part: async-first / M3b (copied 2026-12-08 by Deputy Rock): not ready
Ledger: https://github.com/civic-tech-pioneer/watane-mods/blob/main/initiatives/async-first.md (commit 2a0a530). Builds on: M3a. Status: agreed 2026-12-08 (round 1 ACCEPT); waits on M3a.
Part, verbatim: "M3b: agent raters on attitudes' one-call role turn; the version bump; C2 unchanged in meaning"
Story AF2, verbatim: "Alice runs agent roles in her apps: rating's agent raters and ranking's comparer agents finish their work, and a context-editor utterance lands its changes; each turn's answer arrives without the app reading in a loop". Demo: "rating's and ranking's showcase one-click demos, context-editor's page".
Contract C-host2 (provider watane), verbatim: "`watane:host@0.2.0`, S434 section 1.3: host streams, `stream-sink`, `stream-producer` and `https-stream` removed; `wasi:http@0.3` to the exact hosts of a mod's grants and account-bound HTTPS for an account the host holds; sessions and toolsets as host resources with today's owner checks; `state.commit`; `timers` kept, `timer-sink.fired` async; collect and subscription functions stay sync. The memory limit only". Contract tests: "watane-dev's Harness fakes and contract tests for async functions (A5); A1's record for the concurrency, cancellation and grant-check facts of D-AF1 and D-AF4".
Contract C1-roles (provider attitudes), verbatim: "an agent's role turn as one awaited call that returns the attitude id it stated, or a typed failure (refused, unavailable, failed); `run-role` and `complete-role` fold into it; a scripted path for tests and demos; C1's other calls unchanged in meaning". Contract tests: "owned by attitudes: C1's conformance suite, extended for the role call".
Hold (ledger Decisions, binds this project now): "**the hold** binds every mod part of this initiative. Until its own migration part starts, a project builds no new work on host streams, `https-stream`, host durable requests, or timers used to poll for an answer. Work in flight may finish; timers for other uses stay. Reason: under the clean break the human accepted (C1, watane#528), each such use is rewritten in that project's part; this carries watane's own hold (watane PLAN, 2026-12-08) to the mods. No consult found work in flight that it stops."

## Deputy decisions
- 2026-12-27 (Deputy Scissors) S633 merged on r5 approve (r1 4/11, r2 1/8, r3 1/8, r4 1/4, r5 0/6; adversary BREACHED r1 to r4, all fixed, HELD r5; user-sim ACCEPTED at r5). A digit rated the wrong cell in four rounds; decided after r4: a digit rates only from a focused cell, worklist button, inspection or rate panel, never with focus elsewhere, and the page focuses the panel after the person opened a scale or rated. F-RAT-6 amended: a person takes a rating back on rating's page or in Attitudes. "Hide scores" holds until shown again or another scale. Accepted: the short flicker of scores when a dropped dimension is restored; R5.1 until S637. Leftovers #159, #160. Undo: cheap.
- 2026-12-26 (Deputy Scissors) S628 merged on r2 approve (r1 1/11, r2 0/6; adversary HELD twice; user-sim REJECTED r1 (1), ACCEPTED r2). `attributions` answers only for what `inspect` shows on that scale (R1.1 fixed). Accepted and recorded: R1.3, R1.4, R1.5. Accepted, still to record: R2.1 (a read can rebuild the cell index), R2.2 (a drafted rating has no named mod), both in #153. Undo: cheap.
- 2026-12-26 (Deputy Scissors) S628: a mod's agent rating counts in the worklist as one agent rating and never marks the entry rated by the person; new calls are added beside C2's, so triage keeps working until T10; rating names the calling mod from the host, not from an argument. Undo: cheap.
- 2026-12-19 (Deputy Rock) S604 sketched without its own spec-check: upkeep that swaps a hand-written control for the kit's, no spec text changes. Undo: cheap.
- 2026-12-19 (Deputy Rock, rung 1) S600 F1.1: C2 changed shape (people-first enum case, new fields), so rating bumps to mods:rating@0.3.0 (review option a); triage, the only importer on origin/main, re-pins in T3. Supersedes S324 F1.2 for this change; TECHNICAL 6 now says a C2 shape change bumps the minor version. F1.2: the four rated scenarios may stay unit tests with C2 decode steps in core/shared. R1.1 accepted (pending rating counts nowhere until shared, existing rule). Undo: cheap until triage ships on 12-23.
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
