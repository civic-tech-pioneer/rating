# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

### S283: rating's one-click demo runs from its own page (drop the D13 known limit)

Sketched 2026-12-02 by Deputy Scissors. Builder claude, reviewer codex. Collective-stack P15 is done (attitudes S278, #41): C1 `api.replay(space, name, item, value)` lets the capability that made an item replay its recorded cassette into a space with no live attitude, in its own declared roles and kinds, stamped `recorded`. The ledger: "rating ... drop the D13 known limit once P15 is done".
Outcomes:
1. On rating's own page, in a space with no live attitude, one click runs the demo: the recorded role voices appear in rating's view, with no visit to the attitudes page.
2. In a space that holds a live attitude, the button says why it cannot run there and offers the attitudes-page path that still works (the owner marks a demo space).
3. Refusals from attitudes (`not_granted`, role not enabled, live attitude present) show a readable message, not a code.
4. design/TECHNICAL.md drops the D13 / attitudes#31 known-limit paragraph and says how the demo runs; the page tests and a contract test against attitudes main cover the call.
Rating's open polish rides along: #25, #24, #23, #22, #21, #17, #7, #6 (`Fixes #n`; close one already fixed with its commit).
Touches: `logic/`, `ui-src/`, `ui/` (rebuilt), `tests/`, `design/`. Interface: consumes C1 `api.replay` (attitudes main); no change to rating's own interface.
Constraints: no attitudes edits; the cassette format stays C1's replay format.

## Sketched

## Done

## Deputy decisions

- 2026-12-01 (Deputy Paper, S248 sketch): design/TECHNICAL.md Q1 to Q3 ruled for S248, cheap to undo (a lens weight, a stat, a page default): Q1 each agent voice weighs as one author (F-AGT-4: two agents are two authors; the people/agents lens keeps them apart); Q2 the spread stays unweighted, as ComputeNet's scores@1; Q3 keep F-RAT-3, no creator-revealed board.

## Human answers

- 2026-12-01 (via Deputy Paper), on a capability page stating as the person: "This is primarily a capability layer. We have to offer other mods the ability to write statements, either from agents or from the humans. Guarantees that the source is one particular (ai/human) agent don't have to live in one particular mod. They just need to be guaranteed _somewhere_ , and that somewhere isn't yet defined." Direction (b); the home of the authorship guarantee is open design (collective-stack); S248 built on (a) drafts as interim.

## Waiting on the human

## Friction

## Suite time
