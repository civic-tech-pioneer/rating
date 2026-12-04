# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

## Sketched

### S351 rating upkeep: scores holds on a 300-item board (upkeep lane)
Sketched 2026-12-04 13:25 UTC by Deputy Rock. Builder Claude (rule 3: S349 Codex, S350 Codex), reviewer Codex. Upkeep lane; exempt from the size rule; it unblocks triage#70 (a 300-item triage board fails today).
Outcomes are each item's check:
1. #66 (core): rating's `scores` answers on a scale of 300 entries within the host's fuel, reading the overrides once per call and picking the newest by `seq`; triage's `tests/regress_S345_large_board.py 300` passes against this rating checkout (`RATING_MOD_DIR`), and a rating-side test pins it. Fixes #66.
- Touches: `logic/src/` (scores only) and its tests. No interface change; every record other mods import stays as on main.
- Constraints: the patch in #66 is a starting point, not a design; no other read path is changed unless the same per-entry read shows up in it at 300 entries (say which in the PR).
- No page change: no deputy compare.

## Done

## Deputy decisions
- S324 F1.2 (Scissors, 2026-12-04): C2's public records (wit/world.wit scale-row and every record other mods import) stay as on main; the demo mark lives inside rating's C1 frame value. The sketch had allowed an optional field, but a WIT record change breaks triage. Undo: none needed.

- 2026-12-01 (Deputy Paper, S248 sketch): design/TECHNICAL.md Q1 to Q3 ruled for S248, cheap to undo (a lens weight, a stat, a page default): Q1 each agent voice weighs as one author (F-AGT-4: two agents are two authors; the people/agents lens keeps them apart); Q2 the spread stays unweighted, as ComputeNet's scores@1; Q3 keep F-RAT-3, no creator-revealed board.

## Human answers

- 2026-12-01 (via Deputy Paper), on a capability page stating as the person: "This is primarily a capability layer. We have to offer other mods the ability to write statements, either from agents or from the humans. Guarantees that the source is one particular (ai/human) agent don't have to live in one particular mod. They just need to be guaranteed _somewhere_ , and that somewhere isn't yet defined." Direction (b); the home of the authorship guarantee is open design (collective-stack); S248 built on (a) drafts as interim.

## Waiting on the human

- Ahead (needed by a later rating upkeep slice; rating#7 P2.9, spec-check f4ac658 HIGH): rating's VISION says "Rating reads no other capability", while TECHNICAL's `allow-kind` declares an external subject kind for participant-approved reading (and F-SCL-6 lets a person add a subject any mod made). Options: (a) amend the non-goal to "reads no other capability's data, except the titles of subject kinds a participant approved"; (b) drop `allow-kind` and F-SCL-6. Recommendation: (a), since triage already adds subjects from other mods to rating scales (C2).

## Friction

## Suite time
