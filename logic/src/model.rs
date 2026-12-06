//! C1 storage mapping for rating scales, owned by design/TECHNICAL.md sections 1–2.
use crate::mods::attitudes::api as attitudes;
use crate::watane::host::caller;
use crate::{api, shared};
use serde_json::{Value, json};

pub const SCALE: &str = "local/rating#rating.scale";
pub const FRAME: &str = "local/rating#rating.frame";
pub const DIMENSION: &str = "local/rating#rating.dimension";
pub const DIM: &str = "local/rating#rating.dim";
pub const ITEM: &str = "local/rating#rating.item";
pub const ENTRY: &str = "local/rating#rating.entry";
pub const INCLUDE: &str = "local/rating#rating.include";
pub const CELL: &str = "local/rating#rating.cell";
pub const SCORE: &str = "local/rating#rating.score";
pub const OVERRIDE: &str = "local/rating#rating.override";
pub const TODO: &str = "local/rating#rating.todo";
pub const WORKLIST: &str = "local/rating#rating.worklist";
const VOICE: &str = "agent:local/rating";

pub fn declare(external: &[String]) -> Result<(), String> {
    let mut reads: Vec<String> = [
        SCALE, FRAME, DIMENSION, DIM, ITEM, ENTRY, INCLUDE, CELL, SCORE, OVERRIDE, TODO, WORKLIST,
    ]
    .iter()
    .map(|s| (*s).into())
    .collect();
    reads.extend(external.iter().cloned());
    reads.sort();
    reads.dedup();
    let writes: Vec<String> = [
        SCALE, FRAME, DIMENSION, DIM, ITEM, ENTRY, INCLUDE, CELL, SCORE, OVERRIDE, TODO, WORKLIST,
    ]
    .iter()
    .map(|kind| (*kind).into())
    .collect();
    attitudes::declare(&reads, &writes)
}

pub fn subject(
    space: &str,
    kind: &str,
    title: &str,
    body: &str,
    refs: Vec<String>,
) -> Result<String, String> {
    attitudes::subject(space, kind, title, body, &refs)
}

pub fn get(id: &str) -> Result<attitudes::SubjectRecord, String> {
    attitudes::get(id)?.ok_or_else(|| "not_found".into())
}

pub fn ensure_kind(id: &str, kind: &str) -> Result<attitudes::SubjectRecord, String> {
    let found = get(id)?;
    if found.kind != kind {
        return Err("wrong_kind".into());
    }
    Ok(found)
}

pub fn current(space: &str, kind: &str) -> Result<Vec<attitudes::Attitude>, String> {
    attitudes::current(space, &[kind.into()], None)
}

pub fn write(space: &str, id: &str, kind: &str, value: &Value) -> Result<String, String> {
    let bytes = serde_json::to_vec(value).map_err(|_| "encode_error".to_string())?;
    attitudes::state(
        space,
        id,
        kind,
        &bytes,
        "opinion",
        &attitudes::SourceProvenance {
            source: "rating".into(),
        },
        VOICE,
    )
}

pub fn decode(value: &[u8]) -> Result<Value, String> {
    serde_json::from_slice(value).map_err(|_| "invalid_rating_value".into())
}

pub fn creator() -> String {
    caller::identity()
}

pub fn frame_value(frame: &api::Frame, creator: &str) -> Value {
    json!({"title":frame.title,"purpose":frame.purpose,"open_entries":frame.open_entries,
        "preset":frame.preset,"archived":frame.archived,"creator":creator,"muted":frame.muted})
}

pub fn read_frame(value: &Value) -> Result<api::Frame, String> {
    Ok(api::Frame {
        title: text(value, "title")?,
        purpose: text(value, "purpose")?,
        open_entries: value["open_entries"].as_bool().ok_or("invalid_frame")?,
        preset: value["preset"].as_str().map(str::to_string),
        archived: value["archived"].as_bool().ok_or("invalid_frame")?,
        muted: value["muted"]
            .as_array()
            .map(|items| {
                items
                    .iter()
                    .filter_map(|item| item.as_str().map(str::to_string))
                    .collect()
            })
            .unwrap_or_default(),
    })
}

pub fn text(value: &Value, key: &str) -> Result<String, String> {
    value[key]
        .as_str()
        .map(str::to_string)
        .ok_or_else(|| "invalid_value".into())
}

pub fn scale_frame(scale: &str) -> Result<(attitudes::SubjectRecord, Value), String> {
    let subject = ensure_kind(scale, SCALE)?;
    // In a shared space only the scale's maker frames it (TECHNICAL 6, Shared spaces).
    let frame = attitudes::current(&subject.space, &[FRAME.into()], Some(&[scale.into()]))?
        .into_iter()
        .rfind(|record| shared::frames(&subject.space, scale, &record.author))
        .ok_or("frame_missing")?;
    Ok((subject, decode(&frame.value)?))
}

pub fn ensure_creator(scale: &str) -> Result<(attitudes::SubjectRecord, Value), String> {
    let (subject, frame) = scale_frame(scale)?;
    if !may_edit(&frame, &creator()) {
        return Err("creator_only".into());
    }
    Ok((subject, frame))
}

pub fn may_edit(frame: &Value, caller: &str) -> bool {
    frame["creator"].as_str() == Some(caller)
}

pub fn direction_name(direction: api::Direction) -> &'static str {
    match direction {
        api::Direction::Value => "value",
        api::Direction::Factor => "factor",
        api::Direction::Cost => "cost",
    }
}

pub fn dimension_value(dim: &api::Dimension) -> Value {
    let direction = direction_name(dim.direction);
    json!({"name":dim.name,"description":dim.description,"low":dim.low,"high":dim.high,
        "direction":direction,"weight":dim.weight,"dropped":dim.dropped})
}

pub fn read_dimension(id: String, value: &Value) -> Result<api::Dimension, String> {
    let direction = match value["direction"].as_str() {
        Some("value") => api::Direction::Value,
        Some("factor") => api::Direction::Factor,
        Some("cost") => api::Direction::Cost,
        _ => return Err("invalid_dimension".into()),
    };
    Ok(api::Dimension {
        id,
        name: text(value, "name")?,
        description: text(value, "description")?,
        low: text(value, "low")?,
        high: text(value, "high")?,
        direction,
        weight: value["weight"]
            .as_u64()
            .and_then(|n| u32::try_from(n).ok())
            .ok_or("invalid_dimension")?,
        dropped: value["dropped"].as_bool().ok_or("invalid_dimension")?,
    })
}

pub fn dimensions(scale: &str, space: &str) -> Result<Vec<api::Dimension>, String> {
    let mut result = Vec::new();
    for record in current(space, DIM)? {
        let subject = ensure_kind(&record.subject, DIMENSION)?;
        if subject.refs.first().is_some_and(|id| id == scale)
            && shared::frames(space, scale, &record.author)
        {
            result.push(read_dimension(record.subject, &decode(&record.value)?)?);
        }
    }
    result.sort_by(|a, b| a.id.cmp(&b.id));
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn creator_guard_uses_exact_identity() {
        let frame = json!({"creator":"page"});
        assert!(may_edit(&frame, "page"));
        assert!(!may_edit(&frame, "local/other"));
    }
}
