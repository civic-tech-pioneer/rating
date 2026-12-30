"""Reject fixed installed names in production sources (TECHNICAL sections 1, 5–6)."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
violations = []

def checks_identity(first, method):
    # A bare expression is valid only for own-identity, which returns that result.
    if method == 'own_identity' and first == 'caller::self_identity()':
        return True
    # All other exports must propagate a failed name read before doing anything else.
    return bool(re.fullmatch(r'caller::self_identity\(\)(?:\.map_err\([^;]+\))?\?;', first))

if checks_identity('caller::self_identity().ok();', 'get'):
    violations.append('discarded identity error mutant passed the gate')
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

# model::names() may expect an installed name only after every C2 entry point checks it.
logic = (ROOT / 'logic/src/lib.rs').read_text()
wit = (ROOT / 'wit/world.wit').read_text()
api = logic.split('impl api::Guest for Mod {', 1)[1].split('impl changes::Guest for Mod {', 1)[0]
changes = logic.split('impl changes::Guest for Mod {', 1)[1].split('\n}\n', 1)[0]
exports = re.findall(r'^\s*[\w-]+: async func\(', wit.split('interface api {', 1)[1].split('interface changes {', 1)[0], re.M)
methods = list(re.finditer(r'\basync fn (\w+)\s*\(', api))
if len(methods) != len(exports):
    violations.append(f'api export count {len(exports)} differs from guarded methods {len(methods)}')
for interface, source in [('api', api), ('changes', changes)]:
    found = list(re.finditer(r'\basync fn (\w+)\s*\(', source))
    if interface == 'changes' and len(found) != 1:
        violations.append(f'changes has {len(found)} methods, expected one guarded event')
    for method in found:
        body = source[source.index('{', method.end()) + 1:]
        first = next((line.strip() for line in body.splitlines() if line.strip() and not line.lstrip().startswith('//')), '')
        if not checks_identity(first, method.group(1)):
            violations.append(f'{interface}.{method.group(1)} does not check installed identity first: {first}')
if violations:
    raise SystemExit('installed identity boundary:\n' + '\n'.join(violations))
print('installed identity literals: clean')
