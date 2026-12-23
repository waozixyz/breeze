"""Run under private-app. Use the existing private Diary node and synthetic account."""
import importlib.util
import os
from pathlib import Path
import subprocess
import sys
import tempfile

assert os.environ.get('HARMONY_DESKTOP_RECOVERY') == '0'
root = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('fixture', root.parent / 'diary/tools/check-day-merge.py')
fixture = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fixture)
with tempfile.TemporaryDirectory() as folder:
    account = fixture.Account(Path(folder), 19467)
    try:
        subprocess.run([root / 'build/remote-check'], check=True, timeout=45,
                       env=dict(account.clean, XDG_DATA_HOME=str(account.root / 'a')))
    finally:
        account.node.terminate()
        account.node.wait(timeout=10)
