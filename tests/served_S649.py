"""S649 signed publisher flow against the S648 runner (TECHNICAL sections 5–6)."""
import json
import sys
import time
import urllib.request
from pathlib import Path

PORT = int(sys.argv[1])
ROOT = Path(__file__).resolve().parents[1]

def call(mod, fn, args):
    url = f'http://127.0.0.1:{PORT}/call'
    request = urllib.request.Request(url, json.dumps({'fn': fn, 'args': args}).encode(), headers={
        'Host': f'{mod}.localhost:{PORT}', 'Origin': f'http://{mod}.localhost:{PORT}',
        'Content-Type': 'application/json'})
    with urllib.request.urlopen(request, timeout=60) as response:
        return json.load(response)['value']

def ok(mod, fn, args):
    answer = call(mod, fn, args)
    assert 'ok' in answer, (mod, fn, answer)
    return answer['ok']

def grant(space, identity):
    access = ok('attitudes', 'owner.access', {'space': space})
    row = next(item for item in access if item['identity'] == identity)
    ok('attitudes', 'owner.approve', {'space': space, 'identity': identity,
        'reads': row['declared-reads'], 'writes': row['declared-writes']})

RATING = ok('rating', 'api.own-identity', {})
assert RATING.endswith('/rating') and RATING != 'local/rating', RATING
ATTITUDES = sys.argv[2]
PEER = sys.argv[3]
space = f's649-published-{int(time.time() * 1000)}'
frame = {'title': 'What next', 'purpose': 'Choose an improvement', 'open-entries': True,
    'preset': 'eisenhower', 'archived': False, 'muted': []}
assert call('rating', 'api.open-scale', {'space': space, 'frame': frame, 'dimensions': []}) == {'err': 'not_granted'}
grant(space, RATING)
scale = ok('rating', 'api.open-scale', {'space': space, 'frame': frame, 'dimensions': []})
assert scale.startswith(RATING + '#rating.scale:'), scale  # F-SCL-1: the published caller owns its scale
frame_records = ok('attitudes', 'api.current', {'space': space, 'kinds': [RATING + '#rating.frame'], 'subjects': [scale]})
assert frame_records and frame_records[0]['prov']['source'] == RATING, frame_records  # F-API-1: owned source names the installed mod
item = ok('rating', 'api.create', {'scale': scale, 'title': 'Fix buses', 'body': '', 'link': None})
assert item.startswith(RATING + '#rating.item:'), item
view = ok('rating', 'api.get', {'scale': scale})
dims = {row['name']: row['id'] for row in view['dimensions']}
for name, milli in [('importance', 6000), ('urgency', 7000)]:
    ok('rating', 'api.rate-as', {'scale': scale, 'subject': item, 'dimension': dims[name],
        'value': {'milli': milli}, 'basis': 'opinion', 'voice': 'self', 'source': 'rating page'})
lens = {'population': 'both', 'basis': 'both'}
assert sum(row['count'] for row in ok('rating', 'api.cells', {'scale': scale, 'lens': lens})) == 2  # F-RAT-1
draft_id = ok('rating', 'api.rate', {'scale': scale, 'subject': item, 'dimension': dims['urgency'],
    'value': {'milli': 5000}, 'basis': 'opinion', 'draft': True, 'source': None})
drafts = ok('attitudes', 'api.drafts', {'space': space})
assert any(row['id'] == draft_id and row['prov']['source'] == RATING and row['voice'] == f'agent:{RATING}' for row in drafts), drafts

# A configured role sees one item and produces a counted rating in its installed voice.
profile = 'mock-rater-a'
name = 'rater-one'
ok('rating', 'api.configure-role', {'scale': scale, 'name': name, 'profile': profile,
    'dimension': dims['urgency'], 'judge': False})
roles = ok('attitudes', 'api.roles', {'space': space})
declared = next(row for row in roles if row['profile'] == profile)
ok('attitudes', 'owner.enable-role', {'space': space, 'identity': RATING, 'name': declared['name'], 'enabled': True})
role_args = {'scale': scale, 'name': name, 'subject': item, 'dimension': dims['urgency']}
ok('rating', 'api.prepare-role-item', role_args)
todos = ok('attitudes', 'api.current', {'space': space, 'kinds': [RATING + '#rating.todo'], 'subjects': None})
marker = next(row for row in todos if json.loads(bytes(row['value']))['role'] == declared['name'])
subject = ok('attitudes', 'api.get', {'id': marker['subject']})
assert 'Fix buses' in subject['body'] and 'score' not in subject['body'].lower(), subject
refs = [ok('attitudes', 'api.get', {'id': ref}) for ref in subject['refs']]
ask = json.dumps({'body': subject['body'], 'title': subject['title'], 'type': subject['kind'],
    'refs': [{'title': ref['title'], 'type': ref['kind']} for ref in refs]}, sort_keys=True, separators=(',', ':'))
script_answer = json.dumps([{'type': 'text', 'text': json.dumps(list(b'8'))}], separators=(',', ':'))
ok('agent', 'script.install', {'profile': profile, 'subject': ask, 'answer': script_answer, 'failed': False})
# The agent's script grant names the installed Attitudes caller.
ok('agent', 'script.allow', {'client': ATTITUDES, 'profile': profile})
role_id = ok('rating', 'api.role-turn', role_args)
records = ok('rating', 'api.inspect', {'scale': scale, 'subject': item, 'dimension': dims['urgency']})
assert any(row['id'] == role_id and row['voice'] == f'agent:{RATING}/{name}/{profile}' for row in records), records  # F-AGT-1

# A separately published mod contributes an assessment only after a creator grant.
peer_args = {'scale': scale, 'subject': item, 'dimension': dims['importance'],
    'voice': 'agent', 'basis': 'assessment', 'milli': 8000}
assert call('rating-consumer-two', 'api.try-rate-as', peer_args) == {'err': 'judge_not_configured'}
ok('rating', 'api.configure-agent-judge', {'scale': scale, 'mod': PEER,
    'dimension': dims['importance'], 'on': True})
peer_id = ok('rating-consumer-two', 'api.try-rate-as', peer_args)
peer_voice = f'agent:{RATING}/for:{PEER}'
records = ok('rating', 'api.inspect', {'scale': scale, 'subject': item, 'dimension': dims['importance']})
assert any(row['id'] == peer_id and row['voice'] == peer_voice for row in records), records
attrs = ok('rating', 'api.attributions', {'scale': scale, 'ids': [peer_id]})
assert attrs == [{'id': peer_id, 'stated-by': RATING, 'named-mod': PEER}], attrs
cell = lambda: next(row for row in ok('rating', 'api.cells', {'scale': scale, 'lens': lens}) if row['dimension'] == dims['importance'])
assert cell()['count'] == 2, cell()  # F-AGT-2: a granted peer judge counts
scores = ok('rating', 'api.scores', {'scale': scale, 'lens': lens})
assert scores and scores[0]['score'] is not None, scores
frame['muted'] = [peer_voice]
ok('rating', 'api.set-frame', {'scale': scale, 'frame': frame})
assert cell()['count'] == 1, cell()  # F-AGT-2: mute excludes its voice
frame['muted'] = []
ok('rating', 'api.set-frame', {'scale': scale, 'frame': frame})
assert cell()['count'] == 2, cell()

# The recorded demo uses the same answer bytes under the installed publisher.
demo_space = f'{space}-demo'
paths = sorted((ROOT / 'ui-src/public/cassettes').glob('idea-*.json'))
ideas = ['Better bus stops','Open budget data','Repair street lights','Library hours',
    'Safer school crossings','Community gardens','Accessible forms','Flood alerts',
    'Bike parking','Permit tracker','Public Wi-Fi','Tree canopy']
answers = []
for path in paths:
    cassette = json.loads(path.read_text())
    answers.append({'idea': ideas[int(path.name.split('-')[1])-1], 'role': cassette['role'], 'value': cassette['answer']})
assert len(answers) == 36
assert call('rating', 'api.run-demo', {'space': demo_space, 'answers': answers}) == {'err': 'not_granted'}
grant(demo_space, RATING)
for role in ['demo-rater-one', 'demo-rater-two', 'demo-effort-judge']:
    ok('attitudes', 'owner.enable-role', {'space': demo_space, 'identity': RATING, 'name': role, 'enabled': True})
for _ in range(64):
    result = call('rating', 'api.run-demo', {'space': demo_space, 'answers': answers})
    assert 'ok' in result, result
    if result['ok']['done'] == result['ok']['total']:
        break
else: raise AssertionError('demo did not finish')
listed = ok('rating', 'api.scales', {'space': demo_space, 'archived': False})
assert len(listed) == 1 and listed[0]['entries'] == 12 and listed[0]['ratings'] == 36, listed  # F-PAG-1: the demo's populated scale lists
print(json.dumps({'rating': RATING, 'peer': PEER, 'role': role_id, 'peer_rating': peer_id,
    'score': scores[0]['score'], 'demo_ratings': listed[0]['ratings']}))
