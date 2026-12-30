"""S653 planning scope and aggregate proof result policy (factory/PLAN.md S653)."""
import os
import re
import sys


def planning_only(files: list[str]) -> bool:
    return 0 < len(files) < 300 and all(
        re.match(r'^factory/(PLAN\.md|DONE\.md|decisions/)', path) for path in files
    )


def aggregate_ok(scope_result: str, code: str, proof_result: str) -> bool:
    if scope_result != 'success':
        return False
    if code == 'false':
        return proof_result == 'skipped'
    return code == 'true' and proof_result == 'success'


if __name__ == '__main__':
    if sys.argv[1:] == ['planning']:
        raise SystemExit(0 if planning_only(sys.stdin.read().splitlines()) else 1)
    if sys.argv[1:] == ['aggregate']:
        scope, code, proof = (os.getenv(name, '') for name in
                              ('SCOPE_RESULT', 'CODE', 'PROOF_RESULT'))
        print(f'scope={scope} code={code} proof={proof}')
        raise SystemExit(0 if aggregate_ok(scope, code, proof) else 1)
    raise SystemExit('usage: ci_proof_policy.py planning|aggregate')
