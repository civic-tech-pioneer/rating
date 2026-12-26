#![expect(unsafe_code, reason = "wit-bindgen generates component ABI exports")]
wit_bindgen::generate!({ path: "../wit", world: "rating-consumer-network", generate_all });
use exports::mods::rating_consumer_network::api;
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
}
export!(Mod);
