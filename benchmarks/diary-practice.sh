#!/bin/sh
# Private native scene/input CPU work; no phone or visible desktop access.
set -eu
trace_flags=
if [ "$#" -eq 1 ] && [ "$1" = --trace-input ]; then
  export BREEZE_TRACE_INPUT=1
  trace_flags='-DBREEZE_INPUT_TRACE -Wl,--wrap=zx_ui_tree_refresh -Wl,--wrap=zx_ui_bindings_frame -Wl,--wrap=zx_frames_call_with_types -Wl,--wrap=zx_event_call'
  trace_flags="$trace_flags -Wl,--wrap=bundle_layout_all,--wrap=layout_input,--wrap=platform_apply,--wrap=platform_redraw"
elif [ "$#" -ne 0 ]; then
  echo 'usage: diary-practice.sh [--trace-input]' >&2
  exit 2
else
  unset BREEZE_TRACE_INPUT
fi
cd "$(dirname "$0")/.."
sdk=$(cd ../../ziran/ziran && pwd -P)
unset DISPLAY WAYLAND_DISPLAY XAUTHORITY DBUS_SESSION_BUS_ADDRESS
export HARMONY_DESKTOP_RECOVERY=0
ulimit -c 0
scratch=$(mktemp -d "${TMPDIR:?managed TMPDIR is required}/breeze-benchmark.XXXXXX")
ordinary_ready=0
ordinary="$PWD/build/ziran-ui"
export ZIRAN_ROOT="$sdk" BUILD_DIR="$scratch"
export ZIRAN_BUILD_JOBS=1
export PKG_CONFIG_PATH="$(sh "$sdk/tools/native-env" --print-pkg-config-path)"
cleanup() {
  status=$?
  trap - EXIT
  if [ "$ordinary_ready" -eq 1 ]; then
    python3 -B benchmarks/runner_state.py "$ordinary" restored || status=1
  fi
  rm -rf "$scratch"
  exit "$status"
}
trap cleanup EXIT
python3 -B benchmarks/process_state.py
"$sdk/build/ziran-compile" check app.tsx
# Remove the previous shared test wrapper with a normal build first. Only the
# temporary benchmark runner uses the managed scratch BUILD_DIR.
BUILD_DIR="$PWD/build" make -s -j1 -C "$sdk" -f Makefile -f - "$ordinary" <<MAKE
.PHONY: breeze-ordinary-runner
$ordinary: breeze-ordinary-runner
MAKE
ordinary_ready=1
python3 -B benchmarks/runner_state.py "$ordinary" ordinary_before
make -s -j1 -C "$sdk" -f Makefile -f - "$BUILD_DIR/ziran-ui" <<MAKE
ZX_VIEW_FLAGS += -Wl,--wrap=zx_ui_run -Wl,--wrap=zx_frame_clock $trace_flags $PWD/benchmarks/diary-practice.c
.PHONY: breeze-benchmark-runner
$BUILD_DIR/ziran-ui: breeze-benchmark-runner
$BUILD_DIR/ziran-ui: $PWD/benchmarks/diary-practice.c $PWD/tests/practice-close.c
$BUILD_DIR/ziran-ui: $PWD/benchmarks/input-trace.h
MAKE
python3 -B benchmarks/runner_state.py "$BUILD_DIR/ziran-ui" before
set +e
(
export SQLITE_HOME="${SQLITE_HOME:-$HOME/.local/sqlite3}"
export XDG_CACHE_HOME="${XDG_CACHE_HOME:-$HOME/.cache}"
export HOME="$scratch" ZX_NAMESPACE_ROOT="$scratch" XDG_CONFIG_HOME="$scratch/config"
export XDG_DATA_HOME="$scratch/data" LIBGL_ALWAYS_SOFTWARE=1
mkdir -p "$XDG_DATA_HOME/ziran/breeze"
printf 1 > "$XDG_DATA_HOME/ziran/breeze/isolated-close"
"$sdk/tools/refuse-user-data" xvfb-run -a -s '-screen 0 1024x900x24 -nolisten tcp' \
  unshare -Urn timeout 300 "$sdk/build/ziran-compile" run tests/practice-close.test.tsx
)
status=$?
set -e
python3 -B benchmarks/runner_state.py "$BUILD_DIR/ziran-ui" after
exit "$status"
