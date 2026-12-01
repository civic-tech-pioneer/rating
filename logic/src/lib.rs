//! The rating mod API, owned by design/TECHNICAL.md sections 1–6.
#![expect(unsafe_code, reason = "wit-bindgen generates component ABI exports")]
wit_bindgen::generate!({ path: "../wit", world: "rating", generate_all });

#[expect(
    dead_code,
    reason = "the verbatim aggregate source includes oracle APIs not used by this mod"
)]
mod attitudes_agg;
mod math;
mod model;

use exports::mods::attitudes::changes;
use exports::mods::rating::api;
use mods::attitudes::api as attitudes;
use mods::rating::changes as rating_changes;
use serde_json::{Value, json};
use watane::host::{caller, state};

struct Mod;

fn changed(scale: &str) {
    rating_changes::scores_changed(scale);
}

fn tracked_scales() -> Vec<String> {
    state::get("rating-known-scales")
        .and_then(|bytes| serde_json::from_slice(&bytes).ok())
        .unwrap_or_default()
}

fn track_scale(id: &str) -> Result<(), String> {
    let mut ids = tracked_scales();
    if !ids.iter().any(|known| known == id) {
        ids.push(id.into());
    }
    let bytes = serde_json::to_vec(&ids).map_err(|_| "encode_error".to_string())?;
    state::put("rating-known-scales", &bytes);
    Ok(())
}

fn external_kinds() -> Vec<String> {
    let mut kinds = Vec::new();
    for id in tracked_scales() {
        if let Ok((_, frame)) = model::scale_frame(&id)
            && let Some(extra) = frame["external_kinds"].as_array()
        {
            kinds.extend(
                extra
                    .iter()
                    .filter_map(|kind| kind.as_str().map(str::to_string)),
            );
        }
    }
    kinds.sort();
    kinds.dedup();
    kinds
}

fn role_name(_scale: &str, name: &str) -> Result<String, String> {
    if name.is_empty()
        || !name
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_' | b'.'))
    {
        return Err("invalid_role".into());
    }
    if name.len() > 64 {
        return Err("invalid_role".into());
    }
    Ok(name.into())
}

fn role_item(
    space: &str,
    entry: &str,
    dimension: &str,
    name: &str,
) -> Result<Option<String>, String> {
    let mut latest: Option<(u64, String)> = None;
    for attitude in model::current(space, model::TODO)? {
        let subject = model::ensure_kind(&attitude.subject, model::TODO)?;
        if subject.refs == [entry, dimension]
            && model::decode(&attitude.value)?["role"] == name
            && latest.as_ref().is_none_or(|(seq, _)| attitude.seq > *seq)
        {
            latest = Some((attitude.seq, subject.id));
        }
    }
    Ok(latest.map(|(_, id)| id))
}

fn frame_of(scale: &str) -> Result<(attitudes::SubjectRecord, Value, api::Frame), String> {
    let (subject, value) = model::scale_frame(scale)?;
    let frame = model::read_frame(&value)?;
    Ok((subject, value, frame))
}

fn entries(scale: &str, space: &str) -> Result<Vec<api::Entry>, String> {
    let mut found = Vec::new();
    for inclusion in model::current(space, model::INCLUDE)? {
        if model::decode(&inclusion.value)?["in"] != true {
            continue;
        }
        let entry = model::ensure_kind(&inclusion.subject, model::ENTRY)?;
        if entry.refs.first().is_none_or(|id| id != scale) {
            continue;
        }
        let subject_id = entry.refs.get(1).ok_or("invalid_entry")?;
        let subject = model::get(subject_id)?;
        let link = subject
            .body
            .lines()
            .last()
            .filter(|line| line.starts_with("http://") || line.starts_with("https://"))
            .map(str::to_string);
        found.push(api::Entry {
            id: entry.id,
            subject: subject.id,
            title: subject.title,
            body: subject.body,
            link,
            origin: subject.origin.capability,
        });
    }
    found.sort_by(|a, b| a.id.cmp(&b.id));
    Ok(found)
}

fn matching_entry(scale: &str, subject: &str, space: &str) -> Result<api::Entry, String> {
    entries(scale, space)?
        .into_iter()
        .find(|e| e.subject == subject)
        .ok_or("entry_missing".into())
}

fn cell_subject(space: &str, entry: &str, dimension: &str) -> Result<Option<String>, String> {
    let mut records = model::current(space, model::SCORE)?;
    records.extend(attitudes::drafts(space)?);
    for attitude in records
        .into_iter()
        .filter(|record| record.kind == model::SCORE)
    {
        let subject = model::get(&attitude.subject)?;
        if subject.kind == model::CELL && subject.refs == [entry, dimension] {
            return Ok(Some(subject.id));
        }
    }
    Ok(None)
}

fn parse_rating(bytes: &[u8]) -> Option<u32> {
    let text = std::str::from_utf8(bytes).ok()?.trim().trim_matches('"');
    if text.eq_ignore_ascii_case("declined") {
        return None;
    }
    let value = text.parse::<u32>().ok()?;
    if (1..=9).contains(&value) {
        Some(value * 1000)
    } else if (1000..=9000).contains(&value) {
        Some(value)
    } else {
        None
    }
}

fn rating_history(item: &attitudes::Attitude) -> api::RatingHistory {
    api::RatingHistory {
        id: item.id.clone(),
        author: item.author.clone(),
        voice: item.voice.clone(),
        basis: item.basis.clone(),
        state: item.state.clone(),
        value: parse_rating(&item.value),
        source: item.prov.source.clone(),
        seq: item.seq,
    }
}

fn accepted(
    item: &attitudes::Attitude,
    lens: api::Lens,
    frame: &Value,
    scale: &str,
    dimension: &str,
) -> bool {
    if item.state != "stated" {
        return false;
    }
    if item.voice.starts_with("agent:")
        && frame["muted"].as_array().is_some_and(|voices| {
            voices
                .iter()
                .any(|voice| voice.as_str() == Some(&item.voice))
        })
    {
        return false;
    }
    if item.voice.starts_with("agent:") && item.basis == "assessment" {
        let judge = frame["roles"].as_array().is_some_and(|roles| {
            roles.iter().any(|role| {
                if role["judge"] != true || role["dimension"] != dimension {
                    return false;
                }
                let Some(name) = role["name"].as_str() else {
                    return false;
                };
                let Some(profile) = role["profile"].as_str() else {
                    return false;
                };
                role_name(scale, name).is_ok_and(|internal| {
                    item.voice == format!("agent:local/rating/{internal}/{profile}")
                })
            })
        });
        if !judge {
            return false;
        }
    }
    let agg_lens = attitudes_agg::Lens {
        voices: match lens.population {
            api::Population::People => attitudes_agg::Selection::People,
            api::Population::Agents => attitudes_agg::Selection::Agents,
            api::Population::Both => attitudes_agg::Selection::Both,
        },
        basis: match lens.basis {
            api::BasisFilter::Opinions => attitudes_agg::Basis::Opinion,
            api::BasisFilter::Assessments => attitudes_agg::Basis::Assessment,
            api::BasisFilter::Both => attitudes_agg::Basis::Both,
        },
        ..Default::default()
    };
    let input = attitudes_agg::Attitude {
        id: item.id.clone(),
        author: item.author.clone(),
        voice: item.voice.clone(),
        basis: item.basis.clone(),
        subject: item.subject.clone(),
        subject_type: model::CELL.into(),
        kind: item.kind.clone(),
        value: item.value.clone(),
    };
    agg_lens.weight(&input).is_some()
}

fn cell_records(
    space: &str,
    entry: &str,
    dimension: &str,
) -> Result<Vec<attitudes::Attitude>, String> {
    let mut by_voice = std::collections::BTreeMap::<String, attitudes::Attitude>::new();
    for attitude in model::current(space, model::SCORE)? {
        let subject = model::get(&attitude.subject)?;
        if matches!(subject.kind.as_str(), model::CELL | model::TODO)
            && subject.refs == [entry, dimension]
        {
            let key = attitude.voice.clone();
            if by_voice.get(&key).is_none_or(|old| attitude.seq > old.seq) {
                by_voice.insert(key, attitude);
            }
        }
    }
    Ok(by_voice.into_values().collect())
}

fn ensure_role_item(
    scale: String,
    name: String,
    subject: String,
    dimension: String,
) -> Result<(String, String, String), String> {
    let view = <Mod as api::Guest>::get(scale.clone())?;
    let entry = view
        .entries
        .iter()
        .find(|item| item.subject == subject)
        .ok_or("entry_missing")?;
    let dim = view
        .dimensions
        .iter()
        .find(|item| item.id == dimension && !item.dropped)
        .ok_or("dimension_missing")?;
    let (_, frame) = model::scale_frame(&scale)?;
    if !frame["roles"].as_array().is_some_and(|roles| {
        roles
            .iter()
            .any(|item| item["name"] == name && item["dimension"] == dimension)
    }) {
        return Err("role_not_configured".into());
    }
    let internal = role_name(&scale, &name)?;
    let title = format!("Rate {} on {}", entry.title, dim.name);
    let body = format!(
        "Scale: {}\nEntry: {}\n{}\nDimension: {}\n{}\n1 means {}\n9 means {}\nDirection: {:?}\nRate this entry only. Answer 1 to 9, or decline. The role protocol requires a JSON array of UTF-8 bytes: 7 is [55], decline is [100,101,99,108,105,110,101,100]. No other text.",
        view.frame.title,
        entry.title,
        entry.body,
        dim.name,
        dim.description,
        dim.low,
        dim.high,
        dim.direction
    );
    let existing = role_item(&view.space, &entry.id, &dimension, &internal)?;
    let item = match existing.filter(|id| {
        model::get(id).is_ok_and(|record| record.title == title && record.body == body)
    }) {
        Some(id) => id,
        None => {
            let id = model::subject(
                &view.space,
                model::TODO,
                &title,
                &body,
                vec![entry.id.clone(), dimension.clone()],
            )?;
            model::write(&view.space, &id, model::TODO, &json!({"role":internal}))?;
            id
        }
    };
    Ok((view.space, internal, item))
}

impl api::Guest for Mod {
    fn scales(space: String, archived: bool) -> Result<Vec<api::ScaleRow>, String> {
        let mut rows = Vec::new();
        for item in model::current(&space, model::FRAME)? {
            let value = model::decode(&item.value)?;
            let frame = model::read_frame(&value)?;
            if frame.archived != archived {
                continue;
            }
            let entries = entries(&item.subject, &space)?;
            let cells = Self::cells(
                item.subject.clone(),
                api::Lens {
                    population: api::Population::Both,
                    basis: api::BasisFilter::Both,
                },
            )?;
            rows.push(api::ScaleRow {
                id: item.subject,
                frame,
                entries: entries.len() as u32,
                ratings: cells.iter().map(|cell| cell.count).sum(),
                splits: cells.iter().filter(|cell| cell.split).count() as u32,
            });
        }
        rows.sort_by(|a, b| a.id.cmp(&b.id));
        Ok(rows)
    }
    fn open_scale(
        space: String,
        frame: api::Frame,
        dimensions: Vec<api::Dimension>,
    ) -> Result<String, String> {
        if frame.title.trim().is_empty() {
            return Err("title_required".into());
        }
        if dimensions.is_empty() && frame.preset.as_deref() != Some("eisenhower") {
            return Err("dimension_required".into());
        }
        if dimensions
            .iter()
            .any(|dim| dim.weight == 0 || dim.name.trim().is_empty())
        {
            return Err("invalid_dimension".into());
        }
        model::declare(&external_kinds())?;
        let creator = model::creator();
        let id = model::subject(
            &space,
            model::SCALE,
            &frame.title,
            &frame.purpose,
            Vec::new(),
        )?;
        model::write(
            &space,
            &id,
            model::FRAME,
            &model::frame_value(&frame, &creator),
        )?;
        track_scale(&id)?;
        if frame.preset.as_deref() == Some("eisenhower") {
            for name in ["importance", "urgency"] {
                let dim = api::Dimension {
                    id: String::new(),
                    name: name.into(),
                    description: String::new(),
                    low: "low".into(),
                    high: "high".into(),
                    direction: api::Direction::Value,
                    weight: 1000,
                    dropped: false,
                };
                Self::set_dim(id.clone(), dim)?;
            }
        }
        for dimension in dimensions {
            Self::set_dim(id.clone(), dimension)?;
        }
        changed(&id);
        Ok(id)
    }
    fn get(scale: String) -> Result<api::ScaleView, String> {
        let (subject, value, frame) = frame_of(&scale)?;
        Ok(api::ScaleView {
            id: scale.clone(),
            space: subject.space.clone(),
            creator: model::text(&value, "creator")?,
            frame,
            dimensions: model::dimensions(&scale, &subject.space)?,
            entries: entries(&scale, &subject.space)?,
            roles: value["roles"]
                .as_array()
                .map(|roles| {
                    roles
                        .iter()
                        .filter_map(|role| {
                            Some(api::RoleConfig {
                                name: role["name"].as_str()?.to_string(),
                                profile: role["profile"].as_str()?.to_string(),
                                dimension: role["dimension"].as_str()?.to_string(),
                                judge: role["judge"].as_bool()?,
                            })
                        })
                        .collect()
                })
                .unwrap_or_default(),
        })
    }
    fn set_frame(scale: String, frame: api::Frame) -> Result<(), String> {
        let (subject, value) = model::ensure_creator(&scale)?;
        let mut next = model::frame_value(&frame, &model::text(&value, "creator")?);
        next["roles"] = value["roles"].clone();
        next["external_kinds"] = value["external_kinds"].clone();
        model::write(&subject.space, &scale, model::FRAME, &next)?;
        changed(&scale);
        Ok(())
    }
    fn set_dim(scale: String, dimension: api::Dimension) -> Result<String, String> {
        let (subject, _) = model::ensure_creator(&scale)?;
        if dimension.name.trim().is_empty() || dimension.weight == 0 {
            return Err("invalid_dimension".into());
        }
        let id = if dimension.id.is_empty() {
            model::subject(
                &subject.space,
                model::DIMENSION,
                &dimension.name,
                &dimension.description,
                vec![scale.clone()],
            )?
        } else {
            let existing = model::ensure_kind(&dimension.id, model::DIMENSION)?;
            if existing.refs.first() != Some(&scale) {
                return Err("dimension_missing".into());
            }
            dimension.id.clone()
        };
        model::write(
            &subject.space,
            &id,
            model::DIM,
            &model::dimension_value(&dimension),
        )?;
        changed(&scale);
        Ok(id)
    }
    fn add(scale: String, subjects: Vec<String>) -> Result<(), String> {
        let (scale_record, frame, _) = frame_of(&scale)?;
        if frame["creator"] != model::creator() && frame["open_entries"] != true {
            return Err("creator_only".into());
        }
        for subject in subjects {
            let target = model::get(&subject)?;
            if target.space != scale_record.space {
                return Err("wrong_space".into());
            }
            if matching_entry(&scale, &subject, &scale_record.space).is_ok() {
                continue;
            }
            let entry = model::subject(
                &scale_record.space,
                model::ENTRY,
                &target.title,
                "",
                vec![scale.clone(), subject],
            )?;
            model::write(
                &scale_record.space,
                &entry,
                model::INCLUDE,
                &json!({"in":true}),
            )?;
        }
        changed(&scale);
        Ok(())
    }
    fn allow_kind(scale: String, kind: String) -> Result<(), String> {
        let (record, mut frame) = model::ensure_creator(&scale)?;
        if kind.is_empty() || kind.len() > 256 || !kind.contains('#') {
            return Err("invalid_kind".into());
        }
        let mut kinds = external_kinds();
        if !kinds.contains(&kind) {
            kinds.push(kind.clone());
        }
        model::declare(&kinds)?;
        let mut current = frame["external_kinds"]
            .as_array()
            .cloned()
            .unwrap_or_default();
        if !current.iter().any(|entry| entry == &kind) {
            current.push(json!(kind));
        }
        frame["external_kinds"] = json!(current);
        model::write(&record.space, &scale, model::FRAME, &frame)?;
        Ok(())
    }
    fn create(
        scale: String,
        title: String,
        body: String,
        link: Option<String>,
    ) -> Result<String, String> {
        let (record, frame, _) = frame_of(&scale)?;
        if frame["creator"] != model::creator() && frame["open_entries"] != true {
            return Err("creator_only".into());
        }
        if title.trim().is_empty() {
            return Err("title_required".into());
        }
        let mut text = body;
        if let Some(link) = link {
            text.push('\n');
            text.push_str(&link);
        }
        let id = model::subject(
            &record.space,
            model::ITEM,
            &title,
            &text,
            vec![scale.clone()],
        )?;
        Self::add(scale, vec![id.clone()])?;
        Ok(id)
    }
    fn remove(scale: String, subjects: Vec<String>) -> Result<(), String> {
        let (record, _) = model::ensure_creator(&scale)?;
        for subject in subjects {
            let entry = matching_entry(&scale, &subject, &record.space)?;
            model::write(
                &record.space,
                &entry.id,
                model::INCLUDE,
                &json!({"in":false}),
            )?;
        }
        changed(&scale);
        Ok(())
    }
    fn rate(
        scale: String,
        subject: String,
        dimension: String,
        value: api::RatingValue,
        basis: String,
        draft: bool,
        source: String,
    ) -> Result<String, String> {
        if caller::identity() == "page" && !draft {
            return Err("person_requires_draft".into());
        }
        let (record, _, _) = frame_of(&scale)?;
        let entry = matching_entry(&scale, &subject, &record.space)?;
        let dim = model::ensure_kind(&dimension, model::DIMENSION)?;
        if dim.refs.first() != Some(&scale) {
            return Err("dimension_missing".into());
        }
        if !matches!(basis.as_str(), "opinion" | "assessment") {
            return Err("invalid_basis".into());
        }
        let bytes = match value {
            api::RatingValue::Milli(milli) if (1000..=9000).contains(&milli) => {
                milli.to_string().into_bytes()
            }
            api::RatingValue::Declined => b"declined".to_vec(),
            _ => return Err("invalid_rating".into()),
        };
        let cell = match cell_subject(&record.space, &entry.id, &dimension)? {
            Some(id) => id,
            None => model::subject(
                &record.space,
                model::CELL,
                &format!("{} / {}", entry.title, dim.title),
                "",
                vec![entry.id, dimension],
            )?,
        };
        let provenance = attitudes::SourceProvenance { source };
        let result = if draft {
            attitudes::draft(
                &record.space,
                &cell,
                model::SCORE,
                &bytes,
                &basis,
                &provenance,
                "agent:local/rating",
            )
        } else {
            attitudes::state(
                &record.space,
                &cell,
                model::SCORE,
                &bytes,
                &basis,
                &provenance,
                "agent:local/rating",
            )
        }?;
        changed(&scale);
        Ok(result)
    }
    fn retract(scale: String, subject: String, dimension: String) -> Result<(), String> {
        if caller::identity() == "page" {
            return Err("use_attitudes_page".into());
        }
        let (record, _, _) = frame_of(&scale)?;
        let entry = matching_entry(&scale, &subject, &record.space)?;
        let cell = cell_subject(&record.space, &entry.id, &dimension)?.ok_or("cell_missing")?;
        attitudes::retract(&record.space, &cell, model::SCORE, "agent:local/rating")?;
        changed(&scale);
        Ok(())
    }
    fn override_(scale: String, subject: String, milli: Option<u32>) -> Result<(), String> {
        let (record, _) = model::ensure_creator(&scale)?;
        if milli.is_some_and(|value| !(1..=9000).contains(&value)) {
            return Err("invalid_override".into());
        }
        let entry = matching_entry(&scale, &subject, &record.space)?;
        model::write(
            &record.space,
            &entry.id,
            model::OVERRIDE,
            &json!({"milli":milli}),
        )?;
        changed(&scale);
        Ok(())
    }
    fn scores(scale: String, lens: api::Lens) -> Result<Vec<api::ScoreRow>, String> {
        let view = Self::get(scale.clone())?;
        let cells = Self::cells(scale.clone(), lens)?;
        let mut rows = Vec::new();
        for entry in &view.entries {
            let mut dims = Vec::new();
            let mut splits = Vec::new();
            let mut divergences = Vec::new();
            let mut importance = None;
            let mut urgency = None;
            for dimension in view.dimensions.iter().filter(|dim| !dim.dropped) {
                let cell = cells
                    .iter()
                    .find(|row| row.subject == entry.subject && row.dimension == dimension.id);
                let ratings = cell
                    .map(|row| row.ratings.iter().filter_map(|r| r.value).collect())
                    .unwrap_or_default();
                let direction = match dimension.direction {
                    api::Direction::Value => math::Direction::Value,
                    api::Direction::Factor => math::Direction::Factor,
                    api::Direction::Cost => math::Direction::Cost,
                };
                dims.push(math::DimensionScore {
                    id: dimension.id.clone(),
                    direction,
                    weight: dimension.weight,
                    ratings,
                });
                if let Some(cell) = cell {
                    if cell.split {
                        splits.push(dimension.name.clone());
                    }
                    if cell.divergence {
                        divergences.push(dimension.name.clone());
                    }
                    if dimension.name.eq_ignore_ascii_case("importance") {
                        importance = cell.mean;
                    }
                    if dimension.name.eq_ignore_ascii_case("urgency") {
                        urgency = cell.mean;
                    }
                }
            }
            let computed = math::score(&dims);
            let weight_sum = |direction: api::Direction| -> f64 {
                view.dimensions
                    .iter()
                    .filter(|dim| dim.direction == direction && !dim.dropped)
                    .filter(|dim| {
                        cells.iter().any(|cell| {
                            cell.subject == entry.subject
                                && cell.dimension == dim.id
                                && cell.mean.is_some()
                        })
                    })
                    .map(|dim| f64::from(dim.weight))
                    .sum()
            };
            let value_weight = weight_sum(api::Direction::Value);
            let factor_weight = weight_sum(api::Direction::Factor);
            let cost_weight = weight_sum(api::Direction::Cost);
            let parts = view
                .dimensions
                .iter()
                .filter(|dim| !dim.dropped)
                .map(|dim| {
                    let cell = cells
                        .iter()
                        .find(|row| row.subject == entry.subject && row.dimension == dim.id);
                    let mean = cell.and_then(|row| row.mean);
                    let weight = f64::from(dim.weight);
                    let part = mean.and_then(|value| match dim.direction {
                        api::Direction::Value if value_weight > 0.0 => Some(
                            weight * value / value_weight * computed.factor.unwrap_or(1.0)
                                / computed.cost.unwrap_or(1.0),
                        ),
                        api::Direction::Factor if factor_weight > 0.0 => {
                            Some(((value - 1.0) / 8.0).powf(weight / factor_weight))
                        }
                        api::Direction::Cost if cost_weight > 0.0 => {
                            Some(weight * value / cost_weight)
                        }
                        _ => None,
                    });
                    api::DimensionPart {
                        dimension: dim.id.clone(),
                        count: cell.map_or(0, |row| row.count),
                        mean,
                        spread: cell.map_or(0.0, |row| row.spread),
                        part,
                    }
                })
                .collect();
            let override_value = model::current_one(&view.space, model::OVERRIDE, &entry.id)?
                .and_then(|item| model::decode(&item.value).ok())
                .and_then(|value| value["milli"].as_u64())
                .and_then(|value| u32::try_from(value).ok());
            let quadrant = importance.zip(urgency).map(|(i, u)| {
                match (i >= 5.0, u >= 5.0) {
                    (true, true) => "do",
                    (true, false) => "schedule",
                    (false, true) => "delegate",
                    (false, false) => "drop",
                }
                .to_string()
            });
            rows.push(api::ScoreRow {
                subject: entry.subject.clone(),
                score: computed.score,
                override_value,
                place: None,
                value: computed.value,
                factor: computed.factor,
                cost: computed.cost,
                parts,
                missing: computed.missing,
                splits,
                divergences,
                quadrant,
            });
        }
        let hidden_agent_scores = if lens.population == api::Population::People {
            Self::scores(
                scale.clone(),
                api::Lens {
                    population: api::Population::Agents,
                    basis: lens.basis,
                },
            )?
            .into_iter()
            .map(|row| (row.subject, row.score))
            .collect::<std::collections::BTreeMap<_, _>>()
        } else {
            std::collections::BTreeMap::new()
        };
        let rating_count = |subject: &str| {
            cells
                .iter()
                .filter(|cell| cell.subject == subject)
                .map(|cell| cell.count)
                .sum::<u32>()
        };
        rows.sort_by(|a, b| {
            let a_score = a.override_value.map(|n| f64::from(n) / 1000.0).or(a.score);
            let b_score = b.override_value.map(|n| f64::from(n) / 1000.0).or(b.score);
            b_score
                .partial_cmp(&a_score)
                .unwrap_or(std::cmp::Ordering::Equal)
                .then(rating_count(&b.subject).cmp(&rating_count(&a.subject)))
                .then_with(|| {
                    let a_agent = hidden_agent_scores.get(&a.subject).copied().flatten();
                    let b_agent = hidden_agent_scores.get(&b.subject).copied().flatten();
                    b_agent
                        .partial_cmp(&a_agent)
                        .unwrap_or(std::cmp::Ordering::Equal)
                })
                .then(a.subject.cmp(&b.subject))
        });
        for (index, row) in rows.iter_mut().enumerate() {
            if row.score.is_some() || row.override_value.is_some() {
                row.place = Some((index + 1) as u32);
            }
        }
        Ok(rows)
    }
    fn cells(scale: String, lens: api::Lens) -> Result<Vec<api::CellRow>, String> {
        let view = Self::get(scale.clone())?;
        let (_, frame) = model::scale_frame(&scale)?;
        let mut rows = Vec::new();
        for entry in &view.entries {
            let entry_id = &entry.id;
            for dimension in view.dimensions.iter().filter(|dim| !dim.dropped) {
                let records = cell_records(&view.space, entry_id, &dimension.id)?;
                let selected: Vec<&attitudes::Attitude> = records
                    .iter()
                    .filter(|item| accepted(item, lens, &frame, &scale, &dimension.id))
                    .collect();
                let values: Vec<u32> = selected
                    .iter()
                    .filter_map(|item| parse_rating(&item.value))
                    .collect();
                let stat = math::cell(&values);
                let people: Vec<u32> = records
                    .iter()
                    .filter(|item| {
                        item.voice == "self"
                            && accepted(
                                item,
                                api::Lens {
                                    population: api::Population::People,
                                    basis: lens.basis,
                                },
                                &frame,
                                &scale,
                                &dimension.id,
                            )
                    })
                    .filter_map(|item| parse_rating(&item.value))
                    .collect();
                let agents: Vec<u32> = records
                    .iter()
                    .filter(|item| {
                        item.voice != "self"
                            && accepted(
                                item,
                                api::Lens {
                                    population: api::Population::Agents,
                                    basis: lens.basis,
                                },
                                &frame,
                                &scale,
                                &dimension.id,
                            )
                    })
                    .filter_map(|item| parse_rating(&item.value))
                    .collect();
                let divergence = math::cell(&people)
                    .mean
                    .zip(math::cell(&agents).mean)
                    .is_some_and(|(person, agent)| (person - agent).abs() >= 2.0);
                rows.push(api::CellRow {
                    subject: entry.subject.clone(),
                    dimension: dimension.id.clone(),
                    count: stat.count as u32,
                    mean: stat.mean,
                    spread: stat.spread,
                    split: stat.split,
                    divergence,
                    ratings: selected.into_iter().map(rating_history).collect(),
                });
            }
        }
        Ok(rows)
    }
    fn worklist(
        scale: String,
        lens: api::Lens,
        taker: Option<String>,
    ) -> Result<Vec<api::WorkItem>, String> {
        if let Some(taker) = taker {
            let identity = caller::identity();
            let voice = if identity == "page" && taker == "self" {
                "self".to_string()
            } else if taker == format!("agent:{identity}") {
                taker.clone()
            } else {
                return Err("taker_mismatch".into());
            };
            let view = Self::get(scale)?;
            let drafts = attitudes::drafts(&view.space)?;
            let mut rows = Vec::new();
            for entry in &view.entries {
                let mut coverage = 0u32;
                let mut missing = Vec::new();
                for dim in view.dimensions.iter().filter(|dim| !dim.dropped) {
                    let current = cell_records(&view.space, &entry.id, &dim.id)?;
                    let has_own = current.iter().any(|item| item.voice == voice)
                        || (voice == "self"
                            && drafts.iter().any(|item| {
                                item.kind == model::SCORE
                                    && item.prov.source == "rating page"
                                    && model::get(&item.subject).is_ok_and(|subject| {
                                        subject.kind == model::CELL
                                            && subject.refs == [entry.id.clone(), dim.id.clone()]
                                    })
                            }));
                    if has_own {
                        coverage += 1;
                    } else {
                        missing.push(dim.id.clone());
                    }
                }
                for dim in missing {
                    rows.push(api::WorkItem {
                        subject: entry.subject.clone(),
                        dimension: dim,
                        need: "rate".into(),
                        reason: "Your rating is missing".into(),
                        priority: 1000 / (1 + coverage),
                    });
                }
            }
            rows.sort_by(|a, b| {
                b.priority
                    .cmp(&a.priority)
                    .then(a.subject.cmp(&b.subject))
                    .then(a.dimension.cmp(&b.dimension))
            });
            return Ok(rows);
        }
        let rows = Self::cells(scale, lens)?;
        let mut work = Vec::new();
        for row in rows {
            if row.count < 2 {
                work.push(api::WorkItem {
                    subject: row.subject.clone(),
                    dimension: row.dimension.clone(),
                    need: "rate".into(),
                    reason: "Fewer than two ratings".into(),
                    priority: 1000 / (1 + row.count),
                });
            }
            {
                if row.split {
                    work.push(api::WorkItem {
                        subject: row.subject.clone(),
                        dimension: row.dimension.clone(),
                        need: "split".into(),
                        reason: format!("Spread {:.2}", row.spread),
                        priority: 700,
                    });
                }
                if row.divergence {
                    work.push(api::WorkItem {
                        subject: row.subject,
                        dimension: row.dimension,
                        need: "divergence".into(),
                        reason: "People and agents differ by at least 2".into(),
                        priority: 600,
                    });
                }
            }
        }
        work.sort_by(|a, b| {
            b.priority
                .cmp(&a.priority)
                .then(a.subject.cmp(&b.subject))
                .then(a.dimension.cmp(&b.dimension))
        });
        Ok(work)
    }
    fn inspect(
        scale: String,
        subject: String,
        dimension: Option<String>,
    ) -> Result<Vec<api::RatingHistory>, String> {
        let view = Self::get(scale)?;
        let entry = view
            .entries
            .iter()
            .find(|entry| entry.subject == subject)
            .ok_or("entry_missing")?;
        let mut result = Vec::new();
        for dim in view
            .dimensions
            .iter()
            .filter(|dim| dimension.as_ref().is_none_or(|id| id == &dim.id))
        {
            result.extend(
                cell_records(&view.space, &entry.id, &dim.id)?
                    .iter()
                    .map(rating_history),
            );
            if let Some(cell) = cell_subject(&view.space, &entry.id, &dim.id)? {
                result.extend(
                    attitudes::drafts(&view.space)?
                        .iter()
                        .filter(|item| item.subject == cell)
                        .map(rating_history),
                );
            }
        }
        result.sort_by_key(|item| item.seq);
        Ok(result)
    }
    fn configure_role(
        scale: String,
        name: String,
        profile: String,
        dimension: String,
        judge: bool,
    ) -> Result<(), String> {
        let (record, mut frame) = model::ensure_creator(&scale)?;
        let dim = model::ensure_kind(&dimension, model::DIMENSION)?;
        if dim.space != record.space || dim.refs.first() != Some(&scale) {
            return Err("dimension_missing".into());
        }
        if frame["roles"].as_array().is_some_and(|roles| {
            roles.iter().any(|role| {
                role["name"] == name && (role["profile"] != profile || role["judge"] != judge)
            })
        }) {
            return Err("role_conflict".into());
        }
        for id in tracked_scales().into_iter().filter(|id| id != &scale) {
            if let Ok((_, other)) = model::scale_frame(&id)
                && other["roles"].as_array().is_some_and(|roles| {
                    roles.iter().any(|role| {
                        role["name"] == name
                            && (role["profile"] != profile || role["judge"] != judge)
                    })
                })
            {
                return Err("role_conflict".into());
            }
        }
        attitudes::declare_role(
            &role_name(&scale, &name)?,
            &profile,
            model::WORKLIST,
            model::TODO,
            model::SCORE,
            if judge { "assessment" } else { "opinion" },
            "stated",
        )?;
        let roles = frame["roles"].as_array_mut();
        let mut configs = roles.cloned().unwrap_or_default();
        configs.retain(|item| item["name"] != name || item["dimension"] != dimension);
        configs.push(json!({"name":name,"profile":profile,"dimension":dimension,"judge":judge}));
        frame["roles"] = json!(configs);
        model::write(&record.space, &scale, model::FRAME, &frame)?;
        Ok(())
    }
    fn prepare_role_item(
        scale: String,
        name: String,
        subject: String,
        dimension: String,
    ) -> Result<String, String> {
        let (_, _, item) = ensure_role_item(scale, name, subject, dimension)?;
        Ok(item)
    }
    fn run_role(
        scale: String,
        name: String,
        subject: String,
        dimension: String,
    ) -> Result<String, String> {
        let (space, internal, item) = ensure_role_item(scale, name, subject, dimension)?;
        attitudes::run_role(&space, &internal, &item, 3_600_000)
    }
    fn complete_role(
        scale: String,
        name: String,
        subject: String,
        dimension: String,
    ) -> Result<String, String> {
        let view = Self::get(scale.clone())?;
        let entry = view
            .entries
            .iter()
            .find(|item| item.subject == subject)
            .ok_or("entry_missing")?;
        let internal = role_name(&scale, &name)?;
        let item =
            role_item(&view.space, &entry.id, &dimension, &internal)?.ok_or("role_item_missing")?;
        let id = attitudes::complete_role(&view.space, &internal, &item)?;
        changed(&scale);
        Ok(id)
    }
}
impl changes::Guest for Mod {
    fn changed() {
        for id in tracked_scales() {
            if model::scale_frame(&id).is_ok() {
                changed(&id);
            }
        }
    }
}
export!(Mod);
