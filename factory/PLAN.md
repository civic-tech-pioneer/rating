# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

## Sketched

### S272: rating upkeep after S248 (issues #5 to #18)
Sketched 2026-12-02 ~02:45 UTC by Deputy Paper. Upkeep lane (no story; exempt from the size rule). Builder codex (rule 3: S270 codex, S271 claude), reviewer claude. spec-check: not run (upkeep; each item names its own spec line).
Issues, core first: #14 (`ui-src/src/App.tsx` reads `showScores` before it is declared), #13 (tests pin all of S248's F5.1: hidden inspection leaves out others' voices and shows the empty state), #11 (one unreadable draft fails the whole worklist), #12 and #18 (known limits from S248: record each in design/TECHNICAL.md where it is not yet recorded, then close it), then polish #5, #6, #7, #8, #9, #10, #15, #16, #17.
Outcomes: each issue's own check, on the real page where it is a page item. The PR body lists `Fixes #<n>` for each one fixed; an issue already fixed on `main` is closed with the commit that fixed it; one the team judges not worth fixing goes back to the deputy in the PR body, not closed.
Constraints: no new capability, no change to an interface another project builds on (C3 as S249 pinned it, the attitudes WIT copy). #8 (the F-RAT-1 slider) is the one polish item that adds UI: build it only if it is small, else leave it open with why.
Touches: the rating mod's page (`ui-src/src/App.tsx` and its components), `logic/` where #11 needs it, its tests, `design/TECHNICAL.md` known limits. No other rating slice is in flight.

## Done

## Deputy decisions

- 2026-12-01 (Deputy Paper, S248 sketch): design/TECHNICAL.md Q1 to Q3 ruled for S248, cheap to undo (a lens weight, a stat, a page default): Q1 each agent voice weighs as one author (F-AGT-4: two agents are two authors; the people/agents lens keeps them apart); Q2 the spread stays unweighted, as ComputeNet's scores@1; Q3 keep F-RAT-3, no creator-revealed board.

## Human answers

- 2026-12-01 (via Deputy Paper), on a capability page stating as the person: "This is primarily a capability layer. We have to offer other mods the ability to write statements, either from agents or from the humans. Guarantees that the source is one particular (ai/human) agent don't have to live in one particular mod. They just need to be guaranteed _somewhere_ , and that somewhere isn't yet defined." Direction (b); the home of the authorship guarantee is open design (collective-stack); S248 built on (a) drafts as interim.

## Waiting on the human

## Friction

## Suite time
