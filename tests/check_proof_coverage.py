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
    case = re.search(r'^[ \t]*all\|([\w|-]+)\)[ \t]*;;[ \t]*$', check, re.M)
    accepted = set(case.group(1).split('|')) if case else set()
    matrix = re.search(r'^[ \t]*group:[ \t]*\[([^\]\n]+)\][ \t]*$', proofs, re.M)
    groups = {item.strip() for item in matrix.group(1).split(',')} if matrix else set()
    matrix_run = re.search(
        r'^[ \t]*run:[ \t]*\./check\.sh[ \t]+\$\{\{[ \t]*matrix\.group[ \t]*\}\}[ \t]*$',
        proofs, re.M)
    groups = groups & accepted if matrix_run else set()
    if 'fast' in accepted and re.search(r'^[ \t]*run:[ \t]*\./check\.sh[ \t]+fast[ \t]*$',
                                         factory, re.M):
        groups.add('fast')

    assigned: dict[str, str] = {}
    group = 'fast'
    for line in check.splitlines():
        found_group = re.match(r'^[ \t]*STEP_GROUP=([\w-]+)[ \t]*$', line)
        if found_group:
            group = found_group.group(1)
        found_step = re.match(r'^[ \t]*step python3 (tests/[\w.-]+\.py)'
                              r'(?:[ \t]+#.*)?[ \t]*$', line)
        if found_step:
            assigned[found_step.group(1)] = group

    files = {f'tests/{path.name}' for pattern in PATTERNS
             for path in (root / 'tests').glob(pattern)}
    missing = []
    for path in sorted(files):
        if path in assigned:
            target = assigned[path]
            if target not in groups:
                missing.append(f'{path}: group {target} has no CI job')
        elif not re.search(r'^[ \t]*run:[ \t]*python3[ \t]+(?:rating/)?'
                           + re.escape(path) + r'[ \t]*$', served, re.M):
            missing.append(f'{path}: no CI job')
    return missing


if __name__ == '__main__':
    problems = uncovered(ROOT)
    if problems:
        raise SystemExit('\n'.join(problems))
    print('proof coverage: ok')
