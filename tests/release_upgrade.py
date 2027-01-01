"""Exercise a published rating home through an attitudes and rating update (TECHNICAL 6–7; F-API-1)."""
import json
import os
import tempfile
import time
from pathlib import Path
from urllib.parse import urlencode, urlparse, parse_qs

import served_S649 as served

ROOT = Path(__file__).resolve().parents[1]
OLD_RATING = Path(os.environ.get('PUBLISHED_RATING_ROOT', ROOT.parent / 'rating-published'))
OLD_ATTITUDES = Path(os.environ.get('PUBLISHED_ATTITUDES_ROOT', ROOT.parent / 'attitudes-published'))
NEW_ATTITUDES = Path(os.environ.get('CURRENT_ATTITUDES_ROOT', ROOT.parent / 'attitudes'))
AGENT = Path(os.environ.get('AGENT_MOCK_DIR', ROOT.parent / 'agentic-harness/mock'))
PROBE = Path(os.environ.get('S648_PROBE_ROOT', ROOT.parent / 'attitudes-s648')) / 'tests/fixtures/s648/consumer'
LENS = {'population': 'both', 'basis': 'both'}


def row(ready, slug):
    return next(mod for mod in ready['mods'] if mod['local'] == slug)


def snapshot(space, scale, subject, dimension, identity):
    kinds = [f'{identity}#{name}' for name in ('rating.frame', 'rating.dim', 'rating.include',
             'rating.score', 'rating.override', 'rating.todo', 'rating.worklist')]
    current = served.ok('attitudes', 'api.current', {'space': space, 'kinds': kinds, 'subjects': None})
    cell_ids = {record['subject'] for record in current if record['kind'] == f'{identity}#rating.score'}
    assert cell_ids and {f'{identity}#rating.dim', f'{identity}#rating.include'} <= {record['kind'] for record in current}, current
    return {
        'objects': [served.ok('attitudes', 'api.get', {'id': item}) for item in (scale, subject, dimension, *sorted(cell_ids))],
        'current': current,
        'history': served.ok('attitudes', 'api.history', {'space': space, 'kinds': kinds, 'subjects': None}),
        'drafts': served.ok('attitudes', 'api.drafts', {'space': space}),
        'access': served.ok('attitudes', 'owner.access', {'space': space}),
        'roles': served.ok('attitudes', 'api.roles', {'space': space}),
        'view': served.ok('rating', 'api.get', {'scale': scale}),
        'inspect': served.ok('rating', 'api.inspect', {'scale': scale, 'subject': subject, 'dimension': dimension}),
        'cells': served.ok('rating', 'api.cells', {'scale': scale, 'lens': LENS}),
        'scores': served.ok('rating', 'api.scores', {'scale': scale, 'lens': LENS}),
    }


def check_page_after_upgrade(ready, space, scale, subject, draft_subject, old_dimension, identity, before):
    """Use the real page for an older approval, then follow its Attitudes link."""
    from playwright.sync_api import sync_playwright

    view = before['view']
    target = next(dim for dim in view['dimensions'] if dim['id'] != old_dimension and not dim['dropped'])
    url = row(ready, 'rating')['url']
    capture = os.environ.get('S655_CAPTURE_PATH')
    with sync_playwright() as playwright:
        chromium = Path(os.environ.get('CHROMIUM', '/usr/bin/chromium'))
        browser = playwright.chromium.launch(
            executable_path=str(chromium) if chromium.is_file() else None,
            args=['--no-sandbox', '--host-resolver-rules=MAP *.localhost 127.0.0.1'])
        try:
            page = browser.new_page(viewport={'width': 1280, 'height': 850})
            page.goto(url + '?' + urlencode({'space': space, 'scale': scale}))
            panel = page.locator('.rate-panel')
            page.locator(f'.work-panel button[data-subject="{subject}"][data-dimension="{target["id"]}"]').click()
            panel.get_by_role('button', name='8', exact=True).wait_for()
            assert target['name'] in panel.inner_text(), panel.inner_text()
            page.locator(f'tr[data-subject="{draft_subject}"] button[data-dimension="{target["id"]}"]').click()
            draft_link = page.locator('.inspection').get_by_role('link', name='Confirm drafts on Attitudes')
            draft_link.wait_for()
            draft_address = urlparse(draft_link.get_attribute('href'))
            assert parse_qs(draft_address.query)['space'] == [space] and draft_address.fragment == 'drafts'
            page.locator('.inspection').get_by_role('button', name='Close').click()
            panel.get_by_role('button', name='8', exact=True).click()
            note = panel.locator('.approval-note')
            note.get_by_text('Rating was refused when stating as you', exact=False).wait_for()
            message = note.inner_text()
            assert 'allow Rating to state as you, then rate again' in message, message
            assert 'Chosen rating: 8' in panel.inner_text(), panel.inner_text()
            assert panel.get_by_role('button', name='8', exact=True).get_attribute('aria-pressed') == 'true'
            assert snapshot(space, scale, subject, old_dimension, identity) == before  # F-AGT-6: the refused click writes no statement or draft
            link = note.get_by_role('link', name='Open approval on Attitudes')
            address = urlparse(link.get_attribute('href'))
            assert address.hostname == 'attitudes.localhost' and parse_qs(address.query)['space'] == [space]
            if capture:
                path = Path(capture)
                path.parent.mkdir(parents=True, exist_ok=True)
                panel.scroll_into_view_if_needed()
                page.screenshot(path=str(path))
            with page.expect_popup() as opened:
                link.click()
            approval = opened.value
            approval.get_by_role('heading', name='Attitudes', exact=True).wait_for()
            entry = approval.locator('article').filter(
                has=approval.get_by_role('heading', name=identity, exact=True))
            button = entry.get_by_role('button', name='Let it state as you')
            button.wait_for()
            button.click()
            approval.get_by_role('status').filter(
                has_text=f'Allowed {identity} to state as you in {space}.').wait_for()
            assert identity in served.ok('attitudes', 'owner.self-state-access', {'space': space})
            panel.get_by_role('button', name='8', exact=True).click()
            page.get_by_text('Chosen rating: 8').wait_for(state='hidden')
            current = served.ok('rating', 'api.inspect', {
                'scale': scale, 'subject': subject, 'dimension': target['id']})
            for _ in range(50):
                if any(record['voice'] == 'self' and record['value'] == 8000 for record in current):
                    break
                page.wait_for_timeout(100)
                current = served.ok('rating', 'api.inspect', {
                    'scale': scale, 'subject': subject, 'dimension': target['id']})
            assert any(record['voice'] == 'self' and record['value'] == 8000 for record in current), current
            assert served.ok('attitudes', 'api.drafts', {'space': space}) == before['drafts']
        finally:
            browser.close()


def check(mode, staged, folder):
    home = folder / f'{mode}-home'
    old = [staged[name] for name in ('agent', 'old-attitudes', 'old-rating', 'old-consumer')]
    new = [staged[name] for name in ('agent', 'attitudes', 'rating', 'old-consumer', 'peer')]
    space = f'release-upgrade-{mode}'
    frame = {'title': 'Kept question', 'purpose': 'Choose work', 'open-entries': True,
             'preset': 'eisenhower', 'archived': False, 'muted': []}
    with open(folder / f'{mode}-old.log', 'w+') as log:
        process, ready = served.start(mode, old, log, home)
        served.PORT = ready['port']
        try:
            identity = row(ready, 'rating')['identity']
            assert row(ready, 'rating')['change'] == 'new'
            first = served.call('rating', 'api.open-scale', {'space': space, 'frame': frame, 'dimensions': []})
            assert first == {'err': 'not_granted'}, first
            served.grant(space, identity)
            scale = served.ok('rating', 'api.open-scale', {'space': space, 'frame': frame, 'dimensions': []})
            subject = served.ok('rating', 'api.create', {'scale': scale, 'title': 'Kept entry', 'body': '', 'link': None})
            draft_subject = served.ok('rating', 'api.create', {'scale': scale, 'title': 'Water lawn', 'body': '', 'link': None})
            dimension = served.ok('rating', 'api.get', {'scale': scale})['dimensions'][0]['id']
            # F-API-1: a published rating draft is confirmed into a statement.
            stated_draft = served.ok('rating', 'api.rate', {'scale': scale, 'subject': subject,
                'dimension': dimension, 'value': {'milli': 6000}, 'basis': 'opinion',
                'draft': True, 'source': 'published agent'})
            served.ok('attitudes', 'owner.confirm', {'space': space, 'decisions': [
                {'id': stated_draft, 'action': 'confirm', 'value': [54]}]})
            draft = served.ok('rating', 'api.rate', {'scale': scale, 'subject': subject,
                'dimension': dimension, 'value': {'milli': 7000}, 'basis': 'opinion',
                'draft': True, 'source': 'pending'})
            other_dimension = next(dim['id'] for dim in served.ok('rating', 'api.get', {'scale': scale})['dimensions']
                                   if dim['id'] != dimension and not dim['dropped'])
            page_draft = served.ok('rating', 'api.rate', {'scale': scale, 'subject': draft_subject,
                'dimension': other_dimension, 'value': {'milli': 2000}, 'basis': 'opinion',
                'draft': True, 'source': 'rating page'})
            served.ok('rating', 'api.configure-role', {'scale': scale, 'name': 'rater-one',
                'profile': 'mock-rater-a', 'dimension': dimension, 'judge': False})
            roles = served.ok('attitudes', 'api.roles', {'space': space})
            declared = next(role for role in roles if role['profile'] == 'mock-rater-a')
            served.ok('attitudes', 'owner.enable-role', {'space': space, 'identity': identity,
                'name': declared['name'], 'enabled': True})
            assert served.ok('rating-consumer', 'api.count-scales', {'space': space}) == 1  # F-API-2: published consumer still calls C2
            before_events = served.call('rating-consumer', 'api.received', {})
            before = snapshot(space, scale, subject, dimension, identity)
            assert any(r['voice'] == 'self' and r['value'] == 6000 for r in before['inspect']), before['inspect']
            assert any(r['id'] == draft for r in before['drafts']), before['drafts']
            assert any(r['enabled'] for r in before['roles']), before['roles']
        finally:
            served.stop(process)
    with open(folder / f'{mode}-new.log', 'w+') as log:
        process, ready = served.start(mode, new, log, home)
        served.PORT = ready['port']
        try:
            assert row(ready, 'rating')['identity'] == identity
            assert row(ready, 'attitudes')['change'] == 'update'
            assert row(ready, 'rating')['change'] == 'update'
            assert served.ok('rating-consumer', 'api.count-scales', {'space': space}) == 1  # F-API-2: published consumer still calls C2
            assert snapshot(space, scale, subject, dimension, identity) == before  # F-API-1: unchanged stored view
            # A pre-update approval can still read and draft. A new direct self-state
            # path requires the person's one-time C1 consent, as the live refusal proves.
            result = served.call('rating', 'api.rate-as', {'scale': scale, 'subject': subject,
                'dimension': dimension, 'value': {'milli': 8000}, 'basis': 'opinion',
                'voice': 'self', 'source': 'updated page'})
            assert result == {'err': 'self_state_not_granted'}, result  # F-AGT-6: new direct self path asks separately
            peer = {'scale': scale, 'subject': subject, 'dimension': other_dimension,
                    'voice': 'self', 'basis': 'opinion', 'milli': 6000}
            assert served.call('rating-consumer-two', 'api.try-rate-as', peer) == {
                'err': 'self_state_not_granted'}  # P3.4: an older approval also blocks a mod speaking as the person
            assert snapshot(space, scale, subject, dimension, identity) == before
            check_page_after_upgrade(ready, space, scale, subject, draft_subject, dimension, identity, before)
            from playwright.sync_api import sync_playwright
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM', '/usr/bin/chromium'),
                    args=['--no-sandbox', '--host-resolver-rules=MAP *.localhost 127.0.0.1'])
                try:
                    page = browser.new_page()
                    page.goto(row(ready, 'rating')['url'] + '?' + urlencode({'space': space, 'scale': scale}))
                    page.locator(f'tr[data-subject="{draft_subject}"] button[data-dimension="{other_dimension}"]').click()
                    page.locator('.inspect-rate button[data-digit="8"]').click()
                    page.locator('.inspection').get_by_text('Counts now.', exact=True).wait_for()
                    page.locator('.inspection').get_by_text('Your rating: 8', exact=True).wait_for()
                finally:
                    browser.close()
            # F3.3: confirming an older draft later replaces the newer direct rating.
            served.ok('attitudes', 'owner.confirm', {'space': space, 'decisions': [
                {'id': page_draft, 'action': 'confirm', 'value': [50]}]})
            cell = next(row for row in served.ok('rating', 'api.cells', {'scale': scale,
                'lens': LENS}) if row['subject'] == draft_subject and row['dimension'] == other_dimension)
            assert cell['mean'] == 2, cell
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM', '/usr/bin/chromium'),
                    args=['--no-sandbox', '--host-resolver-rules=MAP *.localhost 127.0.0.1'])
                try:
                    page = browser.new_page()
                    page.goto(row(ready, 'rating')['url'] + '?' + urlencode({'space': space, 'scale': scale}))
                    page.locator(f'tr[data-subject="{draft_subject}"] button[data-dimension="{other_dimension}"]').click()
                    page.locator('.inspection').get_by_text('Your rating: 2', exact=True).wait_for()
                finally:
                    browser.close()
            peer_id = served.ok('rating-consumer-two', 'api.try-rate-as', peer)
            assert any(row['id'] == peer_id and row['value'] == 6000 for row in served.ok(
                'rating', 'api.inspect', {'scale': scale, 'subject': subject, 'dimension': other_dimension}))
            served.ok('attitudes', 'owner.confirm', {'space': space, 'decisions': [
                {'id': draft, 'action': 'confirm', 'value': [55]}]})
            assert not any(row['id'] == draft for row in served.ok('attitudes', 'api.drafts', {'space': space}))
            assert any(row['attitude']['id'] == draft and row['status'] == 'confirmed' for row in
                       served.ok('attitudes', 'api.history', {'space': space,
                           'kinds': [f'{identity}#rating.score'], 'subjects': None}))
            for _ in range(50):
                if served.call('rating-consumer', 'api.received', {}) > before_events:
                    break
                time.sleep(0.1)
            assert served.call('rating-consumer', 'api.received', {}) > before_events  # F-API-2: old change outlet still receives events
            print(json.dumps({'mode': mode, 'identity': identity, 'kept': True,
                              'one_time': 'allow self-state'}), flush=True)
        finally:
            served.stop(process)



def shared_saved(space, subject, score):
    return {
        'object': served.ok('attitudes', 'api.get', {'id': subject}),
        'current': served.ok('attitudes', 'api.current', {'space': space, 'kinds': [score], 'subjects': [subject]}),
        'history': served.ok('attitudes', 'api.history', {'space': space, 'kinds': [score], 'subjects': [subject]}),
        'drafts': served.ok('attitudes', 'api.drafts', {'space': space}),
        'access': served.ok('attitudes', 'owner.access', {'space': space}),
        'roles': served.ok('attitudes', 'api.roles', {'space': space}),
    }


def check_shared(staged, folder):
    """The published C2 has fixed local kinds; signed C1 data still upgrades intact."""
    home = folder / 'shared-home'
    old = [staged[name] for name in ('agent', 'old-attitudes', 'old-rating', 'old-consumer', 'probe')]
    new = [staged[name] for name in ('agent', 'attitudes', 'rating', 'old-consumer', 'probe')]
    space = 'release-upgrade-shared'
    frame = {'title': 'Signed scale', 'purpose': '', 'open-entries': True,
             'preset': 'eisenhower', 'archived': False, 'muted': []}
    with open(folder / 'shared-old.log', 'w+') as log:
        process, ready = served.start('shared', old, log, home)
        served.PORT = ready['port']
        try:
            rating_id = row(ready, 'rating')['identity']
            probe_id = row(ready, 's648-probe')['identity']
            assert rating_id.split('/')[0] == probe_id.split('/')[0] != 'local'
            # The actual 0.3.0 build names local/rating kinds. A publisher home
            # could not have rating objects; pin that limit instead of fabricating them.
            first = served.call('rating', 'api.open-scale', {'space': space,
                'frame': frame, 'dimensions': []})
            assert first == {'err': 'kind_not_owned'}, first
            assert served.call('s648-probe', 'probe.declare', {}) == 'ok'
            kinds = [f'{probe_id}#{name}' for name in ('subject.item', 'rating.score', 'rating.todo')]
            served.ok('attitudes', 'owner.approve', {'space': space, 'identity': probe_id,
                'reads': kinds, 'writes': kinds})
            written = served.call('s648-probe', 'probe.round-trip', {'space': space})
            assert '|a:' in written, written
            subject = written.split('|')[0]
            confirmed = served.call('s648-probe', 'probe.draft', {'space': space, 'subject': subject})
            assert confirmed.startswith('a:'), confirmed
            served.ok('attitudes', 'owner.confirm', {'space': space, 'decisions': [
                {'id': confirmed, 'action': 'confirm', 'value': [8]}]})
            pending = served.call('s648-probe', 'probe.draft', {'space': space, 'subject': subject})
            assert pending.startswith('a:') and pending != confirmed, pending
            assert served.call('s648-probe', 'probe.role-declare', {}) == 'ok'
            roles = served.ok('attitudes', 'api.roles', {'space': space})
            role = next(role for role in roles if role['profile'] == 'fixture-rater')
            served.ok('attitudes', 'owner.enable-role', {'space': space,
                'identity': probe_id, 'name': role['name'], 'enabled': True})
            score = kinds[1]
            before = shared_saved(space, subject, score)
            assert any(row['id'] == pending for row in before['drafts']), before['drafts']
            assert any(row['enabled'] for row in before['roles']), before['roles']
        finally:
            served.stop(process)
    with open(folder / 'shared-new.log', 'w+') as log:
        process, ready = served.start('shared', new, log, home)
        served.PORT = ready['port']
        try:
            assert row(ready, 'rating')['identity'] == rating_id
            assert row(ready, 's648-probe')['identity'] == probe_id
            assert row(ready, 'rating')['change'] == 'update'
            assert row(ready, 'attitudes')['change'] == 'update'
            assert shared_saved(space, subject, score) == before
            assert served.call('s648-probe', 'probe.round-trip', {'space': space}).startswith(f'{probe_id}#')
            # The new C2 can now create a signed scale. Its old C2 consumer still links.
            assert served.call('rating', 'api.open-scale', {'space': space,
                'frame': frame, 'dimensions': []}) == {'err': 'not_granted'}
            served.grant(space, rating_id)
            scale = served.ok('rating', 'api.open-scale', {'space': space, 'frame': frame, 'dimensions': []})
            assert scale.startswith(rating_id + '#rating.scale:')
            assert served.ok('rating-consumer', 'api.count-scales', {'space': space}) == 1  # F-API-2: published consumer still calls C2
            print(json.dumps({'mode': 'shared', 'identity': rating_id, 'kept': True,
                              'published_limit': 'kind_not_owned'}), flush=True)
        finally:
            served.stop(process)

def main():
    assert served.RUNNER.is_file(), served.RUNNER
    with tempfile.TemporaryDirectory(prefix='.release-upgrade-', dir=ROOT.parent) as temp:
        folder = Path(temp)
        staged = {
            name: served.stage_mod(source, folder / name)
            for name, source in (
                ('agent', AGENT), ('old-attitudes', OLD_ATTITUDES),
                ('old-rating', OLD_RATING), ('old-consumer', OLD_RATING / 'tests/consumer'),
                ('attitudes', NEW_ATTITUDES), ('rating', ROOT),
                ('peer', ROOT / 'tests/consumer-two'))
        }
        staged['probe'] = served.stage_mod(PROBE, folder / 'probe')
        check('local', staged, folder)
        check_shared(staged, folder)


if __name__ == '__main__':
    main()
