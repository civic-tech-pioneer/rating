"""Four full backlogs and an unrated neighbor stay readable within C1 fuel."""
import os
import shutil
import tempfile
from pathlib import Path
from role_flow import command, ok, page

SPACE = 'rating-fuel-flow'
LENS = {'population': 'both', 'basis': 'both'}


def main():
    shutil.rmtree(Path(__file__).resolve().parents[1] / 'ui-src/node_modules', ignore_errors=True)
    with tempfile.TemporaryDirectory(prefix='rating-fuel-') as home:
        env = dict(os.environ, WATANE_HOME=home)
        preview = None
        try:
            preview = command('watane-dev', 'serve', '--json', env=env)['result']
            frame = {'title': 'Backlog', 'purpose': '', 'open-entries': True,
                     'preset': 'eisenhower', 'archived': False, 'muted': []}
            assert page(preview, 'rating', 'api.open-scale', {'space': SPACE,
                'frame': frame, 'dimensions': []}) == {'err': 'not_granted'}
            grant = next(row for row in ok(preview, 'attitudes', 'owner.access', {'space': SPACE})
                         if row['identity'] == 'local/rating')
            ok(preview, 'attitudes', 'owner.approve', {'space': SPACE,
                'identity': grant['identity'], 'reads': grant['declared-reads'],
                'writes': grant['declared-writes']})
            scales = []
            for n in range(4):
                scale = ok(preview, 'rating', 'api.open-scale', {'space': SPACE,
                    'frame': {'title': f'Backlog {n}', 'purpose': '', 'open-entries': True,
                              'preset': 'eisenhower', 'archived': False, 'muted': []},
                    'dimensions': []})
                dims = [d['id'] for d in ok(preview, 'rating', 'api.get', {'scale': scale})['dimensions']]
                for i in range(15):
                    item = ok(preview, 'rating', 'api.create', {'scale': scale,
                        'title': f'Idea {n}-{i}', 'body': '', 'link': None})
                    for dim in dims:
                        ok(preview, 'rating', 'api.rate', {'scale': scale, 'subject': item,
                            'dimension': dim, 'value': {'milli': 5000}, 'basis': 'opinion',
                            'draft': True, 'source': 'rating page'})
                scales.append(scale)
            extra = ok(preview, 'rating', 'api.create', {'scale': scales[0],
                'title': 'Unrated neighbor', 'body': '', 'link': None})
            for scale in scales:
                for fn in ('api.scores', 'api.cells', 'api.worklist'):
                    args = {'scale': scale, 'lens': LENS}
                    if fn == 'api.worklist': args['taker'] = None
                    assert 'ok' in page(preview, 'rating', fn, args), (fn, scale)
                own = ok(preview, 'rating', 'api.worklist',
                         {'scale': scale, 'lens': LENS, 'taker': 'self'})
                assert {r['subject'] for r in own} == ({extra} if scale == scales[0] else set()), own
            assert 'ok' in page(preview, 'rating', 'api.inspect',
                {'scale': scales[0], 'subject': extra, 'dimension': None})
            print('fuel_flow: four full backlogs and unrated neighbor readable')
        finally:
            if preview:
                command('watane-dev', 'serve', '--stop', '--json', env=env)


if __name__ == '__main__': main()
