"""Run with tests/check-diary-ime.sh --offline in a fresh guest profile."""
import json
import os
from pathlib import Path
import signal
import subprocess
import sys

from journal_outbox import stored, outbox

root = Path(os.environ['ZX_NAMESPACE_ROOT'])
output = Path(os.environ['DIARY_RETURNS_OUT'])


def start(mode):
    with subprocess.Popen(sys.argv[1:], env=dict(os.environ, DIARY_OFFLINE=mode),
                          start_new_session=True) as app:
        try:
            return app.wait(timeout=600)
        finally:
            if app.poll() is None:
                os.killpg(app.pid, signal.SIGKILL)


assert start('type') != 0, 'expected a forced stop'
assert (output / "kill.txt").is_file(), "runner failed before SIGKILL"
paste = (output / 'paste.txt').read_text()
paths = list(root.rglob('*draft-v1.json'))
assert len(paths) == 1, [p.name for p in root.rglob('*.json')][:30]
draft = json.loads(paths[0].read_bytes())['text']
typed = paste + ''.join(chr(97 + i % 26) for i in range(90))
assert typed.startswith(draft) and len(draft) >= len(typed) - 21, (len(draft), len(typed))
assert stored(root) is None, 'expected a draft only'
assert start('recover') == 0
assert stored(root) == draft, 'recovery changed the checkpoint'
assert not paths[0].exists(), 'draft left behind after save'
before = outbox(root)
assert start('reopen') == 0
assert outbox(root) == before, 'second restart rewrote the journal'
print(f'PASS recovered {len(draft)} of {len(typed)} characters, cleaned draft and reopened once')
