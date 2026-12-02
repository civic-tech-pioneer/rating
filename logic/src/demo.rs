//! The one-click demo: seed a scale and replay its recorded cassettes, owned by design/TECHNICAL.md section 6 (Demo).
//!
//! C1 `api.replay` accepts a cassette only while the space holds no live attitude, and rating's
//! own frame, dimension, inclusion and role-item records are live attitudes. So the demo creates
//! every subject first, replays every answer, and writes rating's own records last.
use crate::mods::attitudes::api as attitudes;
use crate::{api, model};
use serde_json::json;

/// The demo scale's title; the page looks for it.
pub const TITLE: &str = "Rate twelve ideas";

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

/// What seeding asks of C1: subjects (not attitudes) and replays. A unit test fakes it.
pub trait Seeder {
    /// Creates one subject (C1 `subject`) and returns its id.
    fn subject(
        &mut self,
        kind: &str,
        title: &str,
        body: &str,
        refs: Vec<String>,
    ) -> Result<String, String>;
    /// Replays one cassette value for `role` on the role item `item` (C1 `api.replay`).
    fn replay(&mut self, role: &str, item: &str, value: &[u8]) -> Result<(), String>;
}

/// C1 itself, in one space.
struct C1<'a>(&'a str);

impl Seeder for C1<'_> {
    fn subject(
        &mut self,
        kind: &str,
        title: &str,
        body: &str,
        refs: Vec<String>,
    ) -> Result<String, String> {
        model::subject(self.0, kind, title, body, refs)
    }
    fn replay(&mut self, role: &str, item: &str, value: &[u8]) -> Result<(), String> {
        attitudes::replay(self.0, role, item, value).map(|_| ())
    }
}

/// One role item the demo seeded: its id, entry, dimension id and role name.
pub struct RoleItem {
    pub todo: String,
    pub entry: String,
    pub dim: String,
    pub role: &'static str,
}

/// What seeding made, for rating's own records.
pub struct Seeded {
    pub scale: String,
    pub dims: [api::Dimension; 3],
    pub entries: Vec<String>,
    pub items: Vec<RoleItem>,
}

/// Creates every subject (scale, dimensions, items, entries, role items), then replays every
/// answer. C1 refuses a replay once the space is live, so no subject may follow a replay and no
/// record of rating's may precede one; `run` writes those records after this returns.
pub fn seed(
    planned: &[Planned],
    answers: &[api::DemoAnswer],
    c1: &mut impl Seeder,
) -> Result<Seeded, String> {
    let scale = c1.subject(model::SCALE, TITLE, "", Vec::new())?;
    let mut dims = dimensions();
    for dim in &mut dims {
        dim.id = c1.subject(
            model::DIMENSION,
            &dim.name,
            &dim.description,
            vec![scale.clone()],
        )?;
    }
    let mut entries = Vec::new();
    for title in IDEAS {
        let item = c1.subject(model::ITEM, title, "", vec![scale.clone()])?;
        entries.push(c1.subject(model::ENTRY, title, "", vec![scale.clone(), item])?);
    }
    let mut items = Vec::new();
    for step in planned {
        let role = &ROLES[step.role];
        let dim = &dims[role.dimension];
        let (title, body) = super::role_ask(TITLE, IDEAS[step.idea], "", dim);
        let entry = entries[step.idea].clone();
        let todo = c1.subject(
            model::TODO,
            &title,
            &body,
            vec![entry.clone(), dim.id.clone()],
        )?;
        items.push(RoleItem {
            todo,
            entry,
            dim: dim.id.clone(),
            role: role.name,
        });
    }
    for (item, answer) in items.iter().zip(answers) {
        c1.replay(item.role, &item.todo, &answer.value)?;
    }
    Ok(Seeded {
        scale,
        dims,
        entries,
        items,
    })
}

/// Seeds the demo scale in `space`, replays `answers` through C1, and returns the scale's id.
pub fn run(space: &str, answers: &[api::DemoAnswer]) -> Result<String, String> {
    let planned = plan(answers)?;
    model::declare(&super::external_kinds())?;
    for role in &ROLES {
        attitudes::declare_role(
            role.name,
            role.profile,
            model::WORKLIST,
            model::TODO,
            model::SCORE,
            if role.judge { "assessment" } else { "opinion" },
            "stated",
        )?;
    }
    let Seeded {
        scale,
        dims,
        entries,
        items,
    } = seed(&planned, answers, &mut C1(space))?;
    // Every cassette is in; rating's own records may now make the space live.
    let frame = api::Frame {
        title: TITLE.into(),
        purpose: String::new(),
        open_entries: true,
        preset: Some("eisenhower".into()),
        archived: false,
        muted: Vec::new(),
    };
    let mut value = model::frame_value(&frame, &model::creator());
    value["roles"] = json!(
        ROLES
            .iter()
            .map(|role| json!({"name":role.name,"profile":role.profile,
                "dimension":dims[role.dimension].id,"judge":role.judge}))
            .collect::<Vec<_>>()
    );
    model::write(space, &scale, model::FRAME, &value)?;
    super::track_scale(&scale)?;
    for dim in &dims {
        model::write(space, &dim.id, model::DIM, &model::dimension_value(dim))?;
    }
    for entry in &entries {
        model::write(space, entry, model::INCLUDE, &json!({"in":true}))?;
    }
    let mut role_index = super::subject_index(space, "role");
    for item in items {
        model::write(space, &item.todo, model::TODO, &json!({"role":item.role}))?;
        role_index.insert(item.todo, (item.entry, item.dim));
    }
    super::save_subject_index(space, "role", &role_index);
    super::changed(&scale);
    Ok(scale)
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

    /// C1 as the review describes it: replay is refused until all 36 role items exist, and a
    /// subject after the first replay is refused too (the space may then be live).
    #[derive(Default)]
    struct StrictC1 {
        todos: usize,
        replays: Vec<(String, String)>,
    }

    impl Seeder for StrictC1 {
        fn subject(
            &mut self,
            kind: &str,
            title: &str,
            _body: &str,
            _refs: Vec<String>,
        ) -> Result<String, String> {
            if !self.replays.is_empty() {
                return Err("subject_after_replay".into());
            }
            if kind == model::TODO {
                self.todos += 1;
            }
            Ok(format!("{kind}:{title}"))
        }
        fn replay(&mut self, role: &str, item: &str, _value: &[u8]) -> Result<(), String> {
            if self.todos < IDEAS.len() * ROLES.len() {
                return Err("role_items_incomplete".into());
            }
            self.replays.push((role.into(), item.into()));
            Ok(())
        }
    }

    #[test]
    fn seed_creates_every_subject_before_the_first_replay() {
        let all: Vec<api::DemoAnswer> = IDEAS
            .iter()
            .flat_map(|idea| ROLES.iter().map(move |role| answer(idea, role.name)))
            .collect();
        let planned = plan(&all).unwrap_or_default();
        let mut c1 = StrictC1::default();
        let seeded = seed(&planned, &all, &mut c1).map(|seeded| seeded.items.len());
        assert_eq!(seeded, Ok(36));
        assert_eq!(c1.replays.len(), 36);
        assert_eq!(
            c1.replays[0].1,
            format!("{}:Rate Better bus stops on importance", model::TODO)
        );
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
