"""regress_S593_cost_control_full_walk: changed_spaces_flow's "full walk" control is no full walk."""
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

SCOPED = ('        let next_index = if walk_is_scoped(changes.as_ref(), index.as_ref(), '
          'marker.as_deref()) {')
CALL = '        let changes = attitudes::changed_spaces(marker.as_deref()).await.ok();'


def cost(patch):
    root = Path(__file__).resolve().parent.parent
    provider = json.loads((root / '.watane-dev.json').read_text())['local_providers']['attitudes']
    attitudes = (root / provider).resolve()
    with tempfile.TemporaryDirectory(prefix='rating-s593-regress-') as tmp:
        copy = Path(tmp) / 'rating'
        shutil.copytree(root, copy, symlinks=True, ignore=shutil.ignore_patterns(
            '.git', 'node_modules', 'target', 'runs', 'worktrees', '__pycache__', 'logic.wasm'))
        source = copy / 'logic/src/lib.rs'
        text = source.read_text()
        assert text.count(SCOPED) == 1 and text.count(CALL) == 1, 'C1-SP handler moved'
        source.write_text(patch(text))
        (copy / '.watane-dev.json').write_text(json.dumps(
            {'local_providers': {'attitudes': str(attitudes)}}))
        (copy / 'tests/consumer/.watane-dev.json').write_text(json.dumps(
            {'local_providers': {'rating': str(copy), 'attitudes': str(attitudes)}}))
        run = subprocess.run([sys.executable, 'tests/changed_spaces_flow.py'], cwd=copy,
                             env=dict(os.environ, S593_COST_CONTROL='1'),
                             text=True, capture_output=True)
        assert run.returncode == 0, (run.stdout[-600:], run.stderr[:3000])
        line = next(l for l in run.stdout.splitlines() if l.startswith('S593_COST_CONTROL '))
        return json.loads(line.removeprefix('S593_COST_CONTROL '))['scoped']


def main():
    control = cost(lambda t: t.replace(SCOPED, SCOPED.replace(' {', ' && false {')))
    full = cost(lambda t: t.replace(CALL, CALL.replace('.ok();', '.ok().filter(|_| false);')))
    print(f'control={control:.3f}s true_full_walk={full:.3f}s')
    assert control >= full * 0.8, (control, full)  # S593 AC1: the control is the full-walk case.


if __name__ == '__main__':
    main()
