"""Proof assignment guard regression tests (factory/PLAN.md S653 outcome 1)."""
from pathlib import Path
from tempfile import TemporaryDirectory
import shutil
import unittest

from check_proof_coverage import ROOT, uncovered


def copy_fixture(root: Path) -> None:
    (root / '.github/workflows').mkdir(parents=True)
    (root / 'tests').mkdir()
    for name in ('check.sh', '.github/workflows/factory-ci.yml',
                 '.github/workflows/s653-proofs.yml',
                 '.github/workflows/served-s649.yml'):
        destination = root / name
        shutil.copy(ROOT / name, destination)
    (root / 'tests/regress_unassigned.py').write_text('pass\n')


class ProofCoverageTest(unittest.TestCase):
    def test_existing_proofs_have_jobs(self):
        # S653 AC2: every live proof matches a CI group or its served job.
        self.assertEqual(uncovered(ROOT), [])

    def test_new_proof_without_job_fails(self):
        # S653 AC2: a new proof cannot silently miss every CI job.
        with TemporaryDirectory() as directory:
            root = Path(directory)
            copy_fixture(root)
            self.assertIn('tests/regress_unassigned.py: no CI job', uncovered(root))

    def test_commented_step_is_uncovered(self):
        # F1.2: a commented command cannot assign a live proof to a job.
        with TemporaryDirectory() as directory:
            root = Path(directory)
            copy_fixture(root)
            with (root / 'check.sh').open('a') as check:
                check.write('\n  # step python3 tests/regress_unassigned.py\n')
            self.assertIn('tests/regress_unassigned.py: no CI job', uncovered(root))

    def test_guarded_off_step_is_uncovered(self):
        # F1.2: a false guard cannot assign a live proof to a job.
        with TemporaryDirectory() as directory:
            root = Path(directory)
            copy_fixture(root)
            with (root / 'check.sh').open('a') as check:
                check.write('\n  false && step python3 tests/regress_unassigned.py\n')
            self.assertIn('tests/regress_unassigned.py: no CI job', uncovered(root))

    def test_commented_matrix_run_is_uncovered(self):
        # F1.2: a comment in the workflow does not run the named groups.
        with TemporaryDirectory() as directory:
            root = Path(directory)
            copy_fixture(root)
            with (root / 'check.sh').open('a') as check:
                check.write('\n  STEP_GROUP=cost-s351\n'
                            '  step python3 tests/regress_unassigned.py\n')
            path = root / '.github/workflows/s653-proofs.yml'
            path.write_text(path.read_text().replace(
                'run: ./check.sh ${{ matrix.group }}',
                '# run: ./check.sh ${{ matrix.group }}'))
            self.assertIn('tests/regress_unassigned.py: group cost-s351 has no CI job',
                          uncovered(root))

    def test_group_missing_from_check_case_is_uncovered(self):
        # F1.2: a group that check.sh rejects is not an executable assignment.
        with TemporaryDirectory() as directory:
            root = Path(directory)
            copy_fixture(root)
            path = root / 'check.sh'
            path.write_text(path.read_text().replace('|cost-s351)', ')', 1)
                            + '\nSTEP_GROUP=cost-s351\n'
                              'step python3 tests/regress_unassigned.py\n')
            self.assertIn('tests/regress_unassigned.py: group cost-s351 has no CI job',
                          uncovered(root))

    def test_commented_served_run_is_uncovered(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            copy_fixture(root)
            shutil.copy(ROOT / 'tests/served_S649.py', root / 'tests/served_S649.py')
            path = root / '.github/workflows/served-s649.yml'
            path.write_text(path.read_text().replace(
                'run: python3 rating/tests/served_S649.py',
                '# run: python3 rating/tests/served_S649.py'))
            self.assertIn('tests/served_S649.py: no CI job', uncovered(root))

    def test_missing_fast_run_is_uncovered(self):
        # P1.1: fast is a real CI group, not a special exemption.
        with TemporaryDirectory() as directory:
            root = Path(directory)
            copy_fixture(root)
            with (root / 'check.sh').open('a') as check:
                check.write('\nSTEP_GROUP=fast\n'
                            'step python3 tests/regress_unassigned.py\n')
            path = root / '.github/workflows/factory-ci.yml'
            path.write_text(path.read_text().replace('run: ./check.sh fast',
                                                     '# run: ./check.sh fast'))
            self.assertIn('tests/regress_unassigned.py: group fast has no CI job',
                          uncovered(root))


if __name__ == '__main__':
    unittest.main()
