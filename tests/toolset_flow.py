"""Prove the toolset on a real watane: a scripted MCP client is the coding agent (TECHNICAL 6, The toolset).

Slow: only the real host's `/mcp/<toolset>` route shows the tool names, the `Caller::Agent`
identity that rating sees, and the host's refusals; only the real C1 shows the draft arrive
and the participant's confirmation turn it into their agent-assisted rating. No model runs:
each request is written out here.
"""
import json
import re
import urllib.error
import urllib.request

from flow import ROOT, ok, page, served

SPACE = 'rating-toolset-flow'
LENS = {'population': 'both', 'basis': 'both'}
AGENT = 'agent:preview'  # the preview's token carries the handle `preview` (watane host 10.2)


def post(url, body, token=None, origin=None):
    headers = {'Content-Type': 'application/json'}
    if token is not None:
        headers['Authorization'] = 'Bearer ' + token
    if origin is not None:
        headers['Origin'] = origin
    request = urllib.request.Request(url, json.dumps(body).encode(), headers=headers)
    try:
        with urllib.request.urlopen(request) as response:
            return response.status, json.load(response)
    except urllib.error.HTTPError as error:
        return error.code, None


class Agent:
    """A scripted MCP client: stateless JSON-RPC over HTTP, as the host serves it (host 10.3)."""

    def __init__(self, preview):
        self.url = preview['mcp']['url']
        self.token = preview['mcp']['token']
        self.next_id = 0

    def rpc(self, method, params=None):
        self.next_id += 1
        status, body = post(self.url, {'jsonrpc': '2.0', 'id': self.next_id, 'method': method,
                                       'params': params or {}}, self.token)
        assert status == 200, (method, status)
        return body

    def call(self, tool, /, **arguments):
        """`(is_error, text)` of one `tools/call`, JSON-decoded when the text is JSON."""
        body = self.rpc('tools/call', {'name': f'rating_api_{tool}', 'arguments': arguments})
        assert 'result' in body, body
        text = body['result']['content'][0]['text']
        try:
            text = json.loads(text)
        except ValueError:
            pass
        return body['result']['isError'], text

    def ok(self, tool, /, **arguments):
        failed, value = self.call(tool, **arguments)
        assert not failed, (tool, value)
        return value


def wit_functions():
    with open(f'{ROOT}/wit/world.wit') as world:
        text = world.read()
    api = text[text.index('interface api {'):text.index('interface changes')]
    return sorted(re.findall(r'^\s*([a-z][a-z0-9-]*): async func\(', api, re.M))


def c1(preview):
    kinds = [f'local/rating#rating.{kind}' for kind in ('frame', 'dim', 'include', 'score', 'override')]
    return (ok(preview, 'attitudes', 'api.current', {'space': SPACE, 'kinds': kinds, 'subjects': None}),
            ok(preview, 'attitudes', 'api.drafts', {'space': SPACE}))


def main():
    with served('rating-toolset-') as (_, preview):
        agent = Agent(preview)
        assert agent.rpc('initialize', {'protocolVersion': '2025-06-18', 'capabilities': {},
                                        'clientInfo': {'name': 'toolset-flow', 'version': '1'}})['result']
        tools = {tool['name']: tool for tool in agent.rpc('tools/list')['result']['tools']}
        functions = wit_functions()
        assert len(functions) == 29, functions  # F-API-2 F-AGT-6: additive C2 calls are available.
        for function in functions:
            tool = tools[f'rating_api_{function}']  # F-API-2: each C2 function is a tool <local>_<interface>_<function>
            assert len(tool['name'].encode()) <= 64, tool['name']  # F-API-2: within the host's 64-byte tool-name limit
            assert tool['inputSchema']['type'] == 'object', tool
            if function == 'own-identity':
                assert tool['inputSchema']['properties'] == {}, tool
            else:
                assert tool['inputSchema']['properties'], tool
        assert set(tools['rating_api_rate']['inputSchema']['required']) == {
            'scale', 'subject', 'dimension', 'value', 'basis', 'draft'}
        assert agent.call('page-scales', space=SPACE, archived=False, opened=[]) == (True, 'page_only')  # F-RAT-3: an agent cannot claim page list visibility.

        # F-AGT-5: outside the participant's consent nothing is written. Rating is not yet
        # approved in the space, so C1 refuses it; the host refuses a call outside the toolset.
        frame = {'title': 'Backlog', 'purpose': 'What next', 'open-entries': True,
                 'preset': 'eisenhower', 'archived': False, 'muted': []}
        refused = agent.call('open-scale', space=SPACE, frame=frame, dimensions=[])
        assert c1(preview) == ([], []), c1(preview)  # F-AGT-5 (#77): the refusal wrote no rating fact and no draft
        assert refused == (True, 'not_granted'), refused
        assert page(preview, 'rating', 'api.scales', {'space': SPACE, 'archived': False}) == {'err': 'not_granted'}
        mcp = preview['mcp']['url']
        hello = {'jsonrpc': '2.0', 'id': 1, 'method': 'tools/list', 'params': {}}
        assert post(mcp, hello)[0] == 401  # F-AGT-5: no token, no toolset
        assert post(mcp, hello, 'wt_' + 'A' * 43)[0] == 401  # F-AGT-5: a token the host never issued
        assert post(mcp.rsplit('/', 1)[0] + '/other', hello, agent.token)[0] == 403  # F-AGT-5: another toolset's route
        assert post(mcp, hello, agent.token, 'http://rating.localhost')[0] == 403  # F-AGT-5: no page reaches it
        unknown = agent.rpc('tools/call', {'name': 'rating_api_confirm', 'arguments': {}})
        assert unknown['error']['code'] == -32602, unknown  # F-AGT-5: a tool outside the toolset

        grant = next(row for row in ok(preview, 'attitudes', 'owner.access', {'space': SPACE})
                     if row['identity'] == 'local/rating')
        ok(preview, 'attitudes', 'owner.approve', {'space': SPACE, 'identity': grant['identity'],
            'reads': grant['declared-reads'], 'writes': grant['declared-writes']})

        # The participant opens a scale on the page; the agent works in it through the toolset.
        scale = ok(preview, 'rating', 'api.open-scale', {'space': SPACE, 'frame': frame,
            'dimensions': [{'id': '', 'name': 'effort', 'description': 'How much work',
                            'low': 'an hour', 'high': 'a month', 'direction': 'cost',
                            'weight': 1000, 'dropped': False}]})
        rows = agent.ok('scales', space=SPACE, archived=False)
        assert [row['id'] for row in rows] == [scale], rows  # F-AGT-5: the agent lists scales
        first = ok(preview, 'rating', 'api.create', {'scale': scale, 'title': 'Login page',
                                                      'body': '', 'link': None})
        created = agent.ok('create', scale=scale, title='Fix the flaky test', body='CI fails one run in ten',
                           link='https://example.org/ci')  # F-AGT-5: the agent creates an entry
        assert agent.call('add', scale=scale, subjects=[first]) == (False, '')  # F-AGT-5: re-adding an entry is one entry
        view = agent.ok('get', scale=scale)
        assert {entry['subject'] for entry in view['entries']} == {first, created}, view
        dims = {dim['name']: dim['id'] for dim in view['dimensions']}
        effort = dims['effort']

        work = agent.ok('worklist', scale=scale, lens=LENS, taker=AGENT)  # F-AGT-5 F-WRK-2: the agent takes work as itself
        assert {(item['subject'], item['dimension']) for item in work} == {
            (entry, dim) for entry in (first, created) for dim in dims.values()}, work
        assert agent.call('worklist', scale=scale, lens=LENS, taker='self') == (True, 'taker_mismatch')
        assert agent.call('worklist', scale=scale, lens=LENS, taker='agent:' + AGENT) == (True, 'taker_mismatch')

        # F-AGT-3: stating in the agent's own voice is refused, and nothing is written.
        before = c1(preview)
        assert agent.call('rate', scale=scale, subject=created, dimension=effort, value={'milli': 3000},
                          basis='assessment', draft=False, source='estimate') == (True, 'caller_requires_draft')
        assert agent.call('rate-as', scale=scale, subject=created, dimension=effort, value={'milli': 3000},
                          basis='opinion', voice='self', source='estimate') == (True, 'caller_requires_draft')
        assert c1(preview) == before

        # F-AGT-3: a draft arrives with its basis and the agent's identity in its source.
        draft_id = agent.ok('rate', scale=scale, subject=created, dimension=effort, value={'milli': 3000},
                            basis='assessment', draft=True, source='estimate from the diff')
        drafts = ok(preview, 'attitudes', 'api.drafts', {'space': SPACE})
        assert [(d['id'], d['basis'], d['prov']['source']) for d in drafts] == [
            (draft_id, 'assessment', f'caller:{AGENT}; estimate from the diff')], drafts  # F-AGT-3
        work = agent.ok('worklist', scale=scale, lens=LENS, taker=AGENT)
        assert (created, effort) not in {(item['subject'], item['dimension']) for item in work}, work  # F-WRK-2: a drafted cell leaves the agent's list
        assert len(work) == 5, work
        cell = agent.ok('cells', scale=scale, lens=LENS)
        assert all(row['count'] == 0 for row in cell), cell  # F-AGT-3: a draft counts for nobody until confirmed

        # The participant confirms it on attitudes: it is their rating, marked agent-assisted.
        ok(preview, 'attitudes', 'owner.confirm', {'space': SPACE,
            'decisions': [{'id': draft_id, 'action': 'confirm', 'value': None}]})
        stated = agent.ok('inspect', scale=scale, subject=created, dimension=effort)
        assert [(r['voice'], r['basis'], r['state'], r['value'], r['source']) for r in stated] == [
            ('self', 'assessment', 'stated', 3000, f'agent-assisted:{draft_id}')], stated  # F-AGT-3
        counted = {(row['subject'], row['dimension']): row for row in agent.ok('cells', scale=scale, lens=LENS)}
        assert counted[(created, effort)]['count'] == 1 and counted[(created, effort)]['mean'] == 3.0  # F-AGT-3: the score counts it
        people = agent.ok('cells', scale=scale, lens={'population': 'people', 'basis': 'assessments'})
        assert [row['count'] for row in people if row['subject'] == created and row['dimension'] == effort] == [1]
        scores = agent.ok('scores', scale=scale, lens=LENS)  # F-AGT-5: the agent reads scores
        row = next(row for row in scores if row['subject'] == created)
        assert row['cost'] == 3.0 and row['score'] is None and 'value' in row['missing'], row
        work = agent.ok('worklist', scale=scale, lens=LENS, taker=AGENT)
        assert (created, effort) not in {(item['subject'], item['dimension']) for item in work}, work

        # F-AGT-5: the agent did not open this scale, so creator calls are refused and change nothing.
        frame_before = agent.ok('get', scale=scale)
        renamed = dict(frame, title='Taken over')
        assert agent.call('set-frame', scale=scale, frame=renamed) == (True, 'creator_only')
        assert agent.call('override', scale=scale, subject=created, milli=5000) == (True, 'creator_only')  # F-SCO-5: a non-creator cannot override.
        assert agent.call('configure-role', scale=scale, name='rater', profile='p', dimension=effort,
                          judge=True) == (True, 'creator_only')
        assert agent.call('role-turn', scale=scale, name='rater', subject=created,
                          dimension=effort) == (True, 'refused')
        assert agent.call('retract', scale=scale, subject=created,
                          dimension=effort) == (True, 'caller_voice_not_supported')
        # F-SHA-2: only the page shares the person's staged ratings; an agent is refused.
        assert agent.call('share', space='shared:' + 'y' * 52 + '.' + '0' * 32) == (True, 'shared_page_only')
        assert agent.ok('get', scale=scale) == frame_before
        assert agent.ok('inspect', scale=scale, subject=created, dimension=effort) == stated

        # An agent that opens a scale is its creator, under its own host identity.
        own = agent.ok('open-scale', space=SPACE, frame=dict(frame, title='Agent scale'), dimensions=[])
        assert agent.ok('get', scale=own)['creator'] == AGENT
        assert agent.call('archive', scale=own, on=True) == (False, '')
        assert page(preview, 'rating', 'api.archive', {'scale': own, 'on': False}) == {'err': 'creator_only'}
        print('toolset_flow: tools listed, drafts confirmed, refusals hold')


if __name__ == '__main__':
    main()
