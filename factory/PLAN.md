# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

## Sketched

### S335 rating upkeep: pins check what their requirement says; a refused demo leaves no scale behind
Sketched 2026-12-04 ~05:50 UTC by Deputy Paper. Upkeep lane (no story; exempt from the size rule). Builder Codex (rule 3: S333 codex, S334 claude), reviewer Claude. Issues: #56 (all items), #7 (P2.10 only). spec-check: not run (upkeep; each item names its own spec line).
1. #56 note: in a space that already holds a personal scale, a refused demo ("live attitudes") leaves no "Rate twelve ideas · Demo" scale in the list (red test first). Core.
2. #56 P1.2, P1.4: F-PAG-4 is pinned to author, voice, basis, state and provenance, not only "draft · 5"; each older pin that checks only part of its requirement's words checks all of them, or the PR body names the words with no behaviour behind them. Core.
3. #56 P1.1, P1.3: the demo test's `.every(...)` fails on an empty list; F-PAG-7's pin comment sits beside its assertion (board_S291.test.tsx), not in App.tsx source. Polish.
4. #56 note: TECHNICAL 6 records the one read-only run-demo read per non-empty list refresh under the event budget. #7 P2.10: the page wording of the review (rating#3 issuecomment-7325836197). Polish. Fixes #56; Refs #7 (P2.9 stays open: it waits on the human, allow-kind).
- Touches: ui-src/ (App.tsx, tests), ui/ (rebuilt), logic/ demo path and its tests, design/TECHNICAL.md 6. Interfaces: none change (wit/ untouched).
- Leaves out: #7 P2.9 (allow-kind vs the non-goal: Waiting on the human); F-AGT-4, F-AGT-5 (no behaviour yet: a later main-line slice).
- `deputy compares`: the scale list after a refused demo at 375 and 1280 against the canvas https://claude.ai/artifact/C4BjPjTToba2GCiY6XLvBm.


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
