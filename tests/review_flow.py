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
            extra = ok(preview, 'rating', 'api.create', {'scale': scale,
                'title': 'Unrated', 'body': '', 'link': None})
            own = ok(preview, 'rating', 'api.worklist',
                {'scale': scale, 'lens': LENS, 'taker': 'self'})
            assert {item['subject'] for item in own} == {extra}, own
            for k in range(4):
                other = ok(preview, 'rating', 'api.open-scale', {'space': SPACE,
                    'frame': {**frame, 'title': f'S{k}'}, 'dimensions': []})
                for i in range(12):
                    ok(preview, 'rating', 'api.create', {'scale': other,
                        'title': f'X{k}{i}', 'body': '', 'link': None})
            assert len(ok(preview, 'rating', 'api.scales',
                {'space': SPACE, 'archived': False})) >= 5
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
            golden_frame = {**frame, 'title': 'Golden score', 'preset': None}
            golden_dims = [
                {'id': '', 'name': name, 'description': '', 'low': 'low', 'high': 'high',
                 'direction': direction, 'weight': weight, 'dropped': False}
                for name, direction, weight in [('value', 'value', 1000),
                    ('factor', 'factor', 1000), ('cost', 'cost', 1000)]
            ]
            golden = ok(preview, 'rating', 'api.open-scale', {'space': SPACE,
                'frame': golden_frame, 'dimensions': golden_dims})
            idea = ok(preview, 'rating', 'api.create', {'scale': golden,
                'title': 'Golden idea', 'body': '', 'link': None})
            for dim in ok(preview, 'rating', 'api.get', {'scale': golden})['dimensions']:
                value = {'value': 7000, 'factor': 5000, 'cost': 2000}[dim['name']]
                ok(preview, 'rating', 'api.rate', {'scale': golden, 'subject': idea,
                    'dimension': dim['id'], 'value': {'milli': value},
                    'basis': 'opinion', 'draft': True, 'source': 'rating page'})
            pending = ok(preview, 'attitudes', 'api.drafts', {'space': SPACE})
            ok(preview, 'attitudes', 'owner.confirm', {'space': SPACE,
                'decisions': [{'id': d['id'], 'action': 'confirm', 'value': None} for d in pending]})
            golden_row = ok(preview, 'rating', 'api.scores',
                {'scale': golden, 'lens': LENS})[0]
            assert abs(golden_row['score'] - 1.75) < 1e-10, golden_row
            extra_factor = ok(preview, 'rating', 'api.set-dim', {'scale': golden,
                'dimension': {'id': '', 'name': 'factor two', 'description': '',
                    'low': 'low', 'high': 'high', 'direction': 'factor',
                    'weight': 3000, 'dropped': False}})
            ok(preview, 'rating', 'api.rate', {'scale': golden, 'subject': idea,
                'dimension': extra_factor, 'value': {'milli': 9000},
                'basis': 'opinion', 'draft': True, 'source': 'rating page'})
            pending = ok(preview, 'attitudes', 'api.drafts', {'space': SPACE})
            ok(preview, 'attitudes', 'owner.confirm', {'space': SPACE,
                'decisions': [{'id': d['id'], 'action': 'confirm', 'value': None} for d in pending]})
            weighted = ok(preview, 'rating', 'api.scores',
                {'scale': golden, 'lens': LENS})[0]
            assert abs(weighted['score'] - (7 * (0.5 ** 0.25) / 2)) < 1e-10, weighted
            threshold = ok(preview, 'rating', 'api.create', {'scale': scale,
                'title': 'Threshold', 'body': '', 'link': None})
            for dim in view['dimensions']:
                ok(preview, 'rating', 'api.rate', {'scale': scale, 'subject': threshold,
                    'dimension': dim['id'], 'value': {'milli': 5000 if dim['name'] in ['importance', 'urgency'] else 2000},
                    'basis': 'opinion', 'draft': True, 'source': 'rating page'})
            pending = ok(preview, 'attitudes', 'api.drafts', {'space': SPACE})
            ok(preview, 'attitudes', 'owner.confirm', {'space': SPACE,
                'decisions': [{'id': d['id'], 'action': 'confirm', 'value': None} for d in pending]})
            threshold_row = next(row for row in ok(preview, 'rating', 'api.scores',
                {'scale': scale, 'lens': LENS}) if row['subject'] == threshold)
            assert threshold_row['quadrant'] == 'do', threshold_row
            print('review_flow: 12 by 3 ratings remain scoreable')
        finally:
            if preview:
                command('watane-dev', 'serve', '--stop', '--json', env=env)


if __name__ == '__main__':
    main()
