"""A member who only joined: rating declares its kinds on first need, on the real C1 (TECHNICAL 6, Shared spaces).

S422 outcome 3. A home that joined a shared space has made no open-scale, allow-kind or demo
call, so attitudes holds no declaration for `local/rating`. This flow runs on a preview with the
real attitudes logic, so its declare and approval checks are the ones a real home enforces (no
fake skips them). A preview has no identity and cannot join a space (attitudes TECHNICAL 8.8):
seeing the creator's scale, rating it and sharing it are checked by the contract tests of
tests/shared.json and by the ST5 run on real installs.
"""
from flow import ok, page, served

# A shared space id as attitudes mints it: shared:<convener key>.<nonce>.
SHARED = 'shared:8iybxo9eeqriirizbkuw4g56z1qjomgxf5njpdgy3ik9nkzwcagy.00112233445566778899aabbccddeeff'
LOCAL = 'rating-joined-flow'
KINDS = {f'local/rating#rating.{name}' for name in (
    'scale', 'frame', 'dimension', 'dim', 'item', 'entry', 'include', 'cell', 'score',
    'override', 'todo', 'worklist')}


def rating_card(preview, space):
    return next((row for row in ok(preview, 'attitudes', 'owner.access', {'space': space})
                 if row['identity'] == 'local/rating'), None)


def main():
    with served('rating-joined-') as (_env, preview):
        # A local space keeps #39.2: a fresh home lists no scales and declares nothing.
        assert page(preview, 'rating', 'api.scales', {'space': LOCAL, 'archived': False}) == {
            'err': 'not_declared'}
        assert rating_card(preview, LOCAL) is None

        # F-SHA-1: the joined member's first read declares rating's kinds instead of failing on
        # `not_declared`; attitudes then offers rating's card for this space, and nothing is
        # granted until the person approves it there (D001).
        assert page(preview, 'rating', 'api.scales', {'space': SHARED, 'archived': False}) == {
            'err': 'not_granted'}
        card = rating_card(preview, SHARED)
        assert card is not None, 'rating declared nothing for the shared space'
        assert set(card['declared-reads']) >= KINDS, card
        assert set(card['declared-writes']) == KINDS, card
        assert not card['approved-reads'] and not card['approved-writes'], card

        # F-SHA-1, F-SHA-2: once approved ("Approve all requested"), C1's declare and approval
        # checks pass; what remains is the preview's own limit: it did not create or join the
        # space, so attitudes answers `not_shared` (attitudes TECHNICAL 8.1; review S422 P1.1).
        ok(preview, 'attitudes', 'owner.approve', {'space': SHARED, 'identity': 'local/rating',
            'reads': card['declared-reads'], 'writes': card['declared-writes']})
        after = page(preview, 'rating', 'api.scales', {'space': SHARED, 'archived': False})
        assert after == {'err': 'not_shared'}, after
        print('joined_flow: ok')


if __name__ == '__main__':
    main()
