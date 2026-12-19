"""Slow C1-SP event and cost check with the real attitudes provider (TECHNICAL 6, Event volume).

Only the real preview delivers C1's changed event and exercises its persisted marker. The tolerance
allows preview scheduling noise while catching a return to one rating print per old space.
"""

import time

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


def main():
    with served('rating-c1-sp-', 'tests/consumer') as (_, preview):
        home = 'rating-c1-sp-0'
        first = open_space(preview, home)
        baseline, old_rows = confirm_scores(preview, home, *first, 2000)
        spaces = [(home, *first)]
        for n in range(1, 17):
            space = f'rating-c1-sp-{n}'
            spaces.append((space, *open_space(preview, space)))
        scoped, new_rows = confirm_scores(preview, home, *first, 7000)
        assert new_rows != old_rows  # F-API-1: the score changed in the selected space.
        assert scoped <= baseline * 3 + 0.2, (baseline, scoped)  # C1-SP AC1: 17-space tolerance.
        other = spaces[10]
        _, other_rows = confirm_scores(preview, *other, 5000)
        assert other_rows and ok(preview, 'rating', 'api.scores',
            {'scale': first[0], 'lens': LENS}) == new_rows  # C1-SP AC2: other space stays put.
        print(f'changed_spaces_flow: baseline={baseline:.3f}s scoped={scoped:.3f}s, '
              '17 spaces, two readable score changes and C2 events')


if __name__ == '__main__':
    main()
