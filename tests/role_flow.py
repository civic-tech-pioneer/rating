"""Exercise C1, C2 and the P12 mock together (TECHNICAL 5–6).

This is a slow cross-mod contract check: unit tests cannot prove that C1
stamps distinct role voices or that rating's lens reads their C1 output.
"""
import json
import os
import subprocess
import tempfile
import shutil
import urllib.request
from urllib.parse import urlparse
from pathlib import Path

ROOT = os.path.dirname(os.path.dirname(__file__))
SPACE = 'rating-role-flow'
PREFIX = 'local/rating#rating.'


def command(*args, env=None):
    completed = subprocess.run(args, cwd=ROOT, env=env, text=True, capture_output=True)
    if completed.returncode:
        raise RuntimeError(f'{args}: {completed.stdout}\n{completed.stderr}')
    return json.loads(completed.stdout.strip().splitlines()[-1])


def page(preview, local, fn, args):
    origin = next(item['url'] for item in preview['pages'] if item['local'] == local)
    port = urlparse(origin).port
    request = urllib.request.Request(
        f'http://localhost:{port}/call', json.dumps({'fn': fn, 'args': args}).encode(),
        headers={'Host': urlparse(origin).netloc, 'Origin': origin.rstrip('/'),
                 'Content-Type': 'application/json'})
    with urllib.request.urlopen(request) as response:
        return json.load(response)['value']


def ok(preview, local, fn, args):
    value = page(preview, local, fn, args)
    assert 'ok' in value, (fn, value)
    return value['ok']


def role(preview, scale, item, dim, name, profile, answer, judge=False):
    ok(preview, 'rating', 'api.configure-role', {'scale': scale, 'name': name,
                                               'profile': profile, 'dimension': dim, 'judge': judge})
    found = ok(preview, 'attitudes', 'api.roles', {'space': SPACE})
    declared = next(row for row in found if row['profile'] == profile)
    ok(preview, 'attitudes', 'owner.enable-role', {'space': SPACE,
        'identity': 'local/rating', 'name': declared['name'], 'enabled': True})
    args = {'scale': scale, 'name': name, 'subject': item, 'dimension': dim}
    first = page(preview, 'rating', 'api.run-role', args)
    assert first == {'err': 'session_refused'}, first
    todos = ok(preview, 'attitudes', 'api.current', {'space': SPACE,
        'kinds': [PREFIX + 'todo'], 'subjects': None})
    marker = next(row for row in todos if json.loads(bytes(row['value']))['role'] == declared['name'])
    subject = ok(preview, 'attitudes', 'api.get', {'id': marker['subject']})
    assert 'What next' in subject['body'] and ('urgency' in subject['body'].lower() if not judge else 'effort' in subject['body'].lower()), subject['body']
    assert 'Another entry' not in subject['body'] and 'score' not in subject['body'].lower()
    refs = [ok(preview, 'attitudes', 'api.get', {'id': ref}) for ref in subject['refs']]
    ask = json.dumps({'body': subject['body'], 'title': subject['title'],
        'type': subject['kind'], 'refs': [{'title': ref['title'], 'type': ref['kind']} for ref in refs]},
        sort_keys=True, separators=(',', ':'))
    assert 'What next' in ask and 'Fix buses' in ask and marker['subject'] != ask, ask
    scripted_input = json.dumps([{'type': 'text', 'text': ask}], sort_keys=True, separators=(',', ':'))
    scripted_answer = json.dumps([{'type': 'text', 'text': json.dumps(list(answer.encode()))}], separators=(',', ':'))
    ok(preview, 'agent', 'script.install', {'profile': profile, 'subject': scripted_input,
                                           'answer': scripted_answer, 'failed': False})
    session = ok(preview, 'rating', 'api.run-role', args)
    assert session.startswith('mock-'), session
    ok(preview, 'rating', 'api.complete-role', args)


def main():
    shutil.rmtree(Path(ROOT) / 'ui-src/node_modules', ignore_errors=True)
    with tempfile.TemporaryDirectory(prefix='rating-flow-') as home:
        env = dict(os.environ, WATANE_HOME=home)
        preview = None
        try:
            started = command('watane-dev', 'serve', '--json', env=env)
            assert started['ok'], started
            preview = started['result']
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
            role(preview, scale, item, urgency, 'rater-one', 'mock-rater-a', '8')
            role(preview, scale, item, urgency, 'rater-two', 'mock-rater-b', '8')
            role(preview, scale, item, effort, 'judge', 'mock-effort', '2', judge=True)
            voices = ok(preview, 'rating', 'api.inspect', {'scale': scale,
                'subject': item, 'dimension': None})
            agent_voices = {row['voice'] for row in voices if row['voice'].startswith('agent:')}
            assert len(agent_voices) == 3, agent_voices
            assert sum(row['basis'] == 'assessment' for row in voices) == 1, voices
            ok(preview, 'rating', 'api.rate', {'scale': scale, 'subject': item,
                'dimension': urgency, 'value': {'milli': 3000}, 'basis': 'opinion',
                'draft': True, 'source': 'rating page'})
            drafts = ok(preview, 'attitudes', 'api.drafts', {'space': SPACE})
            ok(preview, 'attitudes', 'owner.confirm', {'space': SPACE,
                'decisions': [{'id': row['id'], 'action': 'confirm', 'value': None} for row in drafts]})
            cells = ok(preview, 'rating', 'api.cells', {'scale': scale,
                'lens': {'population': 'both', 'basis': 'both'}})
            cell = next(row for row in cells if row['dimension'] == urgency)
            assert cell['divergence'] and cell['split'], cell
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
            assert {row['need'] for row in work} >= {'split', 'divergence'}, work
            assert page(preview, 'rating', 'api.worklist', {'scale': scale,
                'lens': {'population': 'both', 'basis': 'both'},
                'taker': 'agent:someone-else'}) == {'err': 'taker_mismatch'}
            print('role_flow: passed C1 role voices, judge basis, drafts, split, divergence and worklist')
        finally:
            if preview:
                command('watane-dev', 'serve', '--stop', '--json', env=env)


if __name__ == '__main__':
    main()
