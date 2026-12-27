//! C2 consumer contract fixture, owned by rating design/TECHNICAL.md section 6.
#![expect(unsafe_code, reason = "wit-bindgen generates component ABI exports")]
wit_bindgen::generate!({ path: "../wit", world: "rating-consumer", generate_all });

use exports::mods::rating::changes;
use exports::mods::rating_consumer::api;
use mods::rating::api as rating;
use watane::host::state;

struct Mod;

impl api::Guest for Mod {
    async fn try_retract(scale: String, subject: String, dimension: String) -> Result<(), String> {
        rating::retract(scale, subject, dimension).await
    }
    async fn count_scales(space: String) -> Result<u32, String> {
        Ok(rating::scales(space, false).await?.len() as u32)
    }

    async fn read_people_first(scale: String) -> Result<u32, String> {
        let population = rating::Population::PeopleFirst;
        let rows = rating::cells(
            scale,
            rating::Lens {
                population,
                basis: rating::BasisFilter::Both,
            },
        )
        .await?;
        Ok(rows
            .into_iter()
            .filter(|row| {
                row.lens.population == population
                    && row.decided_by == Some(rating::Population::People)
                    && row
                        .ratings
                        .iter()
                        .any(|rating| rating.voice.starts_with("agent:"))
            })
            .count() as u32)
    }

    async fn try_state() -> Result<String, String> {
        rating::rate(
            "unreadable".into(),
            "item".into(),
            "dimension".into(),
            rating::RatingValue::Milli(7000),
            "opinion".into(),
            false,
            Some("consumer".into()),
        )
        .await
    }

    async fn try_draft(
        scale: String,
        subject: String,
        dimension: String,
    ) -> Result<String, String> {
        rating::rate(
            scale,
            subject,
            dimension,
            rating::RatingValue::Milli(7000),
            "opinion".into(),
            true,
            Some("rating page".into()),
        )
        .await
    }

    async fn try_prepare(scale: String) -> Result<String, String> {
        rating::prepare_role_item(scale, "rater-one".into(), "item".into(), "dimension".into())
            .await
    }

    async fn try_role_turn(scale: String) -> Result<String, api::RoleFailureDetailed> {
        rating::role_turn(scale, "rater-one".into(), "item".into(), "dimension".into()).await
    }

    async fn received() -> u32 {
        state::get("score-events")
            .ok()
            .flatten()
            .as_deref()
            .and_then(|bytes| serde_json::from_slice(bytes).ok())
            .unwrap_or(0)
    }
    async fn received_scales() -> Vec<String> {
        state::get("score-event-scales")
            .ok()
            .flatten()
            .as_deref()
            .and_then(|bytes| serde_json::from_slice(bytes).ok())
            .unwrap_or_default()
    }
}

impl changes::Guest for Mod {
    async fn scores_changed(scale: String) -> Result<(), changes::Code> {
        let count = <Mod as api::Guest>::received().await.saturating_add(1);
        if let Ok(bytes) = serde_json::to_vec(&count) {
            if state::put("score-events", &bytes).is_ok() {
                let _ = state::commit();
            }
        }
        let mut scales = <Mod as api::Guest>::received_scales().await;
        scales.push(scale);
        if let Ok(bytes) = serde_json::to_vec(&scales) {
            if state::put("score-event-scales", &bytes).is_ok() {
                let _ = state::commit();
            }
        }
        Ok(())
    }
}

export!(Mod);
