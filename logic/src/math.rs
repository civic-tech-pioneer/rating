//! Version-one score arithmetic and split detection, owned by design/TECHNICAL.md section 3.

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Direction {
    Value,
    Factor,
    Cost,
}

#[derive(Clone, Debug)]
pub struct DimensionScore {
    pub id: String,
    pub direction: Direction,
    pub weight: u32,
    pub ratings: Vec<u32>,
}

#[derive(Clone, Debug, PartialEq)]
pub struct CellScore {
    pub count: usize,
    pub mean: Option<f64>,
    pub spread: f64,
    pub split: bool,
}

pub fn cell(ratings: &[u32]) -> CellScore {
    let n = ratings.len();
    if n == 0 {
        return CellScore {
            count: 0,
            mean: None,
            spread: 0.0,
            split: false,
        };
    }
    let sum: u64 = ratings.iter().map(|value| u64::from(*value)).sum();
    let mean = sum as f64 / (1000.0 * n as f64);
    let spread = if n < 2 {
        0.0
    } else {
        let square_sum: u64 = ratings
            .iter()
            .map(|value| u64::from(*value) * u64::from(*value))
            .sum();
        let numerator = n as u64 * square_sum - sum * sum;
        (numerator as f64 / (n as f64 * (n - 1) as f64)).sqrt() / 1000.0
    };
    CellScore {
        count: n,
        mean: Some(mean),
        spread,
        split: n >= 2 && spread >= 2.0,
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct Score {
    pub value: Option<f64>,
    pub factor: Option<f64>,
    pub cost: Option<f64>,
    pub score: Option<f64>,
    pub missing: Vec<String>,
}

pub fn score(dimensions: &[DimensionScore]) -> Score {
    let mut value_sum = 0.0;
    let mut value_weight = 0.0;
    let mut cost_sum = 0.0;
    let mut cost_weight = 0.0;
    let mut factors: Vec<(&str, f64, f64)> = Vec::new();
    let mut has_factor = false;
    let mut has_cost = false;
    for dimension in dimensions {
        let weight = f64::from(dimension.weight);
        if dimension.direction == Direction::Factor {
            has_factor = true;
        }
        if dimension.direction == Direction::Cost {
            has_cost = true;
        }
        if let Some(mean) = cell(&dimension.ratings).mean {
            match dimension.direction {
                Direction::Value => {
                    value_sum += weight * mean;
                    value_weight += weight;
                }
                Direction::Cost => {
                    cost_sum += weight * mean;
                    cost_weight += weight;
                }
                Direction::Factor => factors.push((&dimension.id, mean, weight)),
            }
        }
    }
    let value = (value_weight > 0.0).then_some(value_sum / value_weight);
    let cost = (cost_weight > 0.0).then_some(cost_sum / cost_weight);
    let factor = if factors.is_empty() {
        None
    } else {
        factors.sort_by_key(|item| item.0);
        let total: f64 = factors.iter().map(|item| item.2).sum();
        Some(factors.iter().fold(1.0, |acc, (_, mean, weight)| {
            acc * ((mean - 1.0) / 8.0).powf(weight / total)
        }))
    };
    let mut missing = Vec::new();
    if value.is_none() {
        missing.push("value".into());
    }
    if has_factor && factor.is_none() {
        missing.push("factor".into());
    }
    if has_cost && cost.is_none() {
        missing.push("cost".into());
    }
    let computed = if missing.is_empty() {
        Some(value.unwrap_or_default() * factor.unwrap_or(1.0) / cost.unwrap_or(1.0))
    } else {
        None
    };
    Score {
        value,
        factor,
        cost,
        score: computed,
        missing,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ac2_scores_golden_value_factor_cost() {
        let dims = vec![
            DimensionScore {
                id: "v".into(),
                direction: Direction::Value,
                weight: 1000,
                ratings: vec![7000],
            },
            DimensionScore {
                id: "f".into(),
                direction: Direction::Factor,
                weight: 1000,
                ratings: vec![5000],
            },
            DimensionScore {
                id: "c".into(),
                direction: Direction::Cost,
                weight: 1000,
                ratings: vec![2000],
            },
        ];
        let result = score(&dims);
        assert_eq!(result.score, Some(1.75));
    }

    #[test]
    fn ac2_split_uses_sample_spread() {
        assert!(cell(&[3000, 7000]).split); // F-SCO-3: sample spread marks the cell split
        assert!(cell(&[3000, 5000, 7000]).split);
        assert!(!cell(&[5000, 7000]).split);
        assert_eq!(cell(&[]).mean, None); // F-RAT-2: no rating supplies no middle value
        assert_eq!(cell(&[]).count, 0); // F-RAT-2: an empty rating contributes no count
    }

    #[test]
    fn scores_at_one_weighted_values_and_missing_cost() {
        let dims = vec![
            DimensionScore {
                id: "v1".into(),
                direction: Direction::Value,
                weight: 1000,
                ratings: vec![3000],
            },
            DimensionScore {
                id: "v2".into(),
                direction: Direction::Value,
                weight: 3000,
                ratings: vec![7000],
            },
            DimensionScore {
                id: "c".into(),
                direction: Direction::Cost,
                weight: 1000,
                ratings: vec![],
            },
        ];
        let missing = score(&dims);
        assert_eq!(missing.value, Some(6.0));
        assert_eq!(missing.score, None);
        assert_eq!(missing.missing, ["cost"]); // F-SCO-4: the missing side is named
        let mut complete = dims;
        complete[2].ratings.push(2000);
        assert_eq!(score(&complete).score, Some(3.0));
    }
}
