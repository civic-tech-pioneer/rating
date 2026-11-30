# Rating: vision

Why this capability exists and what comes first. With `FUNCTIONAL.md` (what)
and `TECHNICAL.md` (how) it is this mod's spec chain, in that order of
truth. Status: incubating (`../projects.toml`). Paths such as `spec/…` are
watane's. It stands on `../attitudes`, whose terms (subject, attitude,
kind, author, agent voice, draft, space, aggregate, lens, worklist, role)
mean what `../attitudes/design/FUNCTIONAL.md` says. With `../ranking` it
replaces the earlier `alignment` draft.

## Why

A group that has to choose among many subjects (backlog items, ideas,
proposals) rarely knows what it wants together. Each author knows, more or
less, how important or costly a subject is. Rating asks each author for
that number on a few dimensions, and gives back one score per subject that
nobody could compute alone, with the disagreement left visible.

A mean of 5 can be five authors saying 5, or two saying 1 and three saying
8. The second is the interesting case. Rating marks it as split on every
subject and dimension, as plainly as the score.

Rating is an L3 capability (`../attitudes/design/VISION.md`, the layers):
not an app. It is a backend other mods call (triage first), plus one
showcase page to open a scale, rate, and read it. People and agent voices
rate side by side; which of them count is the reader's lens, never a mode.

ComputeNet built this as `demo/alignment` (`../computenet`): dimensions, a
value × factor ÷ cost score, a split marker, machine raters, and a real
triage of its own backlog. That math is ported exactly. What changes is
the ground under it: attitudes instead of a server, agents as labelled
voices instead of an `ai:` name prefix, and pairwise comparisons moved to
`../ranking`.

## Goals

- **A1 Absolute numbers, on chosen dimensions.** An author rates a subject
  from 1 to 9 on each dimension of a scale. Unrated is no rating, never 5.
- **A2 The creator frames the question.** Whoever opens a scale chooses its
  dimensions, what 1 and 9 mean, which way each pulls (value, factor,
  cost) and its weight. The frame is visible to every author.
- **A3 Disagreement is a result.** Every subject shows where authors split,
  and where people and agents diverge.
- **A4 Any aggregate can be a dimension.** A dimension may read another
  capability's aggregate (a deliberation's credence) instead of ratings
  (`../attitudes` F-AGG-4).
- **A5 Agents rate in their own voice.** An agent rater sees one subject
  and the dimensions, nothing else, and states as itself. A person's agent
  counts as the person only when the person confirms its draft.
- **A6 Other mods frame, rating scores.** A mod opens a scale over its own
  subjects and reads the scores back; it never declares rating's kinds.
- **A7 Same attitudes, same scores** (`../attitudes` A4), to the last digit.

## How rating and ranking relate

Rating gives each subject absolute numbers; `../ranking` gives an order.
They meet in one direction only: ranking reads rating's score as its prior
and fuses it with pairwise preferences. Rating never reads ranking.

The old pairwise-to-rating bridge (Bradley–Terry turning one member's
comparisons into their ratings) moves to ranking. A comparison is an
ordering attitude, so it belongs to the capability that fits orders. Kept
here it needed a second copy of the fit and either derived ratings signed
as if stated (old Q1) or ratings that change when a fit version changes.
Moved, rating's numbers are only what authors stated, its split is honest,
and the dependency stays one-way, as `../projects.toml` has it. An author
who finds absolute numbers hard compares in a ranking whose prior is this
scale; the app reads the ranking's fused order.

## Order of work

Stage 2 of `../attitudes/design/VISION.md`: one person and their agents.

1. **Scales and ratings.** Scales, dimensions, entries, ratings on [1, 9],
   the score, the split marker, the creator's override, the Eisenhower
   preset, the showcase page.
2. **Agent raters and the worklist.** The rater role, the people-versus-
   agents divergence, the bias-safe worklist.
3. **Inputs.** A dimension fed by another aggregate, first a deliberation
   credence (stage 4).
4. **Triage v0** calls rating as its first capability (stage 3).

## Non-goals

- **No binding votes.** A score informs; the override is the creator's
  stated opinion, shown as one.
- **No budgets or dot votes.** ComputeNet's gut check is not ported.
- **No comparisons.** Pairs live in `../ranking`.
- **No anonymity.** Every rating has an author on it (`../attitudes` F-ATT-4).
