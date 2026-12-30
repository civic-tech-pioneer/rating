"""S653 named group prerequisites and full-run skip report (factory/PLAN.md S653)."""
import os
import shutil
import subprocess
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory


SOURCE = Path(__file__).resolve().parents[1] / 'check.sh'
GROUPS = ('fast', 'live-core', 'live-events', 'live-demo', 'live-page',
          'cost-s351', 'cost-s593', 'cost-s637', 'cost-s645')


def dry_partition(source: str) -> tuple[list[str], list[str]]:
    """Keep check.sh's branches and group assignments; print steps instead of running them."""
    with TemporaryDirectory() as directory:
        root = Path(directory)
        rating = root / 'rating'
        for folder in ('rating/logic', 'rating/wit', 'rating/ui-src',
                       'rating/.claude/factory', 'attitudes/wit', 'attitudes/scripts', 'bin'):
            (root / folder).mkdir(parents=True)
        for path in ('rating/logic/Cargo.toml', 'rating/wit/world.wit',
                     'rating/ui-src/package.json', 'rating/.claude/factory/check-docs.sh',
                     'attitudes/wit/attitudes.wit', 'attitudes/scripts/copy-agg.py',
                     'attitudes/scripts/copy-ui-kit.py'):
            (root / path).write_text('')
        cargo_deny = root / 'bin/cargo-deny'
        cargo_deny.write_text('#!/bin/sh\nexit 0\n')
        cargo_deny.chmod(0o755)
        normal_step = 'step() { if [ "$GROUP" = all ] || [ "$GROUP" = "$STEP_GROUP" ]; then echo "== $*"; "$@"; fi; }'
        dry_step = 'step() { if [ "$GROUP" = all ] || [ "$GROUP" = "$STEP_GROUP" ]; then printf "DRY: %s\\n" "$*"; fi; }'
        if normal_step not in source:
            raise AssertionError('check.sh step wrapper changed')
        source = source.replace(normal_step, dry_step, 1)
        source = source.replace('if [ "$GROUP" != all ]; then',
                                'need_cmd() { :; }\nbrowser_ready() { :; }\n'
                                'if [ "$GROUP" != all ]; then', 1)
        (rating / 'check.sh').write_text(source)

        def commands(group: str) -> list[str]:
            result = subprocess.run(['/bin/sh', 'check.sh', group], cwd=rating,
                                    env=dict(os.environ, PATH=f'{root / "bin"}:{os.environ["PATH"]}'),
                                    capture_output=True, text=True)
            if result.returncode:
                raise AssertionError(result.stdout + result.stderr)
            return [line.removeprefix('DRY: ') for line in result.stdout.splitlines()
                    if line.startswith('DRY: ')]

        full = commands('all')
        grouped = [command for group in GROUPS for command in commands(group)]
        return sorted(full), sorted(grouped)


class CheckGroupsTest(unittest.TestCase):
    def test_named_groups_partition_full_run(self):
        # P1.2: no live proof can sit behind a branch no named group enters.
        full, grouped = dry_partition(SOURCE.read_text())
        self.assertEqual(full, grouped)

    def test_partition_catches_misrouted_browser_steps(self):
        source = SOURCE.read_text().replace('STEP_GROUP=live-page\n',
                                            'STEP_GROUP=live-core\n', 1)
        full, grouped = dry_partition(source)
        self.assertNotEqual(full, grouped)

    def test_full_run_lists_every_skipped_part_on_last_line(self):
        # F0.1: a person's all run may skip absent components, and names them at the end.
        with TemporaryDirectory() as directory:
            rating = Path(directory) / 'rating'
            (rating / 'tests').mkdir(parents=True)
            shutil.copy(SOURCE, rating / 'check.sh')
            for name in ('check_proof_coverage.py', 'check_identity_literals.py'):
                (rating / 'tests' / name).write_text('pass\n')
            for name in ('test_check_proof_coverage.py', 'test_ci_proof_policy.py',
                         'test_ci_gate_status.py', 'test_check_groups.py'):
                (rating / 'tests' / name).write_text(
                    'import unittest\nclass Stub(unittest.TestCase):\n'
                    '    def test_present(self): pass\n')
            result = subprocess.run(['/bin/sh', 'check.sh'], cwd=rating,
                                    capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            last = result.stdout.splitlines()[-1]
            self.assertIn('skipped:', last)
            for part in ('documentation checks', 'logic checks', 'WIT and live checks',
                         'page checks'):
                self.assertIn(part, last)

    def test_named_browser_groups_fail_with_install_hint(self):
        # F0.1: an explicit browser group never turns an absent browser into green.
        with TemporaryDirectory() as directory:
            rating = Path(directory) / 'rating'
            (rating / 'logic').mkdir(parents=True)
            (rating / 'wit').mkdir()
            (Path(directory) / 'attitudes/wit').mkdir(parents=True)
            (rating / 'logic/Cargo.toml').write_text('')
            (rating / 'wit/world.wit').write_text('')
            (Path(directory) / 'attitudes/wit/attitudes.wit').write_text('')
            shutil.copy(SOURCE, rating / 'check.sh')
            for group in ('live-page', 'cost-s645'):
                with self.subTest(group=group):
                    result = subprocess.run(['/bin/sh', 'check.sh', group], cwd=rating,
                                            env=dict(os.environ, CHROMIUM='/missing/chromium'),
                                            capture_output=True, text=True)
                    self.assertNotEqual(result.returncode, 0)
                    self.assertIn('install Python Playwright and Chromium', result.stderr)


if __name__ == '__main__':
    unittest.main()
