"""Run the private native workload and preserve complete or failed measurements."""
import json
import datetime
import os
from pathlib import Path
import platform
import subprocess
import sys
import statistics
import shutil
import argparse
import re
from input_trace import validate as validate_trace, summarize as summarize_trace
from input_trace import valid_calibration, summarize_phases
from benchmark_inputs import compact, drift, snapshot, workload_scopes, file_sha256, resolved_sources
from runner_state import runtime_stable

root = Path(__file__).resolve().parents[1]
sdk, _ = workload_scopes(root)
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--trace-input', action='store_true',
                    help='distinct instrumented run; preserve ordinary result file')
parser.add_argument('--output', metavar='NAME.json',
                    help='new result basename inside benchmarks; never overwrite evidence')
args = parser.parse_args()


def result_path(directory, name, trace):
    if name is None:
        name = ('diary-practice-instrumented-results.json' if trace
                else 'diary-practice-results.json')
        base = Path(name).stem
        sequence = 0
        while (directory / name).exists() or (directory / name).is_symlink():
            sequence += 1
            name = f'{base}-{sequence}.json'
    if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._-]*\.json', name):
        raise ValueError('--output must be a simple JSON basename inside benchmarks')
    path = directory / name
    if path.exists() or path.is_symlink():
        raise FileExistsError(f'Refusing to overwrite benchmark evidence: {path.name}')
    return path


def write_result(path, result):
    # Exclusive create also protects against another file appearing after preflight.
    with path.open('x') as output:
        output.write(json.dumps(result, indent=2) + '\n')


try:
    destination = result_path(root / 'benchmarks', args.output, args.trace_input)
except (ValueError, FileExistsError) as error:
    parser.error(str(error))
print('BREEZE_OUTPUT ' + destination.name, flush=True)


def revision(path):
    return subprocess.check_output(
        ["git", "rev-parse", "HEAD"], cwd=path, text=True
    ).strip()


def compiler_fingerprint():
    path = sdk / "build/ziran-compile"
    return {"sha256": file_sha256(path), "bytes": path.stat().st_size,
            "mtime_ns": path.stat().st_mtime_ns}


controlled = ('CC', 'CFLAGS', 'CPPFLAGS', 'LDFLAGS', 'LDLIBS', 'LD_PRELOAD',
              'LD_LIBRARY_PATH', 'ZIRAN_NATIVE_PROFILE', 'ZIRAN_ZX01_PROFILE',
              'ZIRAN_ZX01_LLVM', 'ZIRAN_RUNNER_CHECKED', 'ZIRAN_RUN_CONFIG',
              'ZIRAN_RUN_CONFIG_FD', 'ZIRAN_EMBED_PARENT')
overrides = [name for name in controlled if name in os.environ]
if overrides:
    sys.exit('Benchmark requires standard build/run settings; explicit overrides: '
             + ', '.join(overrides))
cc = Path(shutil.which('cc')).resolve()
before = snapshot(root)
result = {
    "variant": "input-trace-v2" if args.trace_input else "ordinary-v1",
    "started_at_utc": datetime.datetime.now(datetime.timezone.utc).isoformat(),
    "logical_cpu_count": os.cpu_count(),
    "load_average_before": os.getloadavg(),
    "breeze": revision(root),
    "practice": revision(root.parent / "practice"),
    "sdk": revision(sdk),
    "resolved_native_modules": {name: revision(resolved_sources(root)[name])
                                for name in ('waozi/entity', 'waozi/grants')},
    "machine": platform.machine(),
    "viewport": [390, 780],
    "host_optimization": "O2",
    "build_jobs": 1,
    "native_profiles": "none; profile and launch override environment checked unset",
    "cc": {"sha256": file_sha256(cc), "bytes": cc.stat().st_size,
           "version": subprocess.check_output([str(cc), '--version'], text=True).splitlines()[0]},
    "source_inputs": compact(before),
    "compiler": compiler_fingerprint(),
    "clock": "60Hz logical clock shared by native editor deadlines and frame callbacks; POSIX wall/CPU clocks measure actual work",
    "prior_invalid_run": "Whole-document text was mistakenly sent to one active RichEditor paragraph. That run is not a performance baseline. The resulting 358x18762 CSS box failure is retained in the GPU regression.",
    "measurements": [],
    "input_trace": [],
    "trace_calibration": None,
    "content_preservation": None,
    "runner_events": [],
    "runtime_events": [],
    "process_checks": [],
    "timing_isolation": {"status": "not_continuously_monitored",
                         "scope": "Compiler preflight is one observation before build; the coordinated slot must remain exclusive throughout sampling."},
}
tail = []
with subprocess.Popen(
    ["sh", "benchmarks/diary-practice.sh"] + (['--trace-input'] if args.trace_input else []), cwd=root,
    stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True
) as process:
    for line in process.stdout:
        print(line, end="", flush=True)
        tail = (tail + [line.rstrip()])[-8:]
        if line.startswith("BREEZE_BENCH "):
            result["measurements"].append(json.loads(line[len("BREEZE_BENCH "):]))
        if line.startswith("BREEZE_INPUT_TRACE "):
            result["input_trace"].append(json.loads(line[len("BREEZE_INPUT_TRACE "):]))
        if line.startswith("BREEZE_TRACE_CALIBRATION "):
            result["trace_calibration"] = json.loads(line[len("BREEZE_TRACE_CALIBRATION "):])
        if line.startswith("BREEZE_CONTENT "):
            result["content_preservation"] = json.loads(line[len("BREEZE_CONTENT "):])
        if line.startswith("BREEZE_RUNNER "):
            result["runner_events"].append(json.loads(line[len("BREEZE_RUNNER "):]))
        if line.startswith("BREEZE_RUNTIME "):
            result["runtime_events"].append(json.loads(line[len("BREEZE_RUNTIME "):]))
        if line.startswith("BREEZE_PROCESS "):
            result["process_checks"].append(json.loads(line[len("BREEZE_PROCESS "):]))
    result["exit_code"] = process.wait()
after = snapshot(root)
result["source_inputs_after"] = compact(after)
result["source_drift"] = drift(before, after)
result["sources_stable"] = not result["source_drift"]
result["compiler_after"] = compiler_fingerprint()
result["compiler_stable"] = result["compiler"] == result["compiler_after"]
result["cc_stable"] = (result["cc"]["sha256"] == file_sha256(cc)
                         and result["cc"]["bytes"] == cc.stat().st_size)
result["runtime_stable"] = runtime_stable(result["runtime_events"])
result["finished_at_utc"] = datetime.datetime.now(datetime.timezone.utc).isoformat()
result["load_average_after"] = os.getloadavg()
events = result["runner_events"]
result["runner_stable"] = (len(events) == 4
    and [e["stage"] for e in events] == ["ordinary_before", "before", "after", "restored"]
    and events[1]["sha256"] == events[2]["sha256"]
    and events[0]["sha256"] == events[3]["sha256"]
    and events[1]["benchmark_wrapped"] and events[2]["benchmark_wrapped"]
    and not events[0]["benchmark_wrapped"] and not events[3]["benchmark_wrapped"])
result["ordinary_runner_restored"] = (bool(events) and events[-1]["stage"] == "restored"
                                        and not events[-1]["benchmark_wrapped"])
expected = {(mode, work, trial, samples)
            for mode in ("diary", "floating_ticking", "floating_paused")
            for work, samples in (("frame", 240), ("input_and_frame", 80), ("scene_update", 30))
            for trial in range(5)}
actual = {(m["mode"], m["work"], m["trial"], m["samples"]) for m in result["measurements"]}
result["complete"] = (result["exit_code"] == 0 and len(result["measurements"]) == 45
                      and actual == expected and result["sources_stable"]
                      and result["compiler_stable"]
                      and result["cc_stable"] and result["runtime_stable"]
                      and result["runner_stable"] and result["ordinary_runner_restored"]
                      and result["content_preservation"] is not None
                      and result["content_preservation"].get("preserved") is True
                      and result["content_preservation"].get("paragraphs") == 48
                      and result["content_preservation"].get("document_bytes") == 2544
                      and result["content_preservation"].get("trials") == 15
                      and result["content_preservation"].get("fields", 0) > 0
                      and result["content_preservation"].get("text_bytes", 0) > 0)
if args.trace_input:
    result['input_trace_complete'] = (validate_trace(result['input_trace'], require_phases=True)
        and valid_calibration(result['trace_calibration']))
    result['complete'] = result['complete'] and result['input_trace_complete']
    if result['input_trace_complete']:
        result['input_trace_summary'] = summarize_trace(result['input_trace'])
        result['input_phase_medians'] = summarize_phases(result['input_trace'])
if not result["complete"]:
    result["failure_tail"] = tail
else:
    result["summary"] = []
    for mode in ("diary", "floating_ticking", "floating_paused"):
        for work in ("frame", "input_and_frame", "scene_update"):
            rows = [m for m in result["measurements"] if m["mode"] == mode and m["work"] == work]
            result["summary"].append({
                "mode": mode, "work": work, "trials": len(rows),
                "median_trial_p50_ms": statistics.median(m["wall_p50_ms"] for m in rows),
                "median_trial_p95_ms": statistics.median(m["wall_p95_ms"] for m in rows),
                "worst_trial_p95_ms": max(m["wall_p95_ms"] for m in rows),
                "median_trial_cpu_mean_ms": statistics.median(m["cpu_mean_ms"] for m in rows),
            })
    print("BREEZE_SUMMARY " + json.dumps(result["summary"]))
write_result(destination, result)
sys.exit(0 if result["complete"] else result["exit_code"] or 1)
