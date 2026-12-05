# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

## Sketched

### S381 rating upkeep: #77 and #7 (upkeep lane)
Sketched 2026-12-05 04:48 UTC by Deputy Paper. Builder Claude (rule 3: S379 Claude, S380 Codex: two Claude builds in a row, since Codex holds S375 review, S380 build), reviewer Codex. Upkeep: no spec-check.
Outcomes are each issue's check:
1. #77 (core): tests/toolset_flow.py proves the pre-consent `open-scale` refusal writes nothing: after it, C1 holds no current rating and no draft from the agent; the assertion fails if the refusal is removed (shown red).
2. #7 P2.9: design/TECHNICAL.md says what the code does: attitudes-agg against `math.rs`, the taker worklist details (now with S377's `agent:<handle>` taker), and which kinds rating reads. Deputy ruling on allow-kind vs "It reads only its own kinds" (design/TECHNICAL.md:15, citing attitudes F-AGG-4): the code decides; if rating reads another capability's kinds, that line is narrowed to the literal behaviour (which kinds, read-only, why) in the same PR; if that would contradict attitudes F-AGG-4, stop and say so in the PR (BLOCKED) instead; if a read is not needed, remove it. P2.10: the page wording list in the review of #3.
- Touches: rating only: `tests/toolset_flow.py`, `design/TECHNICAL.md`, `ui-src/` and `ui/` for P2.10 wording. Interfaces: none change.
- PR body: `Fixes #77`, `Fixes #7`.

## Done

## Deputy decisions
- S377 (Rock, 2026-12-05): the toolset is built drafts-only; an outside agent's own voice and a judge service wait (spec-check found C1 cannot stamp an outside caller). FUNCTIONAL wording narrowed in the slice; VISION wording proposed to the human. undo: a later slice adds own voice once C1 checks delegation.
- S324 F1.2 (Scissors, 2026-12-04): C2's public records (wit/world.wit scale-row and every record other mods import) stay as on main; the demo mark lives inside rating's C1 frame value. The sketch had allowed an optional field, but a WIT record change breaks triage. Undo: none needed.

- 2026-12-01 (Deputy Paper, S248 sketch): design/TECHNICAL.md Q1 to Q3 ruled for S248, cheap to undo (a lens weight, a stat, a page default): Q1 each agent voice weighs as one author (F-AGT-4: two agents are two authors; the people/agents lens keeps them apart); Q2 the spread stays unweighted, as ComputeNet's scores@1; Q3 keep F-RAT-3, no creator-revealed board.

## Human answers

- **2026-12-04 ~17:45 CET, the human (relayed by the sync session): rating#7 allow-kind stays; the non-goal is about which way rating depends.** "I don't understand. Rating doesn't depend on rankings/deliberations, is the idea. Triage can depend on ratings just fine." Rating depends on nothing built above it (ranking, deliberation, triage). Showing subjects that other mods made on a scale (`allow-kind`, F-SCL-6) is fine and stays. The VISION A6 sentence "Rating reads no other capability" is reworded to say this, as a vision proposal in the human's words. Never ask again.
- 2026-12-01 (via Deputy Paper), on a capability page stating as the person: "This is primarily a capability layer. We have to offer other mods the ability to write statements, either from agents or from the humans. Guarantees that the source is one particular (ai/human) agent don't have to live in one particular mod. They just need to be guaranteed _somewhere_ , and that somewhere isn't yet defined." Direction (b); the home of the authorship guarantee is open design (collective-stack); S248 built on (a) drafts as interim.

## Waiting on the human
- Ahead (needed by the judge-service half of rating step 3, after S377): an outside agent stating attitudes **in its own voice** (a caller signature or delegation that C1 checks; attitudes Q2). Today C1 stamps the capability mod, so S377 builds a drafts-only toolset. Options: (a) keep drafts only and reword the VISION step to say the own voice and judge service come later; (b) design checked delegation in attitudes first (Door C/H, touches C1). Recommendation: (a) now, (b) as an attitudes design slice when a story needs a judge service. Vision wording is yours to approve.


## Friction
- 2026-12-05 (Deputy Paper): S377 put DELIVERED in the PR body only (again, as S276/S277 on 2026-12-02 in ranking): the slice waited ~50 min unseen. Proposed to the human as a factory fix (watch-all also wakes on a PR body that starts with DELIVERED).

## Suite time
