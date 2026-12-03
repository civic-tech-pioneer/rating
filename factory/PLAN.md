# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

## Sketched

### S297: upkeep: the rating page after S291 and S283 (rating#44, #45, #37, #39, #17, #6) (builder Claude)
Upkeep, builder Claude (cloud), reviewer Codex. Outcomes are each issue's check:
- #37, #39.1 (polish): past the app's fuel limit, the demo and the live-space handoff say what a person can do, never "Run the demo again; it continues where it stopped" (TECHNICAL: such a call never continues); the rest of #39 as its items say.
- #44 (polish): the "N of M entries rated" count shows once, prominently, not in every hidden score cell.
- #45 (polish): Show scores reveals the rows with a short stagger; a lens switch does not fire the change highlight.
- #17 (polish): the confirm link opens attitudes on the space and its drafts view.
- #6 (polish): the test wiring items of P2.7, and scores-changed is emitted only for the scales a change affects (P2.8).
Touches: `ui-src/`, the built `ui/`, `tests/`, `logic/` only for P2.8's event. Leaves out #7 (waits on the human: the non-goal vs `allow-kind`) and #38 (needs a `rating.wit` change).
`deputy compares`: the reveal (#45) against ComputeNet's alignment demo, as S291 did.
Constraints: F-RAT-3 wins over every item: nothing reveals another author's rating while scores are hidden. The PR lists `Fixes #` for each issue it closes.

## Done

## Deputy decisions

- 2026-12-01 (Deputy Paper, S248 sketch): design/TECHNICAL.md Q1 to Q3 ruled for S248, cheap to undo (a lens weight, a stat, a page default): Q1 each agent voice weighs as one author (F-AGT-4: two agents are two authors; the people/agents lens keeps them apart); Q2 the spread stays unweighted, as ComputeNet's scores@1; Q3 keep F-RAT-3, no creator-revealed board.

## Human answers

- 2026-12-01 (via Deputy Paper), on a capability page stating as the person: "This is primarily a capability layer. We have to offer other mods the ability to write statements, either from agents or from the humans. Guarantees that the source is one particular (ai/human) agent don't have to live in one particular mod. They just need to be guaranteed _somewhere_ , and that somewhere isn't yet defined." Direction (b); the home of the authorship guarantee is open design (collective-stack); S248 built on (a) drafts as interim.

## Waiting on the human

- Ahead (needed by a later rating upkeep slice; rating#7 P2.9, spec-check f4ac658 HIGH): rating's VISION says "Rating reads no other capability", while TECHNICAL's `allow-kind` declares an external subject kind for participant-approved reading (and F-SCL-6 lets a person add a subject any mod made). Options: (a) amend the non-goal to "reads no other capability's data, except the titles of subject kinds a participant approved"; (b) drop `allow-kind` and F-SCL-6. Recommendation: (a), since triage already adds subjects from other mods to rating scales (C2).

## Friction

## Suite time
