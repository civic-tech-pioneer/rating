"""Pin the one-pass page list cost at 40 scales (TECHNICAL 6, F-PAG-1)."""
from statistics import median
from time import perf_counter

from flow import ok, page, served

SPACE = 'rating-page-scales-40'


def timed(preview, name):
    start = perf_counter()
    rows = ok(preview, 'rating', name, {'space': SPACE, 'archived': False,
                                       **({'opened': []} if name == 'api.page-scales' else {})})
    return perf_counter() - start, rows


def main():
    with served('rating-page-scales-') as (_, preview):
        frame = {'title': 'Scale', 'purpose': '', 'open-entries': True,
                 'preset': 'eisenhower', 'archived': False, 'muted': []}
        assert page(preview, 'rating', 'api.open-scale', {'space': SPACE,
            'frame': frame, 'dimensions': []}) == {'err': 'not_granted'}
        grant = next(row for row in ok(preview, 'attitudes', 'owner.access', {'space': SPACE})
                     if row['identity'] == 'local/rating')
        ok(preview, 'attitudes', 'owner.approve', {'space': SPACE,
            'identity': grant['identity'], 'reads': grant['declared-reads'],
            'writes': grant['declared-writes']})
        for n in range(40):
            frame['title'] = f'Scale {n}'
            scale = ok(preview, 'rating', 'api.open-scale', {'space': SPACE,
                'frame': frame, 'dimensions': []})
            ok(preview, 'rating', 'api.create', {'scale': scale, 'title': f'Entry {n}',
                'body': '', 'link': None})
        basic, private = [], []
        for _ in range(3):
            elapsed, rows = timed(preview, 'api.scales')
            assert len(rows) == 40, len(rows)
            basic.append(elapsed)
            elapsed, rows = timed(preview, 'api.page-scales')
            assert len(rows) == 40 and all(row['own-rated'] == 0 and row['ratings'] is None
                and row['splits'] is None for row in rows), rows  # F-PAG-1 F-RAT-3: private progress at scale.
            private.append(elapsed)
        ratio = median(private) / median(basic)
        assert ratio <= 2, (basic, private, ratio)  # F1.2: one page list stays within twice ordinary scales at 40.
        print(f'regress_S637_page_scales_40: scales={median(basic):.3f}s page={median(private):.3f}s ratio={ratio:.2f}')


if __name__ == '__main__':
    main()
