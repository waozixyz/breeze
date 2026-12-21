"""Offline collector/provenance checks. No ADB, compiler or native runner."""
import ast
import contextlib
import importlib.util
import io
import json
import os
from pathlib import Path
import sys
import tempfile
from unittest.mock import patch
import benchmark_inputs as inputs

root = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('moto_evidence', root / 'benchmarks/moto-practice.py')
moto = importlib.util.module_from_spec(spec)
spec.loader.exec_module(moto)

# Parse archived counters; never manufacture performance measurements.
baseline = json.loads((root / 'benchmarks/moto-practice-baseline.json').read_text())
assert len(baseline['samples']) == 2 and baseline['version_code'] == 207
for sample in baseline['samples']:
    assert sample['frames']['frames_rendered'] == sample['frames']['janky_frames'] == 3
    assert sample['frames']['p50_ms'] == 89 and sample['frames']['p95_ms'] == 250
assert baseline['installed_apk_sha256'] == 'd1658ed66cdf4e7f432aca673b5ea958f1dfea64f38d29a30593149b4e44e645'
assert moto.frame_summary('no available samples')['frames_rendered'] is None
assert moto.service_summary('ACTIVITY MANAGER SERVICES\n  (nothing)')['active_service_count'] == 0
activity = ('* Hist #0: ActivityRecord{u0 ' + moto.PACKAGE + '/Activity}\n'
            ' state=RESUMED mLastReportedPictureInPictureMode=false\n'
            '* Hist #1: ActivityRecord{u0 another.app/Activity}\n'
            ' state=STOPPED mLastReportedPictureInPictureMode=true\n'
            'mResumedActivity: ActivityRecord{u0 ' + moto.PACKAGE + '/Activity}')
assert moto.activity_summary(activity) == {
    'foreground_resumed': True, 'activity_states': ['RESUMED'], 'reported_system_pip': ['false']}

argv = ['collector', '--phase', 'current', '--expect-code', '999',
        '--physical-serial', 'registry-identity']
with patch.object(sys, 'argv', argv), patch.dict(os.environ, {}, clear=True), \
        patch.object(moto.subprocess, 'check_output') as command, \
        contextlib.redirect_stderr(io.StringIO()):
    try:
        moto.main()
        raise AssertionError('missing registry endpoint accepted')
    except SystemExit as error:
        assert error.code == 2
    command.assert_not_called()
for replies, expected_calls in ((['wrong-identity'], 1),
                                (['registry-identity', 'another model'], 2)):
    with patch.object(sys, 'argv', argv), \
            patch.dict(os.environ, {'ANDROID_SERIAL': 'registry-endpoint'}), \
            patch.object(moto.subprocess, 'check_output', side_effect=replies) as command:
        try:
            moto.main()
            raise AssertionError('wrong identity/model accepted')
        except RuntimeError:
            pass
        assert command.call_count == expected_calls
        assert all(call.args[0][2] == 'registry-endpoint' for call in command.call_args_list)

with tempfile.TemporaryDirectory(dir=os.environ['TMPDIR'], prefix='benchmark-input-check-') as temporary:
    tree = Path(temporary)
    (tree / 'ziran.lock').write_text(json.dumps({'sources': {'ziran/ui': 'pinned-ui'}}))
    (tree / 'ziran.local.toml').write_text('[links]\n"ziran/ui" = "live-ui"\n')
    assert inputs.resolved_sources(tree)['ziran/ui'] == tree / 'live-ui'
    module = tree / 'module'
    module.mkdir()
    (module / '.git').write_text('gitdir: unused-test-gitlink')
    (module / 'body.c').write_text('original source')
    for name in ('tests', 'docs'):
        (module / name).mkdir()
        (module / name / 'unrelated.c').write_text('excluded')
    with patch.object(inputs, 'workload_scopes', return_value=(tree, {'module/ziran/ui': [module]})):
        before = inputs.snapshot(tree)
        assert list(before) == ['module/ziran/ui/body.c']
        (module / 'body.c').write_text('changed source')
        (module / 'added.h').write_text('added source')
        after = inputs.snapshot(tree)
        assert [d['path'] for d in inputs.drift(before, after)] == [
            'module/ziran/ui/added.h', 'module/ziran/ui/body.c']
        assert inputs.compact(after) == inputs.compact(dict(reversed(list(after.items()))))
        (module / 'body.c').unlink()
        assert inputs.drift(after, inputs.snapshot(tree))[0]['after'] is None

# Execute only the existing result-validation AST, never its build subprocess.
tree = ast.parse((root / 'benchmarks/diary-practice.py').read_text())
validation = [node for node in tree.body if isinstance(node, ast.Assign) and (
    any(isinstance(t, ast.Name) and t.id in {'expected', 'actual'} for t in node.targets)
    or any(isinstance(t, ast.Subscript) and isinstance(t.slice, ast.Constant)
           and t.slice.value == 'complete' for t in node.targets))]
assert len(validation) == 3
code = compile(ast.Module(body=validation, type_ignores=[]), '<validation>', 'exec')
rows = [dict(mode=mode, work=work, trial=trial, samples=samples)
        for mode in ('diary', 'floating_ticking', 'floating_paused')
        for work, samples in (('frame', 240), ('input_and_frame', 80), ('scene_update', 30))
        for trial in range(5)]
def valid(**changes):
    result = dict(exit_code=0, measurements=rows, sources_stable=True,
                  compiler_stable=True, content_preservation={'preserved': True})
    result.update(changes)
    exec(code, {'result': result})
    return result['complete']
assert valid()
assert not valid(measurements=rows[:-1])
assert not valid(measurements=rows[:-1] + [rows[0]])
assert not valid(measurements=[dict(r, samples=1) for r in rows])
assert not valid(sources_stable=False)
assert not valid(compiler_stable=False)
assert not valid(content_preservation=None)
assert not valid(content_preservation={'preserved': False})
print('PASS offline identity/model guards, archived counters, submodule body/add/delete/drift, deterministic scopes, strict 45-row and preservation gates')
