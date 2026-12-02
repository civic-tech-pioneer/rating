//! C2 consumer contract fixture, owned by rating design/TECHNICAL.md section 6.
wit_bindgen::generate!({ path: "../wit", world: "rating-consumer", generate_all });

use exports::mods::rating::changes;
use exports::mods::rating_consumer::api;
use mods::rating::api as rating;
use watane::host::state;

struct Mod;

impl api::Guest for Mod {
    fn try_retract(scale: String, subject: String, dimension: String) -> Result<(), String> {
        rating::retract(&scale, &subject, &dimension)
    }
    fn count_scales(space: String) -> Result<u32, String> {
        Ok(rating::scales(&space, false)?.len() as u32)
    }

    fn try_state() -> Result<String, String> {
        rating::rate(
            "unreadable", "item", "dimension", rating::RatingValue::Milli(7000),
            "opinion", false, Some("consumer"),
        )
    }

    fn try_draft(scale: String, subject: String, dimension: String) -> Result<String, String> {
        rating::rate(&scale, &subject, &dimension, rating::RatingValue::Milli(7000),
            "opinion", true, Some("rating page"))
    }

    fn try_prepare(scale: String) -> Result<String, String> {
        rating::prepare_role_item(&scale, "rater-one", "item", "dimension")
    }

    fn try_run_role(scale: String) -> Result<String, String> {
        rating::run_role(&scale, "rater-one", "item", "dimension")
    }

    fn received() -> u32 {
        state::get("score-events")
            .as_deref()
            .and_then(|bytes| serde_json::from_slice(bytes).ok())
            .unwrap_or(0)
    }
}

impl changes::Guest for Mod {
    fn scores_changed(_scale: String) {
        let count = <Mod as api::Guest>::received().saturating_add(1);
        if let Ok(bytes) = serde_json::to_vec(&count) {
            state::put("score-events", &bytes);
        }
    }
}

export!(Mod);
