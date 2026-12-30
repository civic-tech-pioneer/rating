//! C1 storage mapping for rating scales, owned by design/TECHNICAL.md sections 1–2.
use crate::c1::{api as attitudes, sharing};
use crate::{api, caller, shared};
use serde_json::{Value, json};

/// Names owned by this installed copy of rating (TECHNICAL 1, 6).
#[derive(Debug)]
pub struct Names {
    pub identity: String,
    scale: String,
    frame: String,
    dimension: String,
    dim: String,
    item: String,
    entry: String,
    include: String,
    cell: String,
    score: String,
    override_kind: String,
    todo: String,
    worklist: String,
    voice: String,
}

impl Names {
    pub fn owned_kinds(&self) -> Vec<String> {
        [
            &self.scale,
            &self.frame,
            &self.dimension,
            &self.dim,
            &self.item,
            &self.entry,
            &self.include,
            &self.cell,
            &self.score,
            &self.override_kind,
            &self.todo,
            &self.worklist,
        ]
        .iter()
        .map(|kind| (*kind).clone())
        .collect()
    }

    pub fn provenance_source(&self) -> &str {
        if self.identity.strip_prefix("local/") == Some("rating") {
            "rating"
        } else {
            &self.identity
        }
    }

    pub fn new(identity: &str) -> Self {
        Self {
            identity: identity.into(),
            scale: format!("{identity}#rating.scale"),
            frame: format!("{identity}#rating.frame"),
            dimension: format!("{identity}#rating.dimension"),
            dim: format!("{identity}#rating.dim"),
            item: format!("{identity}#rating.item"),
            entry: format!("{identity}#rating.entry"),
            include: format!("{identity}#rating.include"),
            cell: format!("{identity}#rating.cell"),
            score: format!("{identity}#rating.score"),
            override_kind: format!("{identity}#rating.override"),
            todo: format!("{identity}#rating.todo"),
            worklist: format!("{identity}#rating.worklist"),
            voice: format!("agent:{identity}"),
        }
    }
}

static NAMES: std::sync::OnceLock<Names> = std::sync::OnceLock::new();

pub fn install_identity(identity: &str) -> Result<(), String> {
    if identity
        .split_once('/')
        .is_none_or(|(publisher, slug)| publisher.is_empty() || slug.is_empty())
    {
        return Err("self_identity_unavailable".into());
    }
    let names = NAMES.get_or_init(|| Names::new(identity));
    if names.identity != identity {
        return Err("self_identity_changed".into());
    }
    Ok(())
}

fn names() -> &'static Names {
    #[cfg(test)]
    return NAMES.get_or_init(|| Names::new(concat!("local/", "rating")));
    #[cfg(not(test))]
    return NAMES
        .get()
        .expect("installed identity checked at the API boundary");
}

pub fn kind_scale() -> &'static str {
    &names().scale
}
pub fn kind_frame() -> &'static str {
    &names().frame
}
pub fn kind_dimension() -> &'static str {
    &names().dimension
}
pub fn kind_dim() -> &'static str {
    &names().dim
}
pub fn kind_item() -> &'static str {
    &names().item
}
pub fn kind_entry() -> &'static str {
    &names().entry
}
pub fn kind_include() -> &'static str {
    &names().include
}
pub fn kind_cell() -> &'static str {
    &names().cell
}
pub fn kind_score() -> &'static str {
    &names().score
}
pub fn kind_override() -> &'static str {
    &names().override_kind
}
pub fn kind_todo() -> &'static str {
    &names().todo
}
pub fn kind_worklist() -> &'static str {
    &names().worklist
}
pub fn voice() -> &'static str {
    &names().voice
}
pub fn identity() -> &'static str {
    &names().identity
}

pub fn provenance_source() -> &'static str {
    names().provenance_source()
}

pub async fn declare(external: &[String]) -> Result<(), String> {
    let (reads, writes) = declared_kinds(external);
    attitudes::declare(&reads, &writes).await
}

pub fn declared_kinds(external: &[String]) -> (Vec<String>, Vec<String>) {
    let mut reads = names().owned_kinds();
    reads.extend(external.iter().cloned());
    reads.sort();
    reads.dedup();
    let writes = names().owned_kinds();
    (reads, writes)
}

pub async fn subject(
    space: &str,
    kind: &str,
    title: &str,
    body: &str,
    refs: Vec<String>,
) -> Result<String, String> {
    attitudes::subject(space, kind, title, body, &refs).await
}

pub async fn get(id: &str) -> Result<attitudes::SubjectRecord, String> {
    attitudes::get(id).await?.ok_or_else(|| "not_found".into())
}

pub async fn ensure_kind(id: &str, kind: &str) -> Result<attitudes::SubjectRecord, String> {
    let found = get(id).await?;
    if found.kind != kind {
        return Err("wrong_kind".into());
    }
    Ok(found)
}

pub async fn current(space: &str, kind: &str) -> Result<Vec<attitudes::Attitude>, String> {
    attitudes::current(space, &[kind.into()], None).await
}

pub async fn current_for_subject(
    space: &str,
    kind: &str,
    subject: &str,
) -> Result<Vec<attitudes::Attitude>, String> {
    attitudes::current(space, &[kind.into()], Some(&[subject.into()])).await
}

pub type ShareChanges = Vec<sharing::ShareChange>;

async fn collect_changes<T>(
    call: impl AsyncFnOnce(&mut ShareChanges) -> Result<T, String>,
) -> Result<(T, ShareChanges), String> {
    let mut changes = Vec::new();
    let value = call(&mut changes).await?;
    Ok((value, changes))
}

/// Runs a creator call: in a shared space its records collect and go out in one
/// `sharing.share`, one confirmation, and only the page may call it there; elsewhere `call` runs
/// as before.
pub async fn in_share<T>(
    space: &str,
    call: impl AsyncFnOnce(&mut ShareChanges) -> Result<T, String>,
) -> Result<T, String> {
    let shared_space = shared::is_shared(space);
    if shared_space && caller::identity()? != "page" {
        return Err("shared_page_only".into());
    }
    let (value, changes) = collect_changes(call).await?;
    if shared_space && !changes.is_empty() {
        sharing::share(space, &changes).await?;
    }
    Ok(value)
}

pub async fn write(
    space: &str,
    id: &str,
    kind: &str,
    value: &Value,
    changes: Option<&mut ShareChanges>,
) -> Result<String, String> {
    let bytes = serde_json::to_vec(value).map_err(|_| "encode_error".to_string())?;
    if shared::is_shared(space) {
        let change = sharing::ShareChange::State(sharing::ShareStatement {
            subject: id.into(),
            kind: kind.into(),
            value: bytes,
            basis: "opinion".into(),
            source: provenance_source().into(),
        });
        return match changes {
            Some(changes) => {
                changes.push(change);
                Ok(format!("shared:{id}"))
            }
            None => Err("not_in_shared_space".into()),
        };
    }
    attitudes::state(
        space,
        id,
        kind,
        &bytes,
        "opinion",
        &attitudes::SourceProvenance {
            source: provenance_source().into(),
        },
        voice(),
    )
    .await
}

pub fn decode(value: &[u8]) -> Result<Value, String> {
    serde_json::from_slice(value).map_err(|_| "invalid_rating_value".into())
}

pub fn creator() -> Result<String, String> {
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

pub async fn scale_frame(scale: &str) -> Result<(attitudes::SubjectRecord, Value), String> {
    let subject = ensure_kind(scale, kind_scale()).await?;
    // In a shared space only the scale's maker frames it (TECHNICAL 6, Shared spaces).
    let frame = attitudes::current(
        &subject.space,
        &[kind_frame().into()],
        Some(&[scale.into()]),
    )
    .await?
    .into_iter()
    .rfind(|record| shared::frames(&subject.space, scale, &record.author))
    .ok_or("frame_missing")?;
    Ok((subject, decode(&frame.value)?))
}

pub async fn ensure_creator(scale: &str) -> Result<(attitudes::SubjectRecord, Value), String> {
    let (subject, frame) = scale_frame(scale).await?;
    if shared::is_shared(&subject.space) {
        // Only the scale's maker, from its own home's page (TECHNICAL 6, Shared spaces).
        if creator()? != "page" {
            return Err("shared_page_only".into());
        }
        if shared::maker(scale) != Some(shared::home_key(&subject.space).await?.as_str()) {
            return Err("creator_only".into());
        }
        return Ok((subject, frame));
    }
    if !may_edit(&frame, &creator()?) {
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

pub async fn dimensions(scale: &str, space: &str) -> Result<Vec<api::Dimension>, String> {
    let mut result = Vec::new();
    for record in current(space, kind_dim()).await? {
        let subject = ensure_kind(&record.subject, kind_dimension()).await?;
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
    fn s498_r1_f1_1_interleaved_creator_batches_stay_separate() {
        let change = |kind: &str| {
            sharing::ShareChange::State(sharing::ShareStatement {
                subject: "entry".into(),
                kind: kind.into(),
                value: Vec::new(),
                basis: "opinion".into(),
                source: provenance_source().into(),
            })
        };
        let ((), first) = crate::tests::ready(collect_changes(async |first| {
            first.push(change("first"));
            let ((), second) = collect_changes(async |second| {
                second.push(change("second"));
                Ok(())
            })
            .await?;
            assert_eq!(second.len(), 1);
            first.push(change("third"));
            Ok(())
        }))
        .unwrap();
        assert_eq!(first.len(), 2);
        assert!(matches!(&first[0], sharing::ShareChange::State(item) if item.kind == "first"));
        assert!(matches!(&first[1], sharing::ShareChange::State(item) if item.kind == "third"));
    }

    #[test]
    fn creator_guard_uses_exact_identity() {
        let frame = json!({"creator":"page"});
        assert!(may_edit(&frame, "page"));
        assert!(!may_edit(&frame, "local/other"));
    }
}

#[cfg(test)]
mod identity_tests {
    use super::{Names, install_identity};

    #[test]
    fn s649_ac1_published_kind_and_voice_names_use_exact_installed_identity() {
        let published = Names::new("publisher/rating");
        assert_eq!(published.scale, "publisher/rating#rating.scale");
        assert_eq!(published.score, "publisher/rating#rating.score");
        assert_eq!(published.voice, "agent:publisher/rating");
        assert_eq!(published.provenance_source(), "publisher/rating");
        assert!(
            published
                .owned_kinds()
                .iter()
                .all(|kind| kind.starts_with("publisher/rating#rating."))
        );
    }

    #[test]
    fn s649_ac2_local_names_remain_byte_identical() {
        let local = Names::new("local/rating");
        assert_eq!(local.scale, "local/rating#rating.scale");
        assert_eq!(local.worklist, "local/rating#rating.worklist");
        assert_eq!(local.voice, "agent:local/rating");
        assert_eq!(local.provenance_source(), "rating");
    }

    #[test]
    fn s649_ac2_install_identity_refuses_malformed_and_changed_names() {
        for bad in ["", "rating", "/rating", "local/"] {
            assert_eq!(
                install_identity(bad),
                Err("self_identity_unavailable".into()),
                "{bad}"
            );
        }
        assert_eq!(install_identity("local/rating"), Ok(()));
        assert_eq!(
            install_identity("publisher/rating"),
            Err("self_identity_changed".into())
        );
    }

    #[test]
    fn s649_ac3_a_local_declaration_cache_does_not_cover_a_publisher_install() {
        let local = Names::new("local/rating").owned_kinds();
        let published = Names::new("publisher/rating").owned_kinds();
        let (cached, payload) = ((local.clone(), local), (published.clone(), published));
        let declared = std::cell::Cell::new(0);
        let declare = async || {
            declared.set(declared.get() + 1);
            Ok(())
        };
        assert_eq!(
            crate::tests::ready(crate::declare_changed(Some(&cached), &payload, declare)),
            Ok(true)
        );
        assert_eq!(declared.get(), 1);
    }
}
