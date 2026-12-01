"""Round-one C2 regressions against real C1 and the P12 mock (TECHNICAL 6)."""
import os
import shutil
import tempfile
from pathlib import Path
from role_flow import command, ok, page

SPACE = 'rating-review-flow'
LENS = {'population': 'both', 'basis': 'both'}


def main():
    shutil.rmtree(Path(__file__).resolve().parents[1] / 'ui-src/node_modules', ignore_errors=True)
    with tempfile.TemporaryDirectory(prefix='rating-review-') as home:
        env = dict(os.environ, WATANE_HOME=home)
        preview = None
        try:
            preview = command('watane-dev', 'serve', '--json', env=env)['result']
            frame = {'title': 'What next', 'purpose': '', 'open-entries': True,
                     'preset': 'eisenhower', 'archived': False, 'muted': []}
            assert page(preview, 'rating', 'api.open-scale', {'space': SPACE,
                'frame': frame, 'dimensions': []}) == {'err': 'not_granted'}
            grant = next(row for row in ok(preview, 'attitudes', 'owner.access', {'space': SPACE})
                         if row['identity'] == 'local/rating')
            ok(preview, 'attitudes', 'owner.approve', {'space': SPACE,
                'identity': grant['identity'], 'reads': grant['declared-reads'],
                'writes': grant['declared-writes']})
            scale = ok(preview, 'rating', 'api.open-scale', {'space': SPACE,
                'frame': frame, 'dimensions': []})
            effort = ok(preview, 'rating', 'api.set-dim', {'scale': scale,
                'dimension': {'id': '', 'name': 'effort', 'description': 'Work needed',
                              'low': 'tiny', 'high': 'huge', 'direction': 'cost',
                              'weight': 1000, 'dropped': False}})
            view = ok(preview, 'rating', 'api.get', {'scale': scale})
            dims = [d['id'] for d in view['dimensions']]
            assert effort in dims
            first_item = None
            for i in range(12):
                item = ok(preview, 'rating', 'api.create', {'scale': scale,
                    'title': f'Idea {i}', 'body': '', 'link': None})
                if i == 0:
                    first_item = item
                for n, dim in enumerate(dims):
                    ok(preview, 'rating', 'api.rate', {'scale': scale, 'subject': item,
                        'dimension': dim, 'value': {'milli': 1000 * (1 + (i + n) % 9)},
                        'basis': 'opinion', 'draft': True, 'source': 'rating page'})
            drafts = ok(preview, 'attitudes', 'api.drafts', {'space': SPACE})
            ok(preview, 'attitudes', 'owner.confirm', {'space': SPACE,
                'decisions': [{'id': d['id'], 'action': 'confirm', 'value': None} for d in drafts]})
            for fn, args in [('api.scales', {'space': SPACE, 'archived': False}),
                             ('api.scores', {'scale': scale, 'lens': LENS}),
                             ('api.cells', {'scale': scale, 'lens': LENS}),
                             ('api.worklist', {'scale': scale, 'lens': LENS, 'taker': None})]:
                assert 'ok' in page(preview, 'rating', fn, args), fn
            for population in ['people', 'agents']:
                assert 'ok' in page(preview, 'rating', 'api.scores',
                    {'scale': scale, 'lens': {**LENS, 'population': population}}), population
            rows = ok(preview, 'rating', 'api.scores', {'scale': scale, 'lens': LENS})
            first = next(row for row in rows if row['subject'] == first_item)
            values = [1 + n for n in range(len(dims))]
            val = [values[n] for n, dim in enumerate(view['dimensions']) if dim['direction'] == 'value']
            cost = [values[n] for n, dim in enumerate(view['dimensions']) if dim['direction'] == 'cost']
            expected = (sum(val) / len(val)) / (sum(cost) / len(cost))
            assert abs(first['score'] - expected) < 1e-10, (first, expected)
            ok(preview, 'rating', 'api.remove', {'scale': scale, 'subjects': [first_item]})
            ok(preview, 'rating', 'api.add', {'scale': scale, 'subjects': [first_item]})
            restored = next(row for row in ok(preview, 'rating', 'api.scores',
                {'scale': scale, 'lens': LENS}) if row['subject'] == first_item)
            assert abs(restored['score'] - expected) < 1e-10, restored
            ok(preview, 'rating', 'api.override', {'scale': scale, 'subject': first_item,
                'milli': 2500})
            overridden = next(row for row in ok(preview, 'rating', 'api.scores',
                {'scale': scale, 'lens': LENS}) if row['subject'] == first_item)
            assert overridden['override-value'] == 2500 and overridden['score'] == restored['score']
            ok(preview, 'rating', 'api.rate', {'scale': scale, 'subject': first_item,
                'dimension': effort, 'value': 'declined', 'basis': 'opinion',
                'draft': True, 'source': 'rating page'})
            pending = ok(preview, 'attitudes', 'api.drafts', {'space': SPACE})
            ok(preview, 'attitudes', 'owner.confirm', {'space': SPACE,
                'decisions': [{'id': d['id'], 'action': 'confirm', 'value': None} for d in pending]})
            declined = next(row for row in ok(preview, 'rating', 'api.scores',
                {'scale': scale, 'lens': LENS}) if row['subject'] == first_item)
            assert declined['score'] is None and 'cost' in declined['missing'], declined
            frame['title'] = 'Renamed backlog'
            ok(preview, 'rating', 'api.set-frame', {'scale': scale, 'frame': frame})
            assert ok(preview, 'rating', 'api.get', {'scale': scale})['frame']['title'] == 'Renamed backlog'
            ok(preview, 'rating', 'api.archive', {'scale': scale, 'on': True})
            assert ok(preview, 'rating', 'api.get', {'scale': scale})['frame']['archived'] is True
            ok(preview, 'rating', 'api.archive', {'scale': scale, 'on': False})
            print('review_flow: 12 by 3 ratings remain scoreable')
        finally:
            if preview:
                command('watane-dev', 'serve', '--stop', '--json', env=env)


if __name__ == '__main__':
    main()
