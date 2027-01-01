# Rating: spec log

## 2026-12-30: rating 0.3.1 release

For people updating from 0.3.0:
- If you installed Rating from a publisher, it could not open a scale before. After this update, it can.
- Update Attitudes first, then Rating; this Rating needs Attitudes 0.2.1 to start.
- Your existing scales, entries, ratings, proposals, approvals and enabled agent roles stay. In a space approved before updating Attitudes, Rating cannot save a new number or take one back until you choose “Let it state as you” on Attitudes. Rating keeps the number you chose while you stay on that cell, and lists the entries and dimensions it could not save; after allowing it, rate those cells again, or take the rating back again.
- New ratings now count at once, without confirming them in Attitudes; in shared spaces they are still proposals.
- Drafts made before this update still wait on Attitudes: confirm or drop them there; confirming one replaces a number you rated since.
- In a space that is not shared, approved mods can add ratings for you once you allow Rating to state as you, or as agents; creators choose which agent assessments count.
- You can rate an entry again, and a link from another mod can open its scale and entry. The scale list shows your progress without exposing others’ numbers while scores are hidden.
- Live updates keep unfinished edits.
For mod makers:
- C2 0.3.1 adds identity, private scale progress, immediate ratings, mod judges and attribution calls; published 0.3.0 calls and records remain.
- Pin Attitudes C1 0.2.1 with Rating 0.3.1. A consumer built for Rating 0.3.0 still links.

## 2026-12-30, S649 installed identity (Codex build team)

Rating binds its owned C1 kinds, voices, default provenance sources, role matching and page labels to the host's
`caller.self-identity`. A failed read refuses the call; the immediate caller is
still checked separately. Demo cassette exports bind only rating's identity and
owned item kind. Local names and stored records are unchanged. This removes the
published-install limit in TECHNICAL sections 5–6; moving a local home to a
publisher remains outside this slice.


## 2026-12-22: page and mod ratings count without a confirm

The human (Merlijn, in the project thread, on a voice call; "bot" is most likely "mod"): "a bot is in essence just a small application. You don't need a kind of generalized principle that is enforced across all bots that it has to prove that it is my voice. That could be a later addition, maybe, um, but for the most part, every mod should just offer an API or tool API so that um, mods can interact with each other. They can integrate, and it is to a human being evaluate whether a particular integration is or not." And: "so the general notion of voice is not necessary." And, earlier the same call: "why should agent evaluation be a draft state? It's just what the agent thinks, and that's fine."

- F-AGT-6 added (must, said): what a person rates on the page, and what an approved mod states as a person or an agent, counts at once.
- F-AGT-2 changed: another mod's assessment is no longer a draft; the creator's choice of judges still decides whether it counts.
- FUNCTIONAL Later: the line on an outside caller's voice narrowed to the person's coding agent, without the signature condition.
- unchanged: F-AGT-3 and the VISION trade-off "V5 beats V6", a coding agent still drafts through the toolset. The human's words do not name it.
- deferred: F-AGT-6 in TECHNICAL, Not designed yet.
- split check: none (no requirement moved).

## 2026-12-19: F-PF-1 to F-PF-4, people-first rating

The dogfood-triage R1 contract adds a people-first lens. Each cell gives
numeric current people ratings precedence after the basis filter; agents fill
cells without one. C2 results name their lens and cell decider, while divergence
and agent ratings remain readable. C2's changed enum and record shapes are
published at `mods:rating@0.3.0`; consumers re-pin, with triage doing so in T3.
Shared pending ratings still count nowhere until shared.

## 2026-12-19: S593 C2 event timing on an unreadable print

Accepted in review r1: when rating cannot read a space's print, it emits no
`scores-changed` for that space and holds the C1-SP marker. A later readable
change retries the print. This protects the rule that an event must not reveal
a space the caller may not read (TECHNICAL 6, Event volume).

## 2026-12-14: adopted by spec-adopt; split check; history out; vision proposals

The human (Merlijn, project thread): "I would rather have it done consistently. So, It's fine to try it as a pilot, but then we immediately need to test it, and if it's successful, we should implement it across everything." And: "I want you to do the same what you just did now for the host module for all modules and all mods."

- adopted: `[spec] levels` and `records` in `factory/config.toml`; non-goals given ids VB1 to VB5; each FUNCTIONAL area serves goals; each TECHNICAL section has `Realises:`.
- goal ids renamed (Merlijn decided 2026-12-14 to rename goal ids that are not V-shaped, keeping each number): V1 was A1, V2 was A2, V3 was A3, V4 was A4, V5 was A5, V6 was A6, V7 was A7. Entries below keep the old ids.
- citations of attitudes and watane ids written as attitudes `<id>`; citations of their sections as "attitudes section n.m" (also in `logic/src/shared.rs` and `tests/joined_flow.py`).
- history out: slice ids, issue numbers, review rounds, commit pins and dates removed from FUNCTIONAL and TECHNICAL; plan facts moved to NOTES.md; FUNCTIONAL section 4 (open questions, which pointed at ruled ones) becomes Later, holding what F-AGT-2, F-AGT-3 and F-PAG-4 said would come.
- TECHNICAL 8 (ruled questions Q1 to Q3) becomes the Decisions table, ids kept.
- split check: none (coupling). Shared spaces (F-SHA-1 to F-SHA-5) narrow the rules of F-RAT-3, F-SCO-6 and F-API-1 and every C2 call; the demo has no requirements of its own and runs on the frame, roles and C2 calls; the score arithmetic of section 3 is one short section a slice already reads alone, inside the same module as the cells and worklist that read it.
- proposed for VISION (answer: pending): the VISION on the template (statement, Why, Goals, Non-goals, Trade-offs, Priorities, Success, Later): a new statement; Why without paths and prototype file names ("Rating is a capability on the attitudes layer, capability first"); V6 without "(as an MCP toolset)"; V7, VB4 and VB5 without citations of attitudes ids; "Order of work" as Priorities without steps or links; new Trade-offs, Success and Later sections.
- TECHNICAL corrected to the host as it is: watane:host 0.2.0 has no fuel limit (watane host section 6.3), so the fuel stops of `scores`, adding entries and `run-demo` no longer happen; the page's retry of a fuel stop is described as dead code (NOTES.md). Section 7 N6 corrected: the attitudes page opens on `?space=` and `#drafts`.

## 2026-12-06, F-SHA-1 to F-SHA-5 (Deputy Rock)

Question: what does rating owe story ST5 (`../initiatives/collective-stack.md`, part P20, need D20, contract C10)? The human, 2026-12-05 ~12:30 UTC, relayed: "I want it to make real progress, not do busywork", with ST5 "without slots" because "rating, ranking and deliberation already serve several people"; its demo is several people on one of those. The ledger agreed P20 in round 1 (2026-12-05).

Decision (deputy, the human away): FUNCTIONAL 2.7 adds F-SHA-1 to F-SHA-5, each a plain requirement (must), decided. Parents: VISION Why (a group choosing together), A6, A7; `../attitudes` F-SHR-1 to F-SHR-10. TECHNICAL section 7 adds need N7 (C10) and a `Not designed yet` entry; the build team designs it. Nothing replaced or retired.

Vision proposal (not committed, to the human): Order of work step 4, "Several people. In an attitudes shared space each member rates the same scale on their own home and shares; every home shows every member's ratings, the same scores, and who has not shared (stage 5)."
