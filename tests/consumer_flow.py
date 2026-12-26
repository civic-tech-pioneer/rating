"""Prove a granted peer can call C2 and receive its event (TECHNICAL 6)."""
from flow import ok, page, served

SPACE = 'rating-consumer-flow'


def main():
    with served('rating-consumer-', 'tests/consumer-network') as (env, preview):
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
        assert page(preview, 'rating-consumer', 'api.try-role-turn', {'scale': scale}) == {'err': 'refused'}
        item = ok(preview, 'rating', 'api.create', {'scale': scale, 'title': 'Peer note',
            'body': '', 'link': None})
        dim = ok(preview, 'rating', 'api.get', {'scale': scale})['dimensions'][0]['id']
        # F-AGT-6: the page and a granted peer can state immediately in a local space.
        direct = {'scale': scale, 'subject': item, 'dimension': dim,
                  'value': {'milli': 6000}, 'basis': 'opinion', 'voice': 'self', 'source': 'test'}
        # A newly approved grant includes direct self state at S626; legacy grants require
        # owner.allow-self-state separately.
        ok(preview, 'rating', 'api.rate-as', direct)
        assert any(row['voice'] == 'self' and row['value'] == 6000 for row in
                   ok(preview, 'rating', 'api.inspect', {'scale': scale,
                       'subject': item, 'dimension': dim}))
        peer = {'scale': scale, 'subject': item, 'dimension': dim,
                'voice': 'self', 'basis': 'opinion', 'milli': 8000}
        peer_id = ok(preview, 'rating-consumer', 'api.try-rate-as', peer)
        assert any(row['id'] == peer_id and row['voice'] == 'self' and row['value'] == 8000
                   for row in ok(preview, 'rating', 'api.inspect', {'scale': scale,
                       'subject': item, 'dimension': dim}))  # F-AGT-6: peer self replaces page self
        attrs = ok(preview, 'rating', 'api.attributions', {'scale': scale, 'ids': [peer_id]})
        assert attrs == [{'id': peer_id, 'stated-by': 'local/rating',
                          'named-mod': 'local/rating-consumer'}], attrs
        peer.update(voice='agent', basis='assessment')
        assert page(preview, 'rating-consumer', 'api.try-rate-as', peer) == {'err': 'judge_not_configured'}
        ok(preview, 'rating', 'api.configure-agent-judge', {'scale': scale,
            'mod': 'local/rating-consumer', 'dimension': dim, 'on': True})
        agent_id = ok(preview, 'rating-consumer', 'api.try-rate-as', peer)
        assert any(row['id'] == agent_id and row['voice'].endswith('/for:local/rating-consumer')
                   for row in ok(preview, 'rating', 'api.inspect', {'scale': scale,
                       'subject': item, 'dimension': dim}))
        assert ok(preview, 'rating', 'api.agent-judges', {'scale': scale}) == [
            {'mod': 'local/rating-consumer', 'dimension': dim}]
        agent_lens = {'population': 'agents', 'basis': 'assessments'}
        cell = lambda: next(row for row in ok(preview, 'rating', 'api.cells',
            {'scale': scale, 'lens': agent_lens}) if row['subject'] == item and row['dimension'] == dim)
        assert cell()['count'] == 1  # F-AGT-2: configured peer assessment counts
        frame['muted'] = ['agent:local/rating/for:local/rating-consumer']
        ok(preview, 'rating', 'api.set-frame', {'scale': scale, 'frame': frame})
        assert cell()['count'] == 0  # F-AGT-2: creator mute takes effect
        frame['muted'] = []
        ok(preview, 'rating', 'api.set-frame', {'scale': scale, 'frame': frame})
        assert cell()['count'] == 1  # F-AGT-2: judge grant survived frame edits
        ok(preview, 'rating', 'api.configure-agent-judge', {'scale': scale,
            'mod': 'local/rating-consumer', 'dimension': dim, 'on': False})
        assert cell()['count'] == 0  # F-AGT-2: taking judge grant back excludes assessment
        ok(preview, 'rating', 'api.configure-agent-judge', {'scale': scale,
            'mod': 'local/rating-consumer', 'dimension': dim, 'on': True})
        other = dict(peer, basis='opinion', milli=4000)
        other_id = ok(preview, 'rating-consumer-two', 'api.try-rate-as', other)
        assert cell()['count'] == 1  # assessments lens keeps the first mod's judge only
        agent_lens_all = {'population': 'agents', 'basis': 'both'}
        agents = next(row for row in ok(preview, 'rating', 'api.cells',
            {'scale': scale, 'lens': agent_lens_all})
            if row['subject'] == item and row['dimension'] == dim)
        assert agents['count'] == 2 and {row['id'] for row in agents['ratings']} == {agent_id, other_id}, agents  # F-AGT-6: two mods' agent voices stay side by side
        peer['milli'] = 5000
        replaced = ok(preview, 'rating-consumer', 'api.try-rate-as', peer)
        assert cell()['ratings'][0]['id'] == replaced and replaced != agent_id  # F-AGT-6: same mod's agent voice replaces its prior rating
        agents = next(row for row in ok(preview, 'rating', 'api.cells',
            {'scale': scale, 'lens': agent_lens_all})
            if row['subject'] == item and row['dimension'] == dim)
        assert agents['count'] == 2 and {row['id'] for row in agents['ratings']} == {other_id, replaced}, agents  # F-AGT-6: the other mod's agent rating remains current
        ok(preview, 'rating-consumer', 'api.try-draft',
            {'scale': scale, 'subject': item, 'dimension': dim})
        drafts = ok(preview, 'attitudes', 'api.drafts', {'space': SPACE})
        assert drafts and all(draft['prov']['source'] == 'caller:local/rating-consumer; rating page'
            for draft in drafts), drafts
        own = ok(preview, 'rating', 'api.worklist', {'scale': scale,
            'lens': {'population': 'both', 'basis': 'both'}, 'taker': 'self'})
        assert {'subject': item, 'dimension': dim} not in [
            {'subject': row['subject'], 'dimension': row['dimension']} for row in own], own  # F-RAT-3: direct self rating counts in progress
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
