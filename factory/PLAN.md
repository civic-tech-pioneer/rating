# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

## Sketched

### S377 rating: the toolset, drafts only (VISION order of work 3; main line)
Sketched 2026-12-05 03:55 UTC by Deputy Rock. Builder Claude (rule 3: S375 Claude, S376 Codex; S378 beside it goes to Codex, so two in three stay Codex), reviewer Codex. spec-check e9d01ec (Sonnet, unconfirmed by Codex): findings 1 to 6 are scoped below.
A person's coding agent uses rating as an MCP toolset served by the host at `/mcp/<toolset>` (as attitudes does, attitudes design/TECHNICAL.md 7): it lists scales, adds or creates entries, drafts ratings with a basis, reads scores and takes work, with the participant's consent; what it states reaches the person as drafts they confirm on attitudes.
1. With a toolset of rating's `api` functions configured and consented on a real watane, an agent's MCP `tools/list` names each tool `<local>_<interface>_<function>`, and `tools/call` lists scales, adds an entry, reads scores and takes work from `worklist`. F-API-2 (the MCP half), F-AGT-5 (part).
2. An agent's rating through the toolset arrives as a draft with its basis; the person confirms it on attitudes and the score counts it as agent-assisted; a call that asks to state (`draft=false`) is refused with `caller_requires_draft` and writes nothing. F-AGT-3.
3. A call outside the participant's consent is refused by the host, and a creator-only call (`set-frame`, `configure-role`, `run-role`, `retract`) made by an agent that did not open the scale is refused, and nothing is written. F-AGT-5 (part).
4. design/TECHNICAL.md gains the toolset section: which functions are tools and which are not (and why: `open-scale`, `run-demo`, `complete-role` named one way or the other), the identity an MCP caller's draft `source` and `worklist(taker)` carry (host `Caller::Agent(<handle>)`), WIT-to-JSON argument mapping, and the 64-byte tool-name limit. FUNCTIONAL F-AGT-3 ("In S248") and F-AGT-5 ("every call") and TECHNICAL ("The MCP toolset is outside S248") are reworded to what is built, as a spec diff in the PR.
- Touches: rating only: `logic/`, `wit/` only if a call needs an MCP-friendly shape, `tests/`, `design/FUNCTIONAL.md`, `design/TECHNICAL.md`. Interfaces: C2 is served as tools; no C2 signature change unless the TECHNICAL section says why. Not attitudes or watane.
- Leaves out: an agent's own voice and a judge service stating assessments (Waiting on the human, own voice); the VISION wording (proposed to the human).
- Outcomes run on a real watane with the agent stand-in of watane's tests or a scripted MCP client; no real model needed.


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

## Suite time
