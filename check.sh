#!/bin/sh
# check.sh: this repository's whole gate, runnable by anyone from a clone with plain cargo, npm and
# watane-dev; the factory's gate calls it too (factory/config.toml). It checks what exists and skips
# the rest, so it passes on a repository that has only its specs.
set -eu
cd "$(dirname "$0")"
GROUP=${1:-all}
case "$GROUP" in
  all|fast|live-core|live-events|live-demo|live-page|cost-s351|cost-s593|cost-s637|cost-s645) ;;
  *) echo "unknown check group: $GROUP" >&2; exit 2 ;;
esac
STEP_GROUP=fast
step() { if [ "$GROUP" = all ] || [ "$GROUP" = "$STEP_GROUP" ]; then echo "== $*"; "$@"; fi; }
[ -f .claude/factory/check-docs.sh ] && step sh .claude/factory/check-docs.sh
step python3 tests/check_proof_coverage.py
step python3 -m unittest discover -s tests -p test_check_proof_coverage.py
step python3 tests/check_identity_literals.py
if [ -f logic/Cargo.toml ]; then
  if [ -f ../attitudes/scripts/copy-agg.py ]; then
    step python3 ../attitudes/scripts/copy-agg.py 195f6e709186547cccd2aa7b0e12d81152317364 . --blob b6bdcd408ea7d53b6387d45fe404c495a5396bbe --check
  fi
  step cargo +nightly fmt --manifest-path logic/Cargo.toml --check  # nightly: rustfmt.toml options
  step cargo clippy --manifest-path logic/Cargo.toml --all-targets -- -D warnings
  if command -v cargo-deny >/dev/null; then
    step cargo deny --manifest-path logic/Cargo.toml check bans licenses sources
  else echo "== cargo-deny not installed: skipped"; fi
fi
if [ -f wit/world.wit ]; then
  # The consumer fixture builds against copies of the WIT; they must match the real ones.
  # Keep the original consumer on main's C2; the slice must be additive to that WIT.
  step python3 tests/check_wit_additive.py tests/consumer/wit/deps/rating/world.wit wit/world.wit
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
  fi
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
   if python3 -c 'import playwright' 2>/dev/null; then
    STEP_GROUP=live-page
    step python3 tests/page_flow.py  # slow: only a browser shows the page's refusals and handoff links.
    step python3 tests/regress_S645_inspect_order.py  # delayed inspection replies and matrix choices.
    step python3 tests/regress_S645_matrix_refusal_told.py  # refused matrix writes stay visible across cell changes.
    step python3 tests/regress_S645_notice_covers_focus.py  # compact refusal notice leaves focused rating controls visible.
    STEP_GROUP=cost-s645
    step python3 tests/regress_S645_fast_rate.py  # slow: real C1 and a same-scale outside update prove eight page saves stay fast.
   else echo "== tests/page_flow.py: python playwright not installed: skipped"; fi
  fi
fi
STEP_GROUP=fast
if [ -f ui-src/package.json ]; then
  if [ -f ../attitudes/scripts/copy-ui-kit.py ]; then
    step python3 ../attitudes/scripts/copy-ui-kit.py ui-src --check
  fi
  ( cd ui-src && step npm ci && step npm run typecheck && step npm test && step npm run build )
  step git diff --exit-code -- ui  # the built page is committed: a stale ui/ fails
fi
echo "check.sh: ok"
