//! The one-click demo: seed a scale and replay its recorded cassettes, owned by design/TECHNICAL.md section 6 (Demo).
//!
//! C1 `api.replay` accepts a cassette only while the space holds no live attitude, and rating's
//! own frame, dimension, inclusion and role-item records are live attitudes. So the demo creates
//! every subject first, replays every answer, and writes rating's own records last, the frame
//! (which lists the scale) at the very end. Each C1 write costs more as the app holds more, so
//! one `run-demo` call does at most [`STEP`] of the [`TOTAL`] steps and keeps its place in host
//! state; the page calls again until the run is done.
use crate::c1::api as attitudes;
use crate::{api, model, state_get, state_put};
use serde_json::{Value, json};

/// The demo scale's title, also shown to the person.
pub const TITLE: &str = "Rate twelve ideas";
/// A page-only preset on `open-scale`; the stored and returned preset remains Eisenhower.
pub const HANDOFF_PRESET: &str = "rating-demo-handoff";

/// The twelve seeded ideas, in cassette order (`idea-<n>-…`).
pub const IDEAS: [&str; 12] = [
    "Better bus stops",
    "Open budget data",
    "Repair street lights",
    "Library hours",
    "Safer school crossings",
    "Community gardens",
    "Accessible forms",
    "Flood alerts",
    "Bike parking",
    "Permit tracker",
    "Public Wi-Fi",
    "Tree canopy",
];

/// One demo role: its name, approved profile, the dimension it rates, and whether it judges.
pub struct Role {
    pub name: &'static str,
    pub profile: &'static str,
    pub dimension: usize,
    pub judge: bool,
}

/// The demo's three roles; `dimension` indexes [`dimensions`].
pub const ROLES: [Role; 3] = [
    Role {
        name: "demo-rater-one",
        profile: "rating-demo-rater-a",
        dimension: 0,
        judge: false,
    },
    Role {
        name: "demo-rater-two",
        profile: "rating-demo-rater-b",
        dimension: 1,
        judge: false,
    },
    Role {
        name: "demo-effort-judge",
        profile: "rating-demo-effort",
        dimension: 2,
        judge: true,
    },
];

/// The demo's dimensions: the Eisenhower pair, as `open-scale` makes them, and effort as a cost.
pub fn dimensions() -> [api::Dimension; 3] {
    let dim = |name: &str, description: &str, low: &str, high: &str, direction| api::Dimension {
        id: String::new(),
        name: name.into(),
        description: description.into(),
        low: low.into(),
        high: high.into(),
        direction,
        weight: 1000,
        dropped: false,
    };
    [
        dim("importance", "", "low", "high", api::Direction::Value),
        dim("urgency", "", "low", "high", api::Direction::Value),
        dim(
            "effort",
            "Work needed",
            "tiny",
            "huge",
            api::Direction::Cost,
        ),
    ]
}

/// One checked answer: the idea's index and the role's index.
#[derive(Debug, PartialEq)]
pub struct Planned {
    pub idea: usize,
    pub role: usize,
}

/// Checks the answers before anything is written: known ideas and roles, one answer per pair,
/// and every pair answered. An incomplete set is refused, because the run makes the space live
/// and no later run there could add the missing answers.
pub fn plan(answers: &[api::DemoAnswer]) -> Result<Vec<Planned>, String> {
    let mut planned: Vec<Planned> = Vec::new();
    for answer in answers {
        let idea = IDEAS
            .iter()
            .position(|idea| *idea == answer.idea)
            .ok_or("demo_idea_unknown")?;
        let role = ROLES
            .iter()
            .position(|role| role.name == answer.role)
            .ok_or("demo_role_unknown")?;
        if planned
            .iter()
            .any(|seen| seen.idea == idea && seen.role == role)
        {
            return Err("demo_answer_twice".into());
        }
        planned.push(Planned { idea, role });
    }
    if planned.len() != IDEAS.len() * ROLES.len() {
        return Err("demo_answers_missing".into());
    }
    Ok(planned)
}

/// C1 writes one `run-demo` call makes at most. Every C1 write reads and writes C1's whole store,
/// so a call's fuel grows with the app; twelve writes leave room for many earlier demos.
pub const STEP: usize = 12;

/// One step of the demo, in the order they run.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Op {
    /// Creates the scale subject.
    Scale,
    /// Creates a dimension subject.
    Dimension(usize),
    /// Creates an idea's item subject.
    Item(usize),
    /// Creates an idea's entry subject.
    Entry(usize),
    /// Creates the role item for pair `idea * 3 + role`.
    Todo(usize),
    /// Replays the answer for pair `idea * 3 + role`.
    Replay(usize),
    /// Writes a dimension's record.
    Dim(usize),
    /// Writes an entry's inclusion.
    Include(usize),
    /// Writes a role item's marker.
    Marker(usize),
    /// Writes the frame, which lists the scale; always last.
    Frame,
}

const PAIRS: usize = IDEAS.len() * ROLES.len();

/// Every step, in order: subjects, then replays, then rating's records, the frame last.
pub fn ops() -> Vec<Op> {
    let mut out = vec![Op::Scale];
    out.extend((0..3).map(Op::Dimension));
    for idea in 0..IDEAS.len() {
        out.push(Op::Item(idea));
        out.push(Op::Entry(idea));
    }
    out.extend((0..PAIRS).map(Op::Todo));
    out.extend((0..PAIRS).map(Op::Replay));
    out.extend((0..3).map(Op::Dim));
    out.extend((0..IDEAS.len()).map(Op::Include));
    out.extend((0..PAIRS).map(Op::Marker));
    out.push(Op::Frame);
    out
}

/// How many steps a whole run takes.
pub const TOTAL: usize = 1 + 3 + 2 * 12 + 36 + 36 + 3 + 12 + 36 + 1;

/// Where a run in one space stands: the next step, its creator and the subjects made so far.
#[derive(Debug, Default, PartialEq)]
pub struct Progress {
    pub next: usize,
    pub creator: String,
    pub scale: String,
    pub dims: Vec<String>,
    pub items: Vec<String>,
    pub entries: Vec<String>,
    pub todos: Vec<String>,
}

impl Progress {
    fn to_value(&self) -> Value {
        json!({"next":self.next,"creator":self.creator,"scale":self.scale,"dims":self.dims,
            "items":self.items,"entries":self.entries,"todos":self.todos})
    }

    fn from_value(value: &Value) -> Option<Self> {
        let list = |key: &str| -> Option<Vec<String>> {
            value[key]
                .as_array()?
                .iter()
                .map(|item| item.as_str().map(str::to_string))
                .collect()
        };
        Some(Self {
            next: usize::try_from(value["next"].as_u64()?).ok()?,
            creator: value["creator"].as_str()?.into(),
            scale: value["scale"].as_str()?.into(),
            dims: list("dims")?,
            items: list("items")?,
            entries: list("entries")?,
            todos: list("todos")?,
        })
    }
}

/// What the demo asks of C1 and of rating's host state. A unit test fakes it.
pub trait Seeder {
    /// Creates one subject (C1 `subject`) and returns its id.
    async fn subject(
        &mut self,
        kind: &str,
        title: &str,
        body: &str,
        refs: Vec<String>,
    ) -> Result<String, String>;
    /// Replays one cassette value for `role` on the role item `item` (C1 `api.replay`).
    async fn replay(&mut self, role: &str, item: &str, value: &[u8]) -> Result<(), String>;
    /// Writes one of rating's own records (C1 `state`).
    async fn record(&mut self, id: &str, kind: &str, value: &Value) -> Result<(), String>;
    /// Remembers a role item in rating's role index.
    fn remember(&mut self, todo: &str, entry: &str, dim: &str);
    /// Tracks the finished scale and tells its subscribers.
    async fn finish(&mut self, scale: &str) -> Result<(), String>;
    /// Keeps the run's place, so the next call continues there.
    fn keep(&mut self, progress: &Progress) -> Result<(), String>;
}

/// C1 itself, in one space.
struct C1<'a>(&'a str);

impl Seeder for C1<'_> {
    async fn subject(
        &mut self,
        kind: &str,
        title: &str,
        body: &str,
        refs: Vec<String>,
    ) -> Result<String, String> {
        model::subject(self.0, kind, title, body, refs).await
    }
    async fn replay(&mut self, role: &str, item: &str, value: &[u8]) -> Result<(), String> {
        attitudes::replay(self.0, role, item, value)
            .await
            .map(|_| ())
    }
    async fn record(&mut self, id: &str, kind: &str, value: &Value) -> Result<(), String> {
        model::write(self.0, id, kind, value, None)
            .await
            .map(|_| ())
    }
    fn remember(&mut self, todo: &str, entry: &str, dim: &str) {
        let mut index = super::subject_index(self.0, "role");
        index.insert(todo.into(), (entry.into(), dim.into()));
        super::save_subject_index(self.0, "role", &index);
    }
    async fn finish(&mut self, scale: &str) -> Result<(), String> {
        super::track_scale(scale, self.0)?;
        super::changed(scale).await;
        Ok(())
    }
    fn keep(&mut self, progress: &Progress) -> Result<(), String> {
        let bytes =
            serde_json::to_vec(&progress.to_value()).map_err(|_| "encode_error".to_string())?;
        state_put(&progress_key(self.0), &bytes)
    }
}

fn progress_key(space: &str) -> String {
    format!("rating-demo-run:{space}")
}

fn pair(index: usize) -> (usize, usize) {
    (index / ROLES.len(), index % ROLES.len())
}

fn at(list: &[String], index: usize) -> Result<String, String> {
    list.get(index)
        .cloned()
        .ok_or_else(|| "demo_state_corrupt".into())
}

/// The frame's value: the demo frame, its creator and the three role configs.
fn frame_record(progress: &Progress) -> Result<Value, String> {
    let frame = api::Frame {
        title: TITLE.into(),
        purpose: String::new(),
        open_entries: true,
        preset: Some("eisenhower".into()),
        archived: false,
        muted: Vec::new(),
    };
    let mut value = model::frame_value(&frame, &progress.creator);
    value["demo"] = json!(true);
    let mut roles = Vec::new();
    for role in &ROLES {
        roles.push(json!({"name":role.name,"profile":role.profile,
            "dimension":at(&progress.dims, role.dimension)?,"judge":role.judge}));
    }
    value["roles"] = json!(roles);
    Ok(value)
}

/// Runs one step. `values` holds each pair's answer, by `idea * 3 + role`.
async fn apply(
    op: Op,
    values: &[&[u8]],
    p: &mut Progress,
    c1: &mut impl Seeder,
) -> Result<(), String> {
    let dims = dimensions();
    match op {
        Op::Scale => {
            p.scale = c1
                .subject(model::kind_scale(), TITLE, "", Vec::new())
                .await?
        }
        Op::Dimension(index) => {
            let dim = &dims[index];
            let id = c1
                .subject(
                    model::kind_dimension(),
                    &dim.name,
                    &dim.description,
                    vec![p.scale.clone()],
                )
                .await?;
            p.dims.push(id);
        }
        Op::Item(idea) => {
            let id = c1
                .subject(model::kind_item(), IDEAS[idea], "", vec![p.scale.clone()])
                .await?;
            p.items.push(id);
        }
        Op::Entry(idea) => {
            let refs = vec![p.scale.clone(), at(&p.items, idea)?];
            p.entries.push(
                c1.subject(model::kind_entry(), IDEAS[idea], "", refs)
                    .await?,
            );
        }
        Op::Todo(index) => {
            let (idea, role) = pair(index);
            let mut dim = dims[ROLES[role].dimension].clone();
            dim.id = at(&p.dims, ROLES[role].dimension)?;
            let (title, body) = super::role_ask(TITLE, IDEAS[idea], "", &dim);
            let refs = vec![at(&p.entries, idea)?, dim.id];
            p.todos
                .push(c1.subject(model::kind_todo(), &title, &body, refs).await?);
        }
        Op::Replay(index) => {
            let value = values.get(index).ok_or("demo_answers_missing")?;
            c1.replay(ROLES[pair(index).1].name, &at(&p.todos, index)?, value)
                .await?;
        }
        Op::Dim(index) => {
            let mut dim = dims[index].clone();
            dim.id = at(&p.dims, index)?;
            c1.record(&dim.id, model::kind_dim(), &model::dimension_value(&dim))
                .await?;
        }
        Op::Include(idea) => {
            c1.record(
                &at(&p.entries, idea)?,
                model::kind_include(),
                &json!({"in":true}),
            )
            .await?
        }
        Op::Marker(index) => {
            let (idea, role) = pair(index);
            let todo = at(&p.todos, index)?;
            c1.record(&todo, model::kind_todo(), &json!({"role":ROLES[role].name}))
                .await?;
            let dim = at(&p.dims, ROLES[role].dimension)?;
            c1.remember(&todo, &at(&p.entries, idea)?, &dim);
        }
        Op::Frame => {
            c1.record(&p.scale, model::kind_frame(), &frame_record(p)?)
                .await?;
            c1.finish(&p.scale).await?;
        }
    }
    Ok(())
}

/// Runs up to `step` steps from `progress.next`, keeping the place after each one.
pub async fn advance(
    planned: &[Planned],
    answers: &[api::DemoAnswer],
    progress: &mut Progress,
    step: usize,
    c1: &mut impl Seeder,
) -> Result<(), String> {
    let mut values: Vec<&[u8]> = vec![&[]; PAIRS];
    for (place, answer) in planned.iter().zip(answers) {
        values[place.idea * ROLES.len() + place.role] = &answer.value;
    }
    let all = ops();
    let end = all.len().min(progress.next + step);
    for op in &all[progress.next.min(end)..end] {
        apply(*op, &values, progress, c1).await?;
        progress.next += 1;
        c1.keep(progress)?;
    }
    Ok(())
}

/// Runs the next steps of the demo in `space` and says how far it is.
///
/// A fresh run first declares rating's kinds and the demo roles, and refuses a space where a rating frame is already
/// live; a run whose earlier call stopped (out of fuel, or refused) continues where it stopped.
pub async fn run(space: &str, answers: &[api::DemoAnswer]) -> Result<api::DemoRun, String> {
    if answers.is_empty() {
        // A read through C1 keeps the grant check and finds the internal mark across browsers.
        let marked = model::current(space, model::kind_frame())
            .await?
            .into_iter()
            .find_map(|item| {
                model::decode(&item.value)
                    .ok()
                    .filter(|value| value["demo"] == true)
                    .map(|_| item.subject)
            })
            .ok_or("demo_answers_missing")?;
        return Ok(api::DemoRun {
            scale: marked,
            done: 0,
            total: 0,
        });
    }
    let planned = plan(answers)?;
    let kept = state_get(&progress_key(space))
        .and_then(|bytes| serde_json::from_slice::<Value>(&bytes).ok())
        .and_then(|value| Progress::from_value(&value))
        .filter(|progress| progress.next < TOTAL);
    let mut progress = match kept {
        Some(progress) => progress,
        None => {
            super::declare_if_changed(match super::cached_external_kinds() {
                Some(kinds) => kinds,
                None => super::external_kinds().await,
            })
            .await?;
            // Declared before any grant check, so the owner can enable them on attitudes.
            for role in &ROLES {
                attitudes::declare_role(
                    role.name,
                    role.profile,
                    model::kind_worklist(),
                    model::kind_todo(),
                    model::kind_score(),
                    if role.judge { "assessment" } else { "opinion" },
                    "stated",
                )
                .await?;
            }
            if !model::current(space, model::kind_frame()).await?.is_empty() {
                return Err("live_attitudes_present".into());
            }
            Progress {
                creator: model::creator()?,
                ..Progress::default()
            }
        }
    };
    let mut c1 = C1(space);
    advance(&planned, answers, &mut progress, STEP, &mut c1).await?;
    Ok(api::DemoRun {
        scale: progress.scale,
        done: u32::try_from(progress.next).map_err(|_| "demo_state_corrupt")?,
        total: u32::try_from(TOTAL).map_err(|_| "demo_state_corrupt")?,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn answer(idea: &str, role: &str) -> api::DemoAnswer {
        api::DemoAnswer {
            idea: idea.into(),
            role: role.into(),
            value: vec![b'5'],
        }
    }

    #[test]
    fn plan_maps_each_answer_to_its_idea_and_role() {
        let mut all: Vec<api::DemoAnswer> = IDEAS
            .iter()
            .flat_map(|idea| ROLES.iter().map(move |role| answer(idea, role.name)))
            .collect();
        all.reverse();
        let planned = plan(&all).unwrap_or_default();
        assert_eq!(planned.first(), Some(&Planned { idea: 11, role: 2 }));
        assert_eq!(planned.last(), Some(&Planned { idea: 0, role: 0 }));
    }

    #[test]
    fn plan_refuses_unknown_missing_and_repeated_answers() {
        assert_eq!(plan(&[]), Err("demo_answers_missing".into()));
        assert_eq!(
            plan(&[answer("Moon base", "demo-rater-one")]),
            Err("demo_idea_unknown".into())
        );
        assert_eq!(
            plan(&[answer("Bike parking", "other-role")]),
            Err("demo_role_unknown".into())
        );
        assert_eq!(
            plan(&[
                answer("Bike parking", "demo-rater-two"),
                answer("Bike parking", "demo-rater-two"),
            ]),
            Err("demo_answer_twice".into())
        );
    }

    #[test]
    fn plan_refuses_an_incomplete_answer_set() {
        assert_eq!(
            plan(&[answer("Better bus stops", "demo-rater-one")]),
            Err("demo_answers_missing".into())
        );
    }

    #[test]
    fn plan_accepts_the_complete_answer_set() {
        let all: Vec<api::DemoAnswer> = IDEAS
            .iter()
            .flat_map(|idea| ROLES.iter().map(move |role| answer(idea, role.name)))
            .collect();
        assert_eq!(plan(&all).map(|planned| planned.len()), Ok(36));
    }

    /// C1 as the review describes it: replay is refused until all 36 role items exist, a
    /// subject after the first replay is refused, and so is a record before the last replay.
    /// `fail_at` makes one write fail, as a call that runs out of fuel there.
    #[derive(Default)]
    struct StrictC1 {
        todos: usize,
        replays: Vec<(String, String)>,
        records: Vec<String>,
        kept: Option<usize>,
        writes: usize,
        fail_at: Option<usize>,
        keep_fails: bool,
        finished: bool,
    }

    impl StrictC1 {
        fn write(&mut self) -> Result<(), String> {
            self.writes += 1;
            if self.fail_at == Some(self.writes) {
                return Err("call exhausted its fuel".into());
            }
            Ok(())
        }
    }

    impl Seeder for StrictC1 {
        async fn subject(
            &mut self,
            kind: &str,
            title: &str,
            _body: &str,
            _refs: Vec<String>,
        ) -> Result<String, String> {
            self.write()?;
            if !self.replays.is_empty() {
                return Err("subject_after_replay".into());
            }
            if kind == model::kind_todo() {
                self.todos += 1;
            }
            Ok(format!("{kind}:{title}"))
        }
        async fn replay(&mut self, role: &str, item: &str, _value: &[u8]) -> Result<(), String> {
            self.write()?;
            if self.todos < PAIRS {
                return Err("role_items_incomplete".into());
            }
            self.replays.push((role.into(), item.into()));
            Ok(())
        }
        async fn record(&mut self, id: &str, kind: &str, _value: &Value) -> Result<(), String> {
            self.write()?;
            if self.replays.len() < PAIRS {
                return Err("live_attitudes_present".into());
            }
            if self
                .records
                .iter()
                .any(|seen| seen.starts_with(model::kind_frame()))
            {
                return Err("record_after_frame".into());
            }
            self.records.push(format!("{kind} {id}"));
            Ok(())
        }
        fn remember(&mut self, _todo: &str, _entry: &str, _dim: &str) {}
        async fn finish(&mut self, _scale: &str) -> Result<(), String> {
            self.finished = true;
            Ok(())
        }
        fn keep(&mut self, progress: &Progress) -> Result<(), String> {
            if self.keep_fails {
                return Err("state_unavailable".into());
            }
            self.kept = Some(progress.next);
            Ok(())
        }
    }

    fn complete() -> Vec<api::DemoAnswer> {
        IDEAS
            .iter()
            .flat_map(|idea| ROLES.iter().map(move |role| answer(idea, role.name)))
            .collect()
    }

    /// Calls `advance` as the page calls `run-demo`: until done, at most `limit` times.
    fn drive(c1: &mut StrictC1, progress: &mut Progress, limit: usize) -> Result<usize, String> {
        let all = complete();
        let planned = plan(&all)?;
        let mut calls = 0;
        while progress.next < TOTAL && calls < limit {
            calls += 1;
            crate::tests::ready(advance(&planned, &all, progress, STEP, c1))?;
        }
        Ok(calls)
    }

    #[test]
    fn ops_count_matches_total_and_end_with_the_frame() {
        let all = ops();
        assert_eq!(all.len(), TOTAL);
        assert_eq!(all.last(), Some(&Op::Frame));
        assert_eq!(all.iter().filter(|op| **op == Op::Frame).count(), 1);
    }

    #[test]
    fn ac1_demo_frame_has_persisted_mark() {
        let progress = Progress {
            dims: vec!["importance".into(), "urgency".into(), "effort".into()],
            ..Progress::default()
        };
        assert_eq!(frame_record(&progress).unwrap()["demo"], true); // #38: the demo identity is stored independently of its title
    }

    #[test]
    fn a_run_takes_calls_of_at_most_step_writes_and_lists_the_scale_last() {
        let mut c1 = StrictC1::default();
        let mut progress = Progress::default();
        assert_eq!(drive(&mut c1, &mut progress, 100), Ok(TOTAL.div_ceil(STEP)));
        assert_eq!(c1.replays.len(), 36);
        assert_eq!(
            c1.replays[0].1,
            format!("{}:Rate Better bus stops on importance", model::kind_todo())
        );
        assert_eq!(c1.writes, TOTAL);
        assert!(c1.finished);
        assert_eq!(c1.kept, Some(TOTAL));
        assert!(
            c1.records
                .last()
                .is_some_and(|last| last.starts_with(model::kind_frame()))
        );
    }

    #[test]
    fn a_stopped_run_lists_nothing_and_the_next_call_continues() {
        for fail_at in [1, 40, 80, TOTAL - 1] {
            let mut c1 = StrictC1 {
                fail_at: Some(fail_at),
                ..StrictC1::default()
            };
            let mut progress = Progress::default();
            assert_eq!(
                drive(&mut c1, &mut progress, 100),
                Err("call exhausted its fuel".into())
            );
            assert!(!c1.finished, "{fail_at}");
            assert!(
                !c1.records
                    .iter()
                    .any(|r| r.starts_with(model::kind_frame()))
            );
            assert_eq!(progress.next, fail_at - 1, "{fail_at}");
            assert_eq!(drive(&mut c1, &mut progress, 100).map(|_| ()), Ok(()));
            assert!(c1.finished, "{fail_at}");
            assert_eq!(c1.replays.len(), 36, "{fail_at}");
        }
    }

    #[test]
    fn ac1_s506_progress_save_failure_is_returned_after_one_write() {
        let mut c1 = StrictC1 {
            keep_fails: true,
            ..StrictC1::default()
        };
        let mut progress = Progress::default();
        assert_eq!(
            drive(&mut c1, &mut progress, 1),
            Err("state_unavailable".into())
        ); // TECHNICAL 6, Demo (#102 P2.2): a failed progress save cannot report success.
        assert_eq!(c1.writes, 1);
    }

    #[test]
    fn progress_survives_its_stored_form() {
        let mut c1 = StrictC1::default();
        let mut progress = Progress {
            creator: "page".into(),
            ..Progress::default()
        };
        assert_eq!(drive(&mut c1, &mut progress, 4), Ok(4));
        assert_eq!(Progress::from_value(&progress.to_value()), Some(progress));
    }

    #[test]
    fn roles_rate_importance_urgency_and_effort() {
        let dims = dimensions();
        let names: Vec<&str> = ROLES
            .iter()
            .map(|role| dims[role.dimension].name.as_str())
            .collect();
        assert_eq!(names, ["importance", "urgency", "effort"]);
        assert!(ROLES[2].judge && !ROLES[0].judge && !ROLES[1].judge);
    }

    #[test]
    fn role_ask_names_the_direction_as_a_word() {
        let (title, body) = crate::role_ask(TITLE, "Bike parking", "", &dimensions()[2]);
        assert_eq!(title, "Rate Bike parking on effort");
        assert!(body.contains("Direction: cost"), "{body}");
        assert!(!body.contains("Direction::"), "{body}");
    }
}
