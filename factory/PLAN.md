# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

## Sketched

### S324 rating upkeep: requirement pins, a demo the page can tell from a user scale (upkeep lane)
Sketched 2026-12-04 00:10 UTC by Deputy Scissors. Upkeep slice (exempt from the size rule). Builder Codex, reviewer Claude. Issues: #49 (core), #38.
1. #49: a test names each id of design/FUNCTIONAL that it checks, beside the assertion that checks it; each id with no behaviour behind it is listed in the PR body, not built. Fixes #49.
2. #38: the page tells the finished demo apart from a person's own scale by a mark it can read, not by title: a user scale titled "Rate twelve ideas" is shown as the person's scale. Fixes #38.
- Touches: tests across the repo, the page (ui-src/, ui/ rebuilt) and the demo seed. Interfaces: if the demo mark is stored, it is a new optional field that older data reads without it; say so in TECHNICAL.
- Leaves out: #7 (its allow-kind part waits on the human's answer), #36 (needs a spec rule).
- `deputy compares` the scale list with the demo and a user scale of the same title.

## Done

## Deputy decisions

- 2026-12-01 (Deputy Paper, S248 sketch): design/TECHNICAL.md Q1 to Q3 ruled for S248, cheap to undo (a lens weight, a stat, a page default): Q1 each agent voice weighs as one author (F-AGT-4: two agents are two authors; the people/agents lens keeps them apart); Q2 the spread stays unweighted, as ComputeNet's scores@1; Q3 keep F-RAT-3, no creator-revealed board.

## Human answers

- 2026-12-01 (via Deputy Paper), on a capability page stating as the person: "This is primarily a capability layer. We have to offer other mods the ability to write statements, either from agents or from the humans. Guarantees that the source is one particular (ai/human) agent don't have to live in one particular mod. They just need to be guaranteed _somewhere_ , and that somewhere isn't yet defined." Direction (b); the home of the authorship guarantee is open design (collective-stack); S248 built on (a) drafts as interim.

## Waiting on the human

- Ahead (needed by a later rating upkeep slice; rating#7 P2.9, spec-check f4ac658 HIGH): rating's VISION says "Rating reads no other capability", while TECHNICAL's `allow-kind` declares an external subject kind for participant-approved reading (and F-SCL-6 lets a person add a subject any mod made). Options: (a) amend the non-goal to "reads no other capability's data, except the titles of subject kinds a participant approved"; (b) drop `allow-kind` and F-SCL-6. Recommendation: (a), since triage already adds subjects from other mods to rating scales (C2).

## Friction

## Suite time
