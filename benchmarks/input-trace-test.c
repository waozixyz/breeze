/* Exercise the actual trace wrappers with deterministic native-host stubs. */
#define _POSIX_C_SOURCE 200809L
#include <time.h>
#include "zx/ui/internal.h"
#include <assert.h>
#include <stdio.h>
#include <string.h>
#include "input-trace.h"

ZxUiState zx_ui;
static int trees, binding_mode;
static ZxValue callback_result;
static ZxHeap object;
static double tick;
static double milliseconds(clockid_t clock) {
  assert(clock == CLOCK_MONOTONIC);
  return ++tick;
}
static int nested;
int __real_layout_input(Bundle *bundle, int index, const LayoutBox *box) {
  (void)bundle; (void)box;
  return index;
}
void __real_bundle_layout_all(Bundle *bundle) {
  assert(__wrap_layout_input(bundle, 13, NULL) == 13);
  if (!nested) {
    nested = 1;
    __wrap_bundle_layout_all(bundle);
    nested = 0;
  }
}
int __real_platform_apply(const App *scene) { (void)scene; return 5; }
void __real_platform_redraw(const App *scene) { (void)scene; }
const CssNode *zx_ui_css_node(int index) {
  (void)index;
  static const CssNode css = {.tag="section", .classes="practice"};
  return &css;
}

const char *zx_ui_node_string(const Node *node, int key) {
  (void)node; (void)key;
  return "fixture-clock";
}
ZxValue zx_ui_get(ZxValue value, const char *key) {
  return (ZxValue){.type=ZX_BOOLEAN,
                   .number=value.type == ZX_OBJECT && !strcmp(key, "bindings")};
}
int zx_truth(ZxValue value) { return value.number != 0; }
void __real_zx_ui_tree_refresh(void) { trees++; }
int __real_zx_ui_bindings_frame(int index, ZxValue result) {
  (void)index; (void)result;
  return binding_mode;
}
ZxValue __real_zx_event_call(ZxRuntime *runtime, ZxValue handler, ZxValue payload) {
  (void)runtime; (void)handler; (void)payload;
  return callback_result;
}
int __real_zx_frames_call_with_types(const ZxUiFrames *frames, Bundle *bundle,
                                    ZxRuntime *runtime, ZxValue events,
                                    double time, ZxValue *types) {
  (void)bundle; (void)time; (void)types;
  __wrap_zx_event_call(runtime, events.heap->items[frames->items[0].event],
                       (ZxValue){0});
  if (callback_result.type == ZX_OBJECT)
    __wrap_zx_ui_bindings_frame(frames->items[0].node, callback_result);
  return binding_mode;
}

int main(void) {
  (void)report_trace;
  static Bundle bundle;
  ZxValue handler = {.type=ZX_OBJECT, .heap=&object};
  ZxHeap events_heap = {.items=&handler, .length=1};
  ZxValue events = {.type=ZX_ARRAY, .heap=&events_heap};
  ZxUiFrame callback = {.node=0, .event=0};
  ZxUiFrames frames = {.items=&callback, .count=1};
  zx_ui.bundle = &bundle;
  InputTrace trace = {0};

  __wrap_zx_ui_tree_refresh();
  __wrap_bundle_layout_all(&bundle);
  assert(trees == 1 && !trace.trees && !trace.layouts && tick == 0);
  input_trace = &trace;
  assert(__wrap_layout_input(&bundle, 3, NULL) == 3 && !trace.controls);
  __wrap_bundle_layout_all(&bundle);
  assert(trace.layouts == 1 && trace.controls == 2 && trace.layout_ms == 1);
  assert(__wrap_platform_apply(NULL) == 5);
  __wrap_platform_redraw(NULL);
  assert(trace.submissions == 1 && trace.submit_ms == 2);
  __wrap_zx_ui_tree_refresh();
  assert(trees == 2 && trace.trees == 1 && trace.tree_ms == 1);
  callback_result = (ZxValue){.type=ZX_OBJECT, .heap=&object};
  binding_mode = ZX_FRAME_LAYOUT;
  __wrap_zx_frames_call_with_types(&frames, &bundle, NULL, events, 1000, NULL);
  assert(trace.callbacks == 1 && trace.requests == 0 && trace.bindings == 1);
  assert(trace.retained == 1 && !trace.binding_rebuilds && trace.cause_count == 1);
  assert(trace.causes[0].node == 0 && trace.causes[0].binding_mode == ZX_FRAME_LAYOUT);
  binding_mode = ZX_FRAME_REBUILD;
  __wrap_zx_frames_call_with_types(&frames, &bundle, NULL, events, 1016, NULL);
  assert(trace.bindings == 2 && trace.binding_rebuilds == 1 && trace.retained == 1);
  assert(trace.bindings_ms == 2);
  callback_result = (ZxValue){.type=ZX_BOOLEAN, .number=1};
  __wrap_zx_frames_call_with_types(&frames, &bundle, NULL, events, 1032, NULL);
  assert(trace.callbacks == 3 && trace.requests == 1 && trace.cause_count == 3);
  assert(trace.causes[2].result == ZX_FRAME_REBUILD);
  callback_result = (ZxValue){.type=ZX_BOOLEAN, .number=0};
  __wrap_zx_frames_call_with_types(&frames, &bundle, NULL, events, 1048, NULL);
  assert(trace.callbacks == 4 && trace.requests == 1 && trace.cause_count == 3);
  /* Non-frame dispatch must not be mislabeled as an ordinary frame request. */
  callback_result = (ZxValue){.type=ZX_BOOLEAN, .number=1};
  __wrap_zx_event_call(NULL, handler, (ZxValue){0});
  assert(trace.callbacks == 4 && trace.requests == 1);
  input_trace = NULL;
  puts("PASS input trace measures trees, bindings, nested layout, control visits and submission");
  return 0;
}
