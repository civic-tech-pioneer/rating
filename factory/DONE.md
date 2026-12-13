

### S506 rating upkeep: S498 follow-ups (#102, #103)
Sketched 2026-12-13 by Deputy Scissors. Upkeep lane (size rule exempt): rating has no slice in flight. Builder Codex, reviewer Claude.
1. The per-entry role turn is pinned: it awaits the call, sends the right cell, keeps its button disabled until the answer, and names a refusal in the new words; the bulk action's arguments are pinned; P1.6's kept progress write is pinned (#102 P2.1, P2.2).
2. TECHNICAL lists `caller_unavailable` and `state_unavailable` among C2's codes, the `failed` message is neutral, and R2.1 has its known-limit line in TECHNICAL 6, Shared spaces (#102 P2.3, P2.4, R2.1).
3. Each api function has a contract step, or TECHNICAL names why one needs none (#103).
- Touches: `ui-src/`, `logic/src/demo.rs` tests, `tests/` (contract steps), `design/TECHNICAL.md`. Interfaces: none (C2-async unchanged).
- Constraints: each issue's text is its check; PR body `Fixes #102 #103` (Refs for any left in part).
Done 2026-12-14 (PR #105, 0a265768 rebase; builder Codex, reviewer Claude, 1 round: 0/6; ~1.2 h in flight). Digest: the per-entry and bulk role turns, the demo's progress save and every api function have tests that pin them; C2's new codes and R2.1 are in TECHNICAL. Fixes #102 #103; polish #106.
