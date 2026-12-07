# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

### S422 rating: ready for the ST5 demo on watane v0.1.5-rc.1 (kit and WIT in sync; a joined member can rate)
Sketched 2026-12-07 ~06:25 UTC by Deputy Rock. Main line: it unblocks ST5's demo by hand (rating#84 (a), Human answers 2026-12-07), part of collective-stack P20 on its real provider. Size under the rule: reason: it removes what would stop the human's demo run (a step list check found both gaps; [ledger](https://github.com/civic-tech-pioneer/watane-mods/blob/main/initiatives/collective-stack.md)). No spec-check: no requirement changes, it makes existing ones hold on the real stack. Builder Claude, reviewer Codex.
1. rating pins watane v0.1.5-rc.1 in CI (as attitudes does, f75ccc70) and its vendored `wit/deps/watane-host/host.wit` is byte-equal to attitudes' on `main` (v0.1.5-rc.1's, with `followed-read`); `watane-dev add` of attitudes and of the agentic-harness mock into rating neither fails nor rewrites it. Guard (agentic-harness#274's check compares exactly this).
2. The shared UI kit copy equals attitudes' on `main` (#80): the kit check passes.
3. A member who only joined Alice's shared space (Bob, Carol: they never open a scale or run the demo) sees Alice's scale with its frame and entries and rates it as themselves; their ratings are written and shared in one app confirmation, with no prior open-scale, allow-kind or demo call on their home. F-SHA-1, F-SHA-2. If attitudes refuses rating's writes for a home that never declared rating's kinds, rating declares them (through the participant's per-space approval as D001 has it) on the first need, and the page says what the person approves.
4. design/TECHNICAL.md no longer says the fetch "waits on watane P21": it names followed-read on v0.1.5-rc.1 as attitudes uses it (rating reads only what attitudes holds).
- Touches: `.github/workflows/`, `wit/deps/`, `ui-src/src/kit/` and rebuilt `ui/`, `logic/src/` (declare path), tests, `design/TECHNICAL.md`. Interfaces: none change (C10 as is).
- Constraints: `Fixes #80`. Outcome 3 checked on watane's preview fakes with the declare/approval check attitudes really enforces (not a fake that skips it); the human's ST5 run checks it on real installs.
- After it merges: agentic-harness S421 (mock WIT) can go green; the deputy sends the human the ST5 step list.

## Sketched

## Done

## Deputy decisions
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
