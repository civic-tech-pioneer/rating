"""Contract check of the one-click demo against attitudes main's C1 api.replay (TECHNICAL 6, Demo).

Slow: only the real C1 proves that rating's run-demo replays all 36 cassettes before rating's own
records make the space live, and that C1's refusals reach the caller unchanged.
"""
import json
import os
from pathlib import Path
from flow import ok, page, served

ROOT = Path(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CASSETTES = ROOT / 'ui-src/public/cassettes'
IDEAS = ['Better bus stops', 'Open budget data', 'Repair street lights', 'Library hours',
         'Safer school crossings', 'Community gardens', 'Accessible forms', 'Flood alerts',
         'Bike parking', 'Permit tracker', 'Public Wi-Fi', 'Tree canopy']
ROLES = ['demo-rater-one', 'demo-rater-two', 'demo-effort-judge']


def answers():
    """The page's request: one answer per shipped cassette, its idea from the file name."""
    rows = []
    for path in sorted(CASSETTES.glob('idea-*.json')):
        cassette = json.loads(path.read_text())
        index = int(path.name.split('-')[1]) - 1
        assert IDEAS[index] in cassette['subject']['title'], (path.name, cassette['subject'])
        rows.append({'idea': IDEAS[index], 'role': cassette['role'], 'value': cassette['answer']})
    assert len(rows) == 36, len(rows)
    return rows


def approve(preview, space):
    grant = next(row for row in ok(preview, 'attitudes', 'owner.access', {'space': space})
                 if row['identity'] == 'local/rating')
    ok(preview, 'attitudes', 'owner.approve', {'space': space, 'identity': grant['identity'],
        'reads': grant['declared-reads'], 'writes': grant['declared-writes']})


def enable_roles(preview, space):
    for name in ROLES:
        ok(preview, 'attitudes', 'owner.enable-role', {'space': space,
            'identity': 'local/rating', 'name': name, 'enabled': True})


def run_demo(preview, space, demo, limit=64):
    """Calls run-demo as the page does, until the run is done; returns the last answer."""
    for _ in range(limit):
        value = page(preview, 'rating', 'api.run-demo', {'space': space, 'answers': demo})
        if 'err' in value or value['ok']['done'] == value['ok']['total']:
            return value
    raise AssertionError(f'run-demo not done after {limit} calls')


def main():
    demo = answers()
    with served('rating-demo-') as (env, preview):
        space = 'rating-demo-flow'
        run = {'space': space, 'answers': demo}
        # AC: refusals arrive as C1's codes, in the order the participant meets them.
        assert page(preview, 'rating', 'api.run-demo', run) == {'err': 'not_granted'}
        approve(preview, space)
        assert run_demo(preview, space, demo) == {'err': 'role_disabled'}
        assert ok(preview, 'rating', 'api.scales', {'space': space, 'archived': False}) == []
        enable_roles(preview, space)
        # AC: the page's calls seed the scale and replay all 36 cassettes; the run continues
        # where the role_disabled refusal stopped it.
        done = run_demo(preview, space, demo)
        assert done['ok']['done'] == done['ok']['total'], done
        scale = done['ok']['scale']
        rows = ok(preview, 'rating', 'api.scales', {'space': space, 'archived': False})
        assert [row['id'] for row in rows] == [scale], rows
        assert rows[0]['entries'] == 12 and rows[0]['ratings'] == 36, rows
        assert ok(preview, 'rating', 'api.run-demo', {'space': space, 'answers': []})['scale'] == scale  # #38: rating finds its internal mark
        ok(preview, 'rating', 'api.set-frame', {'scale': scale,
            'frame': ok(preview, 'rating', 'api.get', {'scale': scale})['frame']})
        assert ok(preview, 'rating', 'api.run-demo', {'space': space, 'answers': []})['scale'] == scale  # #38: editing preserves the internal mark
        view = ok(preview, 'rating', 'api.get', {'scale': scale})
        assert sorted(entry['title'] for entry in view['entries']) == sorted(IDEAS)  # F-SCL-7: demo creates own titled entries
        assert sorted(dim['name'] for dim in view['dimensions']) == ['effort', 'importance', 'urgency']
        assert sorted(role['name'] for role in view['roles']) == sorted(ROLES)
        voices = set()
        for entry in view['entries']:
            records = ok(preview, 'rating', 'api.inspect', {'scale': scale,
                'subject': entry['subject'], 'dimension': None})
            assert len(records) == 3 and all(row['source'] == 'recorded' for row in records), records
            assert sum(row['basis'] == 'assessment' for row in records) == 1, records
            assert len({row['voice'] for row in records}) == 3, records  # P2.1: per entry
            voices |= {row['voice'] for row in records}
        assert voices == {'agent:local/rating/demo-rater-one/rating-demo-rater-a',
                          'agent:local/rating/demo-rater-two/rating-demo-rater-b',
                          'agent:local/rating/demo-effort-judge/rating-demo-effort'}, voices
        scores = ok(preview, 'rating', 'api.scores', {'scale': scale,
            'lens': {'population': 'agents', 'basis': 'both'}})
        assert all(row['score'] is not None for row in scores), scores
        # AC: rating's own records made the space live, so a second run is refused.
        assert page(preview, 'rating', 'api.run-demo', run) == {'err': 'live_attitudes_present'}
        # A run that already ran does not leave a second listed scale behind.
        assert [row['id'] for row in ok(preview, 'rating', 'api.scales',
            {'space': space, 'archived': False})] == [scale]
        # AC: a space with a live attitude refuses the demo before it creates a scale.
        live = 'rating-demo-live'
        approve(preview, live)
        enable_roles(preview, live)
        frame = {'title': 'Rate twelve ideas', 'purpose': '', 'open-entries': True,
                 'preset': 'eisenhower', 'archived': False, 'muted': []}
        mine = ok(preview, 'rating', 'api.open-scale', {'space': live, 'frame': frame,
            'dimensions': []})
        assert page(preview, 'rating', 'api.run-demo', {'space': live, 'answers': demo}) == \
            {'err': 'live_attitudes_present'}
        assert [row['id'] for row in ok(preview, 'rating', 'api.scales',
            {'space': live, 'archived': False})] == [mine]
        assert page(preview, 'rating', 'api.run-demo', {'space': live, 'answers': []}) == {'err': 'demo_answers_missing'}  # #38: a same-title user scale has no mark
        handoff = ok(preview, 'rating', 'api.open-scale', {'space': live,
            'frame': {**frame, 'title': 'Rate twelve ideas', 'preset': 'rating-demo-handoff'},
            'dimensions': []})
        assert ok(preview, 'rating', 'api.run-demo', {'space': live, 'answers': []})['scale'] == handoff  # #38: the internal handoff mark survives a new page visit
        assert ok(preview, 'rating', 'api.get', {'scale': handoff})['frame']['preset'] == 'eisenhower'  # F-SCL-5: the private handoff preset is stored as ordinary Eisenhower
        # AC: a malformed request writes nothing.
        assert page(preview, 'rating', 'api.run-demo', {'space': 'rating-demo-bad',
            'answers': [{'idea': 'Moon base', 'role': ROLES[0], 'value': [53]}]}) == \
            {'err': 'demo_idea_unknown'}
        print('demo_flow: 36 cassettes replayed from rating, refusals not_granted, '
              'role_disabled, live_attitudes_present')


if __name__ == '__main__':
    main()
