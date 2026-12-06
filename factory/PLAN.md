# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

## Sketched

### S401: three members rate one shared backlog (Initiative part: collective-stack / P20)

Ledger: `../initiatives/collective-stack.md` (watane-mods 5447452), story ST5, part P20. Builds on attitudes P18 (done, attitudes#112). Builder Claude, reviewer Codex. spec-check bd1bf9b.

Rows copied verbatim from the ledger (part, need, contract):

| ST5 | rating | P20: rating on an attitudes shared space, only as far as ST5 needs: the convener opens the backlog as one scale whose entries and frame reach every member through the space; each member rates the entries once as themselves and shares in one participant confirmation (rating asks for it; it does not sign); the page and interface show every member's current ratings, the aggregate and the split between people through the existing lenses, and a member who has not shared as missing (unrated is no rating). No server, relay, publishing or signing of rating's own; no own voice (b) needed | "absolute ratings of subjects on dimensions, by people and agents; aggregate, split, score, quadrants" | P18 | no | agreed (round 1, 2026-12-05), waits on P18 | |
| D20 | P20 rating | attitudes | ST5: the members of a shared space with, per member, whether and when they shared, a missing or silent member marked; for the space, every sharing member's current ratings, one per author per subject and dimension, newest by author, with author, voice, basis, state and provenance, verified against that member's key before rating sees them (a failed check is never shown as the member's); the same aggregate and lens contract over the members, equal to the last digit on every install; a person states as themselves and shares in one participant confirmation, and rating hears when a member's new batch arrives; the scale and its entries reach every member, also one who joins later | C10 |
| C10 | attitudes | rating (P20; was slots P19) | Need-level only, the attitudes deputy designs it as a C1 extension: shared space, membership, members' current attitudes with real authors, silent members, changed events | attitudes C1 contract tests extended to a shared space of three fixture homes | agreed (2026-12-05: rating's NEED lines D20, attitudes ACCEPT C10 as a C1 extension) |

Story: Dana convenes a shared space and opens "What next" there; Ana and Bo, on their own homes, join, rate every entry once and share. Each home shows all three members' ratings, the same scores and splits, and who has not shared.

1. A scale the convener opens in a shared space, with its frame and its own entries, appears on a second member's home, also on a member who joined after it was opened (F-SHA-1).
2. A member rates and shares in one confirmation that rating asks attitudes for; before it, nothing of theirs leaves their home; a refusal shares nothing (F-SHA-2).
3. With three members' batches held and the person's scores shown, every home that excludes the same members shows each member's current ratings per cell, names the batch used per member, and the same scores, splits and divergences under each lens, to the last digit (F-SHA-3).
4. A member with no batch shows as missing with empty cells (no rating counted); a silent or excluded member shows with attitudes' reason; a new batch arriving updates the page and tells interface callers, while F-RAT-3 hides other members' ratings until the person has rated all (F-SHA-4, F-SHA-5).

Touches: `logic/`, `wit/` (imports only; no change to C2's public records), `ui-src/`, `ui/`, `tests/`, `design/TECHNICAL.md` (Not designed yet: Shared spaces).
Interfaces: consumes C10 (attitudes `sharing`, attitudes TECHNICAL 8.6) as on attitudes main; creates none. C2 records other mods import stay unchanged (triage imports them).
Constraints: no server, relay, publishing or signing of rating's own. Batches may be handed in as files (`../attitudes` F-SHR-5) for the outcomes: fetching from a followed member's host waits on watane P21 (S400) and release 0.1.5, and is not this slice's outcome. Agent voices stay local. Two members' homes in tests are fixture homes as attitudes' C1 contract tests build them; the user-sim runs on real installs where watane 0.1.4 allows. deputy compares: the matrix and member list against attitudes' page conventions (no rating design file covers members yet).

## Done

## Deputy decisions
- S401 r2 F2.1 (Rock, 2026-12-06): "live outcomes unverified (preview has no identity)" accepted as the recorded limit (attitudes TECHNICAL 8.8: a real three-home run is ST5's acceptance), as for attitudes S397; the user-sim reruns outcomes 1 to 4 through watane-dev fakes and handed-in golden batches. The three-home run on real installs moves to the ST5 demo (after watane P21 and 0.1.5). Undo: a later review round on real installs.
- S401 (Rock, 2026-12-06): rating FUNCTIONAL 2.7 F-SHA-1 to F-SHA-5 written from the agreed ledger part P20 (spec-change, LOG.md); its VISION parent is the Why and A7, the Order-of-work step is proposed. Undo: retire the ids before S401 merges.
- S377 (Rock, 2026-12-05): the toolset is built drafts-only; an outside agent's own voice and a judge service wait (spec-check found C1 cannot stamp an outside caller). FUNCTIONAL wording narrowed in the slice; VISION wording proposed to the human. undo: a later slice adds own voice once C1 checks delegation.
- S324 F1.2 (Scissors, 2026-12-04): C2's public records (wit/world.wit scale-row and every record other mods import) stay as on main; the demo mark lives inside rating's C1 frame value. The sketch had allowed an optional field, but a WIT record change breaks triage. Undo: none needed.

- 2026-12-01 (Deputy Paper, S248 sketch): design/TECHNICAL.md Q1 to Q3 ruled for S248, cheap to undo (a lens weight, a stat, a page default): Q1 each agent voice weighs as one author (F-AGT-4: two agents are two authors; the people/agents lens keeps them apart); Q2 the spread stays unweighted, as ComputeNet's scores@1; Q3 keep F-RAT-3, no creator-revealed board.

## Human answers
- 2026-12-05 ~08:45 UTC (via the sync session; the human cleared all gates as recommended): outside agents' own voice: (a) drafts only now; the deputy drafts the VISION step 3 reword ("own voice and judge service come later") as a proposal, the human vetoes.

- **2026-12-04 ~17:45 CET, the human (relayed by the sync session): rating#7 allow-kind stays; the non-goal is about which way rating depends.** "I don't understand. Rating doesn't depend on rankings/deliberations, is the idea. Triage can depend on ratings just fine." Rating depends on nothing built above it (ranking, deliberation, triage). Showing subjects that other mods made on a scale (`allow-kind`, F-SCL-6) is fine and stays. The VISION A6 sentence "Rating reads no other capability" is reworded to say this, as a vision proposal in the human's words. Never ask again.
- 2026-12-01 (via Deputy Paper), on a capability page stating as the person: "This is primarily a capability layer. We have to offer other mods the ability to write statements, either from agents or from the humans. Guarantees that the source is one particular (ai/human) agent don't have to live in one particular mod. They just need to be guaranteed _somewhere_ , and that somewhere isn't yet defined." Direction (b); the home of the authorship guarantee is open design (collective-stack); S248 built on (a) drafts as interim.

## Waiting on the human

- **Proposed VISION edit (Deputy Rock, 2026-12-06; veto to stop it):** Order of work gains step 4: "Several people. In an attitudes shared space each member rates the same scale on their own home and shares; every home shows every member's ratings, the same scores, and who has not shared (stage 5)." It follows the human's ST5 choice (2026-12-05: "rating, ranking and deliberation already serve several people"). FUNCTIONAL 2.7 (F-SHA-1 to F-SHA-5) is committed; S401 builds it.

- **Proposed VISION edit (own voice, the human's answer (a), 2026-12-05; veto to stop it):** step 3 "The toolset" becomes: "The interface served to outside agents over MCP: a coding agent rates as drafts that its person confirms, and the page shows them, labelled, as they arrive. An agent rating in its own voice and a judge service stating assessments come later." Applied with the spec-change skill at the next rating sketch unless vetoed.


## Friction
- 2026-12-05 (Deputy Paper): S377 put DELIVERED in the PR body only (again, as S276/S277 on 2026-12-02 in ranking): the slice waited ~50 min unseen. Proposed to the human as a factory fix (watch-all also wakes on a PR body that starts with DELIVERED).

## Suite time
