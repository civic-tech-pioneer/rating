# rating: where things are, for agents

A capability: people and agents rate subjects on dimensions; aggregates, splits and scores. Capability first: an interface for pages, other mods and agents, plus a page to manage, inspect and use what it holds. It reads no other capability.

Part of the collective-capabilities stack in the watane-mods collection:
`attitudes` (L1, L2), `rating`, `ranking`, `deliberation` (L3), `triage`,
`slots`, `match` (L4). Siblings are checked out beside this repository
(`../<name>`); the order of work for all of them is
`../attitudes/design/VISION.md`.

## Find the right document

| You need | Read |
|---|---|
| Why, what comes first, non-goals | `design/VISION.md` |
| What it does, journeys | `design/FUNCTIONAL.md` |
| How: kinds, aggregates, interface, open questions | `design/TECHNICAL.md` |
| The foundation's terms and contract | `../attitudes/design/` |
| What the pages look like | the canvas [Collective capabilities: showcase pages](https://claude.ai/artifact/C4BjPjTToba2GCiY6XLvBm) |
| What is built, what is next | `factory/PLAN.md`; one task's brief: `factory/tasks/<id>.md` |
| How the build process works | `.claude/factory/README.md` |
| watane's own rules | `spec/` in the watane checkout (`../../watane`) |

## How to treat them

- **The chain decides.** `design/VISION.md`, then `design/FUNCTIONAL.md`,
  then `design/TECHNICAL.md`, then code. When two disagree, fix the lower one
  at once, and each file that cites it. A sibling's chain wins over this one
  where it owns the fact (`attitudes` owns the terms and the aggregate
  contract).
- **Open questions** are the `Q<n>` items in `design/TECHNICAL.md`. Those
  that go against a vision or weaken a security check are the human's; a
  slice that depends on one waits for the answer.
- **Contracts:** the three `design/` files and this one. Records: `design/LOG.md`, `design/NOTES.md`.

## Architecture

A watane mod, like the others of the collection: a Rust logic part built to Wasm, a page, and a WIT
world between them. `watane-dev new` and the guide in its template (`AGENTS.md` of a new mod) say
how each part works; the template's rules hold here.

| Path | What | Shipped |
|---|---|---|
| `mod.toml` | name and summary | yes |
| `wit/world.wit` | the contract: the calls and events the mod offers, the providers it imports | yes |
| `logic/` | Rust (edition 2024), `crate-type = ["cdylib"]`, only `Cargo.toml`, `Cargo.lock`, `src/**/*.rs`; crates only from watane-dev's allowlist | yes |
| `tests/*.json` | contract tests, run by `watane-dev test` | yes |
| `ui-src/` | the page's source: SolidJS, TypeScript (strict), Vite, Vitest | no |
| `ui/` | the built page, committed: `npm run build` in `ui-src/` writes it; script files only, no inline script, no CDN | yes |
| `check.sh`, `rust-toolchain.toml`, `rustfmt.toml`, `clippy.toml`, `.cargo/`, `deny.toml` | the guardrails below | no |

Start the logic, the WIT world and the page when the first story needs them, not before.

## Rules

- **The whole local gate is `./check.sh`.** Run it before every push. It runs all checks in their
  original order: links in the Markdown, nightly rustfmt, clippy with watane's lint set and
  `-D warnings`, `cargo deny`, `watane-dev doctor` and `test`, live proofs, and the page's
  typecheck, tests and a build that leaves `ui/` unchanged. `./check.sh <group>` runs one CI
  group: `fast`, `live-core`, `live-events`, `live-demo`, `live-page`, `cost-s351`, `cost-s593`,
  `cost-s637`, or `cost-s645`. The factory's `gate` job runs `fast`; `s653-proofs.yml` runs
  the live groups in parallel and requires every group to pass. `served-s649.yml` runs the
  separate S649 served proof. `tests/check_proof_coverage.py`, called by `fast`, rejects an
  unassigned live proof file. A named group fails if its required tool or sibling attitudes
  checkout is missing. The full local run may skip optional checks and names every skip on
  its final line. If Playwright imports but Chromium is missing, the full local run skips the
  browser proofs and reports that skip; named browser groups fail. Planning-only changes skip
  the live groups while `all live proofs` reports green. CI's required `gate` waits for that
  aggregate check on the same commit and event after its fast checks.
- **The S637 list cost check is slow:** `tests/regress_S637_page_scales_40.py` builds 40 live scales and compares `page-scales` with `scales`; `check.sh` runs it.
- **Lints live in `.cargo/config.toml`**, because watane-dev refuses a `[lints]` table in
  `logic/Cargo.toml`. Never silence one with `#[allow]` without a reason (`#[expect(..., reason = "...")]`).
- **Nothing of the mod runs natively:** no build script, procedural macro, `logic/.cargo/` or toolchain
  file in `logic/`; watane-dev refuses them, because whoever builds or derives the mod would run them.
- **Rust style:** Google Rust style (the `google-rust-style` skill); no `unwrap` outside tests; errors
  are values, and a call that fails returns them in its WIT `result`.
- **Every source file starts with a `//!` line** (`.rs`) or a `/** ... */` line (`.ts`, `.tsx`): what it
  is for, and the `design/TECHNICAL.md` section that owns it.
- **Tests:** unit tests in a `#[cfg(test)] mod tests` beside the code (`logic/` holds no other test
  folder); contract tests in `tests/*.json`; page tests beside their component in `ui-src/`.
- **The page** reaches its logic only through `watane.call` and `watane.on` (`/watane.js`), and is built
  from the shared UI kit of `../attitudes` once it exists (`../attitudes/design/store/TECHNICAL.md` section 6).
