"""Prove a granted peer can call C2 and receive its event (TECHNICAL 6)."""
from flow import ok, page, served

SPACE = 'rating-consumer-flow'


def main():
    with served('rating-consumer-', 'tests/consumer-network') as (env, preview):
        peer_mod = next(row['local'] for row in preview['pages'] if row['local'].startswith('rating-consumer-netwo'))
        # Watane shortens the preview route; C1 receives the full host identity.
        peer_identity = 'local/rating-consumer-network'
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
        private = ok(preview, 'rating', 'api.page-scales', {'space': SPACE,
            'archived': False, 'opened': []})[0]
        assert private['id'] == scale and private['ratings'] is None and private['splits'] is None  # F-RAT-3 F-PAG-1: the page list receives no other counts.
        assert ok(preview, 'rating-consumer', 'api.count-scales', {'space': SPACE}) == 1  # F-API-2: a granted peer mod can call C2
        assert page(preview, 'rating-consumer', 'api.try-state', {}) == {'err': 'caller_requires_draft'}
        assert page(preview, 'rating-consumer', 'api.try-prepare', {'scale': scale}) == {'err': 'creator_only'}
        assert page(preview, 'rating-consumer', 'api.try-role-turn', {'scale': scale}) == {'err': 'refused'}
        item = ok(preview, 'rating', 'api.create', {'scale': scale, 'title': 'Peer note',
            'body': '', 'link': None})
        private = ok(preview, 'rating', 'api.page-scales', {'space': SPACE,
            'archived': False, 'opened': []})[0]
        assert private['own-rated'] == 0 and private['entries'] == 1, private  # F-RAT-3: progress is own only.
        revealed = ok(preview, 'rating', 'api.page-scales', {'space': SPACE,
            'archived': False, 'opened': [scale]})[0]
        assert revealed['ratings'] is not None, revealed  # F-PAG-1: choosing Show scores deliberately reveals list counts.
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
        # F-AGT-6: an existing read grant without writing cannot state or make a draft.
        before_drafts = ok(preview, 'attitudes', 'api.drafts', {'space': SPACE})
        ok(preview, 'attitudes', 'owner.approve', {'space': SPACE,
            'identity': grant['identity'], 'reads': grant['declared-reads'], 'writes': []})
        assert page(preview, 'rating', 'api.rate-as', direct) == {'err': 'not_granted'}
        refused_peer = {'scale': scale, 'subject': item, 'dimension': dim,
                        'voice': 'self', 'basis': 'opinion', 'milli': 8000}
        assert page(preview, peer_mod, 'api.try-rate-as', refused_peer) == {'err': 'not_granted'}
        assert ok(preview, 'attitudes', 'api.drafts', {'space': SPACE}) == before_drafts
        ok(preview, 'attitudes', 'owner.approve', {'space': SPACE,
            'identity': grant['identity'], 'reads': grant['declared-reads'],
            'writes': grant['declared-writes']})
        peer = {'scale': scale, 'subject': item, 'dimension': dim,
                'voice': 'self', 'basis': 'opinion', 'milli': 8000}
        peer_id = ok(preview, peer_mod, 'api.try-rate-as', peer)
        self_rows = [row for row in ok(preview, 'rating', 'api.inspect', {'scale': scale,
            'subject': item, 'dimension': dim}) if row['voice'] == 'self']
        assert len(self_rows) == 1 and self_rows[0]['id'] == peer_id and self_rows[0]['value'] == 8000, self_rows  # F-AGT-6: peer self replaces page self
        assert self_rows[0]['source'] == f'caller:{peer_identity}; peer network', self_rows  # R1.2: outside source cannot pose as the page
        attrs = ok(preview, 'rating', 'api.attributions', {'scale': scale, 'ids': [peer_id]})
        assert attrs == [{'id': peer_id, 'stated-by': 'local/rating',
                          'named-mod': peer_identity}], attrs
        peer.update(voice='agent', basis='assessment')
        assert page(preview, peer_mod, 'api.try-rate-as', peer) == {'err': 'judge_not_configured'}
        ok(preview, 'rating', 'api.configure-agent-judge', {'scale': scale,
            'mod': peer_identity, 'dimension': dim, 'on': True})
        agent_id = ok(preview, peer_mod, 'api.try-rate-as', peer)
        assert any(row['id'] == agent_id and row['voice'].endswith(f'/for:{peer_identity}')
                   for row in ok(preview, 'rating', 'api.inspect', {'scale': scale,
                       'subject': item, 'dimension': dim}))
        assert ok(preview, 'rating', 'api.agent-judges', {'scale': scale}) == [
            {'mod': peer_identity, 'dimension': dim}]
        agent_lens = {'population': 'agents', 'basis': 'assessments'}
        cell = lambda: next(row for row in ok(preview, 'rating', 'api.cells',
            {'scale': scale, 'lens': agent_lens}) if row['subject'] == item and row['dimension'] == dim)
        assert cell()['count'] == 1  # F-AGT-2: configured peer assessment counts
        frame['muted'] = [f'agent:local/rating/for:{peer_identity}']
        ok(preview, 'rating', 'api.set-frame', {'scale': scale, 'frame': frame})
        assert cell()['count'] == 0  # F-AGT-2: creator mute takes effect
        frame['muted'] = []
        ok(preview, 'rating', 'api.set-frame', {'scale': scale, 'frame': frame})
        assert cell()['count'] == 1  # F-AGT-2: judge grant survived frame edits
        ok(preview, 'rating', 'api.configure-agent-judge', {'scale': scale,
            'mod': peer_identity, 'dimension': dim, 'on': False})
        assert cell()['count'] == 0  # F-AGT-2: taking judge grant back excludes assessment
        ok(preview, 'rating', 'api.configure-agent-judge', {'scale': scale,
            'mod': peer_identity, 'dimension': dim, 'on': True})
        other = dict(peer, basis='opinion', milli=4000)
        other_id = ok(preview, 'rating-consumer-two', 'api.try-rate-as', other)
        assert cell()['count'] == 1  # assessments lens keeps the first mod's judge only
        agent_lens_all = {'population': 'agents', 'basis': 'both'}
        agents = next(row for row in ok(preview, 'rating', 'api.cells',
            {'scale': scale, 'lens': agent_lens_all})
            if row['subject'] == item and row['dimension'] == dim)
        assert agents['count'] == 2 and {row['id'] for row in agents['ratings']} == {agent_id, other_id}, agents  # F-AGT-6: two mods' agent voices stay side by side
        peer['milli'] = 5000
        replaced = ok(preview, peer_mod, 'api.try-rate-as', peer)
        assert cell()['ratings'][0]['id'] == replaced and replaced != agent_id  # F-AGT-6: same mod's agent voice replaces its prior rating
        agents = next(row for row in ok(preview, 'rating', 'api.cells',
            {'scale': scale, 'lens': agent_lens_all})
            if row['subject'] == item and row['dimension'] == dim)
        assert agents['count'] == 2 and {row['id'] for row in agents['ratings']} == {other_id, replaced}, agents  # F-AGT-6: the other mod's agent rating remains current
        agent_only = ok(preview, 'rating', 'api.create', {'scale': scale, 'title': 'Agent only',
            'body': '', 'link': None})
        ok(preview, 'rating-consumer-two', 'api.try-rate-as',
           {'scale': scale, 'subject': agent_only, 'dimension': dim,
            'voice': 'agent', 'basis': 'opinion', 'milli': 4000})
        own_agent_only = ok(preview, 'rating', 'api.worklist', {'scale': scale,
            'lens': {'population': 'both', 'basis': 'both'}, 'taker': 'self'})
        assert any(row['subject'] == agent_only and row['dimension'] == dim for row in own_agent_only), own_agent_only  # F-RAT-3: an agent-only cell stays unrated for the person
        ok(preview, 'rating-consumer', 'api.try-draft',
            {'scale': scale, 'subject': item, 'dimension': dim})
        drafts = ok(preview, 'attitudes', 'api.drafts', {'space': SPACE})
        assert drafts and all(draft['prov']['source'] == 'caller:local/rating-consumer; rating page'
            for draft in drafts), drafts
        draft_attrs = ok(preview, 'rating', 'api.attributions', {'scale': scale,
            'ids': [draft['id'] for draft in drafts]})
        assert {row['id'] for row in draft_attrs} == {draft['id'] for draft in drafts}, draft_attrs  # R1.1: pending drafts visible through inspect stay in scope
        own = ok(preview, 'rating', 'api.worklist', {'scale': scale,
            'lens': {'population': 'both', 'basis': 'both'}, 'taker': 'self'})
        assert {'subject': item, 'dimension': dim} not in [
            {'subject': row['subject'], 'dimension': row['dimension']} for row in own], own  # F-RAT-3: direct self rating counts in progress
        assert page(preview, 'rating', 'api.rate', {'scale': scale, 'subject': item,
            'dimension': dim, 'value': {'milli': 7000}, 'basis': 'opinion',
            'draft': False, 'source': 'page'}) == {'err': 'caller_requires_draft'}
        before_retract = ok(preview, 'rating', 'api.inspect', {'scale': scale,
            'subject': item, 'dimension': dim})
        self_ids = {row['id'] for row in before_retract if row['voice'] == 'self' and row['state'] == 'stated'}
        assert self_ids == {peer_id}, before_retract
        ok(preview, 'rating', 'api.retract', {'scale': scale,
            'subject': item, 'dimension': dim})  # F-RAT-6: the page retracts the person's own local rating
        after_retract = ok(preview, 'rating', 'api.inspect', {'scale': scale,
            'subject': item, 'dimension': dim})
        assert self_ids.isdisjoint(row['id'] for row in after_retract), after_retract
        assert {other_id, replaced} <= {row['id'] for row in after_retract if row['voice'].startswith('agent:')}, after_retract
        assert page(preview, 'rating-consumer', 'api.try-retract', {'scale': scale,
            'subject': item, 'dimension': dim}) == {'err': 'caller_voice_not_supported'}  # F-RAT-6: a peer cannot retract another voice
        ok(preview, 'attitudes', 'owner.confirm', {'space': SPACE,
            'decisions': [{'id': draft['id'], 'action': 'confirm', 'value': None} for draft in drafts]})
        stated = ok(preview, 'rating', 'api.inspect', {'scale': scale,
            'subject': item, 'dimension': dim})
        assert any(row['source'] == f"agent-assisted:{drafts[0]['id']}" and row['voice'] == 'self'
                   for row in stated), stated  # F-AGT-3 F-RAT-7: the confirmed agent draft retains its source
        other_scale = ok(preview, 'rating', 'api.open-scale', {'space': SPACE,
            'frame': frame, 'dimensions': []})
        before_events = len(page(preview, 'rating-consumer', 'api.received-scales', {}))
        other_item = ok(preview, 'rating', 'api.create', {'scale': other_scale,
            'title': 'Other scale', 'body': '', 'link': None})
        other_dim = ok(preview, 'rating', 'api.get', {'scale': other_scale})['dimensions'][0]['id']
        peer.update(scale=other_scale, subject=other_item, dimension=other_dim,
                    voice='agent', basis='opinion', milli=3000)
        ok(preview, peer_mod, 'api.try-rate-as', peer)
        private = next(row for row in ok(preview, 'rating', 'api.page-scales',
            {'space': SPACE, 'archived': False, 'opened': []}) if row['id'] == other_scale)
        ordinary = next(row for row in ok(preview, 'rating', 'api.scales',
            {'space': SPACE, 'archived': False}) if row['id'] == other_scale)
        assert private['own-rated'] == 0 and private['ratings'] is None and private['splits'] is None, private  # F-RAT-3: another author cannot disclose counts in the page list.
        assert ordinary['ratings'] >= 1, ordinary  # F-API-1: the old C2 counts stay available to callers.
        other_scale_id = ok(preview, 'rating', 'api.rate-as', {'scale': other_scale,
            'subject': other_item, 'dimension': other_dim, 'value': {'milli': 3000},
            'basis': 'opinion', 'voice': 'self', 'source': 'other scale'})
        events = page(preview, 'rating-consumer', 'api.received-scales', {})[before_events:]
        assert events and set(events) <= {scale, other_scale}, events  # F-API-1 Refs #133: two scales and writes without the list filter emitted no phantom id.
        visible_ids = {row['id'] for row in stated}
        visible_ids.update(row['id'] for row in ok(preview, 'rating', 'api.inspect',
            {'scale': scale, 'subject': agent_only, 'dimension': dim}))
        scan_ids = [f'a:{i}' for i in range(1, 201)]
        assert other_scale_id in scan_ids and peer_id in scan_ids, (other_scale_id, peer_id)
        scanned = ok(preview, 'rating', 'api.attributions', {'scale': scale,
            'ids': scan_ids})
        assert {row['id'] for row in scanned} <= visible_ids and other_scale_id not in {row['id'] for row in scanned}, scanned  # R1.1: scanning IDs returns nothing outside inspect on this scale
        assert page(preview, 'rating-consumer', 'api.received', {}) >= 1
        print('consumer_flow: C2 call and scores-changed subscription')


if __name__ == '__main__':
    main()
