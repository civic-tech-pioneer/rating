"""S653 CI scope and aggregate result regressions (factory/PLAN.md S653)."""
import unittest

from ci_proof_policy import aggregate_ok, planning_only


class ProofPolicyTest(unittest.TestCase):
    def test_planning_only_skips_proofs(self):
        # F0.2: planning files run no proof group, while the aggregate passes.
        self.assertTrue(planning_only(['factory/PLAN.md', 'factory/decisions/one.md']))
        self.assertTrue(aggregate_ok('success', 'false', 'skipped'))
        self.assertFalse(aggregate_ok('success', 'false', 'success'))

    def test_code_and_unknown_scope_run_proofs(self):
        self.assertFalse(planning_only(['factory/PLAN.md', 'check.sh']))
        self.assertFalse(planning_only([]))
        self.assertFalse(planning_only(['factory/PLAN.md'] * 300))
        self.assertTrue(aggregate_ok('success', 'true', 'success'))
        self.assertFalse(aggregate_ok('failure', 'true', 'success'))

    def test_cancelled_and_timed_out_groups_fail_aggregate(self):
        # F0.3: GitHub reports a timed-out matrix as failure; cover both results.
        for result in ('cancelled', 'failure', 'timed_out', 'skipped'):
            with self.subTest(result=result):
                self.assertFalse(aggregate_ok('success', 'true', result))


if __name__ == '__main__':
    unittest.main()
