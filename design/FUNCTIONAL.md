# Rating: functional

What rating does, without technology. `VISION.md` says why, `TECHNICAL.md`
how. The terms of `../attitudes/design/FUNCTIONAL.md` section 1 hold here.

## 1. Terms

| Term | Meaning |
|---|---|
| scale | One question a space answers by rating, such as "what do we build next". A subject; its creator is who opened it. |
| entry | A subject the scale rates: one the scale made itself (an item, with a title, an optional body and link), or one another capability or mod made. |
| dimension | One axis of a scale, such as importance or effort: a subject of type `rating.dimension`, with what 1 and 9 mean on it. |
| direction | How a dimension pulls the score: VALUE (higher is better), COST (higher is worse), FACTOR (a must-have; 1 sinks the score). |
| weight | How much a dimension counts against the others of its direction. |
| rating | One author's number from 1 to 9 for one entry on one dimension, an opinion or an assessment. |
| score | An entry's value × factor ÷ cost over the ratings, under a lens. |
| split | Authors disagree on a dimension of an entry: at least two ratings, spread wide. |
| divergence | People and agents disagree on a dimension of an entry. |
| override | The creator's own score for an entry, shown beside the computed one. |
| quadrant | A preset's reading of two dimensions, such as Eisenhower's do, schedule, delegate, drop. |
| rater | The agent role that rates entries as opinions, as a participant would. |
| judge | An agent voice that rates as assessments (attitudes `F-ATT-5`), such as an effort estimate. |

## 2. Requirements

### 2.1 Scales (serves V1, V2, V4)

- **F-SCL-1** An author opens a scale in a space with a title, a purpose and at least one dimension, and becomes its creator.
- **F-SCL-2** Each dimension has a name, a description, labels for 1 and 9, a direction and a weight above zero.
- **F-SCL-3** The creator can add, change or drop a dimension at any time. Ratings on a dropped dimension stay in history and leave the score.
- **F-SCL-4** The creator sets who may add entries: every author in the space, or only the creator.
- **F-SCL-5** A scale can start from a preset. Eisenhower has importance and urgency, both VALUE, weight 1, and shows each entry's quadrant.
- **F-SCL-6** An author adds an existing subject in the space as an entry, made by any capability or mod (attitudes `F-SUB-2`). The same subject is the same entry each time it is added.
- **F-SCL-7** An author creates an entry in the scale directly, with a title, an optional body and an optional link. It is rating's own subject, and other mods can refer to it like any subject.
- **F-SCL-8** The creator renames a scale, changes its purpose, and archives it. An archived scale leaves the list and keeps its ratings; the creator can restore it.

### 2.2 Rating (serves V1, V4, V5)

- **F-RAT-1** An author rates an entry on a dimension from 1 to 9 with number keys, buttons or a slider. The 1 and 9 anchors show; the slider shows no number, and a value counts only when the author releases it or presses Enter or Space, so arrow-key steps alone rate nothing.
- **F-RAT-2** An author may leave any rating empty. Empty is left out, never counted as the middle.
- **F-RAT-3** Until an author has rated every entry, their page shows their own ratings and not the scores, unless they open them on purpose. Meanwhile it shows their own progress, "N of M entries rated": an entry counts as rated once the author rated or declined every live dimension of it; an empty rating (F-RAT-2) leaves it unrated. Nothing else on the page reveals another author's rating while scores are hidden: no other number, dot, mean, spread, count, split or divergence mark, order or motion.
- **F-RAT-4** An agent may decline to rate. The rating stays empty and the decline shows.
- **F-RAT-5** Every rating has a basis. A person's ratings are opinions unless they mark one an assessment; an agent's basis follows section 2.4.
- **F-RAT-6** An author retracts their own rating; the cell then counts it as empty. A person does so on rating's page or on Attitudes; rating can retract its own mod voice.
- **F-RAT-7** A value worked out elsewhere (an estimate, another tool's number) enters only as a rating some author states, a person or an agent voice, with its source in the provenance (attitudes `F-AGG-4`).

### 2.3 Scores (serves V3, V6, V7)

- **F-SCO-1** Every entry with a score has a place. Ties go to the entry with more ratings, then by id.
- **F-SCO-2** Once scores show, each entry shows its score, its value, factor and cost parts, and per dimension the number of ratings, mean and spread. Each VALUE dimension also shows its share of the score (TECHNICAL 3, `contribution`), in words or numbers as well as colour; COST and FACTOR dimensions have no share, and an entry without a score shows none.
- **F-SCO-3** An entry is marked split when any of its dimensions is split. The dimension is named.
- **F-SCO-4** A score is missing, not zero, when its entry lacks a rating on a side the scale needs. The view says which side.
- **F-SCO-5** The creator can set or clear an override. An overridden entry places by the override, and both numbers show.
- **F-SCO-6** Scores, splits and divergences read through a lens (attitudes `F-AGG-2`): people, agents or both, and opinions, assessments or both. A dimension where the people-only and agents-only means differ by 2 or more, under the lens's basis, is named as a divergence.
- **F-PF-1** A people-first lens counts only people's current numeric ratings on each entry and dimension where any person has one within the chosen basis; on cells without one it counts agents' current numeric ratings. A decline leaves no numeric rating. The choice is made separately for every cell.
- **F-PF-2** Every caller can choose people-first wherever it reads through a lens. Cells, scores, dimension parts and worklist items name the lens; each cell or dimension part names the population that decided its number, or none if empty. A cell still opens to the agents' ratings behind its number.
- **F-PF-3** People-first keeps people versus agent divergence at a mean difference of at least two and its worklist item, even when only people's ratings decide the score.
- **F-PF-4** The existing people, agents and both lenses retain their numbers. The same current attitudes produce identical people-first numbers on every home.

### 2.4 People and agents (serves V5, V6)

- **F-AGT-1** The rater role rates in its own agent voice, as opinions, through one awaited turn that returns its rating or a refused, unavailable, failed, claim-held or session-limit result. Claim-held means a turn in flight already holds the role's claim on that entry, without taking a second claim. Session-limit means the participant has reached the live-session cap, apart from other unavailability. Each ask shows it the scale's title, one entry and the dimensions; never another entry, rating or score.
- **F-AGT-2** The creator enables judges per scale and names the dimensions each judge rates. A C1 role judge rates in its own voice as an assessment under the same blind ask as F-AGT-1. Another mod's assessment as an agent counts only on a dimension the creator gave that voice to judge.
- **F-AGT-3** A person's own coding agent rates through the toolset only as drafts; the person confirms each on attitudes, and it then counts as their rating, shown as agent-assisted. A request to state in the agent's own voice is refused and writes nothing.
- **F-AGT-4** Two people's agents on one model are two authors.
- **F-AGT-5** An agent outside the space's roles uses the interface's calls as tools (attitudes `F-AGT-5`), within the participant's consent: it lists scales, adds or creates entries, drafts ratings with a basis, reads scores and takes work. A call outside that consent is refused, and so is a creator's call on a scale the agent did not open; neither writes anything.
- **F-AGT-6** A rating a person gives on rating's page counts at once as theirs. Another mod the participant approved states ratings through the interface as the person's or as an agent's, as it says; each counts at once and names that mod (attitudes `F-AGT-6`). In a shared space, F-SHA-2 holds.

### 2.5 Worklist and interface (serves V6)

- **F-WRK-1** The worklist names unrated (entry, dimension) pairs, split dimensions and divergences, each with why and how much it matters.
- **F-WRK-2** A taker sees entries they have not rated, least-rated first, in an order no score decides.
- **F-API-1** The interface does all the page does (attitudes `F-APP-5`): list, open, frame, archive and restore scales; set dimensions; add, create and remove entries; rate, decline and retract; set the override; read scores, cells, the worklist and the ratings behind a cell. A caller is told when the scores change.
- **F-API-2** The interface is served to the page, to other mods, and to agents as an MCP toolset (`../attitudes/design/TECHNICAL.md` section 7).

### 2.6 The page (serves V6)

It meets the shared rules attitudes `F-APP-1` to `F-APP-5` and `F-SHW-1` to `F-SHW-8`, and follows the system's light or dark scheme and reduced motion (watane `F-LOOK-2`, `F-LOOK-3`). While scores are hidden, F-RAT-3 narrows attitudes `F-SHW-2`, `F-SHW-3`, `F-SHW-4` and `F-SHW-6` to the person's own ratings and progress: nothing updates, animates or opens to show another author's rating. Its objects are scales. The live role action waits for one answer and shows a refused, unavailable, failed, claim-held or session-limit turn by name, with a next step for either of the last two. The demo: "rate twelve ideas", with two rater profiles and an effort judge whose recorded answers one click on rating's own page replays into an empty space.

- **F-PAG-1** The scale list: every scale in the space with its entry count and the person's own progress. It shows the number of ratings and split cells only after the person finishes that scale or opens its scores on purpose; open, create, rename, archive.
- **F-PAG-2** The frame editor: the creator sets title, purpose, preset, dimensions (anchors, direction, weight), entry policy, the raters and judges that run and the dimensions each judge rates, and muted voices.
- **F-PAG-3** The entry list: add an existing subject, create an entry with title, body and link, remove one; each entry shows where it came from. A role turn on an entry reports a held claim or the participant's live-session cap by name and tells the person when to retry.
- **F-PAG-4** Every cell opens to its current stated ratings and pending drafts, with author, voice, basis, state and provenance, including current declines.
- **F-PAG-5** The matrix: entries by dimensions. Once scores show, each cell shows every author's rating as a dot on the 1 to 9 line, people and agents apart, opinions and assessments apart, with the mean; while hidden, only the person's own. At 640 px wide or less, a person rates an entry and walks the worklist without scrolling sideways.
- **F-PAG-6** Once scores show, a split cell is marked where the eye lands first, and opens to the two camps and their authors.
- **F-PAG-7** Once scores show, the score column reorders live as ratings arrive; an entry that moves glides to its place and shows from where.
- **F-PAG-8** With a two-axis preset, a 2×2 plot places each entry, and entries glide as ratings change; the Eisenhower quadrants are labelled.
- **F-PAG-9** Rating is one keystroke per cell (1 to 9) while walking the worklist, so a person rates a whole scale without the mouse.

### 2.7 Shared spaces (serves V7)

Several people, each on their own watane home, rate in one shared space (attitudes `F-SHR-1` to `F-SHR-10`). Rating runs no server or relay and publishes or signs nothing of its own; attitudes carries the batches.

- **F-SHA-1** A scale its creator opens in a shared space reaches every member with its frame and the entries the scale created, also a member who joins later (attitudes `F-SHR-9`). Only the creator frames it (F-SCL-1 to F-SCL-4, F-SCL-8).
- **F-SHA-2** Each member rates the entries as themselves. Their ratings leave their home only when they share: rating asks attitudes for the share, and the member gives it in one confirmation in the watane app (attitudes `F-SHR-3`, `F-SHR-8`). Agent voices are not shared (attitudes `F-SHR-3`); an agent only drafts.
- **F-SHA-3** Once F-RAT-3 lets a person's scores show, the page and the interface show them, for each scale in a shared space, every member's current ratings (their newest accepted batch, attitudes `F-SHR-6`) and the scores, splits and divergences over them through the lenses of F-SCO-6. Every home that holds the same batches and excludes the same members shows the same numbers, to the last digit (V7), and names the batch it used for each member.
- **F-SHA-4** While scores are hidden, and always in the list of scales, each member's row shows only who they are, this home, the convener and `excluded`; one panel note says “What members shared shows inside a scale once its scores show.” Nothing in that panel changes when a member shares. C2 cannot tell “home reached” apart from “has rated”, so the page cannot show reachability while scores are hidden. Once scores show, each member shows as shared, missing, silent or excluded (attitudes `F-SHR-7`), with the newest batch number, when this home received it, and the reason attitudes gives. A missing member's cells are empty, never a rating (F-RAT-2).
- **F-SHA-5** When a member's new batch arrives, interface callers are told the scores changed (F-API-1), and the page updates once the person's scores show; while they are hidden, nothing on the page updates, animates or opens to show another member's rating (F-RAT-3).

## 3. Journeys

**Dana opens a scale.** On the rating page Dana opens "What next" from the
Eisenhower preset and adds effort as COST. She pastes twenty backlog items
as new entries, each a title and a link. A subject another mod made could
be added the same way; these are the scale's own.

**Agents rate first.** In the frame editor Dana enables the rater role with
two profiles, and a judge for effort. In the recorded demo, one rater
rates importance, the other rates urgency, and the judge assesses effort;
each agent rates one dimension per entry. Under the
lens "people and agents" item 7 is first.

**Dana rates.** She walks the worklist by keyboard, rates the eight she
knows and leaves effort empty on three. Under "people only" item 3 is
first. Item 7 shows a divergence on urgency: the urgency agent said 8, Dana 3.
Its row says so, and the worklist lists it for a second look. She opens the
cell and sees each rating with its author, voice and basis.

**Opinions or assessments.** Dana switches the lens to assessments only.
Only effort is rated, by the judge; no item has a score, and the view says
the value side lacks ratings. She switches back.

**Her coding agent drafts.** In her terminal Dana asks her coding agent to
estimate effort on the rest. It reads the scale through the toolset, drafts
ten assessments, and she confirms nine. Those nine are hers, marked
agent-assisted; the tenth stays empty. The page shows each as it arrives.

## 4. Later

- A person's own coding agent rates through the toolset in its own agent voice.
- A cell opens to superseded and retracted ratings and its full history.
