"""Check every declaration of main's C2 still occurs in order in the additive C2."""
import re
import sys
from pathlib import Path


def declarations(path: str) -> list[str]:
    return [line.strip() for line in Path(path).read_text().splitlines()
            if line.strip() and not line.strip().startswith(('use mods:attitudes/api', '//'))]


old, new = map(declarations, sys.argv[1:])
cursor = 0
for line in old:
    try:
        cursor = new.index(line, cursor) + 1
    except ValueError:
        raise SystemExit(f'old C2 declaration changed or removed: {line}') from None
imports = re.findall(r'^\s*use mods:attitudes/api@[^;]+;', Path(sys.argv[2]).read_text(), re.M)
if not any(re.search(r'\{[^}]*\brole-failure-detailed\b[^}]*\}', line) for line in imports):
    raise SystemExit('old C2 role-failure-detailed import removed')
