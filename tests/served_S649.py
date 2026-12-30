"""S649 signed publisher and served-page checks (TECHNICAL sections 5–6)."""
import argparse
import json
import os
import select
import shutil
import signal
import subprocess
import tempfile
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RUNNER_ROOT = Path(os.environ.get('S649_RUNNER_ROOT', ROOT.parent / 'attitudes-s649-runner')).resolve()
ATTITUDES_ROOT = Path(os.environ.get('S649_ATTITUDES_ROOT', ROOT.parent / 'attitudes')).resolve()
AGENT_ROOT = Path(os.environ.get('S649_AGENT_ROOT', ROOT.parent / 'agentic-harness/mock')).resolve()
MAIN_ROOT = Path(os.environ.get('S649_MAIN_ROOT', ROOT.parent / 'rating-s649-main')).resolve()
RUNNER_REF = (ROOT / 'tests/served_S649_runner.ref').read_text().strip()
RUNNER = RUNNER_ROOT / 'runner/target/debug/attitudes-release-runner'
PORT = 0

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


def stage_mod(source, destination):
    destination.mkdir()
    for name in ('mod.toml', 'logic.wasm', 'deps.json'):
        path = source / name
        if path.exists():
            shutil.copy2(path, destination / name)
        elif name != 'deps.json':
            raise FileNotFoundError(f'{path}: run watane-dev test --dir {source} first')
    for name in ('wit', 'ui'):
        path = source / name
        if path.is_dir():
            shutil.copytree(path, destination / name)
    return destination


def stage_mods(directory):
    sources = [('agent', AGENT_ROOT), ('attitudes', ATTITUDES_ROOT),
               ('rating', ROOT), ('rating-consumer-two', ROOT / 'tests/consumer-two')]
    folders = []
    for slug, source in sources:
        folders.append(stage_mod(source, directory / slug))
    return folders


def start(mode, folders, log, home=None):
    command = [str(RUNNER), '--identity', mode, '--port', '0']
    if mode == 'per-mod':
        command.append('--pick-providers')
    if home is not None:
        command += ['--home', str(home)]
    command += list(map(str, folders))
    process = subprocess.Popen(command, cwd=RUNNER_ROOT, stdout=subprocess.PIPE,
                               stderr=log, text=True, bufsize=1)
    readable, _, _ = select.select([process.stdout], [], [], 120)
    if not readable:
        stop(process, allow_failure=True)
        raise TimeoutError(f'{mode} runner did not become ready')
    line = process.stdout.readline()
    if not line:
        stop(process, allow_failure=True)
        log.flush()
        raise RuntimeError(f'{mode} runner exited before ready: {Path(log.name).read_text()}')
    try:
        return process, json.loads(line)
    except ValueError:
        stop(process, allow_failure=True)
        raise


def stop(process, allow_failure=False):
    if process.poll() is None:
        process.send_signal(signal.SIGTERM)
    try:
        process.wait(timeout=15)
    except subprocess.TimeoutExpired:
        process.kill()
        process.wait(timeout=15)
        raise
    process.stdout.close()
    if not allow_failure:
        assert process.returncode == 0, process.returncode


def check_page(url, space, scale, peer, rating_identity, mutant):
    """Use the installed page and real host calls; force only the demo handoff branch."""
    from playwright.sync_api import sync_playwright

    system_chromium = Path(os.environ.get('CHROMIUM', '/usr/bin/chromium'))
    executable = str(system_chromium) if system_chromium.is_file() else None
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=executable, args=[
            '--no-sandbox', '--host-resolver-rules=MAP *.localhost 127.0.0.1'])
        try:
            page = browser.new_page(accept_downloads=True)
            if mutant:
                # Browser-only mutant: the page looks for agent:local/rating/for:.
                page.add_init_script('''(() => {
                  let bridge;
                  Object.defineProperty(window, 'watane', { configurable: true,
                    get: () => bridge,
                    set: value => { const call = value.call.bind(value); bridge = { ...value,
                      call: (name, args) => name === 'api.own-identity'
                        ? (window.__s649MutantCalls = (window.__s649MutantCalls || 0) + 1,
                           Promise.resolve({ok:'local/rating'})) : call(name, args) }; }
                  });
                })();''')
            query = urllib.parse.urlencode({'space': space, 'scale': scale})
            page.goto(url + '?' + query)
            details = page.locator('.agent-judges')
            details.wait_for(timeout=30000)
            if mutant:
                assert page.evaluate('window.__s649MutantCalls') > 0, 'mutant did not intercept the page identity read'
            details.evaluate('(el) => { el.open = true; el.dispatchEvent(new Event("toggle")); }')
            button = page.locator(f'.mute-agent-judge[data-mute-mod="{peer}"]')
            # A local-prefix mutant says "Mute agent" and fails here.
            button.filter(has_text='Unmute agent').wait_for(timeout=15000)
            # This fully rated scale reveals scores once its list reads finish. A count of
            # "Show scores" during those reads can race the automatic label change and
            # accidentally click "Hide scores" instead.
            page.get_by_role('button', name='Hide scores').wait_for(timeout=15000)
            page.locator('.cell button').first.click()
            page.locator('.inspection .inspect-row').filter(
                has_text='not counted (judge removed or muted)').wait_for(timeout=15000)
            button.click()
            button.filter(has_text='Mute agent').wait_for(timeout=15000)
            peer_voice = f'agent:{rating_identity}/for:{peer}'
            for _ in range(60):
                if peer_voice not in ok('rating', 'api.get', {'scale': scale})['frame']['muted']:
                    break
                time.sleep(0.25)
            else:
                raise AssertionError({'alerts': page.get_by_role('alert').all_text_contents(),
                    'frame': ok('rating', 'api.get', {'scale': scale})['frame']})
            page.close()

            handoff_space = space + '-handoff'
            grant(handoff_space, rating_identity)
            handoff = browser.new_page(accept_downloads=True)
            handoff.add_init_script('''(() => {
              let bridge;
              Object.defineProperty(window, 'watane', { configurable: true,
                get: () => bridge,
                set: value => { const call = value.call.bind(value); bridge = { ...value,
                  call: (name, args) => name === 'api.run-demo'
                    ? (window.__s649HandoffCalls = (window.__s649HandoffCalls || 0) + 1,
                       Promise.resolve({err:'live_attitudes_present'})) : call(name, args) }; }
              });
            })();''')
            handoff.goto(url)
            handoff.get_by_label('Demo space').fill(handoff_space)
            handoff.get_by_role('button', name='Rate twelve ideas · demo').click()
            try:
                handoff.get_by_role('heading', name='Recorded demo handoff').wait_for(timeout=60000)
            except Exception as error:
                raise AssertionError({'refused_calls': handoff.evaluate('window.__s649HandoffCalls'),
                    'alerts': handoff.get_by_role('alert').all_text_contents(),
                    'page_tail': handoff.locator('body').inner_text()[-1200:]}) from error
            assert handoff.evaluate('window.__s649HandoffCalls') > 0
            with handoff.expect_download(timeout=30000) as downloaded:
                handoff.locator('section.panel').filter(
                    has=handoff.get_by_role('heading', name='Recorded demo handoff')
                ).locator('a[download]').first.click()
            bound = json.loads(Path(downloaded.value.path()).read_text())
            assert bound['identity'] == rating_identity, bound
            assert bound['subject']['kind'] == rating_identity + '#rating.todo', bound
            assert bound['answer'] == [56], bound  # F-PAG-1: the recording keeps its answer bytes
            handoff.close()
        finally:
            browser.close()


def check(mode, ready, mutant=False):
    mods = {row['local']: row for row in ready['mods']}
    assert set(mods) == {'agent', 'attitudes', 'rating', 'rating-consumer-two'}, mods
    RATING = ok('rating', 'api.own-identity', {})
    assert mods['rating']['identity'] == RATING
    ATTITUDES = mods['attitudes']['identity']
    PEER = mods['rating-consumer-two']['identity']
    publishers = {row['identity'].split('/')[0] for row in mods.values()}
    assert len(publishers) == (4 if mode == 'per-mod' else 1), publishers
    assert (RATING == 'local/rating') == (mode == 'local'), RATING
    assert ('local' in publishers) == (mode == 'local'), publishers
    source = 'rating' if mode == 'local' else RATING
    space = f's649-{mode}-{int(time.time() * 1000)}'
    frame = {'title': 'What next', 'purpose': 'Choose an improvement', 'open-entries': True,
        'preset': 'eisenhower', 'archived': False, 'muted': []}
    assert call('rating', 'api.open-scale', {'space': space, 'frame': frame, 'dimensions': []}) == {'err': 'not_granted'}
    grant(space, RATING)
    scale = ok('rating', 'api.open-scale', {'space': space, 'frame': frame, 'dimensions': []})
    assert scale.startswith(RATING + '#rating.scale:'), scale  # F-SCL-1: the published caller owns its scale
    frame_records = ok('attitudes', 'api.current', {'space': space, 'kinds': [RATING + '#rating.frame'], 'subjects': [scale]})
    assert frame_records and frame_records[0]['prov']['source'] == source, frame_records  # F-API-1: owned source names the installed mod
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
    assert any(row['id'] == draft_id and row['prov']['source'] == source and row['voice'] == f'agent:{RATING}' for row in drafts), drafts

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
    if mode == 'per-mod':
        check_page(mods['rating']['url'], space, scale, PEER, RATING, mutant)
        for _ in range(60):
            if cell()['count'] == 2:
                break
            time.sleep(0.25)
        else:
            raise AssertionError(('page unmute did not reach Attitudes', cell()))
        assert peer_voice not in ok('rating', 'api.get', {'scale': scale})['frame']['muted']  # F-PAG-2
    else:
        frame['muted'] = []
        ok('rating', 'api.set-frame', {'scale': scale, 'frame': frame})
        assert cell()['count'] == 2, cell()

    urgency = lambda: next(row for row in ok('rating', 'api.cells', {'scale': scale, 'lens': lens})
                           if row['dimension'] == dims['urgency'])
    assert urgency()['count'] == 2, urgency()  # self + installed role
    ok('rating', 'api.retract', {'scale': scale, 'subject': item, 'dimension': dims['urgency']})
    assert urgency()['count'] == 1, urgency()  # P1.1: taking back self leaves the role rating counted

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
    print(json.dumps({'mode': mode, 'rating': RATING, 'peer': PEER, 'role': role_id, 'peer_rating': peer_id,
        'score': scores[0]['score'], 'demo_ratings': listed[0]['ratings']}), flush=True)


def check_kept_local_home(directory, folders):
    """An origin/main local/rating home remains readable after this slice installs."""
    global PORT
    old_rating = stage_mod(MAIN_ROOT, directory / 'main-rating')
    home = directory / 'kept-home'
    old_folders = [folders[0], folders[1], old_rating]
    new_folders = [folders[0], folders[1], folders[2]]
    space = f's649-kept-{int(time.time() * 1000)}'
    frame = {'title': 'Kept main scale', 'purpose': 'Read after upgrade',
             'open-entries': True, 'preset': 'eisenhower', 'archived': False, 'muted': []}
    with open(directory / 'old-home.stderr', 'w+') as log:
        process, ready = start('local', old_folders, log, home)
        PORT = ready['port']
        try:
            assert next(row for row in ready['mods'] if row['local'] == 'rating')['identity'] == 'local/rating'
            assert call('rating', 'api.open-scale', {'space': space, 'frame': frame,
                'dimensions': []}) == {'err': 'not_granted'}
            grant(space, 'local/rating')
            scale = ok('rating', 'api.open-scale', {'space': space, 'frame': frame, 'dimensions': []})
            item = ok('rating', 'api.create', {'scale': scale, 'title': 'Kept item', 'body': '', 'link': None})
            view = ok('rating', 'api.get', {'scale': scale})
            dimension = next(row['id'] for row in view['dimensions'] if row['name'] == 'importance')
            ok('rating', 'api.rate-as', {'scale': scale, 'subject': item, 'dimension': dimension,
                'value': {'milli': 6000}, 'basis': 'opinion', 'voice': 'self', 'source': 'kept home'})
            lens = {'population': 'both', 'basis': 'both'}
            before_view = ok('rating', 'api.get', {'scale': scale})
            before_cells = ok('rating', 'api.cells', {'scale': scale, 'lens': lens})
            assert sum(row['count'] for row in before_cells) == 1, before_cells
        finally:
            stop(process)
    with open(directory / 'new-home.stderr', 'w+') as log:
        process, ready = start('local', new_folders, log, home)
        PORT = ready['port']
        try:
            rating = next(row for row in ready['mods'] if row['local'] == 'rating')
            assert rating['identity'] == 'local/rating' and rating['change'] == 'update', rating
            assert ok('rating', 'api.get', {'scale': scale}) == before_view  # F0.2: old local home opens with its rows
            assert ok('rating', 'api.cells', {'scale': scale, 'lens': lens}) == before_cells  # F0.2: same count
            print(json.dumps({'kept_home': 'local/rating', 'change': rating['change'],
                              'count': sum(row['count'] for row in before_cells)}), flush=True)
        finally:
            stop(process)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--mutant-local-prefix', action='store_true',
                        help='test-only page mutant; this run must fail at the published mute check')
    parser.add_argument('--mode', choices=['local', 'shared', 'per-mod'], help='run one identity mode')
    args = parser.parse_args()
    actual_ref = subprocess.check_output(['git', '-C', str(RUNNER_ROOT), 'rev-parse', 'HEAD'],
                                         text=True).strip()
    assert actual_ref == RUNNER_REF, (actual_ref, RUNNER_REF)
    assert RUNNER.is_file(), f'{RUNNER}: build the pinned runner first'
    (ROOT / 'factory/runs').mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='s649-served-', dir=ROOT / 'factory/runs') as tmp:
        folders = stage_mods(Path(tmp))
        if not args.mutant_local_prefix and args.mode is None:
            check_kept_local_home(Path(tmp), folders)
        modes = ['per-mod'] if args.mutant_local_prefix else [args.mode] if args.mode else ['local', 'shared', 'per-mod']
        for mode in modes:
            with open(Path(tmp) / (mode + '.stderr'), 'w+') as log:
                process, ready = start(mode, folders, log)
                global PORT
                PORT = ready['port']
                try:
                    check(mode, ready, args.mutant_local_prefix)
                finally:
                    stop(process)


if __name__ == '__main__':
    main()
