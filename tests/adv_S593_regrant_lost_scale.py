"""adv_S593_regrant_lost_scale: a withdraw and identical re-grant during an incomplete walk drops a scale."""
import os
import time
from changed_spaces_flow import FRAME, confirm_scores, open_space
from flow import ok, served

def settle():
    time.sleep(1.5)

def main():
    with served('rating-adv-s593-', 'tests/consumer') as (_, preview):
        x, z, w = 'adv-x', 'adv-z', 'adv-w'
        sx = open_space(preview, x)
        sz = open_space(preview, z)
        open_space(preview, w)
        confirm_scores(preview, x, *sx, 2000)
        settle()
        if not os.environ.get('ADV_CONTROL'):
            frames = ok(preview, 'attitudes', 'api.current', {'space': z,
                'kinds': ['local/rating#rating.frame'], 'subjects': [sz[0]]})
            ok(preview, 'attitudes', 'owner.retract', {'space': z, 'id': frames[-1]['id']})
            settle()
        grant = next(row for row in ok(preview, 'attitudes', 'owner.access', {'space': x})
                     if row['identity'] == 'local/rating')
        ok(preview, 'attitudes', 'owner.withdraw', {'space': x, 'identity': 'local/rating'})
        settle()
        ok(preview, 'rating', 'api.open-scale', {'space': w, 'frame': FRAME, 'dimensions': []})
        settle()
        ok(preview, 'attitudes', 'owner.approve', {'space': x, 'identity': 'local/rating',
            'reads': grant['approved-reads'], 'writes': grant['approved-writes']})
        settle()
        confirm_scores(preview, x, *sx, 7000)  # F-API-1: readable X must still emit
        print('adv_S593_regrant_lost_scale: held')

if __name__ == '__main__':
    main()
