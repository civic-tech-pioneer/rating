"""regress_S283_demo_fuel: the one-click demo still runs in a fresh space after earlier demos."""
import os
import shutil
import tempfile
from pathlib import Path
from demo_flow import answers, approve, enable_roles, run_demo
from role_flow import command, ok, page

ROOT = Path(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def main():
    shutil.rmtree(ROOT / 'ui-src/node_modules', ignore_errors=True)
    demo = answers()
    with tempfile.TemporaryDirectory(prefix='rating-regress-') as home:
        env = dict(os.environ, WATANE_HOME=home)
        preview = None
        try:
            started = command('watane-dev', 'serve', '--json', env=env)
            assert started['ok'], started
            preview = started['result']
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
        finally:
            if preview:
                command('watane-dev', 'serve', '--stop', '--json', env=env)


if __name__ == '__main__':
    main()
