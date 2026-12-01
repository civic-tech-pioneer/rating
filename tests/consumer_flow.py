"""Prove a granted peer can call C2 and receive its event (TECHNICAL 6)."""
import os
import json
import tempfile
from role_flow import command, ok, page

SPACE = 'rating-consumer-flow'


def main():
    with tempfile.TemporaryDirectory(prefix='rating-consumer-') as home:
        env = dict(os.environ, WATANE_HOME=home)
        preview = None
        try:
            preview = command('watane-dev', 'serve', '--dir', 'tests/consumer', '--json', env=env)['result']
            frame = {'title': 'Peer scale', 'purpose': '', 'open-entries': True,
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
            assert ok(preview, 'rating-consumer', 'api.count-scales', {'space': SPACE}) == 1
            assert page(preview, 'rating-consumer', 'api.try-state', {}) == {'err': 'caller_requires_draft'}
            assert page(preview, 'rating-consumer', 'api.try-prepare', {'scale': scale}) == {'err': 'creator_only'}
            assert page(preview, 'rating-consumer', 'api.try-run-role', {'scale': scale}) == {'err': 'creator_only'}
            item = ok(preview, 'rating', 'api.create', {'scale': scale, 'title': 'Peer note',
                'body': '', 'link': None})
            dim = ok(preview, 'rating', 'api.get', {'scale': scale})['dimensions'][0]['id']
            ok(preview, 'rating-consumer', 'api.try-draft',
                {'scale': scale, 'subject': item, 'dimension': dim})
            drafts = ok(preview, 'attitudes', 'api.drafts', {'space': SPACE})
            assert drafts and all('rating-consumer' in json.dumps(draft['prov'])
                for draft in drafts), drafts
            assert page(preview, 'rating-consumer', 'api.received', {}) >= 1
            print('consumer_flow: C2 call and scores-changed subscription')
        finally:
            if preview:
                command('watane-dev', 'serve', '--dir', 'tests/consumer', '--stop', '--json', env=env)


if __name__ == '__main__':
    main()
