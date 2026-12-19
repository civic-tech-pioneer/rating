"""Slow C1-SP event and cost check with the real attitudes provider (TECHNICAL 6, Event volume).

Only the real preview delivers C1's changed event and exercises its persisted marker. A second
preview with the scoped branch disabled measures the same 17-space workload's full-walk cost.
"""

import json
import os
import shutil
import statistics
import subprocess
import sys
import tempfile
import time
from pathlib import Path

from flow import ok, page, served

LENS = {'population': 'both', 'basis': 'both'}
FRAME = {'title': 'Backlog', 'purpose': '', 'open-entries': True,
         'preset': 'eisenhower', 'archived': False, 'muted': []}


def open_space(preview, space):
    args = {'space': space, 'frame': FRAME, 'dimensions': []}
    assert page(preview, 'rating', 'api.open-scale', args) == {'err': 'not_granted'}
    grant = next(row for row in ok(preview, 'attitudes', 'owner.access', {'space': space})
                 if row['identity'] == 'local/rating')
    ok(preview, 'attitudes', 'owner.approve', {'space': space,
        'identity': grant['identity'], 'reads': grant['declared-reads'],
        'writes': grant['declared-writes']})
    scale = ok(preview, 'rating', 'api.open-scale', args)
    item = ok(preview, 'rating', 'api.create', {'scale': scale, 'title': 'Item',
        'body': '', 'link': None})
    dims = [dim['id'] for dim in ok(preview, 'rating', 'api.get', {'scale': scale})['dimensions']]
    return scale, item, dims


def confirm_scores(preview, space, scale, item, dims, value):
    for dim in dims:
        ok(preview, 'rating', 'api.rate', {'scale': scale, 'subject': item,
            'dimension': dim, 'value': {'milli': value}, 'basis': 'opinion',
            'draft': True, 'source': 'C1-SP regression'})
    drafts = ok(preview, 'attitudes', 'api.drafts', {'space': space})
    assert len(drafts) == len(dims), drafts
    before = page(preview, 'rating-consumer', 'api.received', {})
    start = time.monotonic()
    ok(preview, 'attitudes', 'owner.confirm', {'space': space,
        'decisions': [{'id': draft['id'], 'action': 'confirm', 'value': None}
                      for draft in drafts]})
    elapsed = time.monotonic() - start
    for _ in range(100):
        if page(preview, 'rating-consumer', 'api.received', {}) > before:
            break
        time.sleep(0.02)
    else:
        raise AssertionError('F-API-1 F-SHA-5: no scores-changed event after confirmation')
    rows = ok(preview, 'rating', 'api.scores', {'scale': scale, 'lens': LENS})
    assert len(rows) == 1 and rows[0]['score'] is not None, rows
    return elapsed, rows


def measure():
    with served('rating-c1-sp-', 'tests/consumer') as (_, preview):
        home = 'rating-c1-sp-0'
        first = open_space(preview, home)
        baseline, old_rows = confirm_scores(preview, home, *first, 2000)
        spaces = [(home, *first)]
        for n in range(1, 17):
            space = f'rating-c1-sp-{n}'
            spaces.append((space, *open_space(preview, space)))
        scoped_samples = []
        for value in (3000, 4000, 5000, 6000, 7000):
            elapsed, new_rows = confirm_scores(preview, home, *first, value)
            scoped_samples.append(elapsed)
        scoped = statistics.median(scoped_samples)
        assert new_rows != old_rows  # F-API-1: the score changed in the selected space.
        other = spaces[10]
        _, other_rows = confirm_scores(preview, *other, 5000)
        assert other_rows and ok(preview, 'rating', 'api.scores',
            {'scale': first[0], 'lens': LENS}) == new_rows  # C1-SP AC2: other space stays put.
        return baseline, scoped


def full_walk_cost():
    root = Path(__file__).resolve().parent.parent
    provider = json.loads((root / '.watane-dev.json').read_text())['local_providers']['attitudes']
    attitudes = (root / provider).resolve()
    with tempfile.TemporaryDirectory(prefix='rating-s593-full-walk-') as tmp:
        copy = Path(tmp) / 'rating'
        shutil.copytree(root, copy, symlinks=True, ignore=shutil.ignore_patterns(
            '.git', 'node_modules', 'target', 'runs', 'worktrees', '__pycache__', 'logic.wasm'))
        source = copy / 'logic/src/lib.rs'
        text = source.read_text()
        scoped = '        let next_index = if walk_is_scoped(changes.as_ref(), index.as_ref(), marker.as_deref()) {'
        forced = scoped.replace(' {', ' && false {')
        if text.count(scoped) == 1:
            source.write_text(text.replace(scoped, forced))
        else:
            assert text.count(forced) == 1, 'C1-SP scoped walk decision moved'
        (copy / '.watane-dev.json').write_text(json.dumps(
            {'local_providers': {'attitudes': str(attitudes)}}))
        (copy / 'tests/consumer/.watane-dev.json').write_text(json.dumps(
            {'local_providers': {'rating': str(copy), 'attitudes': str(attitudes)}}))
        run = subprocess.run([sys.executable, 'tests/changed_spaces_flow.py'], cwd=copy,
                             env=dict(os.environ, S593_COST_CONTROL='1'),
                             text=True, capture_output=True)
        assert run.returncode == 0, (run.stdout[-600:], run.stderr[:3000])
        result = next(line for line in run.stdout.splitlines()
                      if line.startswith('S593_COST_CONTROL '))
        return json.loads(result.removeprefix('S593_COST_CONTROL '))['scoped']


def main():
    baseline, scoped = measure()
    if os.environ.get('S593_COST_CONTROL'):
        print('S593_COST_CONTROL ' + json.dumps({'scoped': scoped}))
        return
    full_walk = full_walk_cost()
    assert scoped < full_walk * 0.8, (baseline, scoped, full_walk)  # C1-SP AC1: forced full walk must cost more.
    print(f'changed_spaces_flow: baseline={baseline:.3f}s scoped={scoped:.3f}s '
          f'full_walk={full_walk:.3f}s, 17 spaces, two readable score changes and C2 events')


if __name__ == '__main__':
    main()
