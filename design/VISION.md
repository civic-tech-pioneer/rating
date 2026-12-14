# Rating: vision

Why this capability exists and what comes first. With `FUNCTIONAL.md` (what)
and `TECHNICAL.md` (how) it is this mod's spec chain, in that order of
truth. Status: incubating (`../projects.toml`). Paths such as `spec/…` are
watane's. It stands on `../attitudes`, whose terms (subject, attitude,
kind, basis, author, agent voice, judge, draft, space, aggregate, lens,
worklist, role) mean what `../attitudes/design/FUNCTIONAL.md` says.

## Why

A group that has to choose among many subjects (backlog items, ideas,
proposals) rarely knows what it wants together. Each author knows, more or
less, how important or costly a subject is. Rating asks each author for
that number on a few dimensions, and gives back one score per subject that
nobody could compute alone, with the disagreement left visible.

A mean of 5 can be five authors saying 5, or two saying 1 and three saying
8. The second is the interesting case. Rating marks it as split on every
subject and dimension, as plainly as the score.

Rating is an L3 capability (`../attitudes/design/VISION.md`, the layers),
capability first (attitudes `V7`). Its interface is the product: a
person's page, another mod and an agent all rate, read scores and take
work through the same calls. Its own page lists the scales it holds, opens
each to every rating behind every number, lets the creator govern it, and
lets a person rate in it and demo it. People and agent voices rate side by
side; which of them count is the reader's lens, never a mode.

ComputeNet built this as `demo/alignment` (`../computenet`): dimensions, a
value × factor ÷ cost score, a split marker, machine raters, and a real
triage of its own backlog. That math is ported exactly. Under it lie
attitudes instead of a server, and agents as labelled voices instead of an
`ai:` name prefix.

## Goals

- **V1 Absolute numbers, on chosen dimensions.** An author rates a subject
  from 1 to 9 on each dimension of a scale. Unrated is no rating, never 5.
- **V2 The creator frames the question.** Whoever opens a scale chooses its
  dimensions, what 1 and 9 mean, which way each pulls (value, factor,
  cost) and its weight. The frame is visible to every author.
- **V3 Disagreement is a result.** Every subject shows where authors split,
  and where people and agents diverge.
- **V4 Easy to add to.** A person or an agent adds an entry in one call:
  an existing subject, or a new one the scale makes itself. A value worked
  out elsewhere enters as a rating some author states, its source named.
- **V5 Agents give opinions or assessments.** An agent rater sees one
  subject and the dimensions, nothing else, and states as itself. A judge
  rates as an assessment, such as an effort estimate. A person's agent
  counts as the person only when the person confirms its draft.
- **V6 One interface, three callers.** The page, other mods and agents
  (as an MCP toolset) use the same interface, and nothing the page does is
  out of their reach. Rating reads no other capability.
- **V7 Same attitudes, same scores** (attitudes `V4`), to the last digit.

## Order of work

Stage 2 of `../attitudes/design/VISION.md`: one person and their agents.
Each step is a vertical slice, interface, aggregate and page together, and
ends with its page working.

1. **Scales, entries and ratings.** List, open, frame and archive scales;
   own and added entries; ratings on [1, 9]; the score, the split marker,
   the creator's override, the Eisenhower preset. The page shows the
   matrix, the score column and every rating behind a cell, and rates by
   keyboard.
2. **Agent raters, judges and the worklist.** The rater role, judges per
   scale, the basis lens, the people-versus-agents divergence, the
   bias-safe worklist, the one-click demo. The page shows them live.
3. **The toolset.** The interface served to outside agents over MCP: a
   coding agent rating in its voice or as drafts, a judge service stating
   assessments. The page shows their ratings, labelled, as they arrive.

## Non-goals

- **VB1 No binding votes.** A score informs; the override is the creator's
  stated opinion, shown as one.
- **VB2 No budgets or dot votes.** ComputeNet's gut check is not ported.
- **VB3 No comparisons.**
- **VB4 No anonymity.** Every rating has an author on it (attitudes `F-ATT-4`).
- **VB5 No reading other capabilities.** Rating's aggregates read only its own
  kinds (attitudes `F-AGG-4`).
