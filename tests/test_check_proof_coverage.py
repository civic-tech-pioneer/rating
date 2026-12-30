"""Proof assignment guard regression tests (factory/PLAN.md S653 outcome 1)."""
from pathlib import Path
from tempfile import TemporaryDirectory
import shutil
import unittest

from check_proof_coverage import ROOT, uncovered


class ProofCoverageTest(unittest.TestCase):
    def test_existing_proofs_have_jobs(self):
        # S653 AC2: every live proof matches a CI group or its served job.
        self.assertEqual(uncovered(ROOT), [])

    def test_new_proof_without_job_fails(self):
        # S653 AC2: a new proof cannot silently miss every CI job.
        with TemporaryDirectory() as directory:
            root = Path(directory)
            (root / '.github/workflows').mkdir(parents=True)
            (root / 'tests').mkdir()
            for name in ('check.sh', '.github/workflows/factory-ci.yml',
                         '.github/workflows/s653-proofs.yml',
                         '.github/workflows/served-s649.yml'):
                destination = root / name
                destination.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy(ROOT / name, destination)
            (root / 'tests/regress_unassigned.py').write_text('pass\n')
            self.assertIn('tests/regress_unassigned.py: no CI job', uncovered(root))


if __name__ == '__main__':
    unittest.main()
