"""S609: batch add, duplicate identity and score stay stable on real C1 (TECHNICAL 6)."""
from time import perf_counter

from flow import ok, page, served

SPACE = 'rating-s609-add-cost'
FRAME = {'title': 'Backlog', 'purpose': '', 'open-entries': True,
         'preset': 'eisenhower', 'archived': False, 'muted': []}
LENS = {'population': 'both', 'basis': 'both'}


def main():
    with served('rating-s609-') as (_, preview):
        assert page(preview, 'rating', 'api.open-scale', {'space': SPACE,
            'frame': FRAME, 'dimensions': []}) == {'err': 'not_granted'}
        grant = next(row for row in ok(preview, 'attitudes', 'owner.access', {'space': SPACE})
                     if row['identity'] == 'local/rating')
        ok(preview, 'attitudes', 'owner.approve', {'space': SPACE,
            'identity': grant['identity'], 'reads': grant['declared-reads'],
            'writes': grant['declared-writes']})
        fresh = ok(preview, 'rating', 'api.open-scale', {'space': SPACE,
            'frame': FRAME, 'dimensions': []})
        established = ok(preview, 'rating', 'api.open-scale', {'space': SPACE,
            'frame': {**FRAME, 'title': 'Established'}, 'dimensions': []})

        def subjects(prefix):
            return [ok(preview, 'attitudes', 'api.subject', {'space': SPACE,
                'kind': 'local/rating#rating.item', 'title': f'{prefix} {i}',
                'body': '', 'refs': []}) for i in range(30)]

        prior = subjects('prior')
        ok(preview, 'rating', 'api.add', {'scale': established, 'subjects': prior})
        # A re-add has the same entry ID and keeps ratings and quadrant. F-SCL-6, V7.
        before = ok(preview, 'rating', 'api.get', {'scale': established})
        previous = next(row for row in before['entries'] if row['subject'] == prior[0])
        ok(preview, 'rating', 'api.add', {'scale': established, 'subjects': [prior[0]]})
        after = ok(preview, 'rating', 'api.get', {'scale': established})
        assert next(row for row in after['entries'] if row['subject'] == prior[0]) == previous
        ok(preview, 'rating', 'api.remove', {'scale': established, 'subjects': [prior[0]]})
        ok(preview, 'rating', 'api.add', {'scale': established, 'subjects': [prior[0]]})
        restored = ok(preview, 'rating', 'api.get', {'scale': established})
        assert next(row for row in restored['entries'] if row['subject'] == prior[0]) == previous

        # Measure the two 30-item batches; the C1 call-count assertion is in the unit test.
        new_fresh = subjects('fresh')
        new_established = subjects('established')
        start = perf_counter()
        ok(preview, 'rating', 'api.add', {'scale': fresh, 'subjects': new_fresh})
        fresh_time = perf_counter() - start
        start = perf_counter()
        ok(preview, 'rating', 'api.add', {'scale': established,
            'subjects': new_established})
        established_time = perf_counter() - start
        assert len(ok(preview, 'rating', 'api.get', {'scale': fresh})['entries']) == 30
        assert len(ok(preview, 'rating', 'api.get', {'scale': established})['entries']) == 60
        assert len(ok(preview, 'rating', 'api.scores', {'scale': established,
            'lens': LENS})) == 60  # F-SCO-1: the score view still includes every entry.
        print(f'S609 add 30 fresh={fresh_time:.3f}s existing30={established_time:.3f}s')


if __name__ == '__main__':
    main()
