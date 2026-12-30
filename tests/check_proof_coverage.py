"""Guard CI proof assignment for S653 (factory/PLAN.md S653 outcome 1)."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
PATTERNS = ('*_flow.py', 'regress_*.py', 'adv_*.py', 'served_*.py')


def uncovered(root: Path) -> list[str]:
    check = (root / 'check.sh').read_text()
    factory = (root / '.github/workflows/factory-ci.yml').read_text()
    proofs = (root / '.github/workflows/s653-proofs.yml').read_text()
    served = (root / '.github/workflows/served-s649.yml').read_text()
    match = re.search(r'group:\s*\[([^]]+)\]', proofs)
    groups = {item.strip() for item in match.group(1).split(',')} if match else set()
    if 'run: ./check.sh ${{ matrix.group }}' not in proofs:
        groups.clear()
    if 'run: ./check.sh fast' not in factory:
        groups.discard('fast')

    assigned: dict[str, str] = {}
    group = 'fast'
    for line in check.splitlines():
        found_group = re.match(r'^\s*STEP_GROUP=(\S+)', line)
        if found_group:
            group = found_group.group(1)
        found_step = re.search(r'\bstep python3 (tests/[\w.-]+\.py)\b', line)
        if found_step:
            assigned[found_step.group(1)] = group

    files = {f'tests/{path.name}' for pattern in PATTERNS
             for path in (root / 'tests').glob(pattern)}
    missing = []
    for path in sorted(files):
        if path in assigned:
            target = assigned[path]
            if target != 'fast' and target not in groups:
                missing.append(f'{path}: group {target} has no CI job')
        elif not re.search(r'python3\s+(?:rating/)?' + re.escape(path) + r'\b', served):
            missing.append(f'{path}: no CI job')
    return missing


if __name__ == '__main__':
    problems = uncovered(ROOT)
    if problems:
        raise SystemExit('\n'.join(problems))
    print('proof coverage: ok')
