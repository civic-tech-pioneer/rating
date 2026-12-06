//! Rating on an attitudes shared space: who frames, whose rating is whose, owned by design/TECHNICAL.md section 6, Shared spaces.
use crate::mods::attitudes::sharing;
use serde_json::{Value, json};

/// The prefix of a shared space's id (attitudes TECHNICAL 8.1).
const PREFIX: &str = "shared:";

/// Whether `space` is an attitudes shared space.
pub fn is_shared(space: &str) -> bool {
    space.starts_with(PREFIX)
}

/// The maker key of a subject minted in a shared space, `<kind>:<maker key>.<n>` (attitudes 8.2,
/// "Subjects travel with their maker"); none for any other id.
pub fn maker(id: &str) -> Option<&str> {
    let (_, rest) = id.rsplit_once(':')?;
    let (key, n) = rest.rsplit_once('.')?;
    (!key.is_empty() && !n.is_empty() && n.bytes().all(|byte| byte.is_ascii_digit())).then_some(key)
}

/// Whether a frame, dimension, inclusion or override record by `author` on `scale` counts: in a
/// shared space only the scale's maker frames it; a local space keeps every record (F-SHA-1).
pub fn frames(space: &str, scale: &str, author: &str) -> bool {
    !is_shared(space) || maker(scale) == Some(author)
}

/// This home's key among a shared space's members, the one marked `this-home`.
pub fn own_key(members: &[sharing::Member]) -> Option<String> {
    members
        .iter()
        .find(|member| member.this_home)
        .map(|member| member.key.clone())
}

/// This home's key in `space`, from attitudes' member list.
pub fn home_key(space: &str) -> Result<String, String> {
    own_key(&sharing::members(space)?.members).ok_or_else(|| "not_member".into())
}

/// One rating the person gave on this home and has not shared yet (TECHNICAL 6, Shared spaces).
#[derive(Clone, Debug, PartialEq)]
pub struct Staged {
    pub scale: String,
    pub entry: String,
    pub dimension: String,
    /// The value as rating stores it: thousandths, or `declined`.
    pub value: String,
    pub basis: String,
}

impl Staged {
    fn to_json(&self) -> Value {
        json!({"scale":self.scale,"entry":self.entry,"dimension":self.dimension,
            "value":self.value,"basis":self.basis})
    }
    fn from_json(value: &Value) -> Option<Self> {
        let text = |key: &str| value[key].as_str().map(str::to_string);
        Some(Self {
            scale: text("scale")?,
            entry: text("entry")?,
            dimension: text("dimension")?,
            value: text("value")?,
            basis: text("basis")?,
        })
    }
}

/// The staged list with `next` in it: the newest rating of a cell replaces the older one.
pub fn stage(mut list: Vec<Staged>, next: Staged) -> Vec<Staged> {
    list.retain(|old| old.entry != next.entry || old.dimension != next.dimension);
    list.push(next);
    list
}

/// Encodes a staged list for host state.
pub fn encode(list: &[Staged]) -> Vec<u8> {
    serde_json::to_vec(&list.iter().map(Staged::to_json).collect::<Vec<_>>()).unwrap_or_default()
}

/// Decodes a staged list; anything unreadable is no staged rating.
pub fn decode(bytes: &[u8]) -> Vec<Staged> {
    serde_json::from_slice::<Vec<Value>>(bytes)
        .map(|items| items.iter().filter_map(Staged::from_json).collect())
        .unwrap_or_default()
}

/// The host state key of a space's staged ratings.
pub fn staged_key(space: &str) -> String {
    format!("rating-staged:{space}")
}

/// A member state in the words of C2's `member-row`.
pub fn state_name(state: sharing::MemberState) -> &'static str {
    match state {
        sharing::MemberState::Shared => "shared",
        sharing::MemberState::Silent => "silent",
        sharing::MemberState::Missing => "missing",
        sharing::MemberState::Excluded => "excluded",
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const DANA: &str = "8iybxo9eeqriirizbkuw4g56z1qjomgxf5njpdgy3ik9nkzwcagy";
    const SPACE: &str = "shared:8iybxo9eeqriirizbkuw4g56z1qjomgxf5njpdgy3ik9nkzwcagy.00112233445566778899aabbccddeeff";

    #[test]
    fn s401_2_ac1_maker_is_the_key_in_a_shared_subject_id() {
        let scale = format!("local/rating#rating.scale:{DANA}.3");
        assert_eq!(maker(&scale), Some(DANA)); // F-SHA-1: the creator is the scale's maker
        assert_eq!(maker("local/rating#rating.scale:12"), None); // a local id names no maker
        assert_eq!(maker("scale-1"), None);
    }

    #[test]
    fn s401_2_ac1_only_the_makers_records_frame_a_shared_scale() {
        let scale = format!("local/rating#rating.scale:{DANA}.1");
        assert!(frames(SPACE, &scale, DANA)); // F-SHA-1: the creator frames
        assert!(!frames(
            SPACE,
            &scale,
            "47pjoycnsrfmxikm95jh13y88e8qnhzu5kungjpxyepgt7a8krpy"
        )); // F-SHA-1: another member does not
        assert!(frames("default", "scale-1", "self")); // a local space is unchanged
        assert!(is_shared(SPACE) && !is_shared("default"));
    }

    #[test]
    fn own_key_is_the_this_home_member() {
        let member = |key: &str, this_home: bool| sharing::Member {
            key: key.into(),
            convener: false,
            this_home,
            state: sharing::MemberState::Missing,
            seq: None,
            seen: None,
            reason: None,
        };
        assert_eq!(
            own_key(&[member(DANA, false), member("bo", true)]),
            Some("bo".into())
        );
        assert_eq!(own_key(&[member(DANA, false)]), None);
    }

    #[test]
    fn s401_3_ac2_a_newer_rating_of_a_cell_replaces_the_staged_one() {
        let staged = |value: &str| Staged {
            scale: "s".into(),
            entry: "e".into(),
            dimension: "d".into(),
            value: value.into(),
            basis: "opinion".into(),
        };
        let list = stage(stage(Vec::new(), staged("7000")), staged("declined"));
        assert_eq!(list, [staged("declined")]); // F-SHA-2: one staged rating per cell, the newest
        assert_eq!(decode(&encode(&list)), list); // F-SHA-2: it stays on this home's state as given
        assert!(decode(b"not json").is_empty());
    }
}
