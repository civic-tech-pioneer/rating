# Done

Merged slices, oldest first: each sketch as it was, and one digest line (deputy skill, section 6).

### S248: Dana rates her backlog with two agent raters and an effort judge, and sees where they split (Initiative part: collective-stack / P2: done, with cuts below)

Sketched 2026-12-01 ~17:00 UTC by Deputy Paper. Builder codex (rule 3: of the last two, S247 was Claude), reviewer claude. First slice of this repository; larger than usual because the ledger part is one story (VISION order of work steps 1 and 2); the foreman may split its plan, and sends a split proposal (`BLOCKED`) past 20 tasks.
Ledger part P2 (verbatim, ledger https://github.com/civic-tech-pioneer/watane-mods/blob/931c274/initiatives/collective-stack.md): | ST1 | rating | P2: stage 2 steps 1 and 2: scales, dimensions, ratings on [1,9], score, split, creator's override, Eisenhower preset, rater role, people-vs-agents divergence, bias-safe worklist, judges per dimension, own entries, the page (list, inspect, govern, rate) with its demo seed and cassette | owns "absolute ratings of subjects on dimensions, by people and agents; aggregate, split, score, quadrants" | P1 | no | agreed | |
Contract C1 (verbatim): | C1 | attitudes | rating, ranking, deliberation, triage | `attitudes.wit` (attitudes TECHNICAL 7): `subject(space, type, title, body, refs) -> id`, `get(id)`; `state(space, subject, kind, value, basis, prov, voice)`, `draft(...)` (also with `basis`: opinion or assessment, attitudes F-ATT-5), `retract(space, subject, kind, voice)`; `current(space, kinds, subjects?) -> list<attitude>`; `drafts(space)`; `confirm(drafts)` shown in the attitudes page, never by the caller; `claim(space, worklist, item, ttl)`, `claims(space)`; event `changed` with no space and no kind (a subscriber re-reads through checked calls). F-SAF-1 (attitudes D001, 2026-12-01): a `declare` call bound to the host caller identity names the kinds a capability reads and writes; the participant approves per space on the attitudes page; access = declared ∩ approved; a kind is owned by the full identity that declared it for writing; attitudes stamps caller and space into origin and prov; a grant covers the immediate caller only. Plus the attitudes-agg Aggregate contract (TECHNICAL 4: pure, deterministic, versioned, lenses as parameters, worklists as aggregates), which travels as source: each capability mod carries a verbatim copy of the crate's source under `logic/src/attitudes_agg/`, headed with the attitudes commit it came from, and its CI fails when the copy differs from that commit (a check attitudes ships); the crate uses only watane-dev's allowlisted crates and the UI kit (TECHNICAL 6). Recorded cassettes replay only into demo spaces, provenance "recorded". | owned by attitudes: a conformance suite for attitudes.wit and an oracle test of any engine against the recompute engine on seeded random logs; consumers run it | agreed |
Contract C2 (verbatim): | C2 | rating | triage | `rating.wit` (rating TECHNICAL 6): `open-scale(space, frame, preset?) -> scale`; `set-dim(scale, dim) -> dim`; `add`, `remove(scale, list<subject>)`; `rate(scale, subject, dim, milli or declined, voice or draft)`; `scores(scale, lens) -> list<row>`; `worklist(scale, lens, taker?)`; event `scores-changed(scale)`; `override(scale, subject, milli?)`, creator only. Judges per dimension (rating F-AGT-2); `rate` takes a basis. The full interface is rating TECHNICAL 6. | owned by rating: scores@1 golden values ported from ComputeNet | agreed |
Contract C5 (verbatim): | C5 | agentic-harness | rating, ranking, deliberation | A client imports `mods:agent@0.1.0` `sessions` (harness TECHNICAL 2.3): `profiles()`, `check(profile, overlay)`, `start(key, profile, overlay, input)` idempotent by key, returning a session id at once; `attach(session, after, caps)` or `read(session, after, before, max)`; `delete`. Only the participant gives a client a profile (9.10): a capability may offer its role profile (`offers.profiles`, 2.3); the participant adopts (`store`) and allows it for that client (`allow`, an `agent-access.ask` answered in the app); `start` uses the pinned version; `withdraw` ends its turns. Tool-less: `tools: []` on Claude, no toolsets, skills or delegates on OpenAI (11, 9.5); the overlay only narrows (`system-prompt-append` carries the role's prompt). The answer (9.4): a `message` entry with role `agent`, then a `turn` entry ending `idle` or `idle {failed}`; with the profile's `json-schema` the kernel checks the structured answer. No kernel replay of recorded answers. | owned by agentic-harness: stage F's AGT-J7 (case 86), run against the kernel and the P12 mock; cloud teams test on `watane-dev serve --script` with dev's fake claude, scripted Responses server and fake access answers (watane S172 `094804b8` or later) | agreed |
Contract C6 (verbatim): | C6 | watane | every capability | Mod-to-mod typed interfaces as built (spec TECHNICAL 3, 4; host 4.5, 6.4, 9.1 to 9.3). An event reaches the subscribing mod's export only; its pages get it when that mod re-emits its own event (host 8.5: watane.js "reaches only its own mod"). | owned by watane: P10's two-fixture-mod test | agreed |
Story: ST1, Alice (Dana in design/FUNCTIONAL.md section 3) rates her backlog with two agent raters and sees where they split. Demo: rating's page, one-click demo, lens switch people/agents/both, split and divergence marked, worklist.

Outcomes (a user-sim checks each on the real programs, `watane-dev serve` with the P12 mock harness for the roles):
1. Dana opens a scale from the Eisenhower preset, adds effort as COST, creates entries (title, link) and adds an existing subject another mod made; the matrix and the score column show them, the quadrant plot labels do, schedule, delegate, drop (F-SCL-1 to 8, F-PAG-1 to 3, 8).
2. She rates by keyboard while walking the worklist, one keystroke per cell, leaving some empty; scores, value/factor/cost parts, split markers and the creator's override behave as F-RAT-1 to 7 and F-SCO-1 to 5 say, and `scores@1` golden values from ComputeNet pass.
3. In the frame editor she enables the rater role with two profiles and an effort judge; through `mods:agent` `sessions` (C5, scripted by the P12 mock) they rate blind (one entry, never another rating) in their own agent voices, opinions and assessments labelled; lens people/agents/both and opinions/assessments/both change scores, and a people-vs-agents gap of 2 or more shows as a divergence and enters the worklist (F-AGT-1, 2, F-SCO-6, F-WRK-1, 2).
4. Every cell opens to the ratings behind it (author, voice, basis, state, provenance, history, retracted and declined shown) (F-PAG-4 to 7).
5. The one-click demo "rate twelve ideas" seeds a demo space and replays its recorded cassette through attitudes' role pattern (provenance "recorded"); another mod calls `rating.wit` (C2) under a grant and gets `scores-changed` (C6 re-emit pattern).

Touches: everything (new repository): `wit/`, `logic/` (with the verbatim `attitudes_agg` copy and its check, C1), `ui-src/` and `ui/` (from attitudes' UI kit), `tests/`, `design/TECHNICAL.md` (section 6 from proposal to the built signatures). Interfaces: `rating.wit` (C2, public, new: costly to undo, so the foreman writes its design to the deputy before code); it imports `attitudes.wit` (C1) and `mods:agent@0.1.0` `sessions` (C5).
Constraints: builds on the real P1 (attitudes main) and the real P12 mock; no other fakes. No toolset over MCP (VISION step 3: a later slice), so F-AGT-3, F-AGT-5 and F-API-2's MCP half and the journey "Her coding agent drafts" are out. Caller voice: derived from the host caller identity; `self` only from rating's own page; creator-only calls only from its own page (attitudes TECHNICAL 7). Rating reads only its own kinds (VISION non-goals). `deputy compares` the page with the canvas https://claude.ai/artifact/C4BjPjTToba2GCiY6XLvBm (rating's page) and attitudes' page before merge. spec-check ed473ee (rulings in Deputy decisions; the foreman fixes the lower document in the slice):
- A person's rating from rating's page reaches attitudes as a `draft` the person confirms on the attitudes page (attitudes TECHNICAL 7 as built: `validate_voice` takes `self` only from the attitudes page; a mod call is `agent:<identity>` or a draft). Rating's page lets the person rate fluently and shows their unconfirmed drafts as theirs, pending, with a link to confirm; confirmed drafts count as the person's. The demo's outcome 2 counts after confirming. Whether a capability's own page may later state `self` is with the human (rating PLAN, Waiting on the human).
- Muted voices: agent voices only (attitudes F-AGT-4); a muted voice's ratings stay stored and count nowhere; no person is muted (attitudes non-goal "No moderation for everyone").
- F-WRK-1 "unrated" means fewer than two ratings on the cell (TECHNICAL 4's need); F-WRK-2 orders by the taker's own coverage only, never by others' ratings (F-AGT-1's blindness).
- F-SCO-2's share per dimension: value dimensions show their share; factor and cost show their part of the score; fix F-SCO-2's words.
- F-AGT-1 holds as written: the ask carries the scale's title (FUNCTIONAL is more specific than VISION's summary).
- F-RAT-3 holds: scores stay hidden until the author rated every entry or opens them on purpose; the journey's "Under people only item 3 is first" is after she opens them; F-PAG-7's live column applies once shown.
- Keyboard rating (F-PAG-9) walks the worklist of step 2: both steps are in this slice.

Digest: Dana rates her backlog on dimensions with two agent raters and an effort judge in their own voices, sees scores, splits and where people and agents diverge, with ratings hidden until she rated (F-RAT-3); her own ratings are drafts she confirms on the attitudes page. Builder codex, reviewer claude; r1 10/12, r2 8/11, r3 4/8, r4 3/4, r5 1/2, r6 0/5 approve; user-sim ACCEPTED; adversary not run (no boundaries). Merged PR #3 2026-12-02 ~01:55 UTC (squash ca9ba605), ~9 h in flight. Cuts: slider (#8), outside-judge voice (triage#3), fuel on create (#12, attitudes#35), history/retracted (attitudes#29), demo replay (attitudes#31). Accepted risk: scores hidden on the page only (#18). Polish #5-#7, #9-#11, #13-#17.

### S272: rating upkeep after S248 (issues #5 to #18)
Sketched 2026-12-02 ~02:45 UTC by Deputy Paper. Upkeep lane (no story; exempt from the size rule). Builder codex (rule 3: S270 codex, S271 claude), reviewer claude. spec-check: not run (upkeep; each item names its own spec line).
Issues, core first: #14 (`ui-src/src/App.tsx` reads `showScores` before it is declared), #13 (tests pin all of S248's F5.1: hidden inspection leaves out others' voices and shows the empty state), #11 (one unreadable draft fails the whole worklist), #12 and #18 (known limits from S248: record each in design/TECHNICAL.md where it is not yet recorded, then close it), then polish #5, #6, #7, #8, #9, #10, #15, #16, #17.
Outcomes: each issue's own check, on the real page where it is a page item. The PR body lists `Fixes #<n>` for each one fixed; an issue already fixed on `main` is closed with the commit that fixed it; one the team judges not worth fixing goes back to the deputy in the PR body, not closed.
Constraints: no new capability, no change to an interface another project builds on (C3 as S249 pinned it, the attitudes WIT copy). #8 (the F-RAT-1 slider) is the one polish item that adds UI: build it only if it is small, else leave it open with why.
Touches: the rating mod's page (`ui-src/src/App.tsx` and its components), `logic/` where #11 needs it, its tests, `design/TECHNICAL.md` known limits. No other rating slice is in flight.
Digest: rating upkeep after S248: quadrant axes right, slider stores only on release or Enter, one unreadable draft no longer fails the worklist, limits recorded. Builder codex, reviewer claude; 2 rounds (r1 2/0, r2 0/5 approve); merged 2026-12-02 ~05:40 UTC (PR #20), ~3 h in flight. Polish -> issues (S272 P2.1 to P2.5). Accepted risks: drag released outside the slider stores nothing; Enter on an untouched slider stores 5; #10 leave-guard needs one real-browser check.

### S283: rating's one-click demo runs from its own page (drop the D13 known limit)

Sketched 2026-12-02 by Deputy Scissors. Builder claude, reviewer codex. Collective-stack P15 is done (attitudes S278, #41): C1 `api.replay(space, name, item, value)` lets the capability that made an item replay its recorded cassette into a space with no live attitude, in its own declared roles and kinds, stamped `recorded`. The ledger: "rating ... drop the D13 known limit once P15 is done".
Outcomes:
1. On rating's own page, in a space with no live attitude, one click runs the demo: the recorded role voices appear in rating's view, with no visit to the attitudes page.
2. In a space that holds a live attitude, the button says why it cannot run there and offers the attitudes-page path that still works (the owner marks a demo space).
3. Refusals from attitudes (`not_granted`, role not enabled, live attitude present) show a readable message, not a code.
4. design/TECHNICAL.md drops the D13 / attitudes#31 known-limit paragraph and says how the demo runs; the page tests and a contract test against attitudes main cover the call.
Rating's open polish rides along: #25, #24, #23, #22, #21, #17, #7, #6 (`Fixes #n`; close one already fixed with its commit).
Touches: `logic/`, `ui-src/`, `ui/` (rebuilt), `tests/`, `design/`. Interface: consumes C1 `api.replay` (attitudes main); no change to rating's own interface.
Constraints: no attitudes edits; the cassette format stays C1's replay format.

Done 2026-12-02 (PR #27, rebase 3e7e9eaa): a person runs rating's one-click demo from rating's own page (36 role ratings) and hands off to a live space; the demo has a fuel limit of 17 runs per app (TECHNICAL 6, accepted). Builder claude, reviewer codex. Rounds: r1 2/2; r2 0/1 + user-sim 2; r3 1/0 + user-sim 1; r4 0/1 approve + user-sim ACCEPTED. Polish rating#37-#39. In flight ~10:00-18:55 UTC.

### S291: the rating page at parity with the design comparison (builder Claude)

Story: Alice rates twelve ideas on her phone and in dark mode; while scores are hidden she sees how far she is, and once the board is revealed she sees at a glance why each row stands where it does, and watches rows move when ratings change. From the feature-by-feature comparison with ComputeNet's alignment demo (2026-12-02): issues #28-#35.

Outcomes (a user-sim checks each on the real programs: rating, attitudes, the agentic-harness mock):
1. The page follows the system theme: the kit copy matches attitudes main (Drift, light and dark), the page's CSS uses only `--kit-*` tokens, both schemes pass the kit's contrast test, and nothing moves under reduced motion (#28, #30; watane F-LOOK-2, F-LOOK-3).
2. While scores are hidden (F-RAT-3), Alice sees her own progress, "N of M entries rated", and no other author's number, dot, mean, spread, move or animation that reveals one (#32).
3. Once scores show, each row shows per value dimension its count, mean, spread and share of the score, not by colour alone; the score column reorders with rows gliding to their new place and marking where they came from; the inside view of an aggregate opens from the row (#29, #31, #33; F-SCO-2, F-PAG-6/7).
4. At 640 px or less, rating an entry and the worklist work without sideways scrolling (#35).
5. Where only the creator may add entries, the create and add-existing forms are hidden for everyone else (#34, F-SCL-4); polish #37 (fuel stop wording), #39 (limit, first-load notice, hidden matrix, stale step note, handoff progress), #17 (confirm link carries the space and the drafts view) and #6 (test wiring, event volume) are fixed or closed with why.

Touches: rating only: `ui-src/` (and its kit copy), `ui/` (rebuilt), the logic only where #6 narrows `scores-changed`, `tests/`, `design/FUNCTIONAL.md` 2.4-2.6, `design/TECHNICAL.md` (lines that cite the changed behaviour), `factory/tasks/`. Interfaces: creates or changes none; `rating.wit` (C2) stays as it is. No other rating slice is in flight.
Constraints: F-RAT-3 wins over every parity item: nothing on the page reveals another author's rating while scores are hidden. spec-check f4ac658 (Sonnet, unconfirmed by Codex; local report) settles these in rating's lower documents, in this slice: (a) F-PAG-5/6/7 and F-SCO-2 apply "once scores show", and FUNCTIONAL 2.6 says F-RAT-3 narrows F-SHW-2/3/4/6 while hidden; (b) F-SCO-2's share is defined for value dimensions only, as TECHNICAL's `contribution` (cost and factor dimensions show count, mean and spread; a null score shows no share); (c) "rated" for progress: an entry counts as rated once the author gave or declined every dimension of it (F-RAT-2's empty ratings count as not yet rated); (d) a phone clause in F-PAG-5; (e) TECHNICAL 258 qualified by 287 (no continuation past the fuel limit, #39.1); (f) FUNCTIONAL 2.6 cites F-LOOK-2/3; N5 kit no longer "proposed". Leaves out: #36 (needs a FUNCTIONAL rule), #38 (needs a demo mark in the frame: a `rating.wit` change, later), #7 (P2.9 touches the non-goal "Rating reads no other capability" vs `allow-kind`: under Waiting on the human).
`deputy compares`: the page against ComputeNet's alignment demo UI (`../computenet/demo/`, as the issues cite), each difference a spec rule, just as good, or back.
Upkeep: the PR lists `Fixes #` for each issue it closes.
Digest: the rating page matches the design comparison: on a phone the rating panel comes first under the header, the inside view opens right under its row, and a revealed card is compact (~450 px) with each value dimension's name and share as text. Builder Claude, reviewer Codex, 4 rounds (2/1, 0/1, deputy compares 3/2, 1/0, 0/0); cut at r3 (further phone-card layout -> known limit F-PAG-5, not needed). Ruling: r2 user-sim REJECTED with no failure is not a rejection. Polish -> #44, #45. Merged rating#43 (rebase 3fcedea1) 2026-12-03 00:22, ~4 h in flight.

### S297: upkeep: the rating page after S291 and S283 (rating#44, #45, #37, #39, #17, #6) (builder Claude)
Upkeep, builder Claude (cloud), reviewer Codex. Outcomes are each issue's check:
- #37, #39.1 (polish): past the app's fuel limit, the demo and the live-space handoff say what a person can do, never "Run the demo again; it continues where it stopped" (TECHNICAL: such a call never continues); the rest of #39 as its items say.
- #44 (polish): the "N of M entries rated" count shows once, prominently, not in every hidden score cell.
- #45 (polish): Show scores reveals the rows with a short stagger; a lens switch does not fire the change highlight.
- #17 (polish): the confirm link opens attitudes on the space and its drafts view.
- #6 (polish): the test wiring items of P2.7, and scores-changed is emitted only for the scales a change affects (P2.8).
Touches: `ui-src/`, the built `ui/`, `tests/`, `logic/` only for P2.8's event. Leaves out #7 (waits on the human: the non-goal vs `allow-kind`) and #38 (needs a `rating.wit` change).
`deputy compares`: the reveal (#45) against ComputeNet's alignment demo, as S291 did.
Constraints: F-RAT-3 wins over every item: nothing reveals another author's rating while scores are hidden. The PR lists `Fixes #` for each issue it closes.
Digest: the count "N of M entries rated" shows once under the scale's title while scores are hidden; Show scores fades rows in 30 ms apart (opacity only, none with reduced motion); a lens switch marks no number as changed; no demo message promises a continuation; a peer gets scores-changed only for spaces whose print moved. Builder Claude, reviewer Codex, 2 rounds (r1 1/1, r2 0/0 approve); deputy compare PASS. Suite: page units 60 tests 6.3 s; ./check.sh 4 m 59 s. In flight 2026-12-03 00:21 to 03:08 UTC, ~2.8 h. Merged 74ef5a6d. Left: attitudes#64 (reads ?space= and #drafts, N6).

### S324 rating upkeep: requirement pins, a demo the page can tell from a user scale (upkeep lane)
Sketched 2026-12-04 00:10 UTC by Deputy Scissors. Upkeep slice (exempt from the size rule). Builder Codex, reviewer Claude. Issues: #49 (core), #38.
1. #49: a test names each id of design/FUNCTIONAL that it checks, beside the assertion that checks it; each id with no behaviour behind it is listed in the PR body, not built. Fixes #49.
2. #38: the page tells the finished demo apart from a person's own scale by a mark it can read, not by title: a user scale titled "Rate twelve ideas" is shown as the person's scale. Fixes #38.
- Touches: tests across the repo, the page (ui-src/, ui/ rebuilt) and the demo seed. Interfaces: if the demo mark is stored, it is a new optional field that older data reads without it; say so in TECHNICAL.
- Leaves out: #7 (its allow-kind part waits on the human's answer), #36 (needs a spec rule).
- `deputy compares` the scale list with the demo and a user scale of the same title.

Done 2026-12-04 (PR #52, 7e2c3277): the page tells the recorded demo from a person's own scale of the same title by a stored mark, and a live-space handoff reuses one scale across clicks, reloads and new contexts; requirement pins added (#49 stays open for three wrong pins). Builder Codex, reviewer Claude, 2 rounds (3/5, 0/5) + one kit re-sync before r1. Issues found: #53. About 2.5 h in flight.

### S332 rating upkeep: every requirement id pinned to the test that checks it; demo scales marked in the list
Sketched 2026-12-04 04:50 UTC by Deputy Rock. Builder Codex (rule 3: S331 is Claude), reviewer Claude. Issues: #49 (core), #53 (polish). Upkeep lane.
1. #49: each id in design/FUNCTIONAL.md that a test checks is named in that test (`// F-XXX-n` beside the assertion); each id with no behaviour behind it is listed in the PR body for the deputy to sketch. `.claude/factory/spec-trace.sh --open` shows no `claimed` id. Fixes #49.
2. #53 P2.5: 'Your scales' marks a demo scale with the demo mark S324 stores, so two 'Rate twelve ideas' entries are told apart. Fixes #53 with P2.1 to P2.3 (wrong pins, the PR-body left-out list, the handoff test).
- Touches: tests/, logic/ tests, ui-src/ (scale list, tests), ui/ (rebuilt). Interfaces: C2 `rating.wit` unchanged (the S324 F1.2 decision stands: the demo mark is internal).
- `deputy compares` the scale list at 375 and 1280, light and dark, against the S324 shots.

Done 2026-12-04 (PR #55, 94eb940c): every design/FUNCTIONAL id a test checks is named in that test (37 built, 0 claimed; F-AGT-4, F-AGT-5 have no behaviour yet); a demo scale reads '· Demo' in 'Your scales'. Builder Codex, reviewer Claude, 1 round (0/4) + deputy compare. ~0.6 h in flight. Polish -> #56.

### S335 rating upkeep: pins check what their requirement says; a refused demo leaves no scale behind
Sketched 2026-12-04 ~05:50 UTC by Deputy Paper. Upkeep lane (no story; exempt from the size rule). Builder Codex (rule 3: S333 codex, S334 claude), reviewer Claude. Issues: #56 (all items), #7 (P2.10 only). spec-check: not run (upkeep; each item names its own spec line).
1. #56 note: in a space that already holds a personal scale, a refused demo ("live attitudes") leaves no "Rate twelve ideas · Demo" scale in the list (red test first). Core.
2. #56 P1.2, P1.4: F-PAG-4 is pinned to author, voice, basis, state and provenance, not only "draft · 5"; each older pin that checks only part of its requirement's words checks all of them, or the PR body names the words with no behaviour behind them. Core.
3. #56 P1.1, P1.3: the demo test's `.every(...)` fails on an empty list; F-PAG-7's pin comment sits beside its assertion (board_S291.test.tsx), not in App.tsx source. Polish.
4. #56 note: TECHNICAL 6 records the one read-only run-demo read per non-empty list refresh under the event budget. #7 P2.10: the page wording of the review (rating#3 issuecomment-7325836197). Polish. Fixes #56; Refs #7 (P2.9 stays open: it waits on the human, allow-kind).
- Touches: ui-src/ (App.tsx, tests), ui/ (rebuilt), logic/ demo path and its tests, design/TECHNICAL.md 6. Interfaces: none change (wit/ untouched).
- Leaves out: #7 P2.9 (allow-kind vs the non-goal: Waiting on the human); F-AGT-4, F-AGT-5 (no behaviour yet: a later main-line slice).
- `deputy compares`: the scale list after a refused demo at 375 and 1280 against the canvas https://claude.ai/artifact/C4BjPjTToba2GCiY6XLvBm.

Done 2026-12-04 (PR #58, bc065ec4): a refused demo leaves the space's own scales as they were and names the space; a pending draft and a decline read plainly in the panel. Builder Codex, reviewer Claude; 2 rounds (r1 2/6, r2 0/1). Deputy compare replaced by user-sim at 375/1280 (only the alert and draft label changed). Polish P2.1 (inspection rows at 375) -> upkeep issue. ~1.5 h in flight.

### S342 rating upkeep: inspection rows at 375 and the S2 wording leftovers (#59, #7)
Sketched 2026-12-04 10:00 UTC by Deputy Rock. Builder Claude (rule 3), reviewer Codex. Upkeep lane: exempt from the size rule.
1. At 375 px each inspection row puts basis, state, value and provenance on their own line under the author block, and two consecutive drafts have a visible gap between them (#59; *polish*).
2. The page wording items of #7 P2.10 read as that review asks (*polish*).
3. The documentation items of #7 P2.9 that need no ruling: TECHNICAL agrees with the code on attitudes-agg versus math.rs and on the taker worklist details (*polish*).
- Leaves out: #7's allow-kind question (reading other capabilities' kinds vs the non-goal "rating reads only its own kinds"): it waits on the human (Waiting on the human). The PR says 'Refs #7' and lists it as left; 'Fixes #59'.
- Touches: ui-src/ (page, tests), ui/ (rebuilt), design/TECHNICAL.md (P2.9 lines only). No logic or WIT change; every record other mods import stays as on main.
- `deputy compares` the inspection rows at 375 and 1280, light and dark, against main (S335 shots).

Done 2026-12-04 11:08 UTC (rating#62, rebase). Digest: a person reads a cell's ratings on a phone as tidy blocks (author, then basis, state and value, then provenance, rows apart); an open inspection and the scale list update when ratings change; a busy host shows a sentence. Builder Claude, reviewer Codex, 1 round (r1 0/1; user-sim could not preview, deputy compare at 375/1280 light/dark stood in). Fixes #59, Refs #7 (allow-kind waits on the human); polish https://github.com/civic-tech-pioneer/rating/issues/63. About 1 h in flight.

### S348 rating upkeep: #63 and #7 except the allow-kind ruling (upkeep lane)
Sketched 2026-12-04 11:30 UTC by Deputy Scissors. Builder Claude (rule 3: S346 Codex, S347 Codex), reviewer Codex. Upkeep lane; exempt from the size rule.
Outcomes are each item's check:
1. #63: design/TECHNICAL.md says what the worklist tie order really is (subject id); the inspection no longer cites an issue number to a person; whether rating's copy of the attitudes WIT lags attitudes main is answered in the PR, and brought level if it lags.
2. #7 P2.9: the TECHNICAL claims on attitudes-agg vs math.rs and the taker worklist details match the code (fix the text, or the code where the text is the rule).
3. #7 P2.10: each page wording item in that review is done, already done on main (say which commit), or listed with why.
- Left out: the allow-kind question in #7 P2.9 (asked of the human, recommendation (a)); the PR body says `Refs #7` and keeps #7 open for it.
- Touches: design/TECHNICAL.md, ui-src/ + ui/ (wording), the attitudes WIT copy if it lags. No change to an interface other mods import.
- `deputy compares` the inspection at 375 and 1280 against main.

Done 2026-12-04 12:20 UTC (rating#65, rebase, a8cabd70). Digest: the inspection tells a person in plain words that superseded and retracted ratings are not shown yet (no issue number); TECHNICAL states the real worklist and place tie order; rating's attitudes WIT copies are level with attitudes main (owner.retract). Builder Claude, reviewer Codex, 1 round (r1 0/0). Deputy compare: one sentence in the same paragraph, read from the diff. Closes #63, Refs #7 (allow-kind waits on the human). About 1 h in flight.

### S351 rating upkeep: scores holds on a 300-item board (upkeep lane)
Sketched 2026-12-04 13:25 UTC by Deputy Rock. Builder Claude (rule 3: S349 Codex, S350 Codex), reviewer Codex. Upkeep lane; exempt from the size rule; it unblocks triage#70 (a 300-item triage board fails today).
Outcomes are each item's check:
1. #66 (core): rating's `scores` answers on a scale of 300 entries within the host's fuel, reading the overrides once per call and picking the newest by `seq`; triage's `tests/regress_S345_large_board.py 300` passes against this rating checkout (`RATING_MOD_DIR`), and a rating-side test pins it. Fixes #66.
- Touches: `logic/src/` (scores only) and its tests. No interface change; every record other mods import stays as on main.
- Constraints: the patch in #66 is a starting point, not a design; no other read path is changed unless the same per-entry read shows up in it at 300 entries (say which in the PR).
- No page change: no deputy compare.

Done 2026-12-04 13:15 UTC (rating#68, rebase, 63b99c09). Digest: a 300-entry rating scale (and so a 300-item triage board) reads scores within the host's fuel: scores reads the space's overrides once per call. Builder Claude, reviewer Codex, 1 round (r1 0/1, user-sim ACCEPTED on the real 300-entry flow; triage's 300-item regression passed too). Fixes #66; triage#70 closed; polish #69. About 40 min in flight.

### S356 rating upkeep: the 300-entry regression proves its whole workload (#69) (upkeep lane)
Sketched 2026-12-04 13:58 UTC by Deputy Paper. Builder Claude (rule 3: S354 and S355 Codex), reviewer Codex. Upkeep lane; exempt from the size rule.
1. #69 (core): `tests/regress_S351_scores_300.py` builds the three dimensions its task asked for, asserts the dimension count, and still passes at 300 entries; a mutant with two dimensions fails it. Fixes #69.
- Touches: `tests/regress_S351_scores_300.py` only. No behaviour, interface or page change: no deputy compare.
- Leaves out: #7's allow-kind item, which waits on the human (Waiting on the human).

Done 2026-12-04 (PR #71, aff62c95): the 300-entry scores regression builds three dimensions and asserts the count, so it proves the whole S351 workload. Fixes #69. Builder Claude, reviewer Codex; 1 round (0/0). About 35 min in flight.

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

Done 2026-12-05 (PR #76, rebase f537eed): a person's coding agent uses rating as an MCP toolset on watane: lists scales, adds entries, reads scores, takes work under agent:<handle> and drafts ratings the person confirms on attitudes (agent-assisted); own-voice calls refused, creator-only calls refused on scales it did not open. Builder Claude, reviewer Codex, 1 round (0/1 approve; accepted risk: per-space scores-changed, already in TECHNICAL). In flight 03:17 to 04:45 UTC (~1.5 h; ~50 min lost: DELIVERED only in the PR body). Polish -> #77.

### S381 rating upkeep: #77 and #7 (upkeep lane)
Sketched 2026-12-05 04:48 UTC by Deputy Paper. Builder Claude (rule 3: S379 Claude, S380 Codex: two Claude builds in a row, since Codex holds S375 review, S380 build), reviewer Codex. Upkeep: no spec-check.
Outcomes are each issue's check:
1. #77 (core): tests/toolset_flow.py proves the pre-consent `open-scale` refusal writes nothing: after it, C1 holds no current rating and no draft from the agent; the assertion fails if the refusal is removed (shown red).
2. #7 P2.9: design/TECHNICAL.md says what the code does: attitudes-agg against `math.rs`, the taker worklist details (now with S377's `agent:<handle>` taker), and which kinds rating reads. Deputy ruling on allow-kind vs "It reads only its own kinds" (design/TECHNICAL.md:15, citing attitudes F-AGG-4): the code decides; if rating reads another capability's kinds, that line is narrowed to the literal behaviour (which kinds, read-only, why) in the same PR; if that would contradict attitudes F-AGG-4, stop and say so in the PR (BLOCKED) instead; if a read is not needed, remove it. P2.10: the page wording list in the review of #3.
- Touches: rating only: `tests/toolset_flow.py`, `design/TECHNICAL.md`, `ui-src/` and `ui/` for P2.10 wording. Interfaces: none change.
- PR body: `Fixes #77`, `Fixes #7`.

Done 2026-12-05 (PR #79, rebase 52603db): the pre-consent open-scale refusal is proven to write nothing; TECHNICAL says what the code does (agg, taker worklist, read kinds); every refusal code has its readable sentence, pinned. Builder Claude, reviewer Codex, 2 rounds (r1 2/0, r2 0/0 approve). In flight 04:48 to 06:30 UTC (~1.7 h). Fixes #77, #7.

### S401: three members rate one shared backlog (Initiative part: collective-stack / P20, done)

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

Done 2026-12-06 (PR #82, rebase ad2b8f1): in an attitudes shared space, each member rates the convener's scale on their own home and shares in one confirmation; every home shows each member's ratings, the same scores and splits, and a missing or silent member (F-SHA-1 to 5). Builder Claude, reviewer Codex, 2 rounds (r1 2/0, r2 1/0 then 0/0 approve after the F2.1 ruling); user-sim INCONCLUSIVE through fakes (outcomes 1 and 3 unreachable in a preview), accepted: the live three-home run is the ST5 demo. Suite: gate 8m50s. In flight 10:31 to 14:25 UTC (~3.9 h).
