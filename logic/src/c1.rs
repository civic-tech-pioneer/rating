//! Borrowed arguments for the async C1 imports, owned by design/TECHNICAL.md section 7.

pub mod api {
    use crate::mods::attitudes::api as raw;
    pub use crate::mods::attitudes::api::{
        Attitude, ChangeSet, RoleFailureDetailed, SourceProvenance, StatementAttribution,
        SubjectRecord,
    };
    #[cfg(test)]
    pub use raw::Provenance;

    pub async fn changed_spaces(marker: Option<&str>) -> Result<raw::ChangeSet, String> {
        raw::changed_spaces(marker.map(str::to_string)).await
    }

    pub async fn declare(reads: &[String], writes: &[String]) -> Result<(), String> {
        raw::declare(reads.to_vec(), writes.to_vec()).await
    }
    pub async fn subject(
        space: &str,
        kind: &str,
        title: &str,
        body: &str,
        refs: &[String],
    ) -> Result<String, String> {
        raw::subject(
            space.into(),
            kind.into(),
            title.into(),
            body.into(),
            refs.to_vec(),
        )
        .await
    }
    pub async fn get(id: &str) -> Result<Option<SubjectRecord>, String> {
        raw::get(id.into()).await
    }
    pub async fn current(
        space: &str,
        kinds: &[String],
        subjects: Option<&[String]>,
    ) -> Result<Vec<Attitude>, String> {
        raw::current(
            space.into(),
            kinds.to_vec(),
            subjects.map(<[String]>::to_vec),
        )
        .await
    }
    pub async fn state(
        space: &str,
        subject: &str,
        kind: &str,
        value: &[u8],
        basis: &str,
        prov: &SourceProvenance,
        voice: &str,
    ) -> Result<String, String> {
        raw::state(
            space.into(),
            subject.into(),
            kind.into(),
            value.to_vec(),
            basis.into(),
            prov.clone(),
            voice.into(),
        )
        .await
    }
    #[expect(
        clippy::too_many_arguments,
        reason = "matches the provider WIT call exactly"
    )]
    pub async fn state_as(
        space: &str,
        subject: &str,
        kind: &str,
        value: &[u8],
        basis: &str,
        prov: &SourceProvenance,
        voice: &str,
        named_mod: Option<&str>,
    ) -> Result<String, String> {
        raw::state_as(
            space.into(),
            subject.into(),
            kind.into(),
            value.to_vec(),
            basis.into(),
            prov.clone(),
            voice.into(),
            named_mod.map(str::to_string),
        )
        .await
    }
    pub async fn attributions(
        space: &str,
        ids: &[String],
    ) -> Result<Vec<raw::StatementAttribution>, String> {
        raw::attributions(space.into(), ids.to_vec()).await
    }
    pub async fn draft(
        space: &str,
        subject: &str,
        kind: &str,
        value: &[u8],
        basis: &str,
        prov: &SourceProvenance,
        voice: &str,
    ) -> Result<String, String> {
        raw::draft(
            space.into(),
            subject.into(),
            kind.into(),
            value.to_vec(),
            basis.into(),
            prov.clone(),
            voice.into(),
        )
        .await
    }
    pub async fn retract(
        space: &str,
        subject: &str,
        kind: &str,
        voice: &str,
    ) -> Result<(), String> {
        raw::retract(space.into(), subject.into(), kind.into(), voice.into()).await
    }
    pub async fn retract_as(
        space: &str,
        subject: &str,
        kind: &str,
        voice: &str,
        named_mod: Option<&str>,
    ) -> Result<(), String> {
        raw::retract_as(
            space.into(),
            subject.into(),
            kind.into(),
            voice.into(),
            named_mod.map(str::to_string),
        )
        .await
    }
    pub async fn drafts(space: &str) -> Result<Vec<Attitude>, String> {
        raw::drafts(space.into()).await
    }
    pub async fn declare_role(
        name: &str,
        profile: &str,
        worklist: &str,
        item_kind: &str,
        output_kind: &str,
        basis: &str,
        mode: &str,
    ) -> Result<(), String> {
        raw::declare_role(
            name.into(),
            profile.into(),
            worklist.into(),
            item_kind.into(),
            output_kind.into(),
            basis.into(),
            mode.into(),
        )
        .await
    }
    pub async fn role_turn_detailed(
        space: &str,
        name: &str,
        item: &str,
        ttl: u64,
    ) -> Result<String, RoleFailureDetailed> {
        raw::role_turn_detailed(space.into(), name.into(), item.into(), ttl).await
    }
    pub async fn replay(
        space: &str,
        name: &str,
        item: &str,
        value: &[u8],
    ) -> Result<String, String> {
        raw::replay(space.into(), name.into(), item.into(), value.to_vec()).await
    }
}

pub mod sharing {
    use crate::mods::attitudes::sharing as raw;
    pub use crate::mods::attitudes::sharing::{Member, MemberState, ShareChange, ShareStatement};

    pub async fn share(space: &str, changes: &[ShareChange]) -> Result<raw::SharedBatch, String> {
        raw::share(space.into(), changes.to_vec()).await
    }
    pub async fn members(space: &str) -> Result<raw::SpaceInfo, String> {
        raw::members(space.into()).await
    }
    pub async fn spaces() -> Result<Vec<String>, String> {
        raw::spaces().await
    }
}
