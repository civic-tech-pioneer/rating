"""regress_S351_scores_300 (#66): scores answers on a 300-entry scale within the host's fuel.

`scores` read each entry's override in its own C1 call, a whole-space read each, and ran out of fuel
near 230 entries (triage#70). It now reads the overrides once per call and takes each entry's newest
by seq (TECHNICAL 6). The workload is S351-1 AC2's: three dimensions (#69). Slow: only the real
C1 and host fuel show the per-entry read; about a minute. Pass the size as the first argument.
"""
import sys
import urllib.error

from flow import ok, page, served

SPACE = 'rating-regress-s351'
FRAME = {'title': 'Large board', 'purpose': '', 'open-entries': True,
         'preset': 'eisenhower', 'archived': False, 'muted': []}
# The third dimension beside the preset's importance and urgency: S351-1 AC2's workload (#69).
EFFORT = {'id': '', 'name': 'effort', 'description': 'Work needed', 'low': 'tiny', 'high': 'huge',
          'direction': 'value', 'weight': 1000, 'dropped': False}
DIMENSIONS = [EFFORT]


def scores(preview, scale, population):
    """api.scores under a lens; a host stop (422, e.g. `limit: fuel`) comes back as its error body."""
    try:
        return page(preview, 'rating', 'api.scores', {'scale': scale,
            'lens': {'population': population, 'basis': 'both'}})
    except urllib.error.HTTPError as stop:
        return {'host_error': stop.read().decode(errors='replace')}


def main():
    size = int(sys.argv[1]) if len(sys.argv) > 1 else 300
    with served('rating-s351-') as (env, preview):
        assert page(preview, 'rating', 'api.open-scale', {'space': SPACE, 'frame': FRAME,
            'dimensions': DIMENSIONS}) == {'err': 'not_granted'}
        grant = next(row for row in ok(preview, 'attitudes', 'owner.access', {'space': SPACE})
                     if row['identity'] == 'local/rating')
        ok(preview, 'attitudes', 'owner.approve', {'space': SPACE, 'identity': grant['identity'],
            'reads': grant['declared-reads'], 'writes': grant['declared-writes']})
        scale = ok(preview, 'rating', 'api.open-scale', {'space': SPACE, 'frame': FRAME,
            'dimensions': DIMENSIONS})
        dims = [dim['id'] for dim in ok(preview, 'rating', 'api.get', {'scale': scale})['dimensions']]
        assert len(dims) == 3, dims  # #69, F-SCO-1: the regression scores on three dimensions
        items = [ok(preview, 'rating', 'api.create', {'scale': scale, 'title': f'Item {n}',
            'body': '', 'link': None}) for n in range(size)]
        for n, item in enumerate(items[:3]):
            for dim in dims:
                ok(preview, 'rating', 'api.rate', {'scale': scale, 'subject': item, 'dimension': dim,
                    'value': {'milli': 1000 * (3 + n)}, 'basis': 'opinion', 'draft': True,
                    'source': 'rating page'})
        drafts = ok(preview, 'attitudes', 'api.drafts', {'space': SPACE})
        ok(preview, 'attitudes', 'owner.confirm', {'space': SPACE,
            'decisions': [{'id': d['id'], 'action': 'confirm', 'value': None} for d in drafts]})
        twice, cleared, low = items[0], items[1], items[size - 1]
        for subject, milli in [(twice, 1000), (cleared, 4000), (low, 9000), (twice, 8500),
                               (cleared, None)]:
            ok(preview, 'rating', 'api.override', {'scale': scale, 'subject': subject,
                'milli': milli})
        for population in ['both', 'people', 'agents']:
            rows = scores(preview, scale, population)
            assert 'ok' in rows, (population, str(rows)[:300])  # #66: no fuel error at 300 entries
            rows = rows['ok']
            assert len(rows) == size, (population, len(rows))
            by = {row['subject']: row for row in rows}
            assert by[twice]['override-value'] == 8500, by[twice]  # F-SCO-5: the newest override, by seq
            assert by[cleared]['override-value'] is None, by[cleared]  # F-SCO-5: a cleared override shows none
            assert by[low]['override-value'] == 9000, by[low]
            assert [row['subject'] for row in rows[:2]] == [low, twice], rows[:2]  # F-SCO-1, F-SCO-5: places by override or score
            assert by[twice]['place'] == 2, by[twice]
        print(f'regress_S351_scores_300: ok ({size} entries)')


if __name__ == '__main__':
    main()
