#![expect(unsafe_code, reason = "wit-bindgen generates component ABI exports")]
wit_bindgen::generate!({ path: "../wit", world: "rating-consumer-network", generate_all });
use exports::mods::rating_consumer_network::api;
use mods::rating::api as rating;
use mods::rating_consumer::api as first;
use mods::rating_consumer_two::api as second;
struct Mod;
impl api::Guest for Mod {
    async fn ping() -> String {
        let _ = first::count_scales("fixture".into()).await;
        let _ = second::try_rate_as(
            "fixture".into(),
            "item".into(),
            "dim".into(),
            "agent".into(),
            "opinion".into(),
            5000,
        )
        .await;
        "network".into()
    }
    async fn try_rate_as(
        scale: String,
        subject: String,
        dimension: String,
        voice: String,
        basis: String,
        milli: u32,
    ) -> Result<String, String> {
        rating::rate_as(
            scale,
            subject,
            dimension,
            rating::RatingValue::Milli(milli),
            basis,
            voice,
            Some("peer network".into()),
        )
        .await
    }
}
export!(Mod);
