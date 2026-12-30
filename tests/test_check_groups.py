"""S653 named group prerequisites and full-run skip report (factory/PLAN.md S653)."""
import os
import shutil
import subprocess
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory


SOURCE = Path(__file__).resolve().parents[1] / 'check.sh'


class CheckGroupsTest(unittest.TestCase):
    def test_full_run_lists_every_skipped_part_on_last_line(self):
        # F0.1: a person's all run may skip absent components, and names them at the end.
        with TemporaryDirectory() as directory:
            rating = Path(directory) / 'rating'
            (rating / 'tests').mkdir(parents=True)
            shutil.copy(SOURCE, rating / 'check.sh')
            for name in ('check_proof_coverage.py', 'check_identity_literals.py'):
                (rating / 'tests' / name).write_text('pass\n')
            for name in ('test_check_proof_coverage.py', 'test_ci_proof_policy.py',
                         'test_check_groups.py'):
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
