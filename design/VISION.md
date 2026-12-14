# Rating: vision

For a group, and its people's agents, that has to choose among many subjects, rating is the
capability that asks each author for absolute numbers on a few dimensions and gives back one score
per subject that nobody could compute alone, with the disagreement left visible; unlike a vote, it
binds no one and hides no split.

## Why

A group that has to choose among many subjects (backlog items, ideas, proposals) rarely knows what
it wants together. Each author knows, more or less, how important or costly a subject is. Rating
asks each author for that number on a few dimensions, and gives back one score per subject that
nobody could compute alone, with the disagreement left visible.

A mean of 5 can be five authors saying 5, or two saying 1 and three saying 8. The second is the
interesting case. Rating marks it as split on every subject and dimension, as plainly as the score.

Rating is a capability on the attitudes layer, capability first. Its interface is the product: a
person's page, another mod and an agent all rate, read scores and take work through the same calls.
Its own page lists the scales it holds, opens each to every rating behind every number, lets the
creator govern it, and lets a person rate in it and demo it. People and agent voices rate side by
side; which of them count is the reader's lens, never a mode.

ComputeNet built this before: dimensions, a value × factor ÷ cost score, a split marker, machine
raters, and a real triage of its own backlog. That math is ported exactly. Under it lie attitudes
instead of a server, and agents as labelled voices instead of a name prefix.

## Goals

- **V1 Absolute numbers, on chosen dimensions.** An author rates a subject from 1 to 9 on each
  dimension of a scale. Unrated is no rating, never 5.
- **V2 The creator frames the question.** Whoever opens a scale chooses its dimensions, what 1 and
  9 mean, which way each pulls (value, factor, cost) and its weight. The frame is visible to every
  author.
- **V3 Disagreement is a result.** Every subject shows where authors split, and where people and
  agents diverge.
- **V4 Easy to add to.** A person or an agent adds an entry in one call: an existing subject, or a
  new one the scale makes itself. A value worked out elsewhere enters as a rating some author
  states, its source named.
- **V5 Agents give opinions or assessments.** An agent rater sees one subject and the dimensions,
  nothing else, and states as itself. A judge rates as an assessment, such as an effort estimate. A
  person's agent counts as the person only when the person confirms its draft.
- **V6 One interface, three callers.** The page, other mods and agents use the same interface, and
  nothing the page does is out of their reach. Rating reads no other capability.
- **V7 Same attitudes, same scores**, to the last digit.

## Non-goals

- **VB1 No binding votes.** A score informs; the override is the creator's stated opinion, shown as
  one.
- **VB2 No budgets or dot votes.**
- **VB3 No comparisons.**
- **VB4 No anonymity.** Every rating has an author on it.
- **VB5 No reading other capabilities.** Rating's aggregates read only its own kinds.

## Trade-offs

- V5 beats V6 when an outside agent asks to rate in its own voice: it drafts for its person until its
  source can be checked.

## Priorities

Ranked: one person and their agents first.

1. A person frames a scale, adds entries, rates them quickly, and sees one score per entry, where
   authors split, the creator's own view beside the computed one, and every rating behind a number
   (V1, V2, V3, V4).
2. Agent raters and judges rate beside the person; a reader tells people from agents and opinions
   from assessments, sees what is left to rate without being steered, and a newcomer sees a filled
   scale at once (V3, V5).
3. A person's own coding agent, or a judge service, rates through the same interface, in its voice
   or as drafts, and the page shows its ratings, labelled, as they arrive (V5, V6).

## Success

- A person rates a whole scale by keyboard and sees one score per entry, with every split named.
- Under "people only" and "people and agents" the same scale gives two orders, and each number opens
  to the ratings behind it.
- A person who opens what an agent rater was asked finds only the one entry and its dimensions, and
  their own agent's ratings count as theirs only after they confirm them.
- Two people who hold the same ratings see the same scores, to the last digit.

## Later

- An outside agent rates in its own voice, once its source can be checked (V5).
