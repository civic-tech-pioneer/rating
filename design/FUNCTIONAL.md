# Rating: functional

What rating does, without technology. `VISION.md` says why, `TECHNICAL.md`
how. The terms of `../attitudes/design/FUNCTIONAL.md` section 1 hold here.

## 1. Terms

| Term | Meaning |
|---|---|
| scale | One question a space answers by rating, such as "what do we build next". A subject; its creator is who opened it. |
| entry | A subject the scale rates: a backlog item, an idea, a proposal, often made by another capability. |
| dimension | One axis of a scale, such as importance or effort: a subject of type `rating.dimension`, with what 1 and 9 mean on it. |
| direction | How a dimension pulls the score: VALUE (higher is better), COST (higher is worse), FACTOR (a must-have; 1 sinks the score). |
| weight | How much a dimension counts against the others of its direction. |
| rating | One author's number from 1 to 9 for one entry on one dimension. |
| input | A dimension fed by another aggregate instead of ratings, such as a deliberation's credence. |
| score | An entry's value × factor ÷ cost over the ratings, under a lens. |
| split | Authors disagree on a dimension of an entry: at least two ratings, spread wide. |
| divergence | People and agents disagree on a dimension of an entry. |
| override | The creator's own score for an entry, shown beside the computed one. |
| quadrant | A preset's reading of two dimensions, such as Eisenhower's do, schedule, delegate, drop. |

## 2. Requirements

### 2.1 Scales

- **F-SCL-1** An author opens a scale in a space with a title, a purpose and at least one dimension, and becomes its creator.
- **F-SCL-2** Each dimension has a name, a description, labels for 1 and 9, a direction and a weight above zero.
- **F-SCL-3** The creator can add, change or drop a dimension at any time. Ratings on a dropped dimension stay in history and leave the score.
- **F-SCL-4** The creator sets who may add entries: every author in the space, or only the creator.
- **F-SCL-5** A scale can start from a preset. Eisenhower has importance and urgency, both VALUE, weight 1, and shows each entry's quadrant.
- **F-SCL-6** An entry can be any subject in the space, made by any capability (`../attitudes` F-SUB-2). The same subject is the same entry each time it is added.
- **F-SCL-7** The creator can feed a dimension from another aggregate instead of ratings. The scale names the aggregate, its version and the subject it reads.

### 2.2 Rating

- **F-RAT-1** An author rates an entry on a dimension with a slider from 1 to 9. The anchors show; no number shows while dragging.
- **F-RAT-2** An author may leave any rating empty. Empty is left out, never counted as the middle.
- **F-RAT-3** Until an author has rated every entry, their page shows their own ratings and not the scores, unless they open them on purpose.
- **F-RAT-4** An agent may decline to rate. The rating stays empty and the decline shows.

### 2.3 Scores

- **F-SCO-1** Every entry with a score has a place. Ties go to the entry with more ratings, then by id.
- **F-SCO-2** Each entry shows its score, its value, factor and cost parts, and per dimension the number of ratings, mean, spread and share of the score.
- **F-SCO-3** An entry is marked split when any of its dimensions is split. The dimension is named.
- **F-SCO-4** A score is missing, not zero, when its entry lacks a rating on a side the scale needs. The view says which side.
- **F-SCO-5** The creator can set or clear an override. An overridden entry places by the override, and both numbers show.
- **F-SCO-6** Scores read through a lens (`../attitudes` F-AGG-2). A dimension where the people-only and agents-only means differ by 2 or more is named as a divergence.

### 2.4 People and agents

- **F-AGT-1** The rater role rates in its own agent voice. Each ask shows it the scale's title, one entry and the dimensions; never another entry, rating or score.
- **F-AGT-2** A person's own coding agent rates in its agent voice too. Its ratings count as the person's only when it drafts them and the person confirms (`../attitudes` F-AGT-2); then they show as agent-assisted.
- **F-AGT-3** Two people's agents on one model are two authors.

### 2.5 Worklist and interface

- **F-WRK-1** The worklist names unrated (entry, dimension) pairs, split dimensions and divergences, each with why and how much it matters.
- **F-WRK-2** A taker sees entries they have not rated, least-rated first, in an order no score decides.
- **F-API-1** Another mod opens a scale over its subjects, adds and removes entries, and reads the scores and the worklist. It is told when the scores change.

### 2.6 Showcase page

It meets the shared rules F-SHW-1 to F-SHW-8 (`../attitudes/design/FUNCTIONAL.md` 2.7). The demo: "rate twelve ideas", with two rater profiles that start at once.

- **F-SHW-R1** The matrix: entries by dimensions. Each cell shows every author's rating as a dot on the 1 to 9 line, people and agents apart, with the mean.
- **F-SHW-R2** A split cell is marked where the eye lands first, and opens to the two camps and their authors.
- **F-SHW-R3** The score column reorders live as ratings arrive; an entry that moves shows from where.
- **F-SHW-R4** With a two-axis preset, a 2×2 plot places each entry, and entries glide as ratings change; the Eisenhower quadrants are labelled.
- **F-SHW-R5** Rating is one keystroke per cell (1 to 9) while walking the worklist, so a person rates a whole scale without the mouse.

## 3. Journeys

**Triage opens a scale.** Dana's triage app opens "What next" from the
Eisenhower preset over twenty backlog items and adds effort as COST. The
generic rating page shows the same scale.

**Agents rate first.** Dana enables the rater role with two profiles. Each
item soon has two agent ratings per dimension, labelled. Under the lens
"people and agents" item 7 is first.

**Dana rates.** She rates the eight she knows and leaves effort empty on
three. Under "people only" item 3 is first. Item 7 shows a divergence on
urgency: both agents said 8, Dana 3. Its row says so, and the worklist
lists it for a second look.

**Her coding agent drafts.** Dana asks her coding agent to rate effort on
the rest. It drafts; she confirms nine of ten. Those nine are hers, marked
agent-assisted; the tenth stays empty.

## 4. Open questions

See `TECHNICAL.md` section 8.
