# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

## Sketched

### S332 rating upkeep: every requirement id pinned to the test that checks it; demo scales marked in the list
Sketched 2026-12-04 04:50 UTC by Deputy Rock. Builder Codex (rule 3: S331 is Claude), reviewer Claude. Issues: #49 (core), #53 (polish). Upkeep lane.
1. #49: each id in design/FUNCTIONAL.md that a test checks is named in that test (`// F-XXX-n` beside the assertion); each id with no behaviour behind it is listed in the PR body for the deputy to sketch. `.claude/factory/spec-trace.sh --open` shows no `claimed` id. Fixes #49.
2. #53 P2.5: 'Your scales' marks a demo scale with the demo mark S324 stores, so two 'Rate twelve ideas' entries are told apart. Fixes #53 with P2.1 to P2.3 (wrong pins, the PR-body left-out list, the handoff test).
- Touches: tests/, logic/ tests, ui-src/ (scale list, tests), ui/ (rebuilt). Interfaces: C2 `rating.wit` unchanged (the S324 F1.2 decision stands: the demo mark is internal).
- `deputy compares` the scale list at 375 and 1280, light and dark, against the S324 shots.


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
