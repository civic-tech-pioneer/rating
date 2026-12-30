"""S653 required-gate decisions for proof runs, attempts and deadline."""
import unittest

from ci_gate_status import deadline, latest_run, proof_decision


class GateStatusTest(unittest.TestCase):
    def test_latest_attempt_of_same_commit_and_event_wins(self):
        sha = 'a' * 40
        runs = [
            {'id': 1, 'head_sha': sha, 'event': 'pull_request',
             'created_at': '2026-01-01T10:00:00Z', 'run_started_at': '2026-01-01T10:00:00Z',
             'run_attempt': 1, 'status': 'completed', 'conclusion': 'success'},
            {'id': 2, 'head_sha': sha, 'event': 'push', 'head_branch': 'main',
             'run_started_at': '2026-01-01T12:00:00Z'},
            {'id': 3, 'head_sha': 'b' * 40, 'event': 'pull_request',
             'run_started_at': '2026-01-01T13:00:00Z'},
            {'id': 4, 'head_sha': sha, 'event': 'pull_request',
             'created_at': '2026-01-01T11:00:00Z', 'run_started_at': '2026-01-01T11:30:00Z',
             'run_attempt': 2, 'status': 'completed', 'conclusion': 'failure'},
        ]
        self.assertEqual(latest_run(runs, sha, 'pull_request')['id'], 4)
        self.assertEqual(latest_run(runs, sha, 'push')['id'], 2)
        runs[0]['run_started_at'] = '2026-01-01T14:00:00Z'
        runs[0]['run_attempt'] = 3  # an older run ID rerun after the newer run
        self.assertEqual(latest_run(runs, sha, 'pull_request')['id'], 1)

    def test_only_successful_aggregate_passes(self):
        run = {'status': 'completed', 'run_attempt': 2,
               'html_url': 'https://github.com/org/repo/actions/runs/4'}
        success = [{'name': 'all live proofs', 'status': 'completed',
                    'conclusion': 'success'}]
        self.assertEqual(proof_decision(run, success)[0], 'pass')
        for result in ('failure', 'cancelled', 'timed_out', 'skipped'):
            with self.subTest(result=result):
                jobs = [{'name': 'cost-s351 proof', 'status': 'completed',
                         'conclusion': result},
                        {'name': 'all live proofs', 'status': 'completed',
                         'conclusion': result}]
                decision, message = proof_decision(run, jobs)
                self.assertEqual(decision, 'fail')
                self.assertIn('cost-s351 proof', message)
                self.assertIn('/runs/4', message)

    def test_missing_aggregate_waits_and_older_result_is_not_used(self):
        run = {'status': 'completed', 'run_attempt': 2,
               'html_url': 'https://github.com/org/repo/actions/runs/4'}
        self.assertEqual(proof_decision(run, [
            {'name': 'cost-s351 proof', 'conclusion': 'success'}])[0], 'wait')

    def test_wait_stops_before_job_timeout_even_after_slow_fast_group(self):
        started = 1000
        self.assertEqual(deadline(started, started + 5 * 60), started + 23 * 60)
        self.assertEqual(deadline(started, started + 16 * 60), started + 26 * 60)


if __name__ == '__main__':
    unittest.main()
