"""Wait for S653's aggregate proof check before rating's required gate succeeds."""
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

WORKFLOW = 's653-proofs.yml'
POLL_SECONDS = 15
MAX_WAIT_SECONDS = 18 * 60
JOB_DEADLINE_SECONDS = 26 * 60  # leave four minutes before the gate's 30-minute CI limit
MISSING_JOB_GRACE_SECONDS = 60


def latest_run(runs: list[dict], sha: str, event: str) -> dict | None:
    matching = [run for run in runs if run.get('head_sha') == sha
                and run.get('event') == event
                and (event != 'push' or run.get('head_branch') == 'main')]
    return max(matching, key=lambda run: (run.get('run_started_at') or run.get('created_at') or '',
                                           run.get('id', 0), run.get('run_attempt', 0)),
               default=None)


def proof_decision(run: dict, jobs: list[dict] | None) -> tuple[str, str]:
    """Return pass, fail or wait and an explanation naming the check and its run."""
    url = run.get('html_url', 'proof workflow run')
    attempt = run.get('run_attempt', '?')
    if run.get('status') != 'completed' or jobs is None:
        return 'wait', f'all live proofs still running: {url} (attempt {attempt})'
    aggregate = next((job for job in jobs if job.get('name') == 'all live proofs'), None)
    if aggregate is None:
        return 'wait', f'all live proofs missing from {url} (attempt {attempt})'
    if aggregate.get('status') != 'completed':
        return 'wait', f'all live proofs still running: {url} (attempt {attempt})'
    if aggregate.get('conclusion') == 'success':
        return 'pass', f'all live proofs succeeded: {url} (attempt {attempt})'
    bad = [job for job in jobs if job.get('name', '').endswith(' proof')
           and job.get('name') != 'all live proofs' and job.get('conclusion') != 'success']
    groups = ', '.join(f"{job['name']}={job.get('conclusion') or job.get('status')}"
                       for job in bad)
    detail = f'; groups: {groups}' if groups else ''
    return 'fail', (f"all live proofs={aggregate.get('conclusion')} in {url} "
                    f'(attempt {attempt}){detail}')


def deadline(started: int, now: int) -> int:
    return min(now + MAX_WAIT_SECONDS, started + JOB_DEADLINE_SECONDS)


def api_json(repo: str, path: str, token: str) -> dict:
    request = urllib.request.Request(
        f'https://api.github.com/repos/{repo}/{path}',
        headers={'Authorization': f'Bearer {token}',
                 'Accept': 'application/vnd.github+json',
                 'X-GitHub-Api-Version': '2022-11-28'})
    with urllib.request.urlopen(request, timeout=15) as response:
        return json.load(response)


def lookup(repo: str, sha: str, event: str, token: str) -> tuple[str, str]:
    query = urllib.parse.urlencode({'head_sha': sha, 'event': event, 'per_page': 100})
    listing = api_json(repo, f'actions/workflows/{WORKFLOW}/runs?{query}', token)
    runs = listing.get('workflow_runs', [])
    if listing.get('total_count', 0) > len(runs):
        raise ValueError('workflow run list exceeded one page')
    run = latest_run(runs, sha, event)
    if run is None:
        return ('wait', f'all live proofs run missing for {sha} ({event}): '
                f'https://github.com/{repo}/actions/workflows/{WORKFLOW}')
    if run.get('status') != 'completed':
        return proof_decision(run, None)
    attempt = run.get('run_attempt', 1)
    jobs = api_json(repo, f"actions/runs/{run['id']}/attempts/{attempt}/jobs?per_page=100", token)
    if jobs.get('total_count', 0) > len(jobs.get('jobs', [])):
        raise ValueError(f"job list exceeded one page for {run.get('html_url')}")
    return proof_decision(run, jobs.get('jobs', []))


def main() -> int:
    repo = os.environ.get('GITHUB_REPOSITORY', '')
    sha = os.environ.get('EXPECTED_SHA', '')
    event = os.environ.get('GITHUB_EVENT_NAME', '')
    token = os.environ.get('GH_TOKEN', '')
    started = os.environ.get('GATE_STARTED_EPOCH', '')
    if (not re.fullmatch(r'[\w.-]+/[\w.-]+', repo)
            or not re.fullmatch(r'[0-9a-f]{40}', sha)
            or event not in ('pull_request', 'push', 'workflow_dispatch')
            or not token or not started.isdigit()):
        print('all live proofs: missing gate lookup context', file=sys.stderr)
        return 1
    stop = deadline(int(started), int(time.time()))
    workflow_url = f'https://github.com/{repo}/actions/workflows/{WORKFLOW}'
    last = f'all live proofs run missing: {workflow_url}'
    missing_since = None
    while time.time() < stop:
        try:
            decision, message = lookup(repo, sha, event, token)
        except (OSError, ValueError, KeyError) as error:
            decision = 'wait'
            message = (f'all live proofs lookup failed ({type(error).__name__}): '
                       f'{workflow_url}; last known: {last}')
        if decision == 'pass':
            print(message)
            return 0
        if decision == 'fail':
            print(message, file=sys.stderr)
            return 1
        if 'missing from' in message:
            missing_since = missing_since or time.time()
            if time.time() - missing_since >= MISSING_JOB_GRACE_SECONDS:
                print(message, file=sys.stderr)
                return 1
        else:
            missing_since = None
        if message != last:
            print(message)
            last = message
        time.sleep(min(POLL_SECONDS, max(0, stop - time.time())))
    print(f'all live proofs did not succeed before gate deadline: {last}', file=sys.stderr)
    return 1


if __name__ == '__main__':
    raise SystemExit(main())
