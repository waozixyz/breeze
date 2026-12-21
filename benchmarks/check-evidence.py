"""Offline collector/provenance checks. No ADB, compiler or native runner."""
import ast
import contextlib
import importlib.util
import io
import json
import os
import re
from pathlib import Path
import sys
import tempfile
from unittest.mock import patch
import benchmark_inputs as inputs
import runner_state
import process_state
import input_trace

root = Path(__file__).resolve().parents[1]

# Process visibility must not depend on readlink(/proc/PID/exe) permission.
observed = process_state.parse_processes(
    '10 1 S bash\n11 10 RN clang\n12 1 SN ziran-compile\n13 1 Z cc1\n'
    '14 1 S clang-19\n15 1 T make\n16 1 S ld.lld\n17 1 S owner-app\n')
assert [process['pid'] for process in observed] == [11, 12, 14, 15, 16]
assert process_state.parse_processes('1 0 S init\n2 1 S python3\n') == []
for malformed in ('', 'not a process table', '1 x S clang', '1 0'):
    try:
        process_state.parse_processes(malformed)
        raise AssertionError('unreadable process table accepted as quiet')
    except ValueError:
        pass
with patch.object(process_state.subprocess, 'check_output',
                  side_effect=PermissionError('process metadata unavailable')):
    with contextlib.redirect_stdout(io.StringIO()) as output:
        try:
            process_state.main()
            raise AssertionError('process lookup failure accepted')
        except SystemExit as error:
            assert error.code
    assert json.loads(output.getvalue().removeprefix('BREEZE_PROCESS '))['valid'] is False
with patch.object(process_state, 'receipt', return_value={'build_processes': observed}):
    with contextlib.redirect_stdout(io.StringIO()):
        try:
            process_state.main()
            raise AssertionError('active compiler accepted')
        except SystemExit as error:
            assert error.code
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
    binary = tree / 'runner'
    binary.write_bytes(b'offline symbol-verifier fixture')
    for stage, symbols in (
        ('before', 'zx_ui_run\n__wrap_zx_ui_run\n__wrap_zx_frame_clock\n'),
        ('restored', 'zx_ui_run\n')):
        with patch.object(runner_state.subprocess, 'Popen') as popen:
            process = popen.return_value.__enter__.return_value
            process.stdout = io.StringIO(symbols)
            process.wait.return_value = 0
            receipt = runner_state.receipt(binary, stage)
            assert receipt['benchmark_wrapped'] == (stage == 'before')
    with patch.object(runner_state.subprocess, 'Popen') as popen:
        process = popen.return_value.__enter__.return_value
        process.stdout = io.StringIO('zx_ui_run\n__wrap_zx_ui_run\n')
        process.wait.return_value = 0
        try:
            runner_state.receipt(binary, 'restored')
            raise AssertionError('retained wrapper accepted as ordinary runner')
        except RuntimeError:
            pass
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
    (module / 'tools').mkdir()
    (module / 'tools/check-local-startup.py').write_text('unrelated check')
    (module / 'asset.bin').write_bytes(b'\x00\x01\x02\xff')
    (module / 'frontend.mk').write_text('actual build input')
    (module / 'config.h.generic').write_text('actual generated-header input')
    with patch.object(inputs, 'workload_scopes', return_value=(tree, {'module/ziran/ui': [module]})):
        before = inputs.snapshot(tree)
        assert 'module/ziran/ui/asset.bin' in before
        assert 'module/ziran/ui/frontend.mk' in before
        assert 'module/ziran/ui/config.h.generic' in before
        assert not any('/tools/' in path for path in before)
        (module / 'asset.bin').write_bytes(b'\x00\x01\x03\xff')
        assert inputs.drift(before, inputs.snapshot(tree))[0]['path'] == 'module/ziran/ui/asset.bin'
    assert any('/tools/' in str(path) for path in inputs.files(module))
    sdk_src = tree / 'src'
    for target in ('android', 'posix'):
        folder = sdk_src / 'platform' / target
        folder.mkdir(parents=True)
        (folder / 'host.c').write_text('target host')
    with patch.object(inputs, 'workload_scopes', return_value=(tree, {'sdk': [sdk_src]})):
        captured = inputs.snapshot(tree)
        assert 'sdk/platform/posix/host.c' in captured
        assert not any('/android/' in name for name in captured)

events = [dict(stage=stage, image_sha256='image', image_bytes=1,
               libraries=[dict(name='lib.so', sha256='library', bytes=1)])
          for stage in ('before', 'after')]
assert runner_state.runtime_stable(events)
assert not runner_state.runtime_stable(events[:1])
for key, value in (('image_sha256', 'changed'), ('image_bytes', 2), ('libraries', [])):
    changed = [dict(event) for event in events]
    changed[1][key] = value
    assert not runner_state.runtime_stable(changed)
changed = [dict(event) for event in events]
changed[1]['libraries'] = [dict(name='lib.so', sha256='changed', bytes=1)]
assert not runner_state.runtime_stable(changed)
changed[1]['libraries'] = events[1]['libraries'] * 2
assert not runner_state.runtime_stable(changed)
changed[1]['libraries'] = events[1]['libraries'] + [dict(name='lazy.so', sha256='new', bytes=1)]
assert runner_state.runtime_stable(changed)

# Execute only the existing result-validation AST, never its build subprocess.
tree = ast.parse((root / 'benchmarks/diary-practice.py').read_text())
output_functions = [node for node in tree.body if isinstance(node, ast.FunctionDef)
                    and node.name in ('result_path', 'write_result')]
assert len(output_functions) == 2
output_scope = dict(re=re, json=json, Path=Path)
exec(compile(ast.Module(body=output_functions, type_ignores=[]), '<output>', 'exec'),
     output_scope)
with tempfile.TemporaryDirectory(dir=os.environ['TMPDIR'], prefix='benchmark-output-check-') as temporary:
    directory = Path(temporary)
    choose = output_scope['result_path']
    write = output_scope['write_result']
    assert choose(directory, None, False).name == 'diary-practice-results.json'
    assert choose(directory, None, True).name == 'diary-practice-instrumented-results.json'
    default = directory / 'diary-practice-results.json'
    default.write_bytes(b'preserve default evidence')
    assert choose(directory, None, False).name == 'diary-practice-results-1.json'
    (directory / 'diary-practice-results-1.json').symlink_to(directory / 'missing')
    assert choose(directory, None, False).name == 'diary-practice-results-2.json'
    assert default.read_bytes() == b'preserve default evidence'
    for name in ('../outside.json', '/outside.json', 'nested/out.json',
                 '.hidden.json', 'out.txt', 'bad\\name.json', 'bad\nname.json'):
        try:
            choose(directory, name, True)
            raise AssertionError('unsafe result filename accepted')
        except ValueError:
            pass
    path = choose(directory, 'candidate-results.json', True)
    write(path, {'complete': False, 'measurements': []})
    original = path.read_bytes()
    for operation in (lambda: choose(directory, path.name, True),
                      lambda: write(path, {'complete': True})):
        try:
            operation()
            raise AssertionError('existing evidence accepted for overwrite')
        except FileExistsError:
            pass
        assert path.read_bytes() == original
    # A file can appear after the initial path validation and must still survive.
    race = choose(directory, 'later-results.json', True)
    race.write_bytes(b'preserve newly arrived evidence')
    try:
        write(race, {})
        raise AssertionError('late collision overwrote evidence')
    except FileExistsError:
        pass
    assert race.read_bytes() == b'preserve newly arrived evidence'
    link = directory / 'link.json'
    link.symlink_to(directory / 'absent.json')
    try:
        choose(directory, link.name, True)
        raise AssertionError('dangling result symlink accepted')
    except FileExistsError:
        pass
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
                  compiler_stable=True, cc_stable=True, runtime_stable=True,
                  runner_stable=True, ordinary_runner_restored=True,
                  content_preservation=dict(preserved=True, paragraphs=48,
                      document_bytes=2544, trials=15, fields=97, text_bytes=2448))
    result.update(changes)
    exec(code, {'result': result})
    return result['complete']
assert valid()
assert not valid(measurements=rows[:-1])
assert not valid(measurements=rows[:-1] + [rows[0]])
assert not valid(measurements=[dict(r, samples=1) for r in rows])
assert not valid(sources_stable=False)
assert not valid(compiler_stable=False)
assert not valid(cc_stable=False)
assert not valid(runtime_stable=False)
assert not valid(runner_stable=False)
assert not valid(ordinary_runner_restored=False)
assert not valid(content_preservation=None)
assert not valid(content_preservation={'preserved': False})
assert not valid(content_preservation={'preserved': True})
for key, value in (('paragraphs', 47), ('document_bytes', 2543),
                   ('trials', 14), ('fields', 0), ('text_bytes', 0)):
    receipt = dict(preserved=True, paragraphs=48, document_bytes=2544,
                   trials=15, fields=97, text_bytes=2448)
    receipt[key] = value
    assert not valid(content_preservation=receipt)

# Offline synthetic rows check trace accounting, never performance claims.
trace_rows = [dict(mode=mode, trial=trial, sample=sample,
                  input_ms=0.1, frame_ms=0.2, callback_result=0, frame_result=0,
                  pending_after_input=0, deadline_due=0, causes=[],
                  **{key: 0 for key in input_trace.COUNTS})
              for mode in input_trace.MODES for trial in range(5) for sample in range(80)]
for row in trace_rows:
    row['callbacks'] = 1
assert input_trace.validate(trace_rows)
assert not input_trace.validate(trace_rows[:-1])
assert not input_trace.validate(trace_rows[:-1] + [trace_rows[0]])
for key, value in (('input_ms', float('nan')), ('frame_ms', -1),
                   ('frame_trees', -1), ('binding_calls', 1),
                   ('ordinary_requests', 1), ('callback_result', 9),
                   ('frame_result', 9), ('deadline_due', 3), ('callbacks', 0)):
    assert not input_trace.validate([dict(trace_rows[0], **{key: value})] + trace_rows[1:])
slow_rows = [dict(trace_rows[0], frame_ms=25, frame_trees=1,
                 binding_calls=1, binding_rebuilds=1)] + trace_rows[1:]
assert input_trace.validate(slow_rows)
summary = input_trace.summarize(slow_rows)[0]
assert summary['slow_samples'] == summary['slow_with_tree'] == summary['slow_with_binding_rebuild'] == 1
assert summary['slow_with_retained_bindings'] == summary['slow_without_tree'] == 0
slow_rows[0].update(frame_trees=0, binding_rebuilds=0, retained_bindings=1)
summary = input_trace.summarize(slow_rows)[0]
assert summary['slow_with_retained_bindings'] == summary['slow_without_tree'] == 1
assert summary['slow_with_tree'] == summary['slow_with_binding_rebuild'] == 0
with patch.dict(os.environ, {'BREEZE_TRACE_INPUT': '1'}), \
        tempfile.TemporaryDirectory(dir=os.environ['TMPDIR'], prefix='trace-symbol-check-') as temporary:
    binary = Path(temporary) / 'runner'
    binary.write_bytes(b'offline instrumented symbol fixture')
    symbols = ('zx_ui_run\n__wrap_zx_ui_run\n__wrap_zx_frame_clock\n'
               '__wrap_zx_ui_tree_refresh\n__wrap_zx_ui_bindings_frame\n'
               '__wrap_zx_frames_call_with_types\n__wrap_zx_event_call\n'
               '__wrap_bundle_layout_all\n__wrap_layout_input\n'
               '__wrap_platform_apply\n__wrap_platform_redraw\n')
    with patch.object(runner_state.subprocess, 'Popen') as popen:
        process = popen.return_value.__enter__.return_value
        process.stdout = io.StringIO(symbols)
        process.wait.return_value = 0
        assert runner_state.receipt(binary, 'before')['benchmark_wrapped']
    for missing in {'__wrap_zx_ui_tree_refresh'} | runner_state.PHASE_WRAPPERS:
        with patch.object(runner_state.subprocess, 'Popen') as popen:
            process = popen.return_value.__enter__.return_value
            process.stdout = io.StringIO(symbols.replace(missing + '\n', ''))
            process.wait.return_value = 0
            try:
                runner_state.receipt(binary, 'before')
                raise AssertionError('missing trace wrapper accepted ' + missing)
            except RuntimeError:
                pass
# Check the real saved instrumented receipt without running the native workload.
instrumented = json.loads((root / 'benchmarks/diary-practice-instrumented-results.json').read_text())
assert instrumented['variant'] == 'input-trace-v1' and instrumented['complete']
assert instrumented['input_trace_complete'] and input_trace.validate(instrumented['input_trace'])
assert instrumented['source_inputs']['sha256'] == instrumented['source_inputs_after']['sha256']
assert not instrumented['source_drift']
assert instrumented['trace_calibration']['forced_tree_refreshes'] > 0
assert len(instrumented['measurements']) == 45
assert all(instrumented[key] for key in ('sources_stable', 'compiler_stable',
    'cc_stable', 'runtime_stable', 'runner_stable', 'ordinary_runner_restored'))
assert instrumented['content_preservation']['document_bytes'] == 2544
assert instrumented['content_preservation']['preserved']

# This unmodified v1 recording already includes spans for the active stages.
# Later v2 recordings require explicit zeroes even when a stage did no work.
measured = json.loads((root / 'benchmarks/diary-practice-measured-rows-results.json').read_text())
rows = measured['input_trace']
assert measured['complete'] and measured['input_trace_complete']
assert len(measured['measurements']) == 45 and input_trace.validate(rows)
assert measured['source_inputs']['sha256'] == measured['source_inputs_after']['sha256']
assert not measured['source_drift'] and all(measured[k] for k in (
    'sources_stable', 'compiler_stable', 'cc_stable', 'runtime_stable', 'runner_stable',
    'ordinary_runner_restored'))
assert measured['content_preservation'] == dict(fields=97, text_bytes=2448,
    document_bytes=2544, paragraphs=48, trials=15, preserved=True)
assert input_trace.summarize(rows) == measured['input_trace_summary']
assert input_trace.valid_calibration(measured['trace_calibration'])
for key in measured['trace_calibration']:
    assert not input_trace.valid_calibration(dict(measured['trace_calibration'], **{key: 0}))
assert not input_trace.validate(rows, require_phases=True)
empty = dict(layouts=0, controls=0, submissions=0, tree_ms=0,
             bindings_ms=0, layout_ms=0, submit_ms=0)
explicit = [dict({'input_phases': empty, 'frame_phases': empty}, **r) for r in rows]
assert input_trace.validate(explicit, require_phases=True)
assert not input_trace.validate(trace_rows, require_phases=True)
for stage, key in [('input', 'input_trees'), ('frame', 'retained_bindings')]:
    name = stage + '_phases'
    index = next(i for i, r in enumerate(explicit) if r[key])
    original = explicit[index]
    bad = explicit.copy()
    bad[index] = {k: v for k, v in original.items() if k != name}
    assert not input_trace.validate(bad, require_phases=True)
    for change in (dict(controls=-1), dict(layouts=0), dict(tree_ms=float('nan')),
                   dict(submit_ms=0), dict(layout_ms=original[stage + '_ms'] + 1),
                   {('tree_ms' if stage == 'input' else 'bindings_ms'): 0}):
        bad[index] = dict(original, **{name: dict(original[name], **change)})
        assert not input_trace.validate(bad, require_phases=True), change
spans = input_trace.summarize_phases(rows)
assert input_trace.summarize_phases(explicit) == spans
for kind, count, times in [('input_trees', 39, [209.36, 204.37, 0, 1.22, 3.04]),
                           ('retained_bindings', 10, [70.82, 0, 66.60, 0.55, 3.40])]:
    assert spans[kind]['samples'] == count
    assert [round(spans[kind][k], 2) for k in (
        'elapsed_ms', 'tree_ms', 'bindings_ms', 'layout_ms', 'submit_ms')] == times
assert sum(r['input_trees'] == 2 for r in rows) == 34
assert sum(r['input_trees'] for r in rows) == 73
assert sum(r['input_ms'] + r['frame_ms'] > 1000 / 60 for r in rows) == 52

# The standard-editor run used the strict v2 collector from the start.
with (root / 'benchmarks/diary-practice-standard-editor-results.json').open() as source:
    standard = json.load(source)
assert standard['variant'] == 'input-trace-v2' and standard['complete'] and standard['exit_code'] == 0
assert standard['input_trace_complete'] and input_trace.valid_calibration(standard['trace_calibration'])
assert standard['content_preservation'] == measured['content_preservation']
assert not standard['source_drift'] and len(standard['measurements']) == 45
assert standard['source_inputs']['sha256'] == standard['source_inputs_after']['sha256']
assert standard['compiler'] == standard['compiler_after'] and all(standard[k] for k in (
    'sources_stable', 'compiler_stable', 'cc_stable', 'runtime_stable', 'runner_stable',
    'ordinary_runner_restored'))
rows = standard['input_trace']
assert input_trace.validate(rows, require_phases=True)
assert input_trace.summarize(rows) == standard['input_trace_summary']
spans = input_trace.summarize_phases(rows)
assert spans == standard['input_phase_medians']
for key, count, times in [('input_trees', 45, [111.65, 107.71, 0, 0.53, 3.10]),
                          ('retained_bindings', 10, [65.89, 0, 61.04, 0.49, 3.08])]:
    assert spans[key]['samples'] == count
    assert [round(spans[key][k], 2) for k in (
        'elapsed_ms', 'tree_ms', 'bindings_ms', 'layout_ms', 'submit_ms')] == times
assert all((r['input_trees'] > 0) == (r['sample'] in (0, 33, 67)) for r in rows)
assert all(r['input_trees'] == 2 for r in rows if r['sample'] == 67)
assert all((r['retained_bindings'] > 0) == (r['mode'] == 'floating_ticking' and
           r['sample'] in (7, 67)) for r in rows)
assert sum(r['input_trees'] for r in rows) == 65
assert sum(r['frame_trees'] for r in rows) == 0
budget = 1000 / 60
durations = [r['input_ms'] + r['frame_ms'] for r in rows]
over = [(r, d - budget) for r, d in zip(rows, durations) if d > budget]
assert len(over) == 54 and round(max(durations), 2) == 283.88
for trees, timer, count, excess in [(True, False, 40, 5067.33), (True, True, 5, 1273.17),
                                    (False, True, 5, 254.76), (False, False, 4, 10.51)]:
    values = [d for r, d in over if bool(r['input_trees']) == trees
              and bool(r['retained_bindings']) == timer]
    assert len(values) == count and round(sum(values), 2) == excess
print('PASS standard editor trace, independent stage medians, double rebuilds and time over budget')
print('PASS stage timers, calibration, wrapper coverage, missing and invalid spans, archived medians')
print('PASS offline identity/model guards, archived counters, submodule body/add/delete/drift, deterministic scopes, strict 45-row and preservation gates')
