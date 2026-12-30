//! The rating mod API, owned by design/TECHNICAL.md sections 1–6.
#![expect(unsafe_code, reason = "wit-bindgen generates component ABI exports")]
wit_bindgen::generate!({ path: "../wit", world: "rating", generate_all });

#[expect(
    dead_code,
    reason = "the verbatim aggregate source includes oracle APIs not used by this mod"
)]
mod attitudes_agg;
mod c1;
mod demo;
mod math;
mod model;
mod shared;

use c1::{api as attitudes, sharing};
use exports::mods::attitudes::changes;
use exports::mods::rating::api;
use mods::rating::changes as rating_changes;
use serde_json::{Value, json};
use watane::host::{caller as host_caller, state};

mod caller {
    pub fn identity() -> Result<String, String> {
        checked(super::host_caller::identity())
    }

    pub fn self_identity() -> Result<String, String> {
        #[cfg(test)]
        let identity: Result<String, String> = Ok(concat!("local/", "rating").to_string());
        #[cfg(not(test))]
        let identity = checked(super::host_caller::self_identity());
        let identity = checked_self(identity)?;
        super::model::install_identity(&identity)?;
        Ok(identity)
    }

    pub fn checked_self<E>(result: Result<String, E>) -> Result<String, String> {
        checked(result).map_err(|_| "self_identity_unavailable".to_string())
    }

    pub fn checked<E>(result: Result<String, E>) -> Result<String, String> {
        result
            .map_err(|_| "caller_unavailable".to_string())
            .and_then(|id| {
                (!id.is_empty())
                    .then_some(id)
                    .ok_or_else(|| "caller_unavailable".into())
            })
    }
}

fn state_get(key: &str) -> Option<Vec<u8>> {
    state::get(key).ok().flatten()
}

fn state_put(key: &str, bytes: &[u8]) -> Result<(), String> {
    state::put(key, bytes).map_err(|_| "state_unavailable".to_string())?;
    state::commit().map_err(|_| "state_unavailable".to_string())
}

struct Mod;

async fn changed(scale: &str) {
    let _ = rating_changes::scores_changed(scale.to_owned()).await;
}

fn tracked_scales() -> Vec<String> {
    state_get("rating-known-scales")
        .and_then(|bytes| serde_json::from_slice(&bytes).ok())
        .unwrap_or_default()
}

/// A durable index avoids fetching every tracked scale's subject on each C1 event (TECHNICAL 6,
/// Event volume). A missing or malformed index invalidates the marker so the next event rebuilds it.
fn tracked_scale_spaces() -> Option<std::collections::BTreeMap<String, String>> {
    state_get("rating-known-scale-spaces").and_then(|bytes| serde_json::from_slice(&bytes).ok())
}

fn track_scale(id: &str, space: &str) -> Result<(), String> {
    let old = tracked_scale_spaces();
    let mut index = old.clone().unwrap_or_default();
    index.insert(id.into(), space.into());
    let bytes = serde_json::to_vec(&index).map_err(|_| "encode_error".to_string())?;
    state_put("rating-known-scale-spaces", &bytes)?;
    if old.is_none() {
        state_put("rating-change-marker", b"")?;
    }
    let mut ids = tracked_scales();
    if !ids.iter().any(|known| known == id) {
        ids.push(id.into());
    }
    let bytes = serde_json::to_vec(&ids).map_err(|_| "encode_error".to_string())?;
    state_put("rating-known-scales", &bytes)?;
    Ok(())
}

/// Runs a read, declaring rating's kinds first when C1 answers `not_declared` in a shared space: a
/// member who only joined has made no call that declares (S422; TECHNICAL 6, Shared spaces). The
/// declaration grants nothing; the person approves it on the attitudes page (attitudes D001).
async fn declared_on_need<T>(
    shared: bool,
    declare: impl AsyncFnOnce() -> Result<(), String>,
    read: impl AsyncFn() -> Result<T, String>,
) -> Result<T, String> {
    match read().await {
        Err(code) if shared && code == "not_declared" => {
            declare().await?;
            read().await
        }
        other => other,
    }
}

async fn external_kinds() -> Vec<String> {
    let mut kinds = Vec::new();
    for id in tracked_scales() {
        if let Ok((_, frame)) = model::scale_frame(&id).await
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

fn cached_declared_kinds() -> Option<(Vec<String>, Vec<String>)> {
    state_get("rating-declared-kinds").and_then(|bytes| serde_json::from_slice(&bytes).ok())
}

fn cached_external_kinds() -> Option<Vec<String>> {
    state_get("rating-declared-external-kinds")
        .and_then(|bytes| serde_json::from_slice(&bytes).ok())
}

fn save_external_kinds(kinds: &[String]) -> Result<(), String> {
    state_put(
        "rating-declared-external-kinds",
        &serde_json::to_vec(kinds).map_err(|_| "encode_error".to_string())?,
    )
}

fn save_declared_kinds(kinds: &(Vec<String>, Vec<String>)) -> Result<(), String> {
    state_put(
        "rating-declared-kinds",
        &serde_json::to_vec(kinds).map_err(|_| "encode_error".to_string())?,
    )
}

async fn force_declare(mut kinds: Vec<String>) -> Result<(), String> {
    kinds.sort();
    kinds.dedup();
    model::declare(&kinds).await?;
    save_declared_kinds(&model::declared_kinds(&kinds))?;
    save_external_kinds(&kinds)
}

async fn declare_if_changed(mut kinds: Vec<String>) -> Result<(), String> {
    kinds.sort();
    kinds.dedup();
    let payload = model::declared_kinds(&kinds);
    let cached = cached_declared_kinds();
    if declare_changed(cached.as_ref(), &payload, async || {
        model::declare(&kinds).await
    })
    .await?
    {
        save_declared_kinds(&payload)?;
        save_external_kinds(&kinds)?;
    }
    Ok(())
}

async fn declare_changed(
    cached: Option<&(Vec<String>, Vec<String>)>,
    kinds: &(Vec<String>, Vec<String>),
    declare: impl AsyncFnOnce() -> Result<(), String>,
) -> Result<bool, String> {
    if cached == Some(kinds) {
        return Ok(false);
    }
    declare().await?;
    Ok(true)
}

type EntryIndex = std::collections::BTreeMap<String, String>;

fn record_created_entry(index: &mut EntryIndex, subject: &str, entry: &str) {
    index.insert(subject.into(), entry.into());
}

fn entry_index_key(scale: &str) -> String {
    format!("rating-entry-index:{scale}")
}

fn save_entry_index(scale: &str, index: &EntryIndex) -> Result<(), String> {
    state_put(
        &entry_index_key(scale),
        &serde_json::to_vec(index).map_err(|_| "encode_error".to_string())?,
    )
}

async fn entry_index(scale: &str, space: &str) -> Result<EntryIndex, String> {
    if let Some(index) =
        state_get(&entry_index_key(scale)).and_then(|bytes| serde_json::from_slice(&bytes).ok())
    {
        return Ok(index);
    }
    // Older scales have no index. Build it from checked C1 records once, including removed
    // entries so a re-add keeps the entry ID and its ratings.
    let index = rebuild_entry_index(
        scale,
        space,
        model::current(space, model::kind_include()).await?,
        async |id| model::ensure_kind(id, model::kind_entry()).await,
    )
    .await?;
    save_entry_index(scale, &index)?;
    Ok(index)
}

async fn rebuild_entry_index(
    scale: &str,
    space: &str,
    inclusions: Vec<attitudes::Attitude>,
    read_entry: impl AsyncFn(&str) -> Result<attitudes::SubjectRecord, String>,
) -> Result<EntryIndex, String> {
    let mut found = std::collections::BTreeMap::<String, (String, bool)>::new();
    for inclusion in inclusions {
        if !shared::frames(space, scale, &inclusion.author) {
            continue;
        }
        let entry = read_entry(&inclusion.subject).await?;
        if entry.space != space {
            continue;
        }
        if let [owner, subject] = entry.refs.as_slice()
            && owner == scale
        {
            let included = model::decode(&inclusion.value)?["in"] == true;
            let slot = found
                .entry(subject.clone())
                .or_insert((entry.id.clone(), included));
            if included && !slot.1 {
                *slot = (entry.id, true);
            }
        }
    }
    Ok(found
        .into_iter()
        .map(|(subject, (id, _))| (subject, id))
        .collect())
}

/// A cache miss needs no C1 inclusion read. A hit is checked against C1 before it can suppress
/// a write; the cache never grants authority or supplies entry data to the caller.
async fn indexed_entry(
    index: &EntryIndex,
    scale: &str,
    space: &str,
    subject: &str,
    read_entry: impl AsyncFnOnce(&str) -> Result<attitudes::SubjectRecord, String>,
    read_inclusions: impl AsyncFnOnce(&str) -> Result<Vec<attitudes::Attitude>, String>,
) -> Result<Option<(String, bool)>, String> {
    let Some(id) = index.get(subject) else {
        return Ok(None);
    };
    let entry = read_entry(id).await?;
    if entry.kind != model::kind_entry()
        || entry.space != space
        || entry.refs.len() != 2
        || entry.refs[0] != scale
        || entry.refs[1] != subject
    {
        return Err("invalid_entry".into());
    }
    let included = read_inclusions(id).await?.into_iter().any(|inclusion| {
        model::decode(&inclusion.value).is_ok_and(|value| value["in"] == true)
            && shared::frames(space, scale, &inclusion.author)
    });
    Ok(Some((id.clone(), included)))
}

async fn add_lookup(
    index: &EntryIndex,
    scale: &str,
    space: &str,
    subject: &str,
    read_target: impl AsyncFnOnce(&str) -> Result<attitudes::SubjectRecord, String>,
    read_entry: impl AsyncFnOnce(&str) -> Result<attitudes::SubjectRecord, String>,
    read_inclusions: impl AsyncFnOnce(&str) -> Result<Vec<attitudes::Attitude>, String>,
) -> Result<(attitudes::SubjectRecord, Option<(String, bool)>), String> {
    let target = read_target(subject).await?;
    if target.space != space {
        return Err("wrong_space".into());
    }
    let known = indexed_entry(index, scale, space, subject, read_entry, read_inclusions).await?;
    Ok((target, known))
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

async fn role_item(
    space: &str,
    entry: &str,
    dimension: &str,
    name: &str,
) -> Result<Option<String>, String> {
    let mut latest: Option<(u64, String)> = None;
    for attitude in model::current(space, model::kind_todo()).await? {
        let subject = model::ensure_kind(&attitude.subject, model::kind_todo()).await?;
        if subject.refs == [entry, dimension]
            && model::decode(&attitude.value)?["role"] == name
            && latest.as_ref().is_none_or(|(seq, _)| attitude.seq > *seq)
        {
            latest = Some((attitude.seq, subject.id));
        }
    }
    Ok(latest.map(|(_, id)| id))
}

/// The space a scale lives in.
async fn scale_space(scale: &str) -> Result<String, String> {
    Ok(model::ensure_kind(scale, model::kind_scale()).await?.space)
}

/// Refuses a call that states in an agent voice, which a shared space never carries (TECHNICAL 6,
/// Shared spaces).
fn local_only(space: &str) -> Result<(), String> {
    if shared::is_shared(space) {
        return Err("not_in_shared_space".into());
    }
    Ok(())
}

/// Local checks use the same closed C1 failure type. A bad request or missing grant refuses a
/// turn; an operational failure before C1 starts is failed (TECHNICAL 6, Role turn).
fn local_role_failure(code: &str) -> attitudes::RoleFailureDetailed {
    match code {
        "not_in_shared_space"
        | "creator_only"
        | "shared_page_only"
        | "not_granted"
        | "not_declared"
        | "wrong_space"
        | "wrong_kind"
        | "not_found"
        | "scale_missing"
        | "entry_missing"
        | "dimension_missing"
        | "role_not_configured"
        | "invalid_role"
        | "role_item_missing" => attitudes::RoleFailureDetailed::Refused,
        _ => attitudes::RoleFailureDetailed::Failed,
    }
}

/// The ratings staged on this home in a shared space (TECHNICAL 6, Shared spaces).
fn staged_ratings(space: &str) -> Vec<shared::Staged> {
    state_get(&shared::staged_key(space))
        .map(|bytes| shared::decode(&bytes))
        .unwrap_or_default()
}

fn staged_ratings_checked(space: &str) -> Result<Vec<shared::Staged>, String> {
    state::get(&shared::staged_key(space))
        .map(|bytes| {
            bytes
                .map(|value| shared::decode(&value))
                .unwrap_or_default()
        })
        .map_err(|_| "state_unavailable".into())
}

/// A share has a long confirmation await. Remove only the snapshot sent to C1 after it returns;
/// ratings staged during that await stay on this home (TECHNICAL 6, Shared spaces).
async fn send_staged_then_keep_new<T>(
    sent: &[shared::Staged],
    send: impl AsyncFnOnce() -> Result<T, String>,
    load: impl FnOnce() -> Result<Vec<shared::Staged>, String>,
    save: impl FnOnce(Vec<shared::Staged>) -> Result<(), String>,
) -> Result<T, String> {
    let result = send().await?;
    let kept = load()?
        .into_iter()
        .filter(|item| !sent.contains(item))
        .collect();
    save(kept)?;
    Ok(result)
}

/// `rate` in a shared space: the rating stays in this home's host state until `share` (F-SHA-2).
async fn stage_rating(
    scale: &str,
    space: &str,
    entry: &str,
    dimension: &str,
    bytes: &[u8],
    basis: &str,
) -> Result<String, String> {
    if !model::dimensions(scale, space)
        .await?
        .iter()
        .any(|dim| dim.id == dimension && !dim.dropped)
    {
        return Err("dimension_missing".into());
    }
    let next = shared::Staged {
        scale: scale.into(),
        entry: entry.into(),
        dimension: dimension.into(),
        value: String::from_utf8_lossy(bytes).into_owned(),
        basis: basis.into(),
    };
    let list = shared::stage(staged_ratings_checked(space)?, next);
    state_put(&shared::staged_key(space), &shared::encode(&list))?;
    changed(scale).await;
    Ok(format!("staged:{entry}:{dimension}"))
}

/// This home's own cell subject for a staged rating, made when it has none yet: each member rates
/// on a cell of their own (TECHNICAL 6, Shared spaces).
async fn own_cell(
    space: &str,
    home: &str,
    rating: &shared::Staged,
    index: &mut CellIndex,
) -> Result<String, String> {
    let refs = (rating.entry.clone(), rating.dimension.clone());
    if let Some(id) = index
        .iter()
        .find(|(id, cell)| **cell == refs && shared::maker(id) == Some(home))
        .map(|(id, _)| id.clone())
    {
        return Ok(id);
    }
    let entry_title = model::get(&rating.entry)
        .await
        .map(|record| record.title)
        .unwrap_or_default();
    let dimension_title = model::get(&rating.dimension)
        .await
        .map(|record| record.title)
        .unwrap_or_default();
    let id = model::subject(
        space,
        model::kind_cell(),
        &format!("{entry_title} / {dimension_title}"),
        "",
        vec![rating.entry.clone(), rating.dimension.clone()],
    )
    .await?;
    index.insert(id.clone(), refs);
    Ok(id)
}

/// The `self` statements of one share: every staged rating on this home's own cell for it.
fn share_changes(
    staged: &[shared::Staged],
    mut cell: impl FnMut(&shared::Staged) -> Result<String, String>,
) -> Result<Vec<sharing::ShareChange>, String> {
    staged
        .iter()
        .map(|rating| {
            Ok(sharing::ShareChange::State(sharing::ShareStatement {
                subject: cell(rating)?,
                kind: model::kind_score().into(),
                value: rating.value.clone().into_bytes(),
                basis: rating.basis.clone(),
                source: "rating page".into(),
            }))
        })
        .collect()
}

/// A staged rating as the person's own pending row, shown on this home only.
fn staged_row(rating: &shared::Staged, home: &str) -> api::RatingHistory {
    api::RatingHistory {
        id: format!("staged:{}:{}", rating.entry, rating.dimension),
        author: home.into(),
        voice: "self".into(),
        basis: rating.basis.clone(),
        state: "pending".into(),
        value: parse_rating(rating.value.as_bytes()),
        source: "rating page".into(),
        seq: 0,
    }
}

/// Adds this home's staged ratings to their cells as pending rows: shown, never counted.
fn add_staged(
    rows: &mut [api::CellRow],
    entries: &[api::Entry],
    staged: &[shared::Staged],
    home: &str,
) {
    for rating in staged {
        let Some(entry) = entries.iter().find(|entry| entry.id == rating.entry) else {
            continue;
        };
        if let Some(row) = rows
            .iter_mut()
            .find(|row| row.subject == entry.subject && row.dimension == rating.dimension)
        {
            row.ratings.push(staged_row(rating, home));
        }
    }
}

/// `create` in a shared space: the item and its entry are new subjects of this home, so the
/// inclusion is written without reading them back, and goes out in one share.
async fn create_shared(
    scale: &str,
    space: &str,
    title: String,
    body: String,
    link: Option<String>,
) -> Result<String, String> {
    model::in_share(space, async |changes| {
        model::ensure_creator(scale).await?;
        if title.trim().is_empty() {
            return Err("title_required".into());
        }
        let mut text = body;
        if let Some(link) = link {
            text.push('\n');
            text.push_str(&link);
        }
        let (item, entry) = create_shared_pair(
            scale,
            &title,
            &text,
            async |kind, title, body, refs| model::subject(space, &kind, &title, &body, refs).await,
            async || entry_index(scale, space).await,
            |index| save_entry_index(scale, index),
        )
        .await?;
        model::write(
            space,
            &entry,
            model::kind_include(),
            &json!({"in":true}),
            Some(changes),
        )
        .await?;
        changed(scale).await;
        Ok(item)
    })
    .await
}

/// Create both subjects and persist the item-to-entry lookup as one required step.
async fn create_shared_pair(
    scale: &str,
    title: &str,
    body: &str,
    create: impl AsyncFn(String, String, String, Vec<String>) -> Result<String, String>,
    load: impl AsyncFn() -> Result<EntryIndex, String>,
    save: impl Fn(&EntryIndex) -> Result<(), String>,
) -> Result<(String, String), String> {
    let item = create(
        model::kind_item().into(),
        title.into(),
        body.into(),
        vec![scale.into()],
    )
    .await?;
    let entry = create(
        model::kind_entry().into(),
        title.into(),
        String::new(),
        vec![scale.into(), item.clone()],
    )
    .await?;
    let mut index = load().await?;
    record_created_entry(&mut index, &item, &entry);
    save(&index)?;
    Ok((item, entry))
}

/// Why `rate` refuses this caller, before it reads the cell: in a shared space only the page rates,
/// whatever `draft` says (an agent's draft there waits for attitudes Q2); elsewhere only rating's
/// own voice states (TECHNICAL 5, and 6, Shared spaces).
fn rate_refusal(shared: bool, identity: &str, draft: bool) -> Option<&'static str> {
    if shared && identity != "page" {
        return Some("shared_page_only");
    }
    if !draft && identity != model::identity() {
        return Some("caller_requires_draft");
    }
    None
}

/// Direct C2 statements belong to pages and authenticated mod callers, never MCP toolset agents.
fn direct_rate_refusal(shared: bool, identity: &str, voice: &str) -> Option<&'static str> {
    if shared {
        return Some("shared_page_only");
    }
    if identity.starts_with("agent:") {
        return Some("caller_requires_draft");
    }
    if voice != "self" && voice != "agent" {
        return Some("invalid_voice");
    }
    if identity == "page" && voice == "agent" {
        return Some("caller_requires_draft");
    }
    if identity != "page" && !valid_mod_identity(identity) {
        return Some("caller_unavailable");
    }
    None
}

fn valid_mod_identity(identity: &str) -> bool {
    identity.len() <= 256
        && identity.split_once('/').is_some_and(|(publisher, name)| {
            !name.contains('/')
                && [publisher, name].into_iter().all(|part| {
                    let mut chars = part.chars();
                    chars.next().is_some_and(|ch| ch.is_ascii_alphanumeric())
                        && chars
                            .all(|ch| ch.is_ascii_alphanumeric() || matches!(ch, '_' | '-' | '.'))
                })
        })
}

fn agent_judge(frame: &Value, identity: &str, dimension: &str) -> bool {
    frame["agent_judges"].as_array().is_some_and(|judges| {
        judges
            .iter()
            .any(|row| row["mod"] == identity && row["dimension"] == dimension)
    })
}

async fn frame_of(scale: &str) -> Result<(attitudes::SubjectRecord, Value, api::Frame), String> {
    let (subject, value) = model::scale_frame(scale).await?;
    let frame = model::read_frame(&value)?;
    Ok((subject, value, frame))
}

async fn write_dimension(
    scale: &str,
    space: &str,
    dimension: api::Dimension,
    changes: &mut model::ShareChanges,
) -> Result<String, String> {
    if dimension.name.trim().is_empty() || dimension.weight == 0 {
        return Err("invalid_dimension".into());
    }
    let id = if dimension.id.is_empty() {
        model::subject(
            space,
            model::kind_dimension(),
            &dimension.name,
            &dimension.description,
            vec![scale.into()],
        )
        .await?
    } else {
        let existing = model::ensure_kind(&dimension.id, model::kind_dimension()).await?;
        if existing.refs.first().is_none_or(|id| id != scale) {
            return Err("dimension_missing".into());
        }
        dimension.id.clone()
    };
    model::write(
        space,
        &id,
        model::kind_dim(),
        &model::dimension_value(&dimension),
        Some(changes),
    )
    .await?;
    Ok(id)
}

async fn entries(scale: &str, space: &str) -> Result<Vec<api::Entry>, String> {
    let mut found = Vec::new();
    for inclusion in model::current(space, model::kind_include()).await? {
        if model::decode(&inclusion.value)?["in"] != true {
            continue;
        }
        let entry = model::ensure_kind(&inclusion.subject, model::kind_entry()).await?;
        if entry.refs.first().is_none_or(|id| id != scale)
            || !shared::frames(space, scale, &inclusion.author)
        {
            continue;
        }
        let subject_id = entry.refs.get(1).ok_or("invalid_entry")?;
        let subject = model::get(subject_id)
            .await
            .unwrap_or_else(|_| attitudes::SubjectRecord {
                id: subject_id.clone(),
                space: entry.space.clone(),
                kind: "unavailable".into(),
                title: entry.title.clone(),
                body: String::new(),
                refs: Vec::new(),
                origin: entry.origin.clone(),
            });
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

async fn all_entries(
    space: &str,
) -> Result<std::collections::BTreeMap<String, Vec<api::Entry>>, String> {
    let mut by_scale = std::collections::BTreeMap::<String, Vec<api::Entry>>::new();
    for inclusion in model::current(space, model::kind_include()).await? {
        if model::decode(&inclusion.value)?["in"] != true {
            continue;
        }
        let entry = model::ensure_kind(&inclusion.subject, model::kind_entry()).await?;
        let [scale, subject_id] = entry.refs.as_slice() else {
            return Err("invalid_entry".into());
        };
        if !shared::frames(space, scale, &inclusion.author) {
            continue;
        }
        by_scale.entry(scale.clone()).or_default().push(api::Entry {
            id: entry.id,
            subject: subject_id.clone(),
            title: entry.title,
            body: String::new(),
            link: None,
            origin: entry.origin.capability,
        });
    }
    for entries in by_scale.values_mut() {
        entries.sort_by(|a, b| a.id.cmp(&b.id));
    }
    Ok(by_scale)
}

async fn all_dimensions(
    space: &str,
) -> Result<std::collections::BTreeMap<String, Vec<api::Dimension>>, String> {
    let mut by_scale = std::collections::BTreeMap::<String, Vec<api::Dimension>>::new();
    for record in model::current(space, model::kind_dim()).await? {
        let subject = model::ensure_kind(&record.subject, model::kind_dimension()).await?;
        let Some(scale) = subject.refs.first() else {
            return Err("invalid_dimension".into());
        };
        if !shared::frames(space, scale, &record.author) {
            continue;
        }
        by_scale
            .entry(scale.clone())
            .or_default()
            .push(model::read_dimension(
                record.subject,
                &model::decode(&record.value)?,
            )?);
    }
    for dimensions in by_scale.values_mut() {
        dimensions.sort_by(|a, b| a.id.cmp(&b.id));
    }
    Ok(by_scale)
}

async fn matching_entry(scale: &str, subject: &str, space: &str) -> Result<api::Entry, String> {
    entries(scale, space)
        .await?
        .into_iter()
        .find(|e| e.subject == subject)
        .ok_or("entry_missing".into())
}

/// Shared validation for legacy `rate` and direct `rate-as`; a shared rating stages before a
/// cell is needed, while a local rating passes the same prepared value to C1.
async fn rating_target(
    scale: &str,
    space: &str,
    subject: &str,
    dimension: &str,
    value: api::RatingValue,
    basis: &str,
) -> Result<(api::Entry, attitudes::SubjectRecord, Vec<u8>), String> {
    let entry = matching_entry(scale, subject, space).await?;
    let dim = model::ensure_kind(dimension, model::kind_dimension()).await?;
    if dim.refs.first().is_none_or(|id| id != scale) {
        return Err("dimension_missing".into());
    }
    if !matches!(basis, "opinion" | "assessment") {
        return Err("invalid_basis".into());
    }
    let bytes = match value {
        api::RatingValue::Milli(milli) if (1000..=9000).contains(&milli) => {
            milli.to_string().into_bytes()
        }
        api::RatingValue::Declined => b"declined".to_vec(),
        _ => return Err("invalid_rating".into()),
    };
    Ok((entry, dim, bytes))
}

async fn rating_cell(
    space: &str,
    entry: &api::Entry,
    dim: &attitudes::SubjectRecord,
) -> Result<String, String> {
    if let Some(id) = cell_subject(space, &entry.id, &dim.id).await? {
        return Ok(id);
    }
    let id = model::subject(
        space,
        model::kind_cell(),
        &format!("{} / {}", entry.title, dim.title),
        "",
        vec![entry.id.clone(), dim.id.clone()],
    )
    .await?;
    let mut index = cell_index(space);
    index.insert(id.clone(), (entry.id.clone(), dim.id.clone()));
    if let Ok(bytes) = serde_json::to_vec(&index) {
        state_put(&format!("rating-cell-index:{space}"), &bytes)?;
    }
    Ok(id)
}

async fn cell_subject(space: &str, entry: &str, dimension: &str) -> Result<Option<String>, String> {
    let indexed = cell_index(space);
    if let Some(id) = indexed.iter().find_map(|(id, refs)| {
        (refs == &(entry.to_string(), dimension.to_string())).then(|| id.clone())
    }) {
        return Ok(Some(id));
    }
    if !indexed.is_empty() {
        return Ok(None);
    }
    let mut records = model::current(space, model::kind_score()).await?;
    records.extend(attitudes::drafts(space).await?);
    let mut seen = std::collections::BTreeSet::new();
    let mut discovered = indexed;
    let mut found = None;
    for attitude in records
        .into_iter()
        .filter(|record| record.kind == model::kind_score())
    {
        if !seen.insert(attitude.subject.clone()) {
            continue;
        }
        let subject = model::get(&attitude.subject).await?;
        if subject.kind == model::kind_cell()
            && let [cell_entry, cell_dimension] = subject.refs.as_slice()
        {
            if cell_entry == entry && cell_dimension == dimension {
                found = Some(subject.id.clone());
            }
            discovered.insert(subject.id, (cell_entry.clone(), cell_dimension.clone()));
        }
    }
    if let Ok(bytes) = serde_json::to_vec(&discovered) {
        let _ = state_put(&format!("rating-cell-index:{space}"), &bytes);
    }
    Ok(found)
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
                    item.voice == format!("{}/{internal}/{profile}", model::voice())
                })
            })
        });
        let external_judge = item
            .voice
            .strip_prefix(&format!("{}/for:", model::voice()))
            .is_some_and(|identity| agent_judge(frame, identity, dimension));
        if !judge && !external_judge {
            return false;
        }
    }
    let agg_lens = attitudes_agg::Lens {
        voices: match lens.population {
            api::Population::People => attitudes_agg::Selection::People,
            api::Population::Agents => attitudes_agg::Selection::Agents,
            api::Population::Both => attitudes_agg::Selection::Both,
            api::Population::PeopleFirst => attitudes_agg::Selection::Both,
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
        subject_type: model::kind_cell().into(),
        kind: item.kind.clone(),
        value: item.value.clone(),
    };
    agg_lens.weight(&input).is_some()
}

type CellRecords = std::collections::BTreeMap<(String, String), Vec<attitudes::Attitude>>;
type VoiceRecords = std::collections::BTreeMap<(String, String), attitudes::Attitude>;

type CellIndex = std::collections::BTreeMap<String, (String, String)>;

fn attribution_batches(ids: &[String]) -> impl Iterator<Item = &[String]> {
    ids.chunks(1024)
}

fn attribution_requests(
    ids: &[String],
    allowed: &std::collections::BTreeSet<String>,
) -> Vec<Vec<String>> {
    let mut seen = std::collections::BTreeSet::new();
    let requested: Vec<String> = ids
        .iter()
        .filter(|id| allowed.contains(*id) && seen.insert((*id).clone()))
        .cloned()
        .collect();
    attribution_batches(&requested)
        .map(|batch| batch.to_vec())
        .collect()
}

fn subject_index(space: &str, category: &str) -> CellIndex {
    state_get(&format!("rating-{category}-index:{space}"))
        .and_then(|bytes| serde_json::from_slice(&bytes).ok())
        .unwrap_or_default()
}

fn cell_index(space: &str) -> CellIndex {
    subject_index(space, "cell")
}

fn save_subject_index(space: &str, category: &str, index: &CellIndex) {
    if let Ok(bytes) = serde_json::to_vec(index) {
        let _ = state_put(&format!("rating-{category}-index:{space}"), &bytes);
    }
}

fn remember_cell(space: &str, subject: &attitudes::SubjectRecord) {
    if subject.kind != model::kind_cell() {
        return;
    }
    let [entry, dimension] = subject.refs.as_slice() else {
        return;
    };
    let mut index = cell_index(space);
    index.insert(subject.id.clone(), (entry.clone(), dimension.clone()));
    save_subject_index(space, "cell", &index);
}

async fn resolve_cell(
    space: &str,
    id: &str,
    index: &mut CellIndex,
) -> Result<Option<(String, String)>, String> {
    if let Some(refs) = index.get(id) {
        return Ok(Some(refs.clone()));
    }
    let subject = model::get(id).await?;
    remember_cell(space, &subject);
    if (subject.kind == model::kind_cell() || subject.kind == model::kind_todo())
        && let [entry, dimension] = subject.refs.as_slice()
    {
        let refs = (entry.clone(), dimension.clone());
        index.insert(id.into(), refs.clone());
        if subject.kind == model::kind_todo() {
            let mut roles = subject_index(space, "role");
            roles.insert(id.into(), refs.clone());
            save_subject_index(space, "role", &roles);
        }
        return Ok(Some(refs));
    }
    Ok(None)
}

/// Whose work a `worklist` taker view lists, from the caller and the taker it names (TECHNICAL 4,
/// The toolset).
#[derive(Debug, PartialEq)]
enum Taker {
    /// The page, for the participant: taker `self`.
    Page,
    /// An outside caller drafting for the participant: a mod (`agent:<identity>`) or an MCP agent
    /// (its host identity `agent:<handle>`). Holds the source prefix of its own drafts.
    Caller(String),
}

fn taker_of(identity: &str, taker: &str) -> Result<Taker, String> {
    let own = if identity == "page" {
        taker == "self"
    } else if identity.starts_with("agent:") {
        taker == identity
    } else {
        taker.strip_prefix("agent:") == Some(identity)
    };
    match (own, identity) {
        (false, _) => Err("taker_mismatch".into()),
        (true, "page") => Ok(Taker::Page),
        (true, _) => Ok(Taker::Caller(caller_source(identity, ""))),
    }
}

/// The provenance source of an outside caller's draft: its identity first, so it cannot pose as
/// the page or another caller (TECHNICAL 5).
fn caller_source(identity: &str, source: &str) -> String {
    format!("caller:{identity}; {source}")
}

fn own_draft_cells(
    drafts: &[attitudes::Attitude],
    space: &str,
    subjects: &mut CellIndex,
    taker: &Taker,
    resolve: impl Fn(&str, &str, &mut CellIndex) -> Result<Option<(String, String)>, String>,
) -> std::collections::BTreeSet<(String, String)> {
    drafts
        .iter()
        .filter(|draft| draft.kind == model::kind_score())
        .filter(|draft| match taker {
            Taker::Page => draft.prov.source == "rating page",
            Taker::Caller(prefix) => draft.prov.source.starts_with(prefix.as_str()),
        })
        .filter_map(|draft| resolve(space, &draft.subject, subjects).ok().flatten())
        .collect()
}

/// Whether a current rating is the participant's own: its `self` voice, and in a shared space
/// authored by this home's key `home`.
fn own_rating(item: &attitudes::Attitude, home: Option<&str>) -> bool {
    item.voice == "self" && home.is_none_or(|key| item.author == key)
}

fn insert_latest(by_voice: &mut VoiceRecords, attitude: attitudes::Attitude) {
    let author_voice = (attitude.author.clone(), attitude.voice.clone());
    if by_voice
        .get(&author_voice)
        .is_none_or(|old| attitude.seq > old.seq)
    {
        by_voice.insert(author_voice, attitude);
    }
}

async fn all_cell_records_indexed(space: &str) -> Result<(CellRecords, CellIndex), String> {
    let mut subjects = cell_index(space);
    subjects.extend(subject_index(space, "role"));
    let records = model::current(space, model::kind_score()).await?;
    for record in &records {
        resolve_cell(space, &record.subject, &mut subjects).await?;
    }
    Ok((
        group_cells(records, |id| Ok(subjects.get(id).cloned()))?,
        cell_index(space),
    ))
}

async fn all_cell_records(space: &str) -> Result<CellRecords, String> {
    Ok(all_cell_records_indexed(space).await?.0)
}

/// Ratings by cell, keyed by the cell subject's refs (entry, dimension), newest per author and
/// voice: in a shared space each member rates on a cell subject of their own (TECHNICAL 6, Shared
/// spaces).
fn group_cells(
    records: Vec<attitudes::Attitude>,
    mut resolve: impl FnMut(&str) -> Result<Option<(String, String)>, String>,
) -> Result<CellRecords, String> {
    let mut cells = std::collections::BTreeMap::<(String, String), VoiceRecords>::new();
    for attitude in records {
        if let Some((entry, dimension)) = resolve(&attitude.subject)? {
            let by_voice = cells.entry((entry, dimension)).or_default();
            insert_latest(by_voice, attitude);
        }
    }
    Ok(cells
        .into_iter()
        .map(|(key, records)| (key, records.into_values().collect()))
        .collect())
}

fn cell_records<'a>(
    records: &'a CellRecords,
    entry: &str,
    dimension: &str,
) -> &'a [attitudes::Attitude] {
    records
        .get(&(entry.to_string(), dimension.to_string()))
        .map_or(&[], Vec::as_slice)
}

fn cells_from_records(
    entries: &[api::Entry],
    dimensions: &[api::Dimension],
    frame: &Value,
    scale: &str,
    all_records: &CellRecords,
    lens: api::Lens,
) -> Vec<api::CellRow> {
    let mut rows = Vec::new();
    for entry in entries {
        let entry_id = &entry.id;
        for dimension in dimensions.iter().filter(|dim| !dim.dropped) {
            let records = cell_records(all_records, entry_id, &dimension.id);
            let eligible: Vec<&attitudes::Attitude> = records
                .iter()
                .filter(|item| accepted(item, lens, frame, scale, &dimension.id))
                .collect();
            let people_present = eligible
                .iter()
                .any(|item| item.voice == "self" && parse_rating(&item.value).is_some());
            let selected: Vec<&attitudes::Attitude> = eligible
                .iter()
                .copied()
                .filter(|item| {
                    lens.population != api::Population::PeopleFirst
                        || (item.voice == "self") == people_present
                })
                .collect();
            let values: Vec<u32> = selected
                .iter()
                .filter_map(|item| parse_rating(&item.value))
                .collect();
            let stat = math::cell(&values);
            let decided_by = if stat.count == 0 {
                None
            } else if lens.population == api::Population::PeopleFirst {
                Some(if people_present {
                    api::Population::People
                } else {
                    api::Population::Agents
                })
            } else {
                let has_person = selected
                    .iter()
                    .any(|item| item.voice == "self" && parse_rating(&item.value).is_some());
                let has_agent = selected
                    .iter()
                    .any(|item| item.voice != "self" && parse_rating(&item.value).is_some());
                Some(match (has_person, has_agent) {
                    (true, true) => api::Population::Both,
                    (true, false) => api::Population::People,
                    _ => api::Population::Agents,
                })
            };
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
                            frame,
                            scale,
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
                            frame,
                            scale,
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
                ratings: if lens.population == api::Population::PeopleFirst {
                    eligible.into_iter().map(rating_history).collect()
                } else {
                    selected.into_iter().map(rating_history).collect()
                },
                lens,
                decided_by,
            });
        }
    }
    rows
}

fn cell_work(rows: Vec<api::CellRow>, lens: api::Lens) -> Vec<api::WorkItem> {
    let mut work = Vec::new();
    for row in rows {
        if row.count < 2 {
            work.push(api::WorkItem {
                subject: row.subject.clone(),
                dimension: row.dimension.clone(),
                need: "rate".into(),
                reason: "Fewer than two ratings".into(),
                priority: 1000 / (1 + row.count),
                lens,
                decided_by: row.decided_by,
            });
        }
        if row.split {
            work.push(api::WorkItem {
                subject: row.subject.clone(),
                dimension: row.dimension.clone(),
                need: "split".into(),
                reason: format!("Spread {:.2}", row.spread),
                priority: 700,
                lens,
                decided_by: row.decided_by,
            });
        }
        if row.divergence {
            work.push(api::WorkItem {
                subject: row.subject,
                dimension: row.dimension,
                need: "divergence".into(),
                reason: "People and agents differ by at least 2".into(),
                priority: 600,
                lens,
                decided_by: row.decided_by,
            });
        }
    }
    work.sort_by(|a, b| {
        b.priority
            .cmp(&a.priority)
            .then(a.subject.cmp(&b.subject))
            .then(a.dimension.cmp(&b.dimension))
    });
    work
}

fn compare_score_rows(
    a: &api::ScoreRow,
    b: &api::ScoreRow,
    counts: &std::collections::BTreeMap<String, u32>,
    hidden_agent_scores: &std::collections::BTreeMap<String, Option<f64>>,
) -> std::cmp::Ordering {
    let effective = |row: &api::ScoreRow| {
        row.override_value
            .map(|n| f64::from(n) / 1000.0)
            .or(row.score)
    };
    match (effective(a), effective(b)) {
        (Some(left), Some(right)) => right
            .total_cmp(&left)
            .then(counts.get(&b.subject).cmp(&counts.get(&a.subject)))
            .then(a.subject.cmp(&b.subject)),
        (Some(_), None) => std::cmp::Ordering::Less,
        (None, Some(_)) => std::cmp::Ordering::Greater,
        (None, None) => {
            let left = hidden_agent_scores
                .get(&a.subject)
                .copied()
                .flatten()
                .unwrap_or(-1.0);
            let right = hidden_agent_scores
                .get(&b.subject)
                .copied()
                .flatten()
                .unwrap_or(-1.0);
            right.total_cmp(&left).then(a.subject.cmp(&b.subject))
        }
    }
}

/// The blind ask of one role item: this entry and dimension only (TECHNICAL 6).
fn role_ask(
    scale_title: &str,
    entry_title: &str,
    entry_body: &str,
    dim: &api::Dimension,
) -> (String, String) {
    let title = format!("Rate {} on {}", entry_title, dim.name);
    let body = format!(
        "Scale: {}\nEntry: {}\n{}\nDimension: {}\n{}\n1 means {}\n9 means {}\nDirection: {}\nRate this entry only. Answer 1 to 9, or decline. The role protocol requires a JSON array of UTF-8 bytes: 7 is [55], decline is [100,101,99,108,105,110,101,100]. No other text.",
        scale_title,
        entry_title,
        entry_body,
        dim.name,
        dim.description,
        dim.low,
        dim.high,
        model::direction_name(dim.direction)
    );
    (title, body)
}

async fn ensure_role_item(
    scale: String,
    name: String,
    subject: String,
    dimension: String,
) -> Result<(String, String, String), String> {
    model::ensure_creator(&scale).await?;
    let view = <Mod as api::Guest>::get(scale.clone()).await?;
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
    let (_, frame) = model::scale_frame(&scale).await?;
    if !frame["roles"].as_array().is_some_and(|roles| {
        roles
            .iter()
            .any(|item| item["name"] == name && item["dimension"] == dimension)
    }) {
        return Err("role_not_configured".into());
    }
    let internal = role_name(&scale, &name)?;
    let (title, body) = role_ask(&view.frame.title, &entry.title, &entry.body, dim);
    let existing = role_item(&view.space, &entry.id, &dimension, &internal).await?;
    let reusable = match existing {
        Some(id)
            if model::get(&id)
                .await
                .is_ok_and(|record| record.title == title && record.body == body) =>
        {
            Some(id)
        }
        _ => None,
    };
    let item = match reusable {
        Some(id) => id,
        None => {
            let id = model::subject(
                &view.space,
                model::kind_todo(),
                &title,
                &body,
                vec![entry.id.clone(), dimension.clone()],
            )
            .await?;
            model::write(
                &view.space,
                &id,
                model::kind_todo(),
                &json!({"role":internal}),
                None,
            )
            .await?;
            id
        }
    };
    let mut role_index = subject_index(&view.space, "role");
    role_index.insert(item.clone(), (entry.id.clone(), dimension));
    save_subject_index(&view.space, "role", &role_index);
    Ok((view.space, internal, item))
}

/// The score rows of one scale from its ratings by cell and its creator's overrides: pure, so
/// every home that reads the same records computes the same rows (A7; TECHNICAL 3).
fn score_rows(
    view: &api::ScaleView,
    frame: &Value,
    all_records: &CellRecords,
    overrides: &std::collections::BTreeMap<String, u32>,
    lens: api::Lens,
) -> Vec<api::ScoreRow> {
    let scale = &view.id;
    let cells = cells_from_records(
        &view.entries,
        &view.dimensions,
        frame,
        scale,
        all_records,
        lens,
    );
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
                .map(|row| {
                    row.ratings
                        .iter()
                        .filter(|r| {
                            lens.population != api::Population::PeopleFirst
                                || row.decided_by
                                    == Some(if r.voice == "self" {
                                        api::Population::People
                                    } else {
                                        api::Population::Agents
                                    })
                        })
                        .filter_map(|r| r.value)
                        .collect()
                })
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
                    api::Direction::Cost if cost_weight > 0.0 => Some(weight * value / cost_weight),
                    _ => None,
                });
                api::DimensionPart {
                    dimension: dim.id.clone(),
                    count: cell.map_or(0, |row| row.count),
                    mean,
                    spread: cell.map_or(0.0, |row| row.spread),
                    part,
                    decided_by: cell.and_then(|row| row.decided_by),
                }
            })
            .collect();
        let override_value = overrides.get(&entry.id).copied();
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
            lens,
        });
    }
    let hidden_agent_scores = if lens.population == api::Population::People {
        let agent_cells = cells_from_records(
            &view.entries,
            &view.dimensions,
            frame,
            scale,
            all_records,
            api::Lens {
                population: api::Population::Agents,
                basis: lens.basis,
            },
        );
        view.entries
            .iter()
            .map(|entry| {
                let dims = view
                    .dimensions
                    .iter()
                    .filter(|dim| !dim.dropped)
                    .map(|dim| math::DimensionScore {
                        id: dim.id.clone(),
                        direction: match dim.direction {
                            api::Direction::Value => math::Direction::Value,
                            api::Direction::Factor => math::Direction::Factor,
                            api::Direction::Cost => math::Direction::Cost,
                        },
                        weight: dim.weight,
                        ratings: agent_cells
                            .iter()
                            .find(|row| row.subject == entry.subject && row.dimension == dim.id)
                            .map(|row| {
                                row.ratings
                                    .iter()
                                    .filter_map(|rating| rating.value)
                                    .collect()
                            })
                            .unwrap_or_default(),
                    })
                    .collect::<Vec<_>>();
                (entry.subject.clone(), math::score(&dims).score)
            })
            .collect::<std::collections::BTreeMap<_, _>>()
    } else {
        std::collections::BTreeMap::new()
    };
    let counts = cells.iter().fold(
        std::collections::BTreeMap::<String, u32>::new(),
        |mut acc, cell| {
            *acc.entry(cell.subject.clone()).or_default() += cell.count;
            acc
        },
    );
    rows.sort_by(|a, b| compare_score_rows(a, b, &counts, &hidden_agent_scores));
    for (index, row) in rows.iter_mut().enumerate() {
        if row.score.is_some() || row.override_value.is_some() {
            row.place = Some((index + 1) as u32);
        }
    }
    rows
}

/// The scale rows of a space (`scales`), read as C1 allows.
async fn scale_rows(space: &str, archived: bool) -> Result<Vec<api::ScaleRow>, String> {
    let mut rows = Vec::new();
    let all_records = all_cell_records(space).await?;
    let by_scale = all_entries(space).await?;
    let by_dimension = all_dimensions(space).await?;
    for item in model::current(space, model::kind_frame()).await? {
        if !shared::frames(space, &item.subject, &item.author) {
            continue;
        }
        let value = model::decode(&item.value)?;
        let frame = model::read_frame(&value)?;
        if frame.archived != archived {
            continue;
        }
        let entries = by_scale.get(&item.subject).map_or(&[][..], Vec::as_slice);
        let dimensions = by_dimension
            .get(&item.subject)
            .map_or(&[][..], Vec::as_slice);
        let cells = cells_from_records(
            entries,
            dimensions,
            &value,
            &item.subject,
            &all_records,
            api::Lens {
                population: api::Population::Both,
                basis: api::BasisFilter::Both,
            },
        );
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

/// Page-only list: read each C1 collection once, then derive own progress and aggregates for
/// every scale from that snapshot. A worklist per row repeats those reads and stalls open views.
async fn page_scale_rows(
    space: &str,
    archived: bool,
    opened: &[String],
) -> Result<Vec<api::PageScaleRow>, String> {
    let all_records = all_cell_records(space).await?;
    let by_scale = all_entries(space).await?;
    let by_dimension = all_dimensions(space).await?;
    let drafts = attitudes::drafts(space).await?;
    let mut subjects = cell_index(space);
    for draft in &drafts {
        if draft.kind == model::kind_score() {
            resolve_cell(space, &draft.subject, &mut subjects).await?;
        }
    }
    let mut own_cells = own_draft_cells(
        &drafts,
        space,
        &mut subjects,
        &Taker::Page,
        |_, id, subjects| Ok(subjects.get(id).cloned()),
    );
    if shared::is_shared(space) {
        own_cells.extend(
            staged_ratings(space)
                .into_iter()
                .map(|rating| (rating.entry, rating.dimension)),
        );
    }
    let home = if shared::is_shared(space) {
        Some(shared::home_key(space).await?)
    } else {
        None
    };
    let mut rows = Vec::new();
    for item in model::current(space, model::kind_frame()).await? {
        if !shared::frames(space, &item.subject, &item.author) {
            continue;
        }
        let value = model::decode(&item.value)?;
        let frame = model::read_frame(&value)?;
        if frame.archived != archived {
            continue;
        }
        let entries = by_scale.get(&item.subject).map_or(&[][..], Vec::as_slice);
        let dimensions = by_dimension
            .get(&item.subject)
            .map_or(&[][..], Vec::as_slice);
        let own_rated = entries
            .iter()
            .filter(|entry| {
                dimensions.iter().filter(|dim| !dim.dropped).all(|dim| {
                    cell_records(&all_records, &entry.id, &dim.id)
                        .iter()
                        .any(|rating| own_rating(rating, home.as_deref()))
                        || own_cells.contains(&(entry.id.clone(), dim.id.clone()))
                })
            })
            .count() as u32;
        let cells = cells_from_records(
            entries,
            dimensions,
            &value,
            &item.subject,
            &all_records,
            api::Lens {
                population: api::Population::Both,
                basis: api::BasisFilter::Both,
            },
        );
        let row = api::ScaleRow {
            id: item.subject,
            frame,
            entries: entries.len() as u32,
            ratings: cells.iter().map(|cell| cell.count).sum(),
            splits: cells.iter().filter(|cell| cell.split).count() as u32,
        };
        rows.push(page_row(row, own_rated, opened));
    }
    rows.sort_by(|a, b| a.id.cmp(&b.id));
    Ok(rows)
}

fn page_row(row: api::ScaleRow, own_rated: u32, opened: &[String]) -> api::PageScaleRow {
    let revealed = row.entries > 0 && own_rated == row.entries || opened.contains(&row.id);
    api::PageScaleRow {
        id: row.id,
        frame: row.frame,
        entries: row.entries,
        own_rated,
        ratings: revealed.then_some(row.ratings),
        splits: revealed.then_some(row.splits),
    }
}

/// Pass C1's C5-derived role failure through C2 before any successful-turn score signal
/// (TECHNICAL 6, Role turn). The injected future pins that edge without a live C5 cap probe.
async fn finish_role_turn(
    turn: impl std::future::Future<Output = Result<String, attitudes::RoleFailureDetailed>>,
    on_success: impl AsyncFnOnce(),
) -> Result<String, attitudes::RoleFailureDetailed> {
    let id = turn.await?;
    on_success().await;
    Ok(id)
}

#[cfg(test)]
thread_local! {
    static ROLE_TURN_C5_REFUSAL: std::cell::Cell<bool> = const { std::cell::Cell::new(false) };
}

async fn role_turn_context(
    scale: String,
    name: String,
    subject: String,
    dimension: String,
) -> Result<(String, String, String), attitudes::RoleFailureDetailed> {
    #[cfg(test)]
    if ROLE_TURN_C5_REFUSAL.with(std::cell::Cell::get) {
        return Ok(("test-space".into(), "test-role".into(), "test-item".into()));
    }
    let space = scale_space(&scale)
        .await
        .map_err(|code| local_role_failure(&code))?;
    local_only(&space).map_err(|_| attitudes::RoleFailureDetailed::Refused)?;
    ensure_role_item(scale, name, subject, dimension)
        .await
        .map_err(|code| local_role_failure(&code))
}

async fn c1_role_turn_detailed(
    space: &str,
    internal: &str,
    item: &str,
) -> Result<String, attitudes::RoleFailureDetailed> {
    #[cfg(test)]
    if ROLE_TURN_C5_REFUSAL.with(std::cell::Cell::get) {
        return Err(attitudes::RoleFailureDetailed::SessionLimit);
    }
    attitudes::role_turn_detailed(space, internal, item, 3_600_000).await
}

// Every export checks the installed name before helpers use model::names();
// tests/check_identity_literals.py keeps this ordering explicit as C2 grows.
impl api::Guest for Mod {
    async fn own_identity() -> Result<String, String> {
        caller::self_identity()
    }
    async fn scales(space: String, archived: bool) -> Result<Vec<api::ScaleRow>, String> {
        caller::self_identity()?;
        declared_on_need(
            shared::is_shared(&space),
            async || force_declare(external_kinds().await).await,
            async || scale_rows(&space, archived).await,
        )
        .await
    }
    async fn page_scales(
        space: String,
        archived: bool,
        opened: Vec<String>,
    ) -> Result<Vec<api::PageScaleRow>, String> {
        caller::self_identity()?;
        if caller::identity()? != "page" {
            return Err("page_only".into());
        }
        declared_on_need(
            shared::is_shared(&space),
            async || force_declare(external_kinds().await).await,
            async || page_scale_rows(&space, archived, &opened).await,
        )
        .await
    }
    async fn open_scale(
        space: String,
        mut frame: api::Frame,
        dimensions: Vec<api::Dimension>,
    ) -> Result<String, String> {
        caller::self_identity()?;
        let sharing_space = space.clone();
        model::in_share(&sharing_space, async move |changes| {
            let handoff = frame.preset.as_deref() == Some(demo::HANDOFF_PRESET);
            if handoff {
                frame.preset = Some("eisenhower".into());
            }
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
            declare_if_changed(match cached_external_kinds() {
                Some(kinds) => kinds,
                None => external_kinds().await,
            })
            .await?;
            let creator = if shared::is_shared(&space) {
                shared::home_key(&space).await?
            } else {
                model::creator()?
            };
            let id = model::subject(
                &space,
                model::kind_scale(),
                &frame.title,
                &frame.purpose,
                Vec::new(),
            )
            .await?;
            let mut stored_frame = model::frame_value(&frame, &creator);
            if handoff {
                stored_frame["demo"] = json!(true);
            }
            model::write(
                &space,
                &id,
                model::kind_frame(),
                &stored_frame,
                Some(changes),
            )
            .await?;
            track_scale(&id, &space)?;
            save_entry_index(&id, &EntryIndex::new())?;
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
                    write_dimension(&id, &space, dim, changes).await?;
                }
            }
            for dimension in dimensions {
                write_dimension(&id, &space, dimension, changes).await?;
            }
            changed(&id).await;
            Ok(id)
        })
        .await
    }
    async fn get(scale: String) -> Result<api::ScaleView, String> {
        caller::self_identity()?;
        // A shared scale's id carries its maker's key; C1 resolves it from the maker's batch.
        let (subject, value, frame) = declared_on_need(
            shared::maker(&scale).is_some(),
            async || force_declare(external_kinds().await).await,
            async || frame_of(&scale).await,
        )
        .await?;
        Ok(api::ScaleView {
            id: scale.clone(),
            space: subject.space.clone(),
            creator: match shared::maker(&scale).filter(|_| shared::is_shared(&subject.space)) {
                Some(key) => key.to_string(),
                None => model::text(&value, "creator")?,
            },
            frame,
            dimensions: model::dimensions(&scale, &subject.space).await?,
            entries: entries(&scale, &subject.space).await?,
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
    async fn set_frame(scale: String, frame: api::Frame) -> Result<(), String> {
        caller::self_identity()?;
        let space = scale_space(&scale).await?;
        model::in_share(&space, async move |changes| {
            let (subject, value) = model::ensure_creator(&scale).await?;
            let mut next = model::frame_value(&frame, &model::text(&value, "creator")?);
            next["roles"] = value["roles"].clone();
            next["agent_judges"] = value["agent_judges"].clone();
            next["external_kinds"] = value["external_kinds"].clone();
            if value["demo"] == true {
                next["demo"] = json!(true);
            }
            model::write(
                &subject.space,
                &scale,
                model::kind_frame(),
                &next,
                Some(changes),
            )
            .await?;
            changed(&scale).await;
            Ok(())
        })
        .await
    }
    async fn archive(scale: String, on: bool) -> Result<(), String> {
        caller::self_identity()?;
        let space = scale_space(&scale).await?;
        model::in_share(&space, async move |changes| {
            let (subject, mut frame) = model::ensure_creator(&scale).await?;
            if frame["archived"] == on {
                return Ok(());
            }
            frame["archived"] = json!(on);
            model::write(
                &subject.space,
                &scale,
                model::kind_frame(),
                &frame,
                Some(changes),
            )
            .await?;
            changed(&scale).await;
            Ok(())
        })
        .await
    }
    async fn set_dim(scale: String, dimension: api::Dimension) -> Result<String, String> {
        caller::self_identity()?;
        let space = scale_space(&scale).await?;
        model::in_share(&space, async move |changes| {
            let (subject, _) = model::ensure_creator(&scale).await?;
            let id = write_dimension(&scale, &subject.space, dimension, changes).await?;
            changed(&scale).await;
            Ok(id)
        })
        .await
    }
    async fn add(scale: String, subjects: Vec<String>) -> Result<(), String> {
        caller::self_identity()?;
        let space = scale_space(&scale).await?;
        model::in_share(&space, async move |changes| {
            let (scale_record, frame, _) = frame_of(&scale).await?;
            if shared::is_shared(&scale_record.space) {
                // Entries in a shared space are the creator's (TECHNICAL 6, Shared spaces).
                model::ensure_creator(&scale).await?;
            } else if frame["creator"] != model::creator()? && frame["open_entries"] != true {
                return Err("creator_only".into());
            }
            let mut index = entry_index(&scale, &scale_record.space).await?;
            let mut added = std::collections::BTreeSet::new();
            let mut inclusions = Vec::new();
            let mut new_entries = false;
            for subject in subjects {
                if !added.insert(subject.clone()) {
                    continue;
                }
                let (target, known) = add_lookup(
                    &index,
                    &scale,
                    &scale_record.space,
                    &subject,
                    async |id| model::get(id).await,
                    async |id| model::get(id).await,
                    async |id| {
                        model::current_for_subject(&scale_record.space, model::kind_include(), id)
                            .await
                    },
                )
                .await?;
                let entry = if let Some((id, included)) = known {
                    if included {
                        continue;
                    }
                    id
                } else {
                    let id = model::subject(
                        &scale_record.space,
                        model::kind_entry(),
                        &target.title,
                        "",
                        vec![scale.clone(), subject.clone()],
                    )
                    .await?;
                    index.insert(subject, id.clone());
                    new_entries = true;
                    id
                };
                inclusions.push(entry);
            }
            // Save the batch lookup before C1 includes any new entry. A failed inclusion can
            // retry through the same ID; one host state commit covers the whole batch.
            if new_entries {
                save_entry_index(&scale, &index)?;
            }
            for entry in inclusions {
                model::write(
                    &scale_record.space,
                    &entry,
                    model::kind_include(),
                    &json!({"in":true}),
                    Some(changes),
                )
                .await?;
            }
            changed(&scale).await;
            Ok(())
        })
        .await
    }
    async fn allow_kind(scale: String, kind: String) -> Result<(), String> {
        caller::self_identity()?;
        local_only(&scale_space(&scale).await?)?;
        let (record, mut frame) = model::ensure_creator(&scale).await?;
        if kind.is_empty() || kind.len() > 256 || !kind.contains('#') {
            return Err("invalid_kind".into());
        }
        let mut kinds = match cached_external_kinds() {
            Some(kinds) => kinds,
            None => external_kinds().await,
        };
        if !kinds.contains(&kind) {
            kinds.push(kind.clone());
        }
        declare_if_changed(kinds).await?;
        let mut current = frame["external_kinds"]
            .as_array()
            .cloned()
            .unwrap_or_default();
        if !current.iter().any(|entry| entry == &kind) {
            current.push(json!(kind));
        }
        frame["external_kinds"] = json!(current);
        model::write(&record.space, &scale, model::kind_frame(), &frame, None).await?;
        Ok(())
    }
    async fn create(
        scale: String,
        title: String,
        body: String,
        link: Option<String>,
    ) -> Result<String, String> {
        caller::self_identity()?;
        let (record, frame, _) = frame_of(&scale).await?;
        if shared::is_shared(&record.space) {
            return create_shared(&scale, &record.space, title, body, link).await;
        }
        if frame["creator"] != model::creator()? && frame["open_entries"] != true {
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
            model::kind_item(),
            &title,
            &text,
            vec![scale.clone()],
        )
        .await?;
        Self::add(scale, vec![id.clone()]).await?;
        Ok(id)
    }
    async fn remove(scale: String, subjects: Vec<String>) -> Result<(), String> {
        caller::self_identity()?;
        let space = scale_space(&scale).await?;
        model::in_share(&space, async move |changes| {
            let (record, _) = model::ensure_creator(&scale).await?;
            for subject in subjects {
                let entry = matching_entry(&scale, &subject, &record.space).await?;
                model::write(
                    &record.space,
                    &entry.id,
                    model::kind_include(),
                    &json!({"in":false}),
                    Some(changes),
                )
                .await?;
            }
            changed(&scale).await;
            Ok(())
        })
        .await
    }
    async fn rate(
        scale: String,
        subject: String,
        dimension: String,
        value: api::RatingValue,
        basis: String,
        draft: bool,
        source: Option<String>,
    ) -> Result<String, String> {
        caller::self_identity()?;
        // The caller's refusal comes first, also for a scale it cannot read (S401-3).
        let frame = frame_of(&scale).await;
        let shared = frame
            .as_ref()
            .is_ok_and(|(record, _, _)| shared::is_shared(&record.space));
        if let Some(code) = rate_refusal(shared, &caller::identity()?, draft) {
            return Err(code.into());
        }
        let (record, _, _) = frame?;
        let (entry, dim, bytes) =
            rating_target(&scale, &record.space, &subject, &dimension, value, &basis).await?;
        if shared::is_shared(&record.space) {
            return stage_rating(&scale, &record.space, &entry.id, &dimension, &bytes, &basis)
                .await;
        }
        let cell = rating_cell(&record.space, &entry, &dim).await?;
        let caller_identity = caller::identity()?;
        let source = source.unwrap_or_else(|| model::provenance_source().into());
        let provenance = attitudes::SourceProvenance {
            source: if draft && caller_identity != "page" {
                caller_source(&caller_identity, &source)
            } else {
                source
            },
        };
        let result = if draft {
            attitudes::draft(
                &record.space,
                &cell,
                model::kind_score(),
                &bytes,
                &basis,
                &provenance,
                model::voice(),
            )
            .await
        } else {
            attitudes::state(
                &record.space,
                &cell,
                model::kind_score(),
                &bytes,
                &basis,
                &provenance,
                model::voice(),
            )
            .await
        }?;
        changed(&scale).await;
        Ok(result)
    }
    async fn rate_as(
        scale: String,
        subject: String,
        dimension: String,
        value: api::RatingValue,
        basis: String,
        voice: String,
        source: Option<String>,
    ) -> Result<String, String> {
        caller::self_identity()?;
        let identity = caller::identity()?;
        let frame = frame_of(&scale).await;
        let shared = frame
            .as_ref()
            .is_ok_and(|(record, _, _)| shared::is_shared(&record.space));
        if let Some(code) = direct_rate_refusal(shared, &identity, &voice) {
            return Err(code.into());
        }
        let (record, frame_value, _) = frame?;
        let (entry, dim, bytes) =
            rating_target(&scale, &record.space, &subject, &dimension, value, &basis).await?;
        if voice == "agent"
            && basis == "assessment"
            && !agent_judge(&frame_value, &identity, &dimension)
        {
            return Err("judge_not_configured".into());
        }
        let cell = rating_cell(&record.space, &entry, &dim).await?;
        // The host gives the immediate caller. No C2 argument can choose the mod named to C1.
        let named_mod = (identity != "page").then_some(identity.as_str());
        let source = source.unwrap_or_else(|| model::provenance_source().into());
        let provenance = attitudes::SourceProvenance {
            source: named_mod.map_or_else(|| source.clone(), |mod_| caller_source(mod_, &source)),
        };
        let result = attitudes::state_as(
            &record.space,
            &cell,
            model::kind_score(),
            &bytes,
            &basis,
            &provenance,
            &voice,
            named_mod,
        )
        .await?;
        changed(&scale).await;
        Ok(result)
    }
    async fn configure_agent_judge(
        scale: String,
        mod_: String,
        dimension: String,
        on: bool,
    ) -> Result<(), String> {
        caller::self_identity()?;
        local_only(&scale_space(&scale).await?)?;
        let (record, mut frame) = model::ensure_creator(&scale).await?;
        let dim = model::ensure_kind(&dimension, model::kind_dimension()).await?;
        if dim.space != record.space || dim.refs.first() != Some(&scale) {
            return Err("dimension_missing".into());
        }
        if !valid_mod_identity(&mod_) {
            return Err("invalid_mod".into());
        }
        let mut judges = frame["agent_judges"]
            .as_array()
            .cloned()
            .unwrap_or_default();
        judges.retain(|row| row["mod"] != mod_ || row["dimension"] != dimension);
        if on {
            judges.push(json!({"mod":mod_,"dimension":dimension}));
        }
        frame["agent_judges"] = json!(judges);
        model::write(&record.space, &scale, model::kind_frame(), &frame, None).await?;
        changed(&scale).await;
        Ok(())
    }
    async fn agent_judges(scale: String) -> Result<Vec<api::AgentJudge>, String> {
        caller::self_identity()?;
        let (_, frame) = model::scale_frame(&scale).await?;
        Ok(frame["agent_judges"]
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(|row| {
                Some(api::AgentJudge {
                    mod_: row["mod"].as_str()?.to_string(),
                    dimension: row["dimension"].as_str()?.to_string(),
                })
            })
            .collect())
    }
    async fn retract(scale: String, subject: String, dimension: String) -> Result<(), String> {
        caller::self_identity()?;
        local_only(&scale_space(&scale).await?)?;
        let identity = caller::identity()?;
        if identity != "page" && identity != model::identity() {
            return Err("caller_voice_not_supported".into());
        }
        let (record, _, _) = frame_of(&scale).await?;
        let entry = matching_entry(&scale, &subject, &record.space).await?;
        let cell = cell_subject(&record.space, &entry.id, &dimension)
            .await?
            .ok_or("cell_missing")?;
        if identity == "page" {
            attitudes::retract_as(&record.space, &cell, model::kind_score(), "self", None).await?;
        } else {
            attitudes::retract(&record.space, &cell, model::kind_score(), model::voice()).await?;
        }
        changed(&scale).await;
        Ok(())
    }
    async fn override_(scale: String, subject: String, milli: Option<u32>) -> Result<(), String> {
        caller::self_identity()?;
        let space = scale_space(&scale).await?;
        model::in_share(&space, async move |changes| {
            let (record, _) = model::ensure_creator(&scale).await?;
            if milli.is_some_and(|value| !(1..=9000).contains(&value)) {
                return Err("invalid_override".into());
            }
            let entry = matching_entry(&scale, &subject, &record.space).await?;
            model::write(
                &record.space,
                &entry.id,
                model::kind_override(),
                &json!({"milli":milli}),
                Some(changes),
            )
            .await?;
            changed(&scale).await;
            Ok(())
        })
        .await
    }
    async fn scores(scale: String, lens: api::Lens) -> Result<Vec<api::ScoreRow>, String> {
        caller::self_identity()?;
        let view = Self::get(scale.clone()).await?;
        let (_, frame) = model::scale_frame(&scale).await?;
        let all_records = all_cell_records(&view.space).await?;
        let overrides = newest_overrides(
            model::current(&view.space, model::kind_override())
                .await?
                .into_iter()
                .filter(|record| shared::frames(&view.space, &scale, &record.author))
                .collect(),
        );
        Ok(score_rows(&view, &frame, &all_records, &overrides, lens))
    }
    async fn cells(scale: String, lens: api::Lens) -> Result<Vec<api::CellRow>, String> {
        caller::self_identity()?;
        let view = Self::get(scale.clone()).await?;
        let (_, frame) = model::scale_frame(&scale).await?;
        let all_records = all_cell_records(&view.space).await?;
        let mut rows = cells_from_records(
            &view.entries,
            &view.dimensions,
            &frame,
            &scale,
            &all_records,
            lens,
        );
        if shared::is_shared(&view.space) {
            let staged: Vec<_> = staged_ratings(&view.space)
                .into_iter()
                .filter(|rating| rating.scale == scale)
                .collect();
            if !staged.is_empty() {
                add_staged(
                    &mut rows,
                    &view.entries,
                    &staged,
                    &shared::home_key(&view.space).await?,
                );
            }
        }
        Ok(rows)
    }
    async fn worklist(
        scale: String,
        lens: api::Lens,
        taker: Option<String>,
    ) -> Result<Vec<api::WorkItem>, String> {
        caller::self_identity()?;
        if let Some(taker) = taker {
            let taker = taker_of(&caller::identity()?, &taker)?;
            let view = Self::get(scale).await?;
            let drafts = attitudes::drafts(&view.space).await?;
            let mut subjects = cell_index(&view.space);
            for draft in &drafts {
                if draft.kind == model::kind_score() {
                    resolve_cell(&view.space, &draft.subject, &mut subjects).await?;
                }
            }
            let draft_cells = own_draft_cells(
                &drafts,
                &view.space,
                &mut subjects,
                &taker,
                |_, id, subjects| Ok(subjects.get(id).cloned()),
            );
            let mut draft_cells = draft_cells;
            if shared::is_shared(&view.space) {
                // A staged rating covers its cell for the person (F-RAT-3 progress).
                draft_cells.extend(
                    staged_ratings(&view.space)
                        .into_iter()
                        .map(|rating| (rating.entry, rating.dimension)),
                );
            }
            let all_records = all_cell_records(&view.space).await?;
            // In a shared space every member's rating is a `self` voice: the person's own is the
            // one authored by this home's key (TECHNICAL 6, Shared spaces).
            let home = if shared::is_shared(&view.space) {
                Some(shared::home_key(&view.space).await?)
            } else {
                None
            };
            let mut rows = Vec::new();
            for entry in &view.entries {
                let mut coverage = 0u32;
                let mut missing = Vec::new();
                for dim in view.dimensions.iter().filter(|dim| !dim.dropped) {
                    let current = cell_records(&all_records, &entry.id, &dim.id);
                    let has_own = current.iter().any(|item| own_rating(item, home.as_deref()))
                        || draft_cells.contains(&(entry.id.clone(), dim.id.clone()));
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
                        lens,
                        decided_by: None,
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
        let rows = Self::cells(scale, lens).await?;
        Ok(cell_work(rows, lens))
    }
    async fn inspect(
        scale: String,
        subject: String,
        dimension: Option<String>,
    ) -> Result<Vec<api::RatingHistory>, String> {
        caller::self_identity()?;
        let view = Self::get(scale).await?;
        let entry = view
            .entries
            .iter()
            .find(|entry| entry.subject == subject)
            .ok_or("entry_missing")?;
        let mut result = Vec::new();
        let all_records = all_cell_records(&view.space).await?;
        for dim in view
            .dimensions
            .iter()
            .filter(|dim| dimension.as_ref().is_none_or(|id| id == &dim.id))
        {
            result.extend(
                cell_records(&all_records, &entry.id, &dim.id)
                    .iter()
                    .map(rating_history),
            );
            if shared::is_shared(&view.space) {
                let home = shared::home_key(&view.space).await?;
                result.extend(
                    staged_ratings(&view.space)
                        .iter()
                        .filter(|rating| rating.entry == entry.id && rating.dimension == dim.id)
                        .map(|rating| staged_row(rating, &home)),
                );
            } else if let Some(cell) = cell_subject(&view.space, &entry.id, &dim.id).await? {
                result.extend(
                    attitudes::drafts(&view.space)
                        .await?
                        .iter()
                        .filter(|item| item.subject == cell)
                        .map(rating_history),
                );
            }
        }
        result.sort_by_key(|item| item.seq);
        Ok(result)
    }
    async fn attributions(
        scale: String,
        ids: Vec<String>,
    ) -> Result<Vec<attitudes::StatementAttribution>, String> {
        caller::self_identity()?;
        let view = Self::get(scale).await?;
        if ids.is_empty() {
            return Ok(Vec::new());
        }
        let wanted: std::collections::BTreeSet<&str> = ids.iter().map(String::as_str).collect();
        let pairs: std::collections::BTreeSet<(String, String)> = view
            .entries
            .iter()
            .flat_map(|entry| {
                view.dimensions
                    .iter()
                    .map(move |dimension| (entry.id.clone(), dimension.id.clone()))
            })
            .collect();
        let mut allowed = std::collections::BTreeSet::new();
        let (records_by_cell, mut index) = all_cell_records_indexed(&view.space).await?;
        for (pair, records) in records_by_cell {
            if pairs.contains(&pair) {
                allowed.extend(
                    records
                        .iter()
                        .filter(|record| wanted.contains(record.id.as_str()))
                        .map(|record| record.id.clone()),
                );
            }
        }
        if !shared::is_shared(&view.space) {
            // Most draft cells are indexed when they are created. Parse once, and resolve an old
            // unindexed draft cell only once per subject so migration keeps it visible.
            let mut grew = false;
            for draft in attitudes::drafts(&view.space)
                .await?
                .into_iter()
                .filter(|draft| {
                    draft.kind == model::kind_score() && wanted.contains(draft.id.as_str())
                })
            {
                if !index.contains_key(&draft.subject)
                    && let Ok(subject) = model::get(&draft.subject).await
                    && subject.kind == model::kind_cell()
                    && subject.space == view.space
                    && let [entry, dimension] = subject.refs.as_slice()
                {
                    index.insert(subject.id, (entry.clone(), dimension.clone()));
                    grew = true;
                }
                if index
                    .get(&draft.subject)
                    .is_some_and(|refs| pairs.contains(refs))
                {
                    allowed.insert(draft.id);
                }
            }
            if grew {
                save_subject_index(&view.space, "cell", &index);
            }
        }
        if allowed.is_empty() {
            return Ok(Vec::new());
        }
        let mut result = Vec::new();
        for batch in attribution_requests(&ids, &allowed) {
            result.extend(
                attitudes::attributions(&view.space, &batch)
                    .await?
                    .into_iter()
                    .filter(|row| allowed.contains(&row.id)),
            );
        }
        Ok(result)
    }
    async fn configure_role(
        scale: String,
        name: String,
        profile: String,
        dimension: String,
        judge: bool,
    ) -> Result<(), String> {
        caller::self_identity()?;
        local_only(&scale_space(&scale).await?)?;
        let (record, mut frame) = model::ensure_creator(&scale).await?;
        let dim = model::ensure_kind(&dimension, model::kind_dimension()).await?;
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
            if let Ok((_, other)) = model::scale_frame(&id).await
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
            model::kind_worklist(),
            model::kind_todo(),
            model::kind_score(),
            if judge { "assessment" } else { "opinion" },
            "stated",
        )
        .await?;
        let roles = frame["roles"].as_array_mut();
        let mut configs = roles.cloned().unwrap_or_default();
        configs.retain(|item| item["name"] != name || item["dimension"] != dimension);
        configs.push(json!({"name":name,"profile":profile,"dimension":dimension,"judge":judge}));
        frame["roles"] = json!(configs);
        model::write(&record.space, &scale, model::kind_frame(), &frame, None).await?;
        Ok(())
    }
    async fn prepare_role_item(
        scale: String,
        name: String,
        subject: String,
        dimension: String,
    ) -> Result<String, String> {
        caller::self_identity()?;
        local_only(&scale_space(&scale).await?)?;
        let (_, _, item) = ensure_role_item(scale, name, subject, dimension).await?;
        Ok(item)
    }
    async fn role_turn(
        scale: String,
        name: String,
        subject: String,
        dimension: String,
    ) -> Result<String, attitudes::RoleFailureDetailed> {
        caller::self_identity().map_err(|code| local_role_failure(&code))?;
        let (space, internal, item) =
            role_turn_context(scale.clone(), name, subject, dimension).await?;
        finish_role_turn(
            c1_role_turn_detailed(&space, &internal, &item),
            async || changed(&scale).await,
        )
        .await
    }
    async fn run_demo(
        space: String,
        answers: Vec<api::DemoAnswer>,
    ) -> Result<api::DemoRun, String> {
        caller::self_identity()?;
        local_only(&space)?;
        demo::run(&space, &answers).await
    }
    async fn members(space: String) -> Result<Vec<api::MemberRow>, String> {
        caller::self_identity()?;
        Ok(sharing::members(&space)
            .await?
            .members
            .into_iter()
            .map(|member| api::MemberRow {
                key: member.key,
                convener: member.convener,
                this_home: member.this_home,
                state: shared::state_name(member.state).into(),
                seq: member.seq,
                seen: member.seen,
                reason: member.reason,
            })
            .collect())
    }
    async fn share(space: String) -> Result<api::ShareResult, String> {
        caller::self_identity()?;
        if !shared::is_shared(&space) {
            return Err("not_shared".into());
        }
        if caller::identity()? != "page" {
            return Err("shared_page_only".into());
        }
        let staged = staged_ratings_checked(&space)?;
        if staged.is_empty() {
            return Err("nothing_to_share".into());
        }
        let home = shared::home_key(&space).await?;
        let mut index = cell_index(&space);
        let mut cell_ids = Vec::with_capacity(staged.len());
        for rating in &staged {
            cell_ids.push(own_cell(&space, &home, rating, &mut index).await?);
        }
        let mut cell_ids = cell_ids.into_iter();
        let changes = share_changes(&staged, |_| {
            cell_ids.next().ok_or_else(|| "cell_missing".into())
        })?;
        save_subject_index(&space, "cell", &index);
        // One confirmation for every staged rating; on any refusal they stay staged (F-SHA-2).
        let batch = send_staged_then_keep_new(
            &staged,
            async || sharing::share(&space, &changes).await,
            || staged_ratings_checked(&space),
            |kept| state_put(&shared::staged_key(&space), &shared::encode(&kept)),
        )
        .await?;
        let mut scales: Vec<&str> = staged.iter().map(|rating| rating.scale.as_str()).collect();
        scales.sort_unstable();
        scales.dedup();
        for scale in scales {
            changed(scale).await;
        }
        Ok(api::ShareResult {
            seq: batch.seq,
            ratings: staged.len() as u32,
            written: batch.written,
        })
    }
}
impl changes::Guest for Mod {
    /// C1 changed somewhere: ask its checked C1-SP read which spaces changed, then compare their
    /// score-input prints (TECHNICAL 6, Event volume; F-API-1, F-SHA-5).
    async fn changed() -> Result<(), changes::Code> {
        caller::self_identity().map_err(|_| changes::Code::Internal)?;
        let index = tracked_scale_spaces();
        let marker = usable_change_marker(state_get("rating-change-marker"), index.is_some());
        let changes = attitudes::changed_spaces(marker.as_deref()).await.ok();
        let readable = changes.as_ref().map(|set| {
            set.spaces
                .iter()
                .cloned()
                .collect::<std::collections::BTreeSet<_>>()
        });
        let mut by_space = std::collections::BTreeMap::<String, Vec<String>>::new();
        // A failed frame read must not consume this scale's event when another scale in
        // the same space advances the space print (#134).
        let mut unread = std::collections::BTreeMap::<String, Vec<String>>::new();
        let mut failed_listings = std::collections::BTreeSet::<String>::new();
        let mut shared_listing_unknown = false;
        let mut complete = true;
        let next_index = if walk_is_scoped(changes.as_ref(), index.as_ref(), marker.as_deref()) {
            let selected = readable.as_ref().ok_or(changes::Code::Internal)?;
            let mut retained = index.clone().ok_or(changes::Code::Internal)?;
            let index = index.as_ref().ok_or(changes::Code::Internal)?;
            for (space, ids) in scoped_scales(index, selected) {
                for id in ids {
                    let frame = model::scale_frame(&id).await;
                    FrameFold {
                        index: &mut retained,
                        by_space: &mut by_space,
                        unread: &mut unread,
                        complete: &mut complete,
                    }
                    .add(
                        &id,
                        Some(&space),
                        Some(&space),
                        frame
                            .as_ref()
                            .map(|(subject, _)| subject.space.as_str())
                            .map_err(String::as_str),
                        Some(selected),
                    );
                }
            }
            // A joined shared space can hold scales this home never opened. Discover frames only
            // in the changed readable shared spaces, including newly opened scales.
            for space in selected.iter().filter(|space| shared::is_shared(space)) {
                match model::current(space, model::kind_frame()).await {
                    Ok(frames) => by_space
                        .entry(space.to_string())
                        .or_default()
                        .extend(shared_scales(space, &frames)),
                    Err(_) => {
                        complete = false;
                        failed_listings.insert(space.to_string());
                    }
                }
            }
            (retained != *index).then_some(retained)
        } else {
            // The first event, a rejected marker, a damaged index or a failed C1-SP read takes
            // the old full walk. A checked reread-all answer bounds it to readable spaces;
            // every other fallback reads all tracked scales, with C1 enforcing each grant.
            let full_readable = if changes.as_ref().is_some_and(|set| set.reread_all) {
                readable.as_ref()
            } else {
                None
            };
            let mut rebuilt = index.clone().unwrap_or_default();
            for id in tracked_scales() {
                let old_space = index.as_ref().and_then(|index| index.get(&id));
                if !should_read_tracked_scale(old_space.map(String::as_str), full_readable) {
                    continue;
                }
                let frame = model::scale_frame(&id).await;
                FrameFold {
                    index: &mut rebuilt,
                    by_space: &mut by_space,
                    unread: &mut unread,
                    complete: &mut complete,
                }
                .add(
                    &id,
                    None,
                    old_space.map(String::as_str),
                    frame
                        .as_ref()
                        .map(|(subject, _)| subject.space.as_str())
                        .map_err(String::as_str),
                    full_readable,
                );
            }
            // A member's new batch concerns scales on a home that never opened one (F-SHA-5).
            let shared_spaces = match sharing::spaces().await {
                Ok(spaces) => spaces,
                Err(_) => {
                    complete = false;
                    shared_listing_unknown = true;
                    Vec::new()
                }
            };
            for space in shared_spaces {
                if !is_readable(full_readable, &space) {
                    continue;
                }
                match model::current(&space, model::kind_frame()).await {
                    Ok(frames) => by_space
                        .entry(space.clone())
                        .or_default()
                        .extend(shared_scales(&space, &frames)),
                    Err(_) => {
                        complete = false;
                        failed_listings.insert(space);
                    }
                }
            }
            Some(rebuilt)
        };
        let spaces: std::collections::BTreeSet<_> =
            by_space.keys().chain(unread.keys()).cloned().collect();
        for space in spaces {
            let scales = by_space.remove(&space).unwrap_or_default();
            let missed = unread.remove(&space).unwrap_or_default();
            let listing_complete =
                space_listing_complete(&space, &failed_listings, shared_listing_unknown);
            let print = read_space_print(&space).await;
            if print.is_none() {
                complete = false;
            }
            let step = step_space_events(
                &space,
                &scales,
                &missed,
                listing_complete,
                print.as_deref(),
                state_get,
            )?;
            // Only checked frames in this walk may emit, even when stored misses remain.
            for id in step.events {
                changed(&id).await;
            }
            // A stop while emitting must leave the print old, so the retry emits again.
            for (key, bytes) in step.writes {
                state_put(&key, &bytes).map_err(|_| changes::Code::Internal)?;
            }
        }
        let (index_to_save, marker_to_save) =
            committed_change_state(complete, next_index.as_ref(), changes.as_ref());
        if let Some(index_to_save) = index_to_save {
            let bytes = serde_json::to_vec(index_to_save).map_err(|_| changes::Code::Internal)?;
            state_put("rating-known-scale-spaces", &bytes).map_err(|_| changes::Code::Internal)?;
        }
        if let Some(marker_to_save) = marker_to_save {
            state_put("rating-change-marker", marker_to_save.as_bytes())
                .map_err(|_| changes::Code::Internal)?;
        }
        Ok(())
    }
}

fn walk_is_scoped(
    set: Option<&attitudes::ChangeSet>,
    index: Option<&std::collections::BTreeMap<String, String>>,
    marker: Option<&str>,
) -> bool {
    marker.is_some() && index.is_some() && set.is_some_and(|set| !set.reread_all)
}

fn usable_change_marker(bytes: Option<Vec<u8>>, has_index: bool) -> Option<String> {
    bytes
        .and_then(|bytes| String::from_utf8(bytes).ok())
        .filter(|value| !value.is_empty() && has_index)
}

fn is_readable(readable: Option<&std::collections::BTreeSet<String>>, space: &str) -> bool {
    readable.is_none_or(|spaces| spaces.contains(space))
}

fn should_read_tracked_scale(
    old_space: Option<&str>,
    readable: Option<&std::collections::BTreeSet<String>>,
) -> bool {
    old_space.is_none_or(|space| is_readable(readable, space))
}

struct FrameFold<'a> {
    index: &'a mut std::collections::BTreeMap<String, String>,
    by_space: &'a mut std::collections::BTreeMap<String, Vec<String>>,
    unread: &'a mut std::collections::BTreeMap<String, Vec<String>>,
    complete: &'a mut bool,
}

impl FrameFold<'_> {
    /// Fold a checked frame result, its completeness and its per-scale notification together.
    fn add(
        &mut self,
        id: &str,
        expected_space: Option<&str>,
        old_space: Option<&str>,
        frame: Result<&str, &str>,
        readable: Option<&std::collections::BTreeSet<String>>,
    ) {
        if frame.as_ref().is_err_and(|code| !gone_frame_error(code))
            && let Some(space) = old_space
        {
            self.unread.entry(space.into()).or_default().push(id.into());
        }
        let checked = frame.ok().filter(|space| {
            expected_space.is_none_or(|expected| expected == *space) && is_readable(readable, space)
        });
        *self.complete &= update_index_from_frame(self.index, id, expected_space, frame, readable);
        if let Some(space) = checked {
            self.by_space
                .entry(space.into())
                .or_default()
                .push(id.into());
        }
    }
}

fn gone_frame_error(code: &str) -> bool {
    matches!(code, "not_found" | "frame_missing")
}

/// Keep old entries across failed or withdrawn reads; only a proven absence removes one.
fn update_index_from_frame(
    index: &mut std::collections::BTreeMap<String, String>,
    id: &str,
    expected_space: Option<&str>,
    frame: Result<&str, &str>,
    readable: Option<&std::collections::BTreeSet<String>>,
) -> bool {
    match frame {
        Ok(space) if expected_space.is_some_and(|expected| expected != space) => false,
        Ok(space) if is_readable(readable, space) => {
            index.insert(id.into(), space.into());
            true
        }
        Ok(_) => true,
        Err(code) if gone_frame_error(code) => {
            index.remove(id);
            true
        }
        Err(_) => false,
    }
}

/// Emit a saved miss only after this walk checked its frame in the same readable space.
fn pending_scale_events(
    readable: &[String],
    pending: &[String],
    print_moved: bool,
) -> (Vec<String>, Vec<String>) {
    let emit = readable
        .iter()
        .filter(|id| print_moved || pending.contains(id))
        .cloned()
        .collect();
    let still_unread = pending
        .iter()
        .filter(|id| !readable.contains(id))
        .cloned()
        .collect();
    (emit, still_unread)
}

/// A checked per-space plan; the caller sends every event before applying any write.
struct SpaceEventStep {
    events: Vec<String>,
    writes: Vec<(String, Vec<u8>)>,
}

fn space_listing_complete(
    space: &str,
    failed_listings: &std::collections::BTreeSet<String>,
    shared_listing_unknown: bool,
) -> bool {
    !failed_listings.contains(space) && !(shared_listing_unknown && shared::is_shared(space))
}

/// One space's checked frames, unread misses and print form one pure state plan.
/// A failed listing leaves the old print in place, so an unopened scale can emit on retry.
fn step_space_events<Get>(
    space: &str,
    readable: &[String],
    newly_unread: &[String],
    listing_complete: bool,
    print: Option<&str>,
    mut get: Get,
) -> Result<SpaceEventStep, changes::Code>
where
    Get: FnMut(&str) -> Option<Vec<u8>>,
{
    let pending_key = format!("rating-space-unread:{space}");
    let print_key = format!("rating-space-print:{space}");
    let mut before: Vec<String> = get(&pending_key)
        .and_then(|bytes| serde_json::from_slice(&bytes).ok())
        .unwrap_or_default();
    before.sort();
    before.dedup();
    let mut pending = before.clone();
    pending.extend_from_slice(newly_unread);
    pending.sort();
    pending.dedup();
    let mut checked = readable.to_vec();
    checked.sort();
    checked.dedup();
    let print_moved =
        print.is_some_and(|value| get(&print_key).as_deref() != Some(value.as_bytes()));
    let (to_emit, after) = if print.is_some() {
        pending_scale_events(&checked, &pending, print_moved)
    } else {
        (Vec::new(), pending)
    };
    let mut writes = Vec::new();
    if after != before {
        writes.push((
            pending_key,
            serde_json::to_vec(&after).map_err(|_| changes::Code::Internal)?,
        ));
    }
    if listing_complete && print_moved {
        writes.push((print_key, print.unwrap_or_default().as_bytes().to_vec()));
    }
    Ok(SpaceEventStep {
        events: to_emit,
        writes,
    })
}

fn committed_change_state<'a>(
    complete: bool,
    index: Option<&'a std::collections::BTreeMap<String, String>>,
    set: Option<&'a attitudes::ChangeSet>,
) -> (
    Option<&'a std::collections::BTreeMap<String, String>>,
    Option<&'a str>,
) {
    if complete {
        (index, set.map(|set| set.marker.as_str()))
    } else {
        (None, None)
    }
}

/// Only C1-SP's checked readable space set may select scale ids from rating's old index.
fn scoped_scales(
    index: &std::collections::BTreeMap<String, String>,
    selected: &std::collections::BTreeSet<String>,
) -> std::collections::BTreeMap<String, Vec<String>> {
    let mut by_space = std::collections::BTreeMap::<String, Vec<String>>::new();
    for (id, space) in index {
        if selected.contains(space) {
            by_space.entry(space.clone()).or_default().push(id.clone());
        }
    }
    by_space
}

/// The scales a shared space holds: each frame its scale's maker wrote, once.
fn shared_scales(space: &str, frames: &[attitudes::Attitude]) -> Vec<String> {
    let mut scales: Vec<String> = frames
        .iter()
        .filter(|frame| shared::frames(space, &frame.subject, &frame.author))
        .map(|frame| frame.subject.clone())
        .collect();
    scales.sort();
    scales.dedup();
    scales
}

/// Each entry's current override from one read of the space's override records: the newest by seq
/// wins, whatever C1's order; a cleared override (`milli` null) gives none (TECHNICAL 6, #66).
fn newest_overrides(records: Vec<attitudes::Attitude>) -> std::collections::BTreeMap<String, u32> {
    let mut newest = std::collections::BTreeMap::<String, attitudes::Attitude>::new();
    for record in records
        .into_iter()
        .filter(|record| record.kind == model::kind_override())
    {
        if newest
            .get(&record.subject)
            .is_none_or(|old| record.seq > old.seq)
        {
            newest.insert(record.subject.clone(), record);
        }
    }
    newest
        .into_iter()
        .filter_map(|(entry, record)| {
            let milli = model::decode(&record.value).ok()?["milli"].as_u64()?;
            Some((entry, u32::try_from(milli).ok()?))
        })
        .collect()
}

/// The C1 kinds a scale's scores read: frame (roles, muted), dimensions, inclusions, ratings, overrides.
fn print_kinds() -> [&'static str; 5] {
    [
        model::kind_frame(),
        model::kind_dim(),
        model::kind_include(),
        model::kind_score(),
        model::kind_override(),
    ]
}

/// One space's current score inputs and pending drafts, as a print (TECHNICAL 6, Event volume).
async fn read_space_print(space: &str) -> Option<String> {
    let kinds: Vec<String> = print_kinds().iter().map(|kind| (*kind).into()).collect();
    let mut records = attitudes::current(space, &kinds, None).await.ok()?;
    records.extend(attitudes::drafts(space).await.ok()?);
    Some(space_print(&records))
}

/// A print of records of the score kinds: their count and an FNV-1a hash of each id, seq and state, in id order.
fn space_print(records: &[attitudes::Attitude]) -> String {
    let mut keys: Vec<(&str, u64, &str)> = records
        .iter()
        .filter(|record| print_kinds().contains(&record.kind.as_str()))
        .map(|record| (record.id.as_str(), record.seq, record.state.as_str()))
        .collect();
    keys.sort_unstable();
    let mut hash: u64 = 0xcbf2_9ce4_8422_2325;
    for (id, seq, state) in &keys {
        for byte in id
            .bytes()
            .chain([0])
            .chain(seq.to_le_bytes())
            .chain(state.bytes())
            .chain([0])
        {
            hash = (hash ^ u64::from(byte)).wrapping_mul(0x0100_0000_01b3);
        }
    }
    format!("{}:{hash:016x}", keys.len())
}
export!(Mod);

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn s637_f_pag_1_page_row_reveals_only_finished_or_deliberately_opened_scores() {
        let row = || api::ScaleRow {
            id: "scale-one".into(),
            frame: api::Frame {
                title: "Backlog".into(),
                purpose: String::new(),
                open_entries: true,
                preset: None,
                archived: false,
                muted: Vec::new(),
            },
            entries: 2,
            ratings: 5,
            splits: 1,
        };
        let private = page_row(row(), 0, &[]);
        assert_eq!(private.own_rated, 0);
        assert_eq!((private.ratings, private.splits), (None, None)); // F-RAT-3: another author cannot disclose counts.
        let partial = page_row(row(), 1, &[]);
        assert_eq!((partial.ratings, partial.splits), (None, None));
        let finished = page_row(row(), 2, &[]);
        assert_eq!((finished.ratings, finished.splits), (Some(5), Some(1)));
        let opened = page_row(row(), 0, &["scale-one".into()]);
        assert_eq!((opened.ratings, opened.splits), (Some(5), Some(1)));
        let empty = page_row(
            api::ScaleRow {
                entries: 0,
                ..row()
            },
            0,
            &[],
        );
        assert_eq!((empty.ratings, empty.splits), (None, None));
    }

    #[test]
    fn s633_ac1_f_api_1_attribution_batches_keep_the_last_id() {
        let ids: Vec<String> = (0..1025).map(|id| format!("a:{id}")).collect();
        let batches: Vec<_> = attribution_batches(&ids).collect();
        assert_eq!(batches.len(), 2);
        assert_eq!(batches[0].len(), 1024);
        assert_eq!(batches[1], &["a:1024"]); // F-API-1: the last current rating reaches C1 too
    }

    #[test]
    fn s633_r1_attribution_requests_filter_deduplicate_and_batch() {
        let ids: Vec<String> = (0..1025).map(|id| format!("a:{id}")).collect();
        let allowed: std::collections::BTreeSet<String> = ids.iter().cloned().collect();
        let mut repeated = vec!["outside".to_string()];
        repeated.extend(ids.clone());
        repeated.extend(std::iter::repeat_n("a:20".to_string(), 1025));
        let requests = attribution_requests(&repeated, &allowed);
        assert_eq!(requests.len(), 2);
        assert_eq!(requests[0].len(), 1024);
        assert_eq!(requests[1], ["a:1024"]);
        assert_eq!(
            requests.iter().flatten().filter(|id| *id == "a:20").count(),
            1
        );
    }

    #[test]
    fn regress_s609_shared_create_then_readd_finds_its_entry() {
        let scale = "local/rating#rating.scale:maker.1";
        let space = "shared:space";
        let made = std::cell::Cell::new(0);
        let saved = std::cell::RefCell::new(EntryIndex::new());
        let (item, entry) = ready(create_shared_pair(
            scale,
            "Idea",
            "body",
            async |kind, title, body, refs| {
                let next = made.get() + 1;
                made.set(next);
                assert_eq!(title, "Idea");
                if next == 1 {
                    assert_eq!(
                        (kind.as_str(), body.as_str(), refs.as_slice()),
                        (
                            model::kind_item(),
                            "body",
                            vec![scale.to_string()].as_slice()
                        )
                    );
                    Ok("item-1".into())
                } else {
                    assert_eq!(
                        (kind.as_str(), body.as_str(), refs.as_slice()),
                        (
                            model::kind_entry(),
                            "",
                            vec![scale.to_string(), "item-1".into()].as_slice()
                        )
                    );
                    Ok("entry-1".into())
                }
            },
            async || Ok(EntryIndex::new()),
            |index| {
                saved.replace(index.clone());
                Ok(())
            },
        ))
        .unwrap();
        assert_eq!(
            (item.as_str(), entry.as_str(), made.get()),
            ("item-1", "entry-1", 2)
        );
        let index_after_shared_create = saved.into_inner();
        assert_eq!(index_after_shared_create["item-1"], "entry-1"); // F-SCL-6: create_shared's pair helper persists the lookup.
        let c1_entry = attitudes::SubjectRecord {
            id: "entry-1".into(),
            space: space.into(),
            kind: model::kind_entry().into(),
            title: "Idea".into(),
            body: String::new(),
            refs: vec![scale.into(), "item-1".into()],
            origin: crate::mods::attitudes::api::Origin {
                capability: "local/rating".into(),
                space: space.into(),
            },
        };
        let (_, known) = ready(add_lookup(
            &index_after_shared_create,
            scale,
            space,
            "item-1",
            async |id| {
                Ok(attitudes::SubjectRecord {
                    id: id.into(),
                    kind: model::kind_item().into(),
                    refs: vec![scale.into()],
                    ..c1_entry.clone()
                })
            },
            async |_| Ok(c1_entry.clone()),
            async |_| {
                Ok(vec![attitudes::Attitude {
                    subject: "entry-1".into(),
                    space: space.into(),
                    author: "maker".into(),
                    kind: model::kind_include().into(),
                    value: json!({"in": true}).to_string().into_bytes(),
                    ..attitude("self", "opinion", "stated", b"5")
                }])
            },
        ))
        .unwrap();
        assert_eq!(known, Some(("entry-1".into(), true)));
        // Removing the inclusion leaves the index and its entry (and therefore its cells) intact.
        let (_, known) = ready(add_lookup(
            &index_after_shared_create,
            scale,
            space,
            "item-1",
            async |id| {
                Ok(attitudes::SubjectRecord {
                    id: id.into(),
                    kind: model::kind_item().into(),
                    refs: vec![scale.into()],
                    ..c1_entry.clone()
                })
            },
            async |_| Ok(c1_entry.clone()),
            async |_| Ok(Vec::new()),
        ))
        .unwrap();
        assert_eq!(known, Some(("entry-1".into(), false)));
    }

    #[test]
    fn s609_r1_rebuild_keeps_removed_entry_and_prefers_included_maker_entry() {
        let scale = "local/rating#rating.scale:maker.1";
        let space = "shared:space";
        let record = |id: &str, owner: &str, subject: &str| attitudes::SubjectRecord {
            id: id.into(),
            space: space.into(),
            kind: model::kind_entry().into(),
            title: String::new(),
            body: String::new(),
            refs: vec![owner.into(), subject.into()],
            origin: crate::mods::attitudes::api::Origin {
                capability: "local/rating".into(),
                space: space.into(),
            },
        };
        let records = [
            record("removed", scale, "old"),
            record("included", scale, "subject"),
            record("duplicate", scale, "subject"),
            record("hostile", scale, "hostile"),
            record("foreign", "other", "foreign"),
            attitudes::SubjectRecord {
                space: "shared:another".into(),
                ..record("foreign-space", scale, "foreign-space")
            },
        ];
        let inclusion = |id: &str, author: &str, included: bool| attitudes::Attitude {
            subject: id.into(),
            author: author.into(),
            space: space.into(),
            kind: model::kind_include().into(),
            value: json!({"in": included}).to_string().into_bytes(),
            ..attitude("self", "opinion", "stated", b"5")
        };
        let inclusions = vec![
            inclusion("removed", "maker", false),
            inclusion("included", "maker", true),
            inclusion("duplicate", "maker", false),
            inclusion("hostile", "attacker", true),
            inclusion("foreign", "maker", true),
            inclusion("foreign-space", "maker", true),
        ];
        let index = ready(rebuild_entry_index(scale, space, inclusions, async |id| {
            records
                .iter()
                .find(|record| record.id == id)
                .cloned()
                .ok_or("not_found".into())
        }))
        .unwrap();
        assert_eq!(index.len(), 2);
        assert_eq!(index["old"], "removed");
        assert_eq!(index["subject"], "included");
        assert!(!index.contains_key("foreign-space")); // F-SCL-6: a foreign-space entry cannot join this scale.
    }

    #[test]
    fn s645_ac1_f_api_1_failed_scale_emits_on_retry_after_its_neighbor_advanced_the_print() {
        let (first, pending) = pending_scale_events(&["b".into()], &["a".into()], true);
        assert_eq!(first, ["b"]); // F-API-1: the readable neighbor emits now.
        assert_eq!(pending, ["a"]);
        let (retry, pending) = pending_scale_events(&["a".into(), "b".into()], &pending, false);
        assert_eq!(retry, ["a"]); // F-API-1: unchanged space print cannot swallow A's event.
        assert!(pending.is_empty());
        let (unread, pending) = pending_scale_events(&["b".into()], &["a".into()], false);
        assert!(unread.is_empty()); // F-API-1: a stored id alone never authorizes an event.
        assert_eq!(pending, ["a"]);
    }

    #[test]
    fn adv_s645_failed_discovery_read_loses_untracked_shared_scale() {
        let selected = std::collections::BTreeSet::from(["shared:s".to_string()]);
        let mut retained = std::collections::BTreeMap::from([("b".into(), "shared:s".into())]);
        let mut by_space = std::collections::BTreeMap::<String, Vec<String>>::new();
        let mut unread = std::collections::BTreeMap::<String, Vec<String>>::new();
        let mut complete = true;
        FrameFold {
            index: &mut retained,
            by_space: &mut by_space,
            unread: &mut unread,
            complete: &mut complete,
        }
        .add(
            "b",
            Some("shared:s"),
            Some("shared:s"),
            Ok("shared:s"),
            Some(&selected),
        );
        complete = false; // lib.rs:2776 discovery read failed
        assert!(!complete);
        let state = std::cell::RefCell::new(std::collections::BTreeMap::from([(
            "rating-space-print:shared:s".to_string(),
            b"old".to_vec(),
        )]));
        let writes = std::cell::Cell::new(0);
        let step = |scales: &[String], missed: &[String], complete: bool| {
            let plan =
                step_space_events("shared:s", scales, missed, complete, Some("new"), |key| {
                    state.borrow().get(key).cloned()
                })
                .unwrap();
            for (key, value) in plan.writes {
                state.borrow_mut().insert(key, value);
                writes.set(writes.get() + 1);
            }
            plan.events
        };
        let first = step(&by_space["shared:s"], &[], false);
        assert_eq!(first, ["b"]);
        assert_eq!(state.borrow()["rating-space-print:shared:s"], b"old");
        let retry = step(&["b".into(), "c".into()], &[], true);
        assert!(retry.contains(&"c".into()), "c's change must emit on retry");
        assert_eq!(state.borrow()["rating-space-print:shared:s"], b"new");
        assert!(step(&["b".into(), "c".into()], &[], true).is_empty());
        assert_eq!(writes.get(), 1, "unchanged space state is not rewritten");
    }

    #[test]
    fn s645_r2_listing_completeness_is_per_space() {
        let failed = std::collections::BTreeSet::from(["shared:failed".to_string()]);
        assert!(!space_listing_complete("shared:failed", &failed, false));
        assert!(!space_listing_complete("shared:other", &failed, true));
        assert!(space_listing_complete("shared:other", &failed, false));
        assert!(space_listing_complete("local", &failed, true));
    }

    #[test]
    fn s645_r1_f_api_1_per_space_miss_merges_emits_and_clears_only_on_change() {
        let state = std::cell::RefCell::new(std::collections::BTreeMap::from([(
            "rating-space-print:x".to_string(),
            b"old".to_vec(),
        )]));
        let writes = std::cell::Cell::new(0);
        let step = |scales: &[String], missed: &[String], print: Option<&str>| {
            let plan = step_space_events("x", scales, missed, true, print, |key| {
                state.borrow().get(key).cloned()
            })
            .unwrap();
            for (key, value) in plan.writes {
                state.borrow_mut().insert(key, value);
                writes.set(writes.get() + 1);
            }
            plan.events
        };
        assert_eq!(step(&["b".into()], &["a".into()], Some("new")), ["b"]);
        assert_eq!(state.borrow()["rating-space-unread:x"], br#"["a"]"#);
        assert_eq!(state.borrow()["rating-space-print:x"], b"new");
        assert_eq!(writes.get(), 2);
        assert!(step(&[], &["a".into()], None).is_empty());
        assert_eq!(writes.get(), 2, "the same miss does not rewrite the key");
        assert_eq!(step(&["a".into(), "b".into()], &[], Some("new")), ["a"]);
        assert_eq!(state.borrow()["rating-space-unread:x"], b"[]");
        assert_eq!(writes.get(), 3, "clearing the miss writes once");
        assert!(step(&["a".into(), "b".into()], &[], Some("new")).is_empty());
        assert_eq!(writes.get(), 3);
    }

    #[test]
    fn s645_r1b_f_api_1_stop_before_emit_keeps_old_print_for_retry() {
        let state = std::cell::RefCell::new(std::collections::BTreeMap::from([(
            "rating-space-print:x".to_string(),
            b"old".to_vec(),
        )]));
        let first = step_space_events("x", &["a".into()], &[], true, Some("new"), |key| {
            state.borrow().get(key).cloned()
        })
        .unwrap();
        assert_eq!(first.events, ["a"]);
        // Simulate a host stop here, before the caller sends the planned event.
        assert_eq!(state.borrow()["rating-space-print:x"], b"old"); // F-API-1: retry must still see the moved print.
        let retry = step_space_events("x", &["a".into()], &[], true, Some("new"), |key| {
            state.borrow().get(key).cloned()
        })
        .unwrap();
        assert_eq!(retry.events, ["a"]); // F-API-1: the lost send is planned again.
        for (key, value) in retry.writes {
            state.borrow_mut().insert(key, value);
        }
        assert_eq!(state.borrow()["rating-space-print:x"], b"new");
        assert!(
            step_space_events("x", &["a".into()], &[], true, Some("new"), |key| state
                .borrow()
                .get(key)
                .cloned(),)
            .unwrap()
            .events
            .is_empty()
        );
    }

    #[test]
    fn s645_ac2_f_api_1_incomplete_frame_fold_holds_marker_and_skips_withdrawn_space() {
        let selected = std::collections::BTreeSet::from(["x".into()]);
        let mut index = std::collections::BTreeMap::from([
            ("a".into(), "x".into()),
            ("b".into(), "x".into()),
            ("withdrawn".into(), "y".into()),
        ]);
        let mut by_space = std::collections::BTreeMap::new();
        let mut unread = std::collections::BTreeMap::new();
        let mut complete = true;
        assert!(!should_read_tracked_scale(Some("y"), Some(&selected))); // F-API-1: no frame read of a withdrawn old space.
        FrameFold {
            index: &mut index,
            by_space: &mut by_space,
            unread: &mut unread,
            complete: &mut complete,
        }
        .add(
            "a",
            Some("x"),
            Some("x"),
            Err("state_unavailable"),
            Some(&selected),
        );
        FrameFold {
            index: &mut index,
            by_space: &mut by_space,
            unread: &mut unread,
            complete: &mut complete,
        }
        .add("b", Some("x"), Some("x"), Ok("x"), Some(&selected));
        assert!(!complete); // F-API-1: a successful neighbor cannot erase a failed frame.
        assert_eq!(by_space["x"], ["b"]);
        assert_eq!(unread["x"], ["a"]);
        assert_eq!(index["a"], "x");
        assert!(
            committed_change_state(complete, Some(&index), None)
                .0
                .is_none()
        );
    }

    #[test]
    fn s609_ac1_v4_f_scl_6_add_lookup_reads_only_the_subjects_added() {
        for existing in [0, 30] {
            let index: EntryIndex = (0..existing)
                .map(|n| (format!("old-{n}"), format!("entry-{n}")))
                .collect();
            let c1_target_reads = std::cell::Cell::new(0);
            let c1_entry_reads = std::cell::Cell::new(0);
            let c1_inclusion_reads = std::cell::Cell::new(0);
            for n in 0..30 {
                let (target, known) = ready(add_lookup(
                    &index,
                    "scale",
                    "space",
                    &format!("new-{n}"),
                    async |id| {
                        c1_target_reads.set(c1_target_reads.get() + 1);
                        Ok(attitudes::SubjectRecord {
                            id: id.into(),
                            space: "space".into(),
                            kind: model::kind_item().into(),
                            title: id.into(),
                            body: String::new(),
                            refs: Vec::new(),
                            origin: crate::mods::attitudes::api::Origin {
                                capability: "page".into(),
                                space: "space".into(),
                            },
                        })
                    },
                    async |_| {
                        c1_entry_reads.set(c1_entry_reads.get() + 1);
                        Err("unexpected entry read".into())
                    },
                    async |_| {
                        c1_inclusion_reads.set(c1_inclusion_reads.get() + 1);
                        Err("unexpected inclusion read".into())
                    },
                ))
                .unwrap();
                assert_eq!(target.id, format!("new-{n}"));
                assert_eq!(known, None);
            }
            // C1 get/current imports made by add's lookup stay at one per added item.
            assert_eq!(
                c1_target_reads.get() + c1_entry_reads.get() + c1_inclusion_reads.get(),
                30
            );
        }
    }

    #[test]
    fn s609_ac2_f_scl_6_index_hit_checks_entry_space_before_inclusion() {
        let index = EntryIndex::from([("subject".into(), "entry".into())]);
        let record = |id: &str, space: &str, refs: Vec<String>| attitudes::SubjectRecord {
            id: id.into(),
            space: space.into(),
            kind: model::kind_entry().into(),
            title: String::new(),
            body: String::new(),
            refs,
            origin: crate::mods::attitudes::api::Origin {
                capability: "page".into(),
                space: space.into(),
            },
        };
        assert_eq!(
            ready(add_lookup(
                &index,
                "scale",
                "space",
                "subject",
                async |_| Ok(record("subject", "space", Vec::new())),
                async |_| Ok(record(
                    "entry",
                    "other",
                    vec!["scale".into(), "subject".into()]
                )),
                async |_| panic!("a foreign entry must not query an inclusion"),
            ))
            .err(),
            Some("invalid_entry".into())
        );
    }

    #[test]
    fn s609_ac3_f_scl_1_f_api_1_declares_only_when_kinds_change() {
        let cached = model::declared_kinds(&["local/other#subject.item".to_string()]);
        assert!(cached.0.contains(&model::kind_scale().to_string()));
        assert!(cached.1.contains(&model::kind_scale().to_string()));
        let declarations = std::cell::Cell::new(0);
        let declare = async || {
            declarations.set(declarations.get() + 1);
            Ok(())
        };
        assert_eq!(
            ready(declare_changed(Some(&cached), &cached, declare)),
            Ok(false)
        );
        assert_eq!(declarations.get(), 0);
        let changed = model::declared_kinds(&["local/new#subject.item".to_string()]);
        assert_eq!(
            ready(declare_changed(Some(&cached), &changed, declare)),
            Ok(true)
        );
        assert_eq!(declarations.get(), 1);
        assert_eq!(
            ready(declare_changed(Some(&changed), &changed, declare)),
            Ok(false)
        );
        assert_eq!(declarations.get(), 1);
    }

    #[test]
    fn s593_ac5_c5_session_limit_keeps_c2_code_and_no_score_change() {
        // attitudes/tests/role_mock.py S540 AC2 `role-cap-held` proves C5's 64 held turns
        // produce C1's detailed session-limit; this stub checks rating's C1 -> C2 edge.
        let changed = std::cell::Cell::new(false);
        let result = ready(finish_role_turn(
            async { Err(attitudes::RoleFailureDetailed::SessionLimit) },
            async || changed.set(true),
        ));
        assert!(matches!(
            result,
            Err(attitudes::RoleFailureDetailed::SessionLimit)
        )); // F-AGT-1: the exact C2 code reaches the caller.
        assert!(!changed.get()); // F-API-1: no score change is emitted on C1's cap refusal.
    }

    #[test]
    fn s593_r1_role_turn_call_site_preserves_c5_session_limit() {
        // attitudes/tests/role_mock.py S540 AC2 `role-cap-held` proves C5's 64 held turns.
        // This stub supplies C1's resulting refusal at rating's import seam and calls C2 itself.
        struct ResetStub;
        impl Drop for ResetStub {
            fn drop(&mut self) {
                ROLE_TURN_C5_REFUSAL.with(|active| active.set(false));
            }
        }
        ROLE_TURN_C5_REFUSAL.with(|active| active.set(true));
        let _reset = ResetStub;
        let result = ready(<Mod as api::Guest>::role_turn(
            "scale".into(),
            "judge".into(),
            "entry".into(),
            "dimension".into(),
        ));
        assert!(matches!(
            result,
            Err(attitudes::RoleFailureDetailed::SessionLimit)
        )); // F-AGT-1 F-AGT-2: C2 passes the exact cap refusal for raters and judges.
    }

    #[test]
    fn s593_r1_marker_and_readable_fallback_decisions() {
        let index = std::collections::BTreeMap::from([("scale-x".into(), "x".into())]);
        let selected = std::collections::BTreeSet::from(["x".into()]);
        let normal = attitudes::ChangeSet {
            marker: "m2".into(),
            spaces: vec!["x".into()],
            reread_all: false,
        };
        let all = attitudes::ChangeSet {
            reread_all: true,
            ..normal.clone()
        };
        assert!(walk_is_scoped(Some(&normal), Some(&index), Some("m1")));
        assert!(!walk_is_scoped(Some(&all), Some(&index), Some("m1"))); // C1-SP AC2: reread-all takes the full walk.
        assert!(!walk_is_scoped(Some(&normal), None, Some("m1"))); // C1-SP AC3: missing index ignores the marker.
        assert!(!walk_is_scoped(Some(&normal), Some(&index), None));
        assert_eq!(
            usable_change_marker(Some(b"m1".to_vec()), true),
            Some("m1".into())
        );
        assert_eq!(usable_change_marker(Some(b"m1".to_vec()), false), None); // C1-SP AC3: lost index sends no marker.
        assert_eq!(usable_change_marker(Some(vec![0xff]), true), None);
        assert!(is_readable(Some(&selected), "x"));
        assert!(!is_readable(Some(&selected), "hidden")); // F-SAF-1: full walk never uses an excluded space.
        assert!(is_readable(None, "x")); // C1-SP failure falls back to checked C1 reads.
        let (saved_index, saved_marker) = committed_change_state(false, Some(&index), Some(&all));
        assert!(saved_index.is_none() && saved_marker.is_none()); // C1-SP AC3: incomplete walk holds both.
        let (saved_index, saved_marker) = committed_change_state(true, Some(&index), Some(&all));
        assert_eq!(saved_index, Some(&index));
        assert_eq!(saved_marker, Some("m2"));
        let (saved_index, saved_marker) = committed_change_state(true, None, Some(&normal));
        assert!(saved_index.is_none());
        assert_eq!(saved_marker, Some("m2")); // C1-SP AC1: unchanged scoped index needs no write.
    }

    #[test]
    fn s593_r1_failed_frame_reads_keep_index_until_recovered() {
        let mut index = std::collections::BTreeMap::from([("scale-x".into(), "x".into())]);
        let selected = std::collections::BTreeSet::from(["z".into()]);
        assert!(!is_readable(Some(&selected), "x")); // withdrawn X retains its old index entry.
        assert!(!update_index_from_frame(
            &mut index,
            "scale-x",
            None,
            Err("state_unavailable"),
            Some(&selected),
        ));
        assert_eq!(index["scale-x"], "x"); // F1.1: transient read cannot lose a scale.
        assert!(!update_index_from_frame(
            &mut index,
            "scale-x",
            None,
            Err("not_granted"),
            Some(&selected),
        ));
        assert_eq!(index["scale-x"], "x");
        assert!(update_index_from_frame(
            &mut index,
            "scale-x",
            Some("x"),
            Err("frame_missing"),
            None,
        ));
        assert!(!index.contains_key("scale-x")); // F1.1 P1.2: gone frames drop without holding the marker.
        index.insert("scale-x".into(), "x".into());
        assert!(update_index_from_frame(
            &mut index,
            "scale-x",
            None,
            Err("not_found"),
            None,
        ));
        assert!(!index.contains_key("scale-x"));
        assert!(update_index_from_frame(
            &mut index,
            "scale-z",
            None,
            Ok("z"),
            Some(&selected)
        ));
        assert_eq!(index["scale-z"], "z"); // C1-SP AC3: a readable frame re-indexes its scale.
        assert!(!update_index_from_frame(
            &mut index,
            "scale-z",
            Some("z"),
            Ok("y"),
            None
        ));
        assert_eq!(index["scale-z"], "z"); // a frame in another space holds the marker.
        assert!(update_index_from_frame(
            &mut index,
            "scale-h",
            None,
            Ok("hidden"),
            Some(&selected)
        ));
        assert!(!index.contains_key("scale-h")); // F-SAF-1: an unreadable space is not indexed.
    }

    #[test]
    fn s593_ac1_ac3_scoped_index_ignores_other_and_unreadable_spaces() {
        let mut index = (0..17)
            .map(|n| (format!("scale-{n}"), format!("space-{n}")))
            .collect::<std::collections::BTreeMap<_, _>>();
        index.insert("scale-hidden".into(), "hidden".into());
        let selected = std::collections::BTreeSet::from(["space-7".to_string()]);
        assert_eq!(
            scoped_scales(&index, &selected),
            std::collections::BTreeMap::from([(
                "space-7".to_string(),
                vec!["scale-7".to_string()]
            ),])
        ); // C1-SP F-SAF-1: the checked space set bounds every indexed scale.
    }

    #[test]
    fn s498_r1_f1_1_a_rating_staged_during_share_survives_confirmation() {
        let sent = shared::Staged {
            scale: "scale".into(),
            entry: "first".into(),
            dimension: "importance".into(),
            value: "7000".into(),
            basis: "opinion".into(),
        };
        let later = shared::Staged {
            entry: "second".into(),
            value: "9000".into(),
            ..sent.clone()
        };
        let state = std::cell::RefCell::new(vec![sent.clone()]);
        let result = ready(send_staged_then_keep_new(
            &[sent],
            || async {
                let current = state.borrow().clone();
                *state.borrow_mut() = shared::stage(current, later.clone());
                Ok(())
            },
            || Ok(state.borrow().clone()),
            |kept| {
                *state.borrow_mut() = kept;
                Ok(())
            },
        ));
        assert_eq!(result, Ok(()));
        assert_eq!(*state.borrow(), [later]); // F-SHA-2: a concurrent new rating stays staged.
    }

    #[test]
    fn s498_r1_identity_failure_cannot_create_or_authorize_an_empty_creator() {
        assert_eq!(
            caller::checked(Err::<String, _>(())),
            Err("caller_unavailable".into())
        );
        assert_eq!(
            caller::checked(Ok::<_, ()>(String::new())),
            Err("caller_unavailable".into())
        );
        assert_eq!(
            caller::checked(Ok::<_, ()>("page".into())),
            Ok("page".into())
        );
        assert!(matches!(
            local_role_failure("caller_unavailable"),
            attitudes::RoleFailureDetailed::Failed
        ));
    }

    #[test]
    fn s498_f_agt_1_local_role_refusal_and_failure_keep_distinct_types() {
        assert!(matches!(
            local_role_failure("creator_only"),
            attitudes::RoleFailureDetailed::Refused
        ));
        assert!(matches!(
            local_role_failure("not_in_shared_space"),
            attitudes::RoleFailureDetailed::Refused
        ));
        assert!(matches!(
            local_role_failure("state_unavailable"),
            attitudes::RoleFailureDetailed::Failed
        ));
    }

    pub fn ready<F: std::future::Future>(future: F) -> F::Output {
        let mut future = std::pin::pin!(future);
        let mut context = std::task::Context::from_waker(std::task::Waker::noop());
        match future.as_mut().poll(&mut context) {
            std::task::Poll::Ready(value) => value,
            std::task::Poll::Pending => panic!("a test-only future waited on the host"),
        }
    }

    #[test]
    fn s401_r1_f1_2_a_non_page_rate_in_a_shared_space_is_shared_page_only_for_both_draft_values() {
        // S401-3: the shared-space check comes before the stated-rating check.
        for draft in [true, false] {
            assert_eq!(
                rate_refusal(true, "local/rating-consumer", draft),
                Some("shared_page_only")
            );
            assert_eq!(
                rate_refusal(true, "agent:laptop", draft),
                Some("shared_page_only")
            );
        }
        assert_eq!(rate_refusal(true, "page", true), None);
        assert_eq!(
            rate_refusal(true, "page", false),
            Some("caller_requires_draft")
        );
        assert_eq!(
            rate_refusal(false, "agent:laptop", false),
            Some("caller_requires_draft")
        );
        assert_eq!(rate_refusal(false, "agent:laptop", true), None);
        assert_eq!(rate_refusal(false, "local/rating", false), None);
    }

    #[test]
    fn s628_ac3_direct_calls_refuse_toolset_and_shared_space() {
        assert_eq!(
            direct_rate_refusal(false, "agent:laptop", "self"),
            Some("caller_requires_draft")
        );
        assert_eq!(
            direct_rate_refusal(true, "local/triage", "agent"),
            Some("shared_page_only")
        );
        assert_eq!(
            direct_rate_refusal(false, "page", "agent"),
            Some("caller_requires_draft")
        );
        assert_eq!(direct_rate_refusal(false, "local/triage", "self"), None);
        assert_eq!(direct_rate_refusal(false, "page", "self"), None);
        assert_eq!(
            direct_rate_refusal(false, "agent:laptop", "agent"),
            Some("caller_requires_draft")
        );
        assert_eq!(
            direct_rate_refusal(false, "local/triage", "forged"),
            Some("invalid_voice")
        );
        assert_eq!(
            direct_rate_refusal(false, "unverified", "self"),
            Some("caller_unavailable")
        );
    }

    #[test]
    fn s649_ac2_self_identity_failure_refuses_without_a_local_fallback() {
        assert_eq!(
            caller::checked_self(Err::<String, _>("missing")),
            Err("self_identity_unavailable".into())
        );
        assert_eq!(
            caller::checked_self(Ok::<_, String>(String::new())),
            Err("self_identity_unavailable".into())
        );
    }

    #[test]
    fn s628_r1_mod_identity_follows_c1_named_mod_grammar() {
        for identity in ["local/rating", "civic-tech/triage_2.0", "A1/b-2"] {
            assert!(valid_mod_identity(identity), "{identity}");
        }
        for identity in [
            "local/a b",
            "local/-bad",
            "-local/mod",
            "local/x/y",
            "local/é",
            "local/",
            "/mod",
        ] {
            assert!(!valid_mod_identity(identity), "{identity}");
        }
        assert!(!valid_mod_identity(&format!("local/{}", "x".repeat(251))));
    }

    #[test]
    fn s628_ac2_agent_assessment_needs_creator_judge_dimension() {
        let frame = json!({"agent_judges":[{"mod":"local/triage","dimension":"effort"}]});
        assert!(agent_judge(&frame, "local/triage", "effort"));
        assert!(!agent_judge(&frame, "local/triage", "importance"));
        assert!(!agent_judge(&frame, "local/other", "effort"));
    }

    #[test]
    fn s422_2_ac4_declares_once_on_not_declared_in_a_shared_space() {
        let declared = std::cell::Cell::new(0);
        let reads = std::cell::Cell::new(0);
        let read = async || {
            reads.set(reads.get() + 1);
            if declared.get() == 0 {
                Err::<u8, String>("not_declared".into())
            } else {
                Err("not_granted".into())
            }
        };
        let declare = async || {
            declared.set(declared.get() + 1);
            Ok(())
        };
        // F-SHA-1: a joined member's first read declares, then reads again once.
        assert_eq!(
            ready(declared_on_need(true, declare, read)),
            Err("not_granted".into())
        );
        assert_eq!((declared.get(), reads.get()), (1, 2));
    }

    #[test]
    fn s422_2_ac4_a_local_space_or_another_refusal_declares_nothing() {
        let never = async || -> Result<(), String> { panic!("declared") };
        assert_eq!(
            ready(declared_on_need(false, never, async || Err::<u8, String>(
                "not_declared".into()
            ))),
            Err("not_declared".into())
        );
        assert_eq!(
            ready(declared_on_need(true, never, async || Err::<u8, String>(
                "not_granted".into()
            ))),
            Err("not_granted".into())
        );
        assert_eq!(ready(declared_on_need(true, never, async || Ok(7))), Ok(7));
    }

    #[test]
    fn s422_2_ac4_a_failed_declare_is_returned() {
        assert_eq!(
            ready(declared_on_need(
                true,
                async || Err("declaration_too_large".into()),
                async || Err::<u8, String>("not_declared".into())
            )),
            Err("declaration_too_large".into())
        );
    }

    #[test]
    fn opening_rejects_zero_dimension_weight() {
        let frame = api::Frame {
            title: "Weights".into(),
            purpose: String::new(),
            open_entries: true,
            preset: None,
            archived: false,
            muted: Vec::new(),
        };
        let dimension = api::Dimension {
            id: String::new(),
            name: "Importance".into(),
            description: "How much it matters".into(),
            low: "little".into(),
            high: "much".into(),
            direction: api::Direction::Value,
            weight: 0,
            dropped: false,
        };
        assert_eq!(
            ready(<Mod as api::Guest>::open_scale(
                "space".into(),
                frame,
                vec![dimension]
            )),
            Err("invalid_dimension".into())
        ); // F-SCL-2: a dimension's weight must be above zero
    }

    #[test]
    fn agent_decline_is_visible_but_not_counted() {
        let decline = attitude("agent:rater", "opinion", "stated", b"declined");
        let history = rating_history(&decline);
        assert_eq!(history.value, None); // F-RAT-4: the agent decline stays empty
        assert_eq!(history.voice, "agent:rater"); // F-RAT-4: the declining voice remains visible
        let records =
            std::collections::BTreeMap::from([(("entry".into(), "dim".into()), vec![decline])]);
        let entries = [api::Entry {
            id: "entry".into(),
            subject: "item".into(),
            title: "Idea".into(),
            body: String::new(),
            link: None,
            origin: "page".into(),
        }];
        let dimensions = [api::Dimension {
            id: "dim".into(),
            name: "Importance".into(),
            description: String::new(),
            low: "low".into(),
            high: "high".into(),
            direction: api::Direction::Value,
            weight: 1000,
            dropped: false,
        }];
        let cells = cells_from_records(
            &entries,
            &dimensions,
            &json!({"muted":[],"roles":[]}),
            "scale",
            &records,
            api::Lens {
                population: api::Population::Both,
                basis: api::BasisFilter::Both,
            },
        );
        assert_eq!(cells[0].count, 0); // F-RAT-4: a decline does not count as a number
    }

    fn attitude(voice: &str, basis: &str, state: &str, value: &[u8]) -> attitudes::Attitude {
        attitudes::Attitude {
            id: "a1".into(),
            space: "s".into(),
            author: "self".into(),
            voice: voice.into(),
            subject: "cell".into(),
            kind: model::kind_score().into(),
            value: value.to_vec(),
            basis: basis.into(),
            prov: attitudes::Provenance {
                capability: "local/rating".into(),
                space: "s".into(),
                source: "test".into(),
            },
            seq: 1,
            state: state.into(),
        }
    }

    #[test]
    fn s297_ac2_a_space_print_changes_with_a_new_newer_or_removed_record() {
        let one = attitude("self", "opinion", "stated", b"5");
        let mut newer = one.clone();
        newer.seq = 2;
        let mut other = one.clone();
        other.id = "a2".into();
        let base = space_print(std::slice::from_ref(&one));
        assert_eq!(base, space_print(std::slice::from_ref(&one)));
        assert_ne!(base, space_print(&[newer]));
        assert_ne!(base, space_print(&[one.clone(), other.clone()]));
        assert_ne!(space_print(&[one.clone(), other.clone()]), base);
        assert_eq!(
            space_print(&[one.clone(), other.clone()]),
            space_print(&[other, one.clone()])
        );
        let mut foreign = one.clone();
        foreign.id = "a3".into();
        foreign.kind = "local/other#note".into();
        assert_eq!(base, space_print(&[one, foreign]));
    }

    #[test]
    fn s351_ac1_newest_override_by_seq_wins_and_a_cleared_one_gives_none() {
        let override_of = |subject: &str, seq: u64, value: &[u8]| {
            let mut record = attitude("agent:local/rating", "opinion", "stated", value);
            record.kind = model::kind_override().into();
            record.subject = subject.into();
            record.seq = seq;
            record
        };
        let mut score = override_of("entry-c", 9, br#"{"milli":7000}"#);
        score.kind = model::kind_score().into();
        let records = vec![
            override_of("entry-a", 5, br#"{"milli":8500}"#),
            override_of("entry-a", 2, br#"{"milli":1000}"#),
            override_of("entry-b", 3, br#"{"milli":4000}"#),
            override_of("entry-b", 4, br#"{"milli":null}"#),
            score,
        ];
        let newest = newest_overrides(records.clone());
        // F-SCO-5: the newest override by seq, not the last in C1's order; a cleared one shows none.
        assert_eq!(newest.get("entry-a"), Some(&8500));
        assert_eq!(newest.get("entry-b"), None);
        assert_eq!(newest.get("entry-c"), None);
        assert_eq!(
            newest_overrides(records.into_iter().rev().collect()),
            newest
        );
    }

    #[test]
    fn unreadable_page_draft_does_not_hide_other_work() {
        let mut bad = attitude("agent:local/rating", "opinion", "draft", b"5000");
        bad.subject = "unreadable".into();
        bad.prov.source = "rating page".into();
        let mut good = bad.clone();
        good.subject = "readable".into();
        let mut other_source = good.clone();
        other_source.subject = "other-source".into();
        other_source.prov.source = "test".into();
        let mut other_kind = good.clone();
        other_kind.subject = "other-kind".into();
        other_kind.kind = model::kind_override().into();
        let mut index = CellIndex::new();
        let drafts = [bad, good, other_source, other_kind];
        let cells = own_draft_cells(
            &drafts,
            "s",
            &mut index,
            &Taker::Page,
            |_, id, _| match id {
                "unreadable" => Err("not_found".into()),
                "readable" => Ok(Some(("entry".into(), "dimension".into()))),
                other => Ok(Some(("wrong".into(), other.into()))),
            },
        );
        assert_eq!(
            cells,
            std::collections::BTreeSet::from([("entry".into(), "dimension".into())])
        );
    }

    #[test]
    fn s377_ac1_an_mcp_caller_takes_work_as_its_own_host_identity() {
        // F-WRK-2 F-AGT-5: an MCP agent (host Caller::Agent) is `agent:<handle>` and takes as that.
        assert_eq!(
            taker_of("agent:laptop", "agent:laptop"),
            Ok(Taker::Caller("caller:agent:laptop; ".into()))
        );
        for other in [
            "agent:agent:laptop",
            "agent:other",
            "self",
            "agent:local/rating",
        ] {
            assert_eq!(
                taker_of("agent:laptop", other),
                Err("taker_mismatch".into())
            );
        }
    }

    #[test]
    fn s377_ac2_page_and_mod_takers_are_unchanged() {
        // F-WRK-2: the page takes as `self`, a mod as `agent:<identity>`; nobody else.
        assert_eq!(taker_of("page", "self"), Ok(Taker::Page));
        assert_eq!(
            taker_of("local/x", "agent:local/x"),
            Ok(Taker::Caller("caller:local/x; ".into()))
        );
        for (identity, taker) in [
            ("page", "agent:page"),
            ("local/x", "self"),
            ("local/x", "local/x"),
            ("local/x", "agent:local/y"),
            ("local/x", "agent:someone-else"),
        ] {
            assert_eq!(taker_of(identity, taker), Err("taker_mismatch".into()));
        }
    }

    #[test]
    fn s377_ac3_an_outside_takers_own_pending_draft_covers_its_cell() {
        let draft = |subject: &str, source: &str| {
            let mut record = attitude("agent:local/rating", "assessment", "draft", b"5000");
            record.subject = subject.into();
            record.prov.source = source.into();
            record
        };
        let drafts = [
            draft("mine", &caller_source("agent:laptop", "estimate")),
            draft("other-agent", &caller_source("agent:laptop-2", "estimate")),
            draft("page", "rating page"),
            draft("posing", "agent:laptop; estimate"),
        ];
        let resolve = |_: &str, id: &str, _: &mut CellIndex| Ok(Some((id.into(), "dim".into())));
        let taker = taker_of("agent:laptop", "agent:laptop").expect("own taker");
        let cells = own_draft_cells(&drafts, "s", &mut CellIndex::new(), &taker, resolve);
        // F-WRK-2 F-AGT-3: only this caller's drafts leave its list; another agent's and the
        // page's do not.
        assert_eq!(
            cells,
            std::collections::BTreeSet::from([("mine".into(), "dim".into())])
        );
        let page = own_draft_cells(&drafts, "s", &mut CellIndex::new(), &Taker::Page, resolve);
        // AC4: the page's view still counts only its own drafts.
        assert_eq!(
            page,
            std::collections::BTreeSet::from([("page".into(), "dim".into())])
        );
    }

    #[test]
    fn parse_rating_accepts_decline_and_milli() {
        assert_eq!(parse_rating(b"declined"), None);
        assert_eq!(parse_rating(b"7"), Some(7000));
        assert_eq!(parse_rating(b"7000"), Some(7000));
        assert_eq!(parse_rating(b"10"), None);
    }

    #[test]
    fn f_sco_6_divergence_reads_basis_lens_and_holds_at_two() {
        let mut opinion = attitude("self", "opinion", "stated", b"3000");
        opinion.id = "opinion".into();
        let mut assessment = attitude("self", "assessment", "stated", b"9000");
        assessment.id = "assessment".into();
        let mut agent = attitude("agent:rater", "opinion", "stated", b"5000");
        agent.id = "agent".into();
        let mut agent_assessment = attitude(
            "agent:local/rating/judge/p",
            "assessment",
            "stated",
            b"9000",
        );
        agent_assessment.id = "agent-assessment".into();
        let records = std::collections::BTreeMap::from([(
            ("entry".into(), "dim".into()),
            vec![opinion, assessment, agent, agent_assessment],
        )]);
        let entries = [api::Entry {
            id: "entry".into(),
            subject: "item".into(),
            title: "Idea".into(),
            body: "".into(),
            link: None,
            origin: "page".into(),
        }];
        let dimensions = [api::Dimension {
            id: "dim".into(),
            name: "importance".into(),
            description: "".into(),
            low: "low".into(),
            high: "high".into(),
            direction: api::Direction::Value,
            weight: 1000,
            dropped: false,
        }];
        let row = |basis| {
            cells_from_records(
                &entries,
                &dimensions,
                &json!({"muted":[],"roles":[{"name":"judge","profile":"p","dimension":"dim","judge":true}]}),
                "scale",
                &records,
                api::Lens {
                    population: api::Population::Both,
                    basis,
                },
            )[0]
            .divergence
        };
        assert!(row(api::BasisFilter::Opinions)); // F-SCO-6: the basis lens changes divergence
        assert!(!row(api::BasisFilter::Both));
        assert!(!row(api::BasisFilter::Assessments));
    }

    #[test]
    fn s600_2_ac1_ac2_people_first_chooses_numeric_person_per_cell() {
        let entries = [api::Entry {
            id: "entry".into(),
            subject: "item".into(),
            title: "Item".into(),
            body: "".into(),
            link: None,
            origin: "page".into(),
        }];
        let dimensions = ["a", "b", "c"].map(|id| api::Dimension {
            id: id.into(),
            name: id.into(),
            description: "".into(),
            low: "low".into(),
            high: "high".into(),
            direction: api::Direction::Value,
            weight: 1000,
            dropped: false,
        });
        let mut records = CellRecords::new();
        records.insert(
            ("entry".into(), "a".into()),
            vec![
                attitude("self", "opinion", "stated", b"3000"),
                attitude("agent:one", "opinion", "stated", b"7000"),
                attitude("agent:two", "opinion", "stated", b"9000"),
            ],
        );
        records.insert(
            ("entry".into(), "b".into()),
            vec![attitude("agent:one", "opinion", "stated", b"7000")],
        );
        records.insert(
            ("entry".into(), "c".into()),
            vec![
                attitude("self", "opinion", "stated", b"declined"),
                attitude("agent:one", "opinion", "stated", b"5000"),
            ],
        );
        let lens = api::Lens {
            population: api::Population::PeopleFirst,
            basis: api::BasisFilter::Both,
        };
        let rows = cells_from_records(
            &entries,
            &dimensions,
            &json!({"muted":[],"roles":[]}),
            "scale",
            &records,
            lens,
        );
        assert_eq!(
            rows.iter().map(|r| r.mean).collect::<Vec<_>>(),
            [Some(3.0), Some(7.0), Some(5.0)]
        ); // F-PF-1: one person wins; agents fill cells without a numeric person
        assert_eq!(
            rows.iter().map(|r| r.decided_by).collect::<Vec<_>>(),
            [
                Some(api::Population::People),
                Some(api::Population::Agents),
                Some(api::Population::Agents)
            ]
        ); // F-PF-2: each cell names its decider
        assert_eq!(rows[0].ratings.len(), 3); // F-PF-2: both agents remain readable behind the number
        assert!(
            rows.iter()
                .all(|row| row.lens.population == lens.population && row.lens.basis == lens.basis)
        ); // F-PF-2: cells echo the requested lens
        assert!(rows[0].divergence); // F-PF-3: disagreement survives precedence
        let view = api::ScaleView {
            id: "scale".into(),
            space: "s".into(),
            creator: "page".into(),
            frame: api::Frame {
                title: "Scale".into(),
                purpose: "".into(),
                open_entries: true,
                preset: None,
                archived: false,
                muted: Vec::new(),
            },
            dimensions: dimensions.to_vec(),
            entries: entries.to_vec(),
            roles: Vec::new(),
        };
        let scores = score_rows(
            &view,
            &json!({"muted":[],"roles":[]}),
            &records,
            &std::collections::BTreeMap::new(),
            lens,
        );
        assert_eq!(scores[0].score, Some(5.0)); // F-PF-1: the score averages the three independently chosen cells
        assert_eq!(scores[0].lens.population, lens.population); // F-PF-2: scores echo the selected population
        assert_eq!(scores[0].lens.basis, lens.basis); // F-PF-2: scores echo the selected basis
        assert_eq!(
            scores[0]
                .parts
                .iter()
                .map(|p| p.decided_by)
                .collect::<Vec<_>>(),
            [
                Some(api::Population::People),
                Some(api::Population::Agents),
                Some(api::Population::Agents)
            ]
        ); // F-PF-2: parts expose the same choices
        let work = cell_work(rows, lens);
        assert!(
            work.iter().all(
                |item| item.lens.population == lens.population && item.lens.basis == lens.basis
            )
        ); // F-PF-2: work items echo the requested lens
        assert!(work.iter().any(|item| item.dimension == "a"
            && item.need == "divergence"
            && item.decided_by == Some(api::Population::People))); // F-PF-3: divergence remains a person-decided work item
        assert!(work.iter().any(|item| item.dimension == "b"
            && item.need == "rate"
            && item.decided_by == Some(api::Population::Agents))); // F-PF-2: agent-decided work item keeps its decider
        assert!(
            work.iter()
                .all(|item| item.lens.basis == api::BasisFilter::Both)
        ); // F-PF-2: work keeps the requested basis.
        for (population, mean, decider) in [
            (api::Population::People, Some(3.0), api::Population::People),
            (api::Population::Agents, Some(8.0), api::Population::Agents),
            (
                api::Population::Both,
                Some(19.0 / 3.0),
                api::Population::Both,
            ),
        ] {
            let previous = api::Lens {
                population,
                basis: api::BasisFilter::Both,
            };
            let previous_row = cells_from_records(
                &entries,
                &dimensions,
                &json!({"muted":[],"roles":[]}),
                "scale",
                &records,
                previous,
            );
            assert_eq!(previous_row[0].mean, mean); // F-PF-4: existing lenses retain their arithmetic
            assert_eq!(previous_row[0].decided_by, Some(decider)); // F-PF-2: existing lenses name their actual decider
            let previous_score = score_rows(
                &view,
                &json!({"muted":[],"roles":[]}),
                &records,
                &std::collections::BTreeMap::new(),
                previous,
            );
            assert_eq!(previous_score[0].lens.population, previous.population); // F-PF-2: the old mixed lenses echo the requested population.
            assert_eq!(previous_score[0].lens.basis, previous.basis);
            if population == api::Population::People {
                assert_eq!(previous_score[0].score, Some(3.0)); // F-PF-4: people-only score keeps its own one populated side.
            }
        }
        let filtered = api::Lens {
            population: api::Population::PeopleFirst,
            basis: api::BasisFilter::Assessments,
        };
        let assessed = cells_from_records(
            &entries,
            &dimensions,
            &json!({"muted":[],"roles":[]}),
            "scale",
            &records,
            filtered,
        );
        assert!(assessed.iter().all(|row| row.mean.is_none()
            && row.decided_by.is_none()
            && row.lens.population == filtered.population
            && row.lens.basis == filtered.basis)); // F-PF-1 F-PF-2: basis is applied before precedence and echoed.
    }

    #[test]
    fn s600_2_ac3_people_first_split_and_quadrant_follow_the_deciding_population() {
        let entry = api::Entry {
            id: "entry".into(),
            subject: "item".into(),
            title: "Item".into(),
            body: String::new(),
            link: None,
            origin: "page".into(),
        };
        let dimensions = ["importance", "urgency", "confidence"].map(|name| api::Dimension {
            id: name.into(),
            name: name.into(),
            description: String::new(),
            low: "low".into(),
            high: "high".into(),
            direction: api::Direction::Value,
            weight: 1000,
            dropped: false,
        });
        let frame = api::Frame {
            title: "Scale".into(),
            purpose: String::new(),
            open_entries: true,
            preset: None,
            archived: false,
            muted: Vec::new(),
        };
        let view = api::ScaleView {
            id: "scale".into(),
            space: "s".into(),
            creator: "page".into(),
            frame,
            dimensions: dimensions.to_vec(),
            entries: vec![entry],
            roles: Vec::new(),
        };
        let mut second_person = attitude("self", "opinion", "stated", b"7000");
        second_person.author = "other".into();
        let records = CellRecords::from([
            (
                ("entry".into(), "importance".into()),
                vec![
                    attitude("self", "opinion", "stated", b"3000"),
                    attitude("agent:one", "opinion", "stated", b"9000"),
                ],
            ),
            (
                ("entry".into(), "urgency".into()),
                vec![
                    attitude("self", "opinion", "stated", b"7000"),
                    attitude("agent:one", "opinion", "stated", b"1000"),
                ],
            ),
            (
                ("entry".into(), "confidence".into()),
                vec![
                    attitude("self", "opinion", "stated", b"3000"),
                    second_person,
                    attitude("agent:one", "opinion", "stated", b"5000"),
                ],
            ),
        ]);
        let frame = json!({"muted":[],"roles":[]});
        let lens = api::Lens {
            population: api::Population::PeopleFirst,
            basis: api::BasisFilter::Both,
        };
        let cells = cells_from_records(
            &view.entries,
            &view.dimensions,
            &frame,
            &view.id,
            &records,
            lens,
        );
        assert_eq!(
            cells.iter().map(|row| row.split).collect::<Vec<_>>(),
            [false, false, true]
        ); // F-PF-1: only selected people can split a person-decided cell
        assert!(
            cells
                .iter()
                .all(|row| row.decided_by == Some(api::Population::People))
        ); // F-PF-2: people decide each populated cell
        let scores = score_rows(
            &view,
            &frame,
            &records,
            &std::collections::BTreeMap::new(),
            lens,
        );
        assert_eq!(scores[0].quadrant.as_deref(), Some("delegate")); // F-PF-1: quadrant uses the selected people's importance and urgency
        assert_eq!(scores[0].splits, ["confidence"]); // F-PF-1: only the selected spread reaches the score row
        assert!(
            cell_work(cells, lens)
                .iter()
                .any(|item| item.dimension == "confidence" && item.need == "split")
        ); // F-WRK-1: the split has a work item.
        let both = api::Lens {
            population: api::Population::Both,
            basis: api::BasisFilter::Both,
        };
        let combined = score_rows(
            &view,
            &frame,
            &records,
            &std::collections::BTreeMap::new(),
            both,
        );
        assert_eq!(combined[0].quadrant.as_deref(), Some("schedule")); // F-PF-4: both still uses both populations
    }

    #[test]
    fn accepted_honors_state_mute_lens_and_judge_dimension() {
        let lens = api::Lens {
            population: api::Population::Both,
            basis: api::BasisFilter::Both,
        };
        let frame = json!({"muted":["agent:other"], "roles":[
            {"name":"judge", "profile":"p", "dimension":"effort", "judge":true}]});
        assert!(!accepted(
            &attitude("self", "opinion", "draft", b"7000"),
            lens,
            &frame,
            "scale",
            "effort"
        ));
        assert!(!accepted(
            &attitude("agent:other", "opinion", "stated", b"7000"),
            lens,
            &frame,
            "scale",
            "effort"
        ));
        assert!(!accepted(
            &attitude(
                "agent:local/rating/judge/p",
                "assessment",
                "stated",
                b"7000"
            ),
            lens,
            &frame,
            "scale",
            "importance"
        ));
        assert!(accepted(
            &attitude(
                "agent:local/rating/judge/p",
                "assessment",
                "stated",
                b"7000"
            ),
            lens,
            &frame,
            "scale",
            "effort"
        ));
        assert!(!accepted(
            &attitude("self", "opinion", "stated", b"7000"),
            api::Lens {
                population: api::Population::Agents,
                basis: api::BasisFilter::Both
            },
            &frame,
            "scale",
            "effort"
        ));
    }

    #[test]
    fn unscored_place_uses_hidden_agent_score_before_rating_count() {
        let row = |subject: &str| api::ScoreRow {
            subject: subject.into(),
            score: None,
            override_value: None,
            place: None,
            value: None,
            factor: None,
            cost: None,
            parts: Vec::new(),
            missing: Vec::new(),
            splits: Vec::new(),
            divergences: Vec::new(),
            quadrant: None,
            lens: api::Lens {
                population: api::Population::Both,
                basis: api::BasisFilter::Both,
            },
        };
        let counts = std::collections::BTreeMap::from([("a".into(), 9), ("b".into(), 1)]);
        let hidden =
            std::collections::BTreeMap::from([("a".into(), Some(1.0)), ("b".into(), Some(4.0))]);
        assert_eq!(
            compare_score_rows(&row("b"), &row("a"), &counts, &hidden),
            std::cmp::Ordering::Less
        );
    }

    fn score_row(subject: &str, score: Option<f64>, override_value: Option<i64>) -> api::ScoreRow {
        api::ScoreRow {
            subject: subject.into(),
            score,
            override_value: override_value.map(|n| n.try_into().unwrap_or_default()),
            place: None,
            value: None,
            factor: None,
            cost: None,
            parts: Vec::new(),
            missing: Vec::new(),
            splits: Vec::new(),
            divergences: Vec::new(),
            quadrant: None,
            lens: api::Lens {
                population: api::Population::Both,
                basis: api::BasisFilter::Both,
            },
        }
    }

    #[test]
    fn f_sco_1_score_rows_order_scored_before_unscored_then_by_score_count_subject() {
        use std::cmp::Ordering::{Greater, Less};
        let counts = std::collections::BTreeMap::from([("a".into(), 1), ("b".into(), 5)]);
        let hidden = std::collections::BTreeMap::new();
        let cmp = |a: &api::ScoreRow, b: &api::ScoreRow| compare_score_rows(a, b, &counts, &hidden);
        // (Some, None) and (None, Some): a scored row comes first.
        assert_eq!(
            cmp(
                &score_row("a", Some(1.0), None),
                &score_row("b", None, None)
            ),
            Less
        );
        assert_eq!(
            cmp(
                &score_row("a", None, None),
                &score_row("b", Some(1.0), None)
            ),
            Greater
        );
        // (Some, Some): higher score first; an override replaces the score.
        assert_eq!(
            cmp(
                &score_row("a", Some(2.0), None),
                &score_row("b", Some(1.0), None)
            ),
            Less
        );
        assert_eq!(
            cmp(
                &score_row("a", Some(9.0), Some(1000)),
                &score_row("b", Some(2.0), None)
            ),
            Greater
        );
        // Equal scores: more ratings first, then the subject name.
        assert_eq!(
            cmp(
                &score_row("a", Some(1.0), None),
                &score_row("b", Some(1.0), None)
            ),
            Greater // F-SCO-1: an equal score with fewer ratings places later
        );
        let same = std::collections::BTreeMap::new();
        assert_eq!(
            compare_score_rows(
                &score_row("a", Some(1.0), None),
                &score_row("b", Some(1.0), None),
                &same,
                &hidden
            ),
            Less
        );
    }

    #[test]
    fn two_authors_with_self_voice_both_count() {
        let mut records = VoiceRecords::new();
        let mut first = attitude("self", "opinion", "stated", b"3000");
        first.author = "alice".into();
        first.seq = 1;
        let mut second = attitude("self", "opinion", "stated", b"7000");
        second.author = "bob".into();
        second.seq = 2;
        insert_latest(&mut records, first.clone());
        insert_latest(&mut records, second);
        first.seq = 3;
        first.value = b"5000".to_vec();
        insert_latest(&mut records, first);
        assert_eq!(records.len(), 2);
        assert_eq!(records[&("alice".into(), "self".into())].value, b"5000");
        assert_eq!(records[&("bob".into(), "self".into())].value, b"7000");
    }

    /// Three fixture homes of one shared space, as attitudes' C10 contract tests read them: Dana
    /// (the creator), Ana and Bo; keys are RFC 8032 test keys (attitudes design/sharing/DESIGN.md).
    mod three_homes {
        use super::*;

        pub const DANA: &str = "8iybxo9eeqriirizbkuw4g56z1qjomgxf5njpdgy3ik9nkzwcagy";
        pub const ANA: &str = "47pjoycnsrfmxikm95jh13y88e8qnhzu5kungjpxyepgt7a8krpy";
        pub const BO: &str = "9teh5dundno48dprx5eyrc8omyrbp5euze3o8mn77qetk1rooy1o";
        pub const SPACE: &str = "shared:8iybxo9eeqriirizbkuw4g56z1qjomgxf5njpdgy3ik9nkzwcagy.00112233445566778899aabbccddeeff";

        pub fn id(kind: &str, key: &str, n: u32) -> String {
            format!("{kind}:{key}.{n}")
        }

        /// One member's current rating from their batch `seq`, on their own cell subject `n`.
        pub fn rating(author: &str, seq: u64, n: u32, value: &[u8]) -> attitudes::Attitude {
            attitudes::Attitude {
                id: format!("{author}/{seq}/{n}"),
                space: SPACE.into(),
                author: author.into(),
                voice: "self".into(),
                subject: id(model::kind_cell(), author, n),
                kind: model::kind_score().into(),
                value: value.to_vec(),
                basis: "opinion".into(),
                prov: attitudes::Provenance {
                    capability: "local/rating".into(),
                    space: SPACE.into(),
                    source: "rating page".into(),
                },
                seq,
                state: "stated".into(),
            }
        }

        /// Dana's scale: two entries, importance (VALUE) and effort (COST).
        pub fn view() -> api::ScaleView {
            let dim = |n: u32, name: &str, direction: api::Direction| api::Dimension {
                id: id(model::kind_dimension(), DANA, n),
                name: name.into(),
                description: String::new(),
                low: "low".into(),
                high: "high".into(),
                direction,
                weight: 1000,
                dropped: false,
            };
            let entry = |n: u32, title: &str| api::Entry {
                id: id(model::kind_entry(), DANA, n),
                subject: id(model::kind_item(), DANA, n),
                title: title.into(),
                body: String::new(),
                link: None,
                origin: "local/rating".into(),
            };
            api::ScaleView {
                id: id(model::kind_scale(), DANA, 1),
                space: SPACE.into(),
                creator: DANA.into(),
                frame: api::Frame {
                    title: "What next".into(),
                    purpose: String::new(),
                    open_entries: false,
                    preset: None,
                    archived: false,
                    muted: Vec::new(),
                },
                dimensions: vec![
                    dim(2, "importance", api::Direction::Value),
                    dim(3, "effort", api::Direction::Cost),
                ],
                entries: vec![entry(4, "Ship weekly"), entry(5, "Fix search")],
                roles: Vec::new(),
            }
        }

        /// The cell refs of each member's own cell subjects: (member, n) -> (entry, dimension).
        pub fn refs(subject: &str) -> Option<(String, String)> {
            let view = view();
            let n: usize = subject.rsplit_once('.')?.1.parse().ok()?;
            let (entry, dim) = (n / 10, n % 10);
            Some((
                view.entries.get(entry)?.id.clone(),
                view.dimensions.get(dim)?.id.clone(),
            ))
        }

        /// Every member's batch: cell n = 10 × entry + dimension.
        pub fn records() -> Vec<attitudes::Attitude> {
            vec![
                rating(DANA, 2, 0, b"7000"),
                rating(DANA, 2, 1, b"2000"),
                rating(DANA, 2, 10, b"3000"),
                rating(DANA, 2, 11, b"5000"),
                rating(ANA, 1, 0, b"9000"),
                rating(ANA, 1, 1, b"4000"),
                rating(ANA, 1, 10, b"1000"),
                rating(BO, 3, 0, b"2000"),
                rating(BO, 3, 1, b"3000"),
                rating(BO, 3, 10, b"8000"),
                rating(BO, 3, 11, b"declined"),
            ]
        }

        pub fn both() -> api::Lens {
            api::Lens {
                population: api::Population::Both,
                basis: api::BasisFilter::Both,
            }
        }
    }

    #[test]
    fn s401_2_ac2_three_members_own_cell_subjects_form_one_cell() {
        use three_homes::*;
        let cells = group_cells(records(), |id| Ok(refs(id))).expect("grouped");
        let view = view();
        let key = (view.entries[0].id.clone(), view.dimensions[0].id.clone());
        let authors: Vec<&str> = cells[&key].iter().map(|r| r.author.as_str()).collect();
        assert_eq!(authors, [ANA, DANA, BO]); // F-SHA-3: every member's current rating, one per author
        let rows = cells_from_records(
            &view.entries,
            &view.dimensions,
            &json!({"muted":[],"roles":[]}),
            &view.id,
            &cells,
            both(),
        );
        assert_eq!(rows[0].count, 3); // F-SHA-3: three members, three ratings in the cell
        assert_eq!(
            rows[0].ratings.iter().map(|r| r.seq).collect::<Vec<_>>(),
            [1, 2, 3]
        ); // F-SHA-3: each rating names the batch it came from
        assert!(rows[0].split); // F-SHA-3: {7, 9, 2} splits across people
    }

    #[test]
    fn s401_2_ac3_every_home_with_the_same_batches_computes_the_same_numbers() {
        use three_homes::*;
        let view = view();
        let frame = json!({"muted":[],"roles":[]});
        let overrides = std::collections::BTreeMap::new();
        // Each home reads the same accepted batches; only the order C1 lists them in could differ.
        let mut reversed = records();
        reversed.reverse();
        let homes = [records(), reversed];
        let outputs: Vec<(Vec<api::CellRow>, Vec<api::ScoreRow>)> = homes
            .into_iter()
            .map(|batch| {
                let cells = group_cells(batch, |id| Ok(refs(id))).expect("grouped");
                (
                    cells_from_records(
                        &view.entries,
                        &view.dimensions,
                        &frame,
                        &view.id,
                        &cells,
                        both(),
                    ),
                    score_rows(&view, &frame, &cells, &overrides, both()),
                )
            })
            .collect();
        let bits = |rows: &[api::ScoreRow]| {
            rows.iter()
                .map(|row| (row.subject.clone(), row.score.map(f64::to_bits), row.place))
                .collect::<Vec<_>>()
        };
        assert_eq!(bits(&outputs[0].1), bits(&outputs[1].1)); // F-SHA-3: same scores to the last digit (A7)
        assert_eq!(
            outputs[0]
                .0
                .iter()
                .map(|c| (
                    c.count,
                    c.mean.map(f64::to_bits),
                    c.spread.to_bits(),
                    c.split
                ))
                .collect::<Vec<_>>(),
            outputs[1]
                .0
                .iter()
                .map(|c| (
                    c.count,
                    c.mean.map(f64::to_bits),
                    c.spread.to_bits(),
                    c.split
                ))
                .collect::<Vec<_>>()
        ); // F-SHA-3: same cells and splits on every home
        // Ship weekly: value mean(7, 9, 2) = 6, cost mean(2, 4, 3) = 3, score 2.
        assert_eq!(outputs[0].1[0].score, Some(2.0)); // F-SHA-3: the score over all three members
    }

    #[test]
    fn s600_2_ac4_people_first_is_identical_on_homes_with_same_batches() {
        use three_homes::*;
        let view = view();
        let frame = json!({"muted":[],"roles":[]});
        let lens = api::Lens {
            population: api::Population::PeopleFirst,
            basis: api::BasisFilter::Both,
        };
        let mut backwards = records();
        backwards.reverse();
        let scores = [records(), backwards]
            .into_iter()
            .map(|batch| {
                let cells = group_cells(batch, |id| Ok(refs(id))).expect("grouped");
                score_rows(
                    &view,
                    &frame,
                    &cells,
                    &std::collections::BTreeMap::new(),
                    lens,
                )
                .into_iter()
                .map(|row| row.score.map(f64::to_bits))
                .collect::<Vec<_>>()
            })
            .collect::<Vec<_>>();
        assert_eq!(scores[0], scores[1]); // F-PF-4: same shared batches yield the same numbers on every home
        assert_eq!(scores[0][0], Some(2.0f64.to_bits())); // F-PF-4: identical people-first numbers are pinned to the hand-calculated score
    }

    #[test]
    fn s401_2_ac4_a_member_without_a_batch_leaves_their_cells_empty() {
        use three_homes::*;
        let view = view();
        let only_dana_and_bo: Vec<_> = records().into_iter().filter(|r| r.author != ANA).collect();
        let cells = group_cells(only_dana_and_bo, |id| Ok(refs(id))).expect("grouped");
        let rows = cells_from_records(
            &view.entries,
            &view.dimensions,
            &json!({"muted":[],"roles":[]}),
            &view.id,
            &cells,
            both(),
        );
        assert_eq!(rows[0].count, 2); // F-SHA-4: a missing member adds no rating
        assert!(rows[0].ratings.iter().all(|r| r.author != ANA)); // F-SHA-4: nothing stands in for them
        assert_eq!(rows[3].count, 1); // F-SHA-4: Bo declined, Ana is missing: only Dana's number counts
        assert_eq!(rows[3].mean, Some(5.0)); // F-RAT-2: a missing rating is no rating, never a middle value
    }

    #[test]
    fn s401_2_ac1_ac5_the_creator_of_a_shared_scale_is_its_maker_key() {
        use three_homes::*;
        let scale = id(model::kind_scale(), DANA, 1);
        assert_eq!(shared::maker(&scale), Some(DANA)); // F-SHA-1: get gives the maker key as creator
        assert!(!shared::frames(SPACE, &scale, ANA)); // F-SHA-1: Ana's frame, dim or entry on Dana's scale is ignored
        assert!(shared::frames(SPACE, &scale, DANA)); // F-SHA-1: Dana's counts
    }

    #[test]
    fn s401_2_own_rating_in_a_shared_space_is_this_homes_key() {
        use three_homes::*;
        let bo = rating(BO, 3, 0, b"2000");
        assert!(own_rating(&bo, Some(BO))); // F-RAT-3: Bo's home counts Bo's rating as his own
        assert!(!own_rating(&bo, Some(ANA))); // F-RAT-3: on Ana's home it is another member's
        assert!(own_rating(
            &attitude("self", "opinion", "stated", b"5"),
            None
        )); // a local space is unchanged
    }

    #[test]
    fn s401_3_ac6_a_shared_space_lists_the_scales_its_makers_framed() {
        use three_homes::*;
        let frame = |subject: String, author: &str| attitudes::Attitude {
            subject,
            author: author.into(),
            kind: model::kind_frame().into(),
            ..rating(author, 1, 0, b"{}")
        };
        let dana = id(model::kind_scale(), DANA, 1);
        let records = [
            frame(dana.clone(), DANA),
            frame(dana.clone(), BO),
            frame(id(model::kind_scale(), DANA, 9), ANA),
        ];
        assert_eq!(shared_scales(SPACE, &records), [dana]); // F-SHA-5: each scale of the space, framed by its maker, hears a new batch
    }

    #[test]
    fn s401_3_ac4_a_staged_rating_shows_as_pending_and_counts_nowhere() {
        use three_homes::*;
        let view = view();
        let cells = group_cells(records(), |id| Ok(refs(id))).expect("grouped");
        let mut rows = cells_from_records(
            &view.entries,
            &view.dimensions,
            &json!({"muted":[],"roles":[]}),
            &view.id,
            &cells,
            both(),
        );
        let before = (rows[3].count, rows[3].mean);
        let staged = shared::Staged {
            scale: view.id.clone(),
            entry: view.entries[1].id.clone(),
            dimension: view.dimensions[1].id.clone(),
            value: "9000".into(),
            basis: "opinion".into(),
        };
        add_staged(&mut rows, &view.entries, &[staged], ANA);
        let pending = rows[3].ratings.last().expect("pending row");
        assert_eq!(
            (pending.state.as_str(), pending.author.as_str()),
            ("pending", ANA)
        ); // F-SHA-2: the person's own, on this home only
        assert_eq!(pending.value, Some(9000));
        assert_eq!((rows[3].count, rows[3].mean), before); // F-SHA-3: a staged rating is in no count or mean
    }

    #[test]
    fn s401_3_ac3_one_share_carries_every_staged_rating_as_self_statements() {
        use three_homes::*;
        let view = view();
        let staged: Vec<shared::Staged> = [(0, 0, "7000"), (1, 1, "declined")]
            .iter()
            .map(|(e, d, v)| shared::Staged {
                scale: view.id.clone(),
                entry: view.entries[*e].id.clone(),
                dimension: view.dimensions[*d].id.clone(),
                value: (*v).into(),
                basis: "opinion".into(),
            })
            .collect();
        let changes = share_changes(&staged, |rating| {
            Ok(format!(
                "{}:{ANA}.{}",
                model::kind_cell(),
                rating.dimension.len()
            ))
        })
        .expect("changes");
        assert_eq!(changes.len(), 2); // F-SHA-2: one share, every staged rating
        let sharing::ShareChange::State(first) = &changes[0] else {
            panic!("a statement");
        };
        assert_eq!(
            (
                first.kind.as_str(),
                first.value.as_slice(),
                first.source.as_str()
            ),
            (model::kind_score(), b"7000".as_slice(), "rating page")
        ); // F-SHA-2: the person's rating as rating stores it
        assert!(shared::maker(&first.subject) == Some(ANA)); // F-SHA-2: on this home's own cell
        assert_eq!(
            share_changes(&staged, |_| Err("refused".into())).err(),
            Some("refused".into())
        ); // F-SHA-2: a failure before the share sends nothing
    }
}
