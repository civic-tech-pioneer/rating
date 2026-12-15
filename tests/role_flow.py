"""Exercise C1, C2 and the P12 mock together (TECHNICAL 5–6).

This is a slow cross-mod contract check: unit tests cannot prove that C1
stamps distinct role voices or that rating's lens reads their C1 output.
"""
import json
import time
from concurrent.futures import ThreadPoolExecutor
from flow import ok, page, served

SPACE = 'rating-role-flow'
PREFIX = 'local/rating#rating.'


def role(preview, scale, item, dim, name, profile, answer, judge=False):
    ok(preview, 'rating', 'api.configure-role', {'scale': scale, 'name': name,
                                               'profile': profile, 'dimension': dim, 'judge': judge})
    found = ok(preview, 'attitudes', 'api.roles', {'space': SPACE})
    declared = next(row for row in found if row['profile'] == profile)
    ok(preview, 'attitudes', 'owner.enable-role', {'space': SPACE,
        'identity': 'local/rating', 'name': declared['name'], 'enabled': True})
    args = {'scale': scale, 'name': name, 'subject': item, 'dimension': dim}
    first = page(preview, 'rating', 'api.role-turn', args)
    assert first == {'err': 'refused'}, first  # F-AGT-1: C1's typed refusal passes through C2.
    todos = ok(preview, 'attitudes', 'api.current', {'space': SPACE,
        'kinds': [PREFIX + 'todo'], 'subjects': None})
    marker = next(row for row in todos if json.loads(bytes(row['value']))['role'] == declared['name'])
    subject = ok(preview, 'attitudes', 'api.get', {'id': marker['subject']})
    assert 'What next' in subject['body'] and ('urgency' in subject['body'].lower() if not judge else 'effort' in subject['body'].lower()), subject['body']
    assert 'Another entry' not in subject['body'] and 'score' not in subject['body'].lower()  # F-AGT-1: blind ask
    refs = [ok(preview, 'attitudes', 'api.get', {'id': ref}) for ref in subject['refs']]
    ask = json.dumps({'body': subject['body'], 'title': subject['title'],
        'type': subject['kind'], 'refs': [{'title': ref['title'], 'type': ref['kind']} for ref in refs]},
        sort_keys=True, separators=(',', ':'))
    assert 'What next' in ask and 'Fix buses' in ask and marker['subject'] != ask, ask
    scripted_input = ask
    scripted_answer = json.dumps([{'type': 'text', 'text': json.dumps(list(answer.encode()))}], separators=(',', ':'))
    ok(preview, 'agent', 'script.install', {'profile': profile, 'subject': scripted_input,
                                           'answer': scripted_answer, 'failed': False})
    ok(preview, 'agent', 'script.allow', {'client': 'local/attitudes', 'profile': profile})
    attitude_id = ok(preview, 'rating', 'api.role-turn', args)
    assert attitude_id.startswith('a:'), attitude_id
    ratings = ok(preview, 'attitudes', 'api.current', {'space': SPACE,
        'kinds': [PREFIX + 'score'], 'subjects': [marker['subject']]})
    assert [row['id'] for row in ratings] == [attitude_id], ratings
    assert all(claim['item'] != marker['subject'] for claim in ok(preview, 'attitudes', 'api.claims', {'space': SPACE}))
    ok(preview, 'agent', 'script.hold', {'profile': profile, 'subject': scripted_input})
    with ThreadPoolExecutor(max_workers=1) as pool:
        running = pool.submit(page, preview, 'rating', 'api.role-turn', args)
        try:
            for _ in range(100):
                claims = ok(preview, 'attitudes', 'api.claims', {'space': SPACE})
                if any(claim['item'] == marker['subject'] for claim in claims):
                    break
                time.sleep(0.05)
            assert any(claim['item'] == marker['subject'] for claim in claims), claims
            assert page(preview, 'rating', 'api.role-turn', args) == {'err': 'claim-held'}  # F-AGT-1 S537 AC1
            assert [claim['item'] for claim in ok(preview, 'attitudes', 'api.claims', {'space': SPACE})].count(marker['subject']) == 1
        finally:
            ok(preview, 'agent', 'script.release', {'profile': profile, 'subject': scripted_input})
        completed = running.result(timeout=20)
        assert completed.get('ok', '').startswith('a:'), completed
    ok(preview, 'agent', 'script.outage', {'profile': profile, 'subject': scripted_input})
    assert page(preview, 'rating', 'api.role-turn', args) == {'err': 'unavailable'}
    ok(preview, 'agent', 'script.install', {'profile': profile, 'subject': scripted_input,
                                           'answer': scripted_answer, 'failed': True})
    assert page(preview, 'rating', 'api.role-turn', args) == {'err': 'failed'}
    return args, profile, scripted_input, scripted_answer, marker['subject']


def main():
    with served('rating-flow-') as (env, preview):
        frame = {'title': 'What next', 'purpose': 'Choose a backlog item',
                 'open-entries': True, 'preset': 'eisenhower', 'archived': False, 'muted': []}
        assert page(preview, 'rating', 'api.open-scale', {'space': SPACE,
            'frame': frame, 'dimensions': []}) == {'err': 'not_granted'}
        grant = next(row for row in ok(preview, 'attitudes', 'owner.access', {'space': SPACE})
                     if row['identity'] == 'local/rating')
        ok(preview, 'attitudes', 'owner.approve', {'space': SPACE,
            'identity': grant['identity'], 'reads': grant['declared-reads'],
            'writes': grant['declared-writes']})
        scale = ok(preview, 'rating', 'api.open-scale', {'space': SPACE,
            'frame': frame, 'dimensions': []})
        effort = ok(preview, 'rating', 'api.set-dim', {'scale': scale,
            'dimension': {'id': '', 'name': 'Effort', 'description': 'Work needed',
                          'low': 'tiny', 'high': 'huge', 'direction': 'cost',
                          'weight': 1000, 'dropped': False}})
        item = ok(preview, 'rating', 'api.create', {'scale': scale, 'title': 'Fix buses',
            'body': 'Make stops accessible', 'link': 'https://example.org'})
        dims = ok(preview, 'rating', 'api.get', {'scale': scale})['dimensions']
        urgency = next(dim['id'] for dim in dims if dim['name'] == 'urgency')
        first_role = role(preview, scale, item, urgency, 'rater-one', 'mock-rater-a', '8')
        role(preview, scale, item, urgency, 'rater-two', 'mock-rater-b', '8')
        judge_role = role(preview, scale, item, effort, 'judge', 'mock-effort', '2', judge=True)
        voices = ok(preview, 'rating', 'api.inspect', {'scale': scale,
            'subject': item, 'dimension': None})
        agent_voices = {row['voice'] for row in voices if row['voice'].startswith('agent:')}
        assert len(agent_voices) == 3, agent_voices  # F-AGT-1: role voices state separately
        assert sum(row['basis'] == 'assessment' for row in voices) == 1, voices  # F-AGT-2: judge assessment
        ok(preview, 'rating', 'api.rate', {'scale': scale, 'subject': item,
            'dimension': urgency, 'value': {'milli': 3000}, 'basis': 'opinion',
            'draft': True, 'source': 'rating page'})
        drafts = ok(preview, 'attitudes', 'api.drafts', {'space': SPACE})
        ok(preview, 'attitudes', 'owner.confirm', {'space': SPACE,
            'decisions': [{'id': row['id'], 'action': 'confirm', 'value': None} for row in drafts]})
        cells = ok(preview, 'rating', 'api.cells', {'scale': scale,
            'lens': {'population': 'both', 'basis': 'both'}})
        cell = next(row for row in cells if row['dimension'] == urgency)
        assert cell['divergence'] and cell['split'], cell  # F-SCO-3 F-SCO-6: split and divergence
        people = ok(preview, 'rating', 'api.cells', {'scale': scale,
            'lens': {'population': 'people', 'basis': 'opinions'}})
        agents = ok(preview, 'rating', 'api.cells', {'scale': scale,
            'lens': {'population': 'agents', 'basis': 'opinions'}})
        assessments = ok(preview, 'rating', 'api.cells', {'scale': scale,
            'lens': {'population': 'both', 'basis': 'assessments'}})
        assert next(row for row in people if row['dimension'] == urgency)['mean'] == 3.0
        assert next(row for row in agents if row['dimension'] == urgency)['mean'] == 8.0
        assert next(row for row in assessments if row['dimension'] == urgency)['count'] == 0
        assert next(row for row in assessments if row['dimension'] == effort)['mean'] == 2.0
        for population, mean in [('people', 3.0), ('agents', 8.0)]:
            rows = ok(preview, 'rating', 'api.scores', {'scale': scale,
                'lens': {'population': population, 'basis': 'opinions'}})
            part = next(p for p in rows[0]['parts'] if p['dimension'] == urgency)
            assert part['mean'] == mean, (population, part)
        work = ok(preview, 'rating', 'api.worklist', {'scale': scale,
            'lens': {'population': 'both', 'basis': 'both'}, 'taker': None})
        assert {row['need'] for row in work} >= {'split', 'divergence'}, work  # F-WRK-1: worklist names both needs
        assert page(preview, 'rating', 'api.worklist', {'scale': scale,
            'lens': {'population': 'both', 'basis': 'both'},
            'taker': 'agent:someone-else'}) == {'err': 'taker_mismatch'}
        args, profile, scripted_input, scripted_answer, role_item = first_role
        ok(preview, 'agent', 'script.install', {'profile': profile, 'subject': scripted_input,
                                               'answer': scripted_answer, 'failed': False})
        for attempt in range(64):
            next_entry = ok(preview, 'rating', 'api.create', {'scale': scale, 'title': 'Fix buses',
                'body': 'Make stops accessible', 'link': 'https://example.org'})
            next_args = dict(args, subject=next_entry)
            result = page(preview, 'rating', 'api.role-turn', next_args)
            if result == {'err': 'session-limit'}:
                assert attempt > 0  # F-AGT-1 S537 AC2: cap after real sessions, apart from unavailable.
                capped_item = ok(preview, 'rating', 'api.prepare-role-item', next_args)
                assert all(claim['item'] != capped_item for claim in ok(preview, 'attitudes', 'api.claims', {'space': SPACE}))
                break
            assert 'ok' in result, result
        else:
            raise AssertionError('C1 did not report the live-session cap through C2')
        judge_args = judge_role[0]
        assert page(preview, 'rating', 'api.role-turn', judge_args) == {'err': 'session-limit'}  # F-AGT-2 S537 AC3
        print('role_flow: passed C1 role voices, judge basis, drafts, split, divergence and worklist')


if __name__ == '__main__':
    main()
