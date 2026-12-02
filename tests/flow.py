"""Shared helpers of the slow flows: call C1, serve and stop a preview (TECHNICAL 6)."""
import contextlib
import json
import os
import shutil
import subprocess
import tempfile
import urllib.request
from pathlib import Path
from urllib.parse import urlparse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def command(*args, env=None):
    completed = subprocess.run(args, cwd=ROOT, env=env, text=True, capture_output=True)
    if completed.returncode:
        raise RuntimeError(f'{args}: {completed.stdout}\n{completed.stderr}')
    return json.loads(completed.stdout.strip().splitlines()[-1])


@contextlib.contextmanager
def served(prefix, directory=None):
    """Serve the mod (or the mod in `directory`) under a throwaway WATANE_HOME; yield (env, preview).

    ui-src/node_modules is deleted first because watane-dev rejects npm's executable symlinks
    in the tree it serves; check.sh does the same before watane-dev doctor and test.
    """
    shutil.rmtree(Path(ROOT) / 'ui-src/node_modules', ignore_errors=True)
    where = ['--dir', directory] if directory else []
    with tempfile.TemporaryDirectory(prefix=prefix) as home:
        env = dict(os.environ, WATANE_HOME=home)
        started = command('watane-dev', 'serve', *where, '--json', env=env)
        assert started['ok'], started
        try:
            yield env, started['result']
        finally:
            command('watane-dev', 'serve', *where, '--stop', '--json', env=env)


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
