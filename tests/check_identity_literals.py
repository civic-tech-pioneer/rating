"""Reject fixed installed names in production sources (TECHNICAL sections 1, 5–6)."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
violations = []
for base, suffixes in [('logic/src', {'.rs'}), ('ui-src/src', {'.ts', '.tsx'})]:
    for path in (ROOT / base).rglob('*'):
        if path.suffix not in suffixes or '.test.' in path.name or path.name == 'test_location.ts':
            continue
        text = path.read_text()
        if path.suffix == '.rs':
            marker = '\n#[cfg(test)]\nmod '
            text = text.split(marker, 1)[0]
        for number, line in enumerate(text.splitlines(), 1):
            if 'local/rating' in line:
                violations.append(f'{path.relative_to(ROOT)}:{number}: {line.strip()}')
if violations:
    raise SystemExit('fixed rating identity in production:\n' + '\n'.join(violations))
print('installed identity literals: clean')
