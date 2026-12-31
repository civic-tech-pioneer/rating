#!/bin/sh
# check.sh: this repository's whole gate, runnable by anyone from a clone with plain cargo, npm and
# watane-dev; the factory's gate calls it too (factory/config.toml). The full run reports optional
# checks it skipped. A named CI group requires all of its tools and provider checkout.
set -eu
cd "$(dirname "$0")"
GROUP=${1:-all}
case "$GROUP" in
  all|fast|live-core|live-events|live-demo|live-page|cost-s351|cost-s593|cost-s637|cost-s645) ;;
  *) echo "unknown check group: $GROUP" >&2; exit 2 ;;
esac
STEP_GROUP=fast
SKIPPED=
fail() { echo "check.sh: $*" >&2; exit 2; }
skip() { echo "== $1: skipped"; SKIPPED="${SKIPPED}${SKIPPED:+; }$1"; }
need_cmd() { command -v "$1" >/dev/null 2>&1 || fail "$2"; }
need_file() { [ -f "$1" ] || fail "$2"; }
browser_ready() {
  python3 -c 'import playwright' >/dev/null 2>&1 || return 1
  if [ -n "${CHROMIUM:-}" ]; then [ -x "$CHROMIUM" ]; return; fi
  browser=$(python3 -c 'from playwright.sync_api import sync_playwright; p = sync_playwright().start(); print(p.chromium.executable_path); p.stop()' 2>/dev/null) || return 1
  [ -x "$browser" ]
}
if [ "$GROUP" != all ]; then
  need_cmd python3 'install Python 3 to run the named check group'
  need_cmd watane-dev 'install watane-dev 0.2.0 to run the named check group'
  need_file logic/Cargo.toml 'logic/Cargo.toml is required by named check groups'
  need_file wit/world.wit 'wit/world.wit is required by named check groups'
  need_file ../attitudes/wit/attitudes.wit 'check out civic-tech-pioneer/attitudes beside rating before running a named check group'
  if [ "$GROUP" = fast ]; then
    need_file .claude/factory/check-docs.sh 'the documentation check is required by the fast group'
    need_file ui-src/package.json 'the page source is required by the fast group'
    need_file ../attitudes/scripts/copy-agg.py 'check out civic-tech-pioneer/attitudes beside rating for the aggregate copy check'
    need_file ../attitudes/scripts/copy-ui-kit.py 'check out civic-tech-pioneer/attitudes beside rating for the UI kit check'
    need_cmd cargo 'install the Rust toolchain for the fast group'
    need_cmd npm 'install Node.js and npm for the fast group'
    need_cmd cargo-deny 'install cargo-deny 0.22.3 for the fast group'
  fi
  if [ "$GROUP" = live-page ] || [ "$GROUP" = cost-s645 ]; then
    browser_ready || fail 'install Python Playwright and Chromium (python3 -m pip install playwright==1.62.0; python3 -m playwright install chromium), or set CHROMIUM to an executable browser'
  fi
fi
step() { if [ "$GROUP" = all ] || [ "$GROUP" = "$STEP_GROUP" ]; then echo "== $*"; "$@"; fi; }
if [ -f .claude/factory/check-docs.sh ]; then
  step sh .claude/factory/check-docs.sh
elif [ "$GROUP" = all ]; then skip 'documentation checks (missing check-docs.sh)'; fi
step python3 tests/check_proof_coverage.py
step python3 -m unittest discover -s tests -p test_check_proof_coverage.py
step python3 -m unittest discover -s tests -p test_ci_proof_policy.py
step python3 -m unittest discover -s tests -p test_ci_gate_status.py
step python3 -m unittest discover -s tests -p test_check_groups.py
step python3 tests/check_identity_literals.py
if [ -f logic/Cargo.toml ]; then
  if [ -f ../attitudes/scripts/copy-agg.py ]; then
    step python3 ../attitudes/scripts/copy-agg.py 195f6e709186547cccd2aa7b0e12d81152317364 . --blob b6bdcd408ea7d53b6387d45fe404c495a5396bbe --check
  elif [ "$GROUP" = all ]; then skip 'aggregate copy check (check out attitudes beside rating)'; fi
  step cargo +nightly fmt --manifest-path logic/Cargo.toml --check  # nightly: rustfmt.toml options
  step cargo clippy --manifest-path logic/Cargo.toml --all-targets -- -D warnings
  if command -v cargo-deny >/dev/null; then
    step cargo deny --manifest-path logic/Cargo.toml check bans licenses sources
  elif [ "$GROUP" = all ]; then skip 'cargo-deny (install cargo-deny 0.22.3)'; fi
elif [ "$GROUP" = all ]; then skip 'logic checks (no logic/Cargo.toml)'; fi
if [ -f wit/world.wit ]; then
  # The consumer fixture builds against copies of the WIT; they must match the real ones.
  # Keep the original consumer on published C2; the slice must be additive to that WIT.
  step python3 tests/check_wit_additive.py git:a8c3ecf:wit/world.wit wit/world.wit
  step cmp wit/world.wit tests/consumer/wit/deps/rating/world.wit
  step cmp wit/world.wit tests/consumer-two/wit/deps/rating/world.wit
  step cmp wit/world.wit tests/consumer-network/wit/deps/rating/world.wit
  step cmp tests/consumer-two/wit/world.wit tests/consumer-network/wit/deps/rating-consumer-two/world.wit
  step cmp tests/consumer/wit/world.wit tests/consumer-network/wit/deps/rating-consumer/world.wit
  step diff -r wit/deps/attitudes/attitudes.wit tests/consumer/wit/deps/attitudes/attitudes.wit
  step cmp wit/deps/attitudes/attitudes.wit tests/consumer-two/wit/deps/attitudes/attitudes.wit
  step cmp wit/deps/attitudes/attitudes.wit tests/consumer-network/wit/deps/attitudes/attitudes.wit
  step cmp wit/deps/attitudes/world.wit tests/consumer/wit/deps/attitudes/world.wit
  step cmp wit/deps/attitudes/world.wit tests/consumer-two/wit/deps/attitudes/world.wit
  step cmp wit/deps/attitudes/world.wit tests/consumer-network/wit/deps/attitudes/world.wit
  step cmp wit/deps/wasi-random/random.wit tests/consumer/wit/deps/wasi-random/random.wit
  step cmp wit/deps/wasi-random/random.wit tests/consumer-two/wit/deps/wasi-random/random.wit
  step cmp wit/deps/wasi-random/random.wit tests/consumer-network/wit/deps/wasi-random/random.wit
  step cmp wit/deps/watane-host/host.wit tests/consumer/wit/deps/watane-host/host.wit
  step cmp wit/deps/watane-host/host.wit tests/consumer-two/wit/deps/watane-host/host.wit
  step cmp wit/deps/watane-host/host.wit tests/consumer-network/wit/deps/watane-host/host.wit
  if [ -f ../attitudes/wit/attitudes.wit ]; then
    step cmp ../attitudes/wit/attitudes.wit wit/deps/attitudes/attitudes.wit
    step cmp ../attitudes/wit/world.wit wit/deps/attitudes/world.wit
    step cmp ../attitudes/wit/deps/wasi-random/random.wit wit/deps/wasi-random/random.wit
    # The host WIT must equal attitudes' byte for byte: watane-dev add refuses (or rewrites) a
    # provider whose watane-host differs, and agentic-harness's mock CI compares these copies.
    step cmp ../attitudes/wit/deps/watane-host/host.wit wit/deps/watane-host/host.wit
  elif [ "$GROUP" = all ]; then skip 'attitudes WIT comparison (check out attitudes beside rating)'; fi
  rm -rf ui-src/node_modules  # watane-dev rejects npm executable symlinks.
  WATANE_HOME=$(mktemp -d); export WATANE_HOME; trap 'rm -rf "$WATANE_HOME"' EXIT  # never the real home
  step watane-dev doctor --json
  step watane-dev test --json
  step watane-dev test --dir tests/consumer --json
  step watane-dev test --dir tests/consumer-two --json
  step watane-dev test --dir tests/consumer-network --json
  STEP_GROUP=live-demo
  step python3 tests/role_flow.py  # slow: only a live provider and P12 session prove distinct verified voices.
  STEP_GROUP=live-core
  step python3 tests/review_flow.py  # 12 by 3 C1 ratings, golden score, re-add and creator calls.
  step python3 tests/add_cost_flow.py  # slow: real C1 checks batch add on fresh and established scales.
  step python3 tests/fuel_flow.py  # four full backlogs plus an unrated neighbor.
  step python3 tests/consumer_flow.py  # granted peer calls C2 and receives its event.
  STEP_GROUP=live-events
  step python3 tests/changed_spaces_flow.py  # slow: real C1-SP events and 17 spaces compare scoped and failed-read full walks.
  STEP_GROUP=cost-s593
  step python3 tests/regress_S593_cost_control_full_walk.py  # slow: the cost control must actually read all spaces.
  STEP_GROUP=live-events
  step python3 tests/adv_S593_regrant_lost_scale.py  # slow: a live withdraw and identical regrant cannot lose a readable scale.
  STEP_GROUP=live-core
  step python3 tests/joined_flow.py  # slow: only the real C1 refuses an undeclared rating for a joined member (S422).
  STEP_GROUP=live-demo
  step python3 tests/toolset_flow.py  # slow: only the real host's /mcp route and C1 show an agent's tools, refusals and confirmed draft.
  step python3 tests/demo_flow.py  # slow: only the real C1 proves 36 replays precede rating's live records.
  step python3 tests/regress_S283_demo_fuel.py  # three demos in one app: run-demo stays within fuel.
  step python3 tests/regress_S283_handoff_fuel.py  # six demos, then the live-space handoff prepares all 36 items.
  STEP_GROUP=cost-s351
  step python3 tests/regress_S351_scores_300.py  # slow: only the real C1 and host fuel show a per-entry read at 300 entries (#66).
  STEP_GROUP=cost-s637
  step python3 tests/regress_S637_page_scales_40.py  # slow: page list cost stays within twice scales at 40 scales.
  # The built page in a browser: Playwright's own lookup, or $CHROMIUM when set.
  if [ "$GROUP" = all ] || [ "$GROUP" = live-page ] || [ "$GROUP" = cost-s645 ]; then
   if browser_ready; then
    STEP_GROUP=live-page
    step python3 tests/page_flow.py  # slow: only a browser shows the page's refusals and handoff links.
    step python3 tests/regress_S645_inspect_order.py  # delayed inspection replies and matrix choices.
    step python3 tests/regress_S645_matrix_refusal_told.py  # refused matrix writes stay visible across cell changes.
    step python3 tests/regress_S645_notice_covers_focus.py  # compact refusal notice leaves focused rating controls visible.
    STEP_GROUP=cost-s645
    step python3 tests/regress_S645_fast_rate.py  # slow: real C1 and a same-scale outside update prove eight page saves stay fast.
   elif [ "$GROUP" = all ]; then
     skip 'browser proofs (install Python Playwright and Chromium, or set CHROMIUM)'
   else
     fail 'install Python Playwright and Chromium (python3 -m pip install playwright==1.62.0; python3 -m playwright install chromium), or set CHROMIUM'
   fi
  fi
elif [ "$GROUP" = all ]; then skip 'WIT and live checks (no wit/world.wit)'; fi
STEP_GROUP=fast
if [ -f ui-src/package.json ]; then
  if [ -f ../attitudes/scripts/copy-ui-kit.py ]; then
    step python3 ../attitudes/scripts/copy-ui-kit.py ui-src --check
  elif [ "$GROUP" = all ]; then skip 'UI kit copy check (check out attitudes beside rating)'; fi
  ( cd ui-src && step npm ci && step npm run typecheck && step npm test && step npm run build )
  step git diff --exit-code -- ui  # the built page is committed: a stale ui/ fails
elif [ "$GROUP" = all ]; then skip 'page checks (no ui-src/package.json)'; fi
if [ -n "$SKIPPED" ]; then echo "check.sh: ok (skipped: $SKIPPED)"; else echo 'check.sh: ok'; fi
