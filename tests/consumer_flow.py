"""Prove a granted peer can call C2 and receive its event (TECHNICAL 6)."""
from flow import ok, page, served

SPACE = 'rating-consumer-flow'


def main():
    with served('rating-consumer-', 'tests/consumer') as (env, preview):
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
        assert ok(preview, 'rating-consumer', 'api.count-scales', {'space': SPACE}) == 1  # F-API-2: a granted peer mod can call C2
        assert page(preview, 'rating-consumer', 'api.try-state', {}) == {'err': 'caller_requires_draft'}
        assert page(preview, 'rating-consumer', 'api.try-prepare', {'scale': scale}) == {'err': 'creator_only'}
        assert page(preview, 'rating-consumer', 'api.try-run-role', {'scale': scale}) == {'err': 'creator_only'}
        item = ok(preview, 'rating', 'api.create', {'scale': scale, 'title': 'Peer note',
            'body': '', 'link': None})
        dim = ok(preview, 'rating', 'api.get', {'scale': scale})['dimensions'][0]['id']
        ok(preview, 'rating-consumer', 'api.try-draft',
            {'scale': scale, 'subject': item, 'dimension': dim})
        drafts = ok(preview, 'attitudes', 'api.drafts', {'space': SPACE})
        assert drafts and all(draft['prov']['source'] == 'caller:local/rating-consumer; rating page'
            for draft in drafts), drafts
        own = ok(preview, 'rating', 'api.worklist', {'scale': scale,
            'lens': {'population': 'both', 'basis': 'both'}, 'taker': 'self'})
        assert {'subject': item, 'dimension': dim} in [
            {'subject': row['subject'], 'dimension': row['dimension']} for row in own], own
        assert page(preview, 'rating', 'api.rate', {'scale': scale, 'subject': item,
            'dimension': dim, 'value': {'milli': 7000}, 'basis': 'opinion',
            'draft': False, 'source': 'page'}) == {'err': 'caller_requires_draft'}
        assert page(preview, 'rating', 'api.retract', {'scale': scale,
            'subject': item, 'dimension': dim}) == {'err': 'use_attitudes_page'}  # F-RAT-6: the person's retraction belongs on attitudes
        assert page(preview, 'rating-consumer', 'api.try-retract', {'scale': scale,
            'subject': item, 'dimension': dim}) == {'err': 'caller_voice_not_supported'}  # F-RAT-6: a peer cannot retract another voice
        ok(preview, 'attitudes', 'owner.confirm', {'space': SPACE,
            'decisions': [{'id': draft['id'], 'action': 'confirm', 'value': None} for draft in drafts]})
        stated = ok(preview, 'rating', 'api.inspect', {'scale': scale,
            'subject': item, 'dimension': dim})
        assert any(row['source'] == f"agent-assisted:{drafts[0]['id']}" and row['voice'] == 'self'
                   for row in stated), stated  # F-AGT-3 F-RAT-7: the confirmed agent draft retains its source
        assert page(preview, 'rating-consumer', 'api.received', {}) >= 1
        print('consumer_flow: C2 call and scores-changed subscription')


if __name__ == '__main__':
    main()
