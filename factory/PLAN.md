# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

## Sketched

### S291: the rating page at parity with the design comparison (builder Claude)

Story: Alice rates twelve ideas on her phone and in dark mode; while scores are hidden she sees how far she is, and once the board is revealed she sees at a glance why each row stands where it does, and watches rows move when ratings change. From the feature-by-feature comparison with ComputeNet's alignment demo (2026-12-02): issues #28-#35.

Outcomes (a user-sim checks each on the real programs: rating, attitudes, the agentic-harness mock):
1. The page follows the system theme: the kit copy matches attitudes main (Drift, light and dark), the page's CSS uses only `--kit-*` tokens, both schemes pass the kit's contrast test, and nothing moves under reduced motion (#28, #30; watane F-LOOK-2, F-LOOK-3).
2. While scores are hidden (F-RAT-3), Alice sees her own progress, "N of M entries rated", and no other author's number, dot, mean, spread, move or animation that reveals one (#32).
3. Once scores show, each row shows per value dimension its count, mean, spread and share of the score, not by colour alone; the score column reorders with rows gliding to their new place and marking where they came from; the inside view of an aggregate opens from the row (#29, #31, #33; F-SCO-2, F-PAG-6/7).
4. At 640 px or less, rating an entry and the worklist work without sideways scrolling (#35).
5. Where only the creator may add entries, the create and add-existing forms are hidden for everyone else (#34, F-SCL-4); polish #37 (fuel stop wording), #39 (limit, first-load notice, hidden matrix, stale step note, handoff progress), #17 (confirm link carries the space and the drafts view) and #6 (test wiring, event volume) are fixed or closed with why.

Touches: rating only: `ui-src/` (and its kit copy), `ui/` (rebuilt), the logic only where #6 narrows `scores-changed`, `tests/`, `design/FUNCTIONAL.md` 2.4-2.6, `design/TECHNICAL.md` (lines that cite the changed behaviour), `factory/tasks/`. Interfaces: creates or changes none; `rating.wit` (C2) stays as it is. No other rating slice is in flight.
Constraints: F-RAT-3 wins over every parity item: nothing on the page reveals another author's rating while scores are hidden. spec-check f4ac658 (Sonnet, unconfirmed by Codex; local report) settles these in rating's lower documents, in this slice: (a) F-PAG-5/6/7 and F-SCO-2 apply "once scores show", and FUNCTIONAL 2.6 says F-RAT-3 narrows F-SHW-2/3/4/6 while hidden; (b) F-SCO-2's share is defined for value dimensions only, as TECHNICAL's `contribution` (cost and factor dimensions show count, mean and spread; a null score shows no share); (c) "rated" for progress: an entry counts as rated once the author gave or declined every dimension of it (F-RAT-2's empty ratings count as not yet rated); (d) a phone clause in F-PAG-5; (e) TECHNICAL 258 qualified by 287 (no continuation past the fuel limit, #39.1); (f) FUNCTIONAL 2.6 cites F-LOOK-2/3; N5 kit no longer "proposed". Leaves out: #36 (needs a FUNCTIONAL rule), #38 (needs a demo mark in the frame: a `rating.wit` change, later), #7 (P2.9 touches the non-goal "Rating reads no other capability" vs `allow-kind`: under Waiting on the human).
`deputy compares`: the page against ComputeNet's alignment demo UI (`../computenet/demo/`, as the issues cite), each difference a spec rule, just as good, or back.
Upkeep: the PR lists `Fixes #` for each issue it closes.

## Done

## Deputy decisions

- 2026-12-01 (Deputy Paper, S248 sketch): design/TECHNICAL.md Q1 to Q3 ruled for S248, cheap to undo (a lens weight, a stat, a page default): Q1 each agent voice weighs as one author (F-AGT-4: two agents are two authors; the people/agents lens keeps them apart); Q2 the spread stays unweighted, as ComputeNet's scores@1; Q3 keep F-RAT-3, no creator-revealed board.

## Human answers

- 2026-12-01 (via Deputy Paper), on a capability page stating as the person: "This is primarily a capability layer. We have to offer other mods the ability to write statements, either from agents or from the humans. Guarantees that the source is one particular (ai/human) agent don't have to live in one particular mod. They just need to be guaranteed _somewhere_ , and that somewhere isn't yet defined." Direction (b); the home of the authorship guarantee is open design (collective-stack); S248 built on (a) drafts as interim.

## Waiting on the human

- Ahead (needed by a later rating upkeep slice; rating#7 P2.9, spec-check f4ac658 HIGH): rating's VISION says "Rating reads no other capability", while TECHNICAL's `allow-kind` declares an external subject kind for participant-approved reading (and F-SCL-6 lets a person add a subject any mod made). Options: (a) amend the non-goal to "reads no other capability's data, except the titles of subject kinds a participant approved"; (b) drop `allow-kind` and F-SCL-6. Recommendation: (a), since triage already adds subjects from other mods to rating scales (C2).

## Friction

## Suite time
