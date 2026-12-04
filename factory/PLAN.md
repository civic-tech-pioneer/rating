# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

## Sketched

### S342 rating upkeep: inspection rows at 375 and the S2 wording leftovers (#59, #7)
Sketched 2026-12-04 10:00 UTC by Deputy Rock. Builder Claude (rule 3), reviewer Codex. Upkeep lane: exempt from the size rule.
1. At 375 px each inspection row puts basis, state, value and provenance on their own line under the author block, and two consecutive drafts have a visible gap between them (#59; *polish*).
2. The page wording items of #7 P2.10 read as that review asks (*polish*).
3. The documentation items of #7 P2.9 that need no ruling: TECHNICAL agrees with the code on attitudes-agg versus math.rs and on the taker worklist details (*polish*).
- Leaves out: #7's allow-kind question (reading other capabilities' kinds vs the non-goal "rating reads only its own kinds"): it waits on the human (Waiting on the human). The PR says 'Refs #7' and lists it as left; 'Fixes #59'.
- Touches: ui-src/ (page, tests), ui/ (rebuilt), design/TECHNICAL.md (P2.9 lines only). No logic or WIT change; every record other mods import stays as on main.
- `deputy compares` the inspection rows at 375 and 1280, light and dark, against main (S335 shots).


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
