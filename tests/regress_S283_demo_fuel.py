"""regress_S283_demo_fuel: the one-click demo still runs in a fresh space after earlier demos."""
from demo_flow import answers, approve, enable_roles, run_demo
from flow import ok, page, served


def main():
    demo = answers()
    with served('rating-regress-') as (env, preview):
        for space in ['regress-demo-a', 'regress-demo-b', 'regress-demo-c']:
            run = {'space': space, 'answers': demo}
            assert page(preview, 'rating', 'api.run-demo', run) == {'err': 'not_granted'}
            approve(preview, space)
            enable_roles(preview, space)
            done = run_demo(preview, space, demo)  # was c: HTTP 422, fuel
            assert done['ok']['done'] == done['ok']['total'], done
            scale = done['ok']['scale']
            rows = ok(preview, 'rating', 'api.scales', {'space': space, 'archived': False})
            assert [row['id'] for row in rows] == [scale], rows
            assert rows[0]['entries'] == 12 and rows[0]['ratings'] == 36, rows
        print('regress_S283_demo_fuel: three demos in three spaces')


if __name__ == '__main__':
    main()
