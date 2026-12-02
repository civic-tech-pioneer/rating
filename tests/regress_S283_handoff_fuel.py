"""regress_S283_handoff_fuel: the live-space handoff still prepares all 36 role items after earlier demos in the app."""
from demo_flow import IDEAS, answers, approve, enable_roles, run_demo
from flow import ok, page, served

FRAME = {'title': 'Mine', 'purpose': '', 'open-entries': True, 'preset': 'eisenhower',
         'archived': False, 'muted': []}
ROLES = [('demo-rater-one', 'rating-demo-rater-a', 'importance', False),
         ('demo-rater-two', 'rating-demo-rater-b', 'urgency', False),
         ('demo-effort-judge', 'rating-demo-effort', 'effort', True)]


def main():
    demo = answers()
    with served('rating-regress-') as (env, preview):
        for space in [f'regress-demo-{n}' for n in range(6)]:
            assert page(preview, 'rating', 'api.run-demo', {'space': space, 'answers': demo}) == {'err': 'not_granted'}
            approve(preview, space)
            enable_roles(preview, space)
            done = run_demo(preview, space, demo)
            assert done['ok']['done'] == done['ok']['total'], done
        # The page's attitudes-page path in a live space (App.tsx prepareHandoff).
        live = 'regress-live'
        assert page(preview, 'rating', 'api.run-demo', {'space': live, 'answers': demo}) == {'err': 'not_granted'}
        approve(preview, live)
        ok(preview, 'rating', 'api.open-scale', {'space': live, 'frame': FRAME, 'dimensions': []})
        assert page(preview, 'rating', 'api.run-demo', {'space': live, 'answers': demo}) == \
            {'err': 'live_attitudes_present'}
        scale = ok(preview, 'rating', 'api.open-scale', {'space': live,
            'frame': dict(FRAME, title='Rate twelve ideas'), 'dimensions': []})
        ok(preview, 'rating', 'api.set-dim', {'scale': scale, 'dimension': {'id': '',
            'name': 'effort', 'description': 'Work needed', 'low': 'tiny', 'high': 'huge',
            'direction': 'cost', 'weight': 1000, 'dropped': False}})
        for idea in IDEAS:
            ok(preview, 'rating', 'api.create', {'scale': scale, 'title': idea, 'body': '', 'link': None})
        view = ok(preview, 'rating', 'api.get', {'scale': scale})
        dims = {dim['name']: dim['id'] for dim in view['dimensions']}
        for name, profile, dim, judge in ROLES:
            ok(preview, 'rating', 'api.configure-role', {'scale': scale, 'name': name,
                'profile': profile, 'dimension': dims[dim], 'judge': judge})
        prepared = 0
        for entry in view['entries']:
            for name, _, dim, _ in ROLES:
                try:
                    ok(preview, 'rating', 'api.prepare-role-item', {'scale': scale,
                        'name': name, 'subject': entry['subject'], 'dimension': dims[dim]})
                except Exception as error:  # HTTP 422 {"code":"limit","limit":"fuel"}
                    raise AssertionError(f'{prepared} of 36 role items prepared: {error}') from error
                prepared += 1
        print('regress_S283_handoff_fuel: 36 role items prepared after six demos')


if __name__ == '__main__':
    main()
