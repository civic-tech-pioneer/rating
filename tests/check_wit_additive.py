"""Check the published C2 declarations remain additive (TECHNICAL 6; F-API-1)."""
import re
import subprocess
import sys
from pathlib import Path


def source(spec: str) -> str:
    if spec.startswith('git:'):
        return subprocess.check_output(['git', 'show', spec[4:]], text=True)
    return Path(spec).read_text()


def declarations(wit: str) -> list[str]:
    return [re.sub(r'(mods:attitudes/[^@ ]+)@[0-9]+\.[0-9]+\.[0-9]+',
                   r'\1@provider', line.strip()) for line in wit.splitlines()
            if line.strip() and not line.strip().startswith((
                'package mods:rating@', 'use mods:attitudes/api', '//'))]


old_wit, new_wit = map(source, sys.argv[1:])
old, new = map(declarations, (old_wit, new_wit))
old_version = re.search(r'^package mods:rating@(\d+)\.(\d+)\.(\d+);$', old_wit, re.M)
new_version = re.search(r'^package mods:rating@(\d+)\.(\d+)\.(\d+);$', new_wit, re.M)
if not old_version or not new_version or old_version.groups()[:2] != new_version.groups()[:2] \
        or int(new_version.group(3)) <= int(old_version.group(3)):
    raise SystemExit('rating package must advance within the same compatible series')
cursor = 0
for line in old:
    try:
        cursor = new.index(line, cursor) + 1
    except ValueError:
        raise SystemExit(f'published C2 declaration changed or removed: {line}') from None
imports = re.findall(r'^\s*use mods:attitudes/api@[^;]+;', new_wit, re.M)
if not any(re.search(r'\{[^}]*\brole-failure-detailed\b[^}]*\}', line) for line in imports):
    raise SystemExit('published C2 role-failure-detailed import removed')
