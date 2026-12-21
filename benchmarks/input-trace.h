/* Benchmark-only link wrappers. No SDK or application behavior is replaced. */
#include "zx/events.h"
#include "ui/layout/internal.h"

static double milliseconds(clockid_t clock);

enum { TRACE_CAUSES = 64 };
typedef struct {
  int node, result, binding_mode;
  char id[128], tag[32], classes[128];
} TraceCause;
typedef struct {
  unsigned trees, bindings, retained, binding_rebuilds, callbacks, requests;
  int frame_result, callback_result, pending, deadline_due;
  double input_ms, frame_ms;
  unsigned layouts, controls, submissions;
  double tree_ms, bindings_ms, layout_ms, submit_ms;
  size_t cause_count;
  TraceCause causes[TRACE_CAUSES];
} InputTrace;
static InputTrace *input_trace;
static const ZxUiFrames *trace_frames;
static ZxValue trace_events;
static int trace_event_depth;
static unsigned trace_layout_depth;

/* Time the outer layout, including any embedded documents, only once. A
 * control visit counts the actual pass, even if flex remeasures a field. */
void __real_bundle_layout_all(Bundle *);
void __wrap_bundle_layout_all(Bundle *bundle) {
  int timed = input_trace && !trace_layout_depth;
  double start = timed ? milliseconds(CLOCK_MONOTONIC) : 0;
  trace_layout_depth++;
  __real_bundle_layout_all(bundle);
  trace_layout_depth--;
  if (timed) {
    input_trace->layouts++;
    input_trace->layout_ms += milliseconds(CLOCK_MONOTONIC) - start;
  }
}

int __real_layout_input(Bundle *, int, const LayoutBox *);
int __wrap_layout_input(Bundle *bundle, int index, const LayoutBox *box) {
  if (input_trace && trace_layout_depth) input_trace->controls++;
  return __real_layout_input(bundle, index, box);
}

int __real_platform_apply(const App *);
int __wrap_platform_apply(const App *scene) {
  double start = input_trace ? milliseconds(CLOCK_MONOTONIC) : 0;
  int result = __real_platform_apply(scene);
  if (input_trace) {
    input_trace->submissions++;
    input_trace->submit_ms += milliseconds(CLOCK_MONOTONIC) - start;
  }
  return result;
}

void __real_platform_redraw(const App *);
void __wrap_platform_redraw(const App *scene) {
  double start = input_trace ? milliseconds(CLOCK_MONOTONIC) : 0;
  __real_platform_redraw(scene);
  if (input_trace) input_trace->submit_ms += milliseconds(CLOCK_MONOTONIC) - start;
}

void __real_zx_ui_tree_refresh(void);
void __wrap_zx_ui_tree_refresh(void) {
  double start = input_trace ? milliseconds(CLOCK_MONOTONIC) : 0;
  __real_zx_ui_tree_refresh();
  if (input_trace) {
    input_trace->trees++;
    input_trace->tree_ms += milliseconds(CLOCK_MONOTONIC) - start;
  }
}

int __real_zx_ui_bindings_frame(int, ZxValue);
int __wrap_zx_ui_bindings_frame(int index, ZxValue result) {
  double start = input_trace ? milliseconds(CLOCK_MONOTONIC) : 0;
  int mode = __real_zx_ui_bindings_frame(index, result);
  if (input_trace && mode >= 0) {
    input_trace->bindings_ms += milliseconds(CLOCK_MONOTONIC) - start;
    input_trace->bindings++;
    if (mode == ZX_FRAME_REBUILD) input_trace->binding_rebuilds++;
    else input_trace->retained++;
    for (size_t i = 0; i < input_trace->cause_count; i++) {
      TraceCause *cause = &input_trace->causes[i];
      if (cause->node == index && cause->result == ZX_FRAME_LAYOUT)
        cause->binding_mode = mode;
    }
  }
  return mode;
}

ZxValue __real_zx_event_call(ZxRuntime *, ZxValue, ZxValue);
ZxValue __wrap_zx_event_call(ZxRuntime *runtime, ZxValue handler, ZxValue payload) {
  int outer = trace_event_depth++ == 0;
  int index = -1;
  if (input_trace && trace_frames && outer) {
    for (size_t i = 0; i < trace_frames->count; i++) {
      int slot = trace_frames->items[i].event;
      ZxValue mounted = trace_events.heap->items[slot];
      if (mounted.type == handler.type && mounted.heap == handler.heap) {
        if (index != -1) { index = -2; break; }
        index = trace_frames->items[i].node;
      }
    }
  }
  TraceCause cause = {.node = index, .binding_mode = -1};
  if (index >= 0) {
    snprintf(cause.id, sizeof cause.id, "%s", zx_ui_node_string(
        &zx_ui.bundle->node[index], SEM_ID));
    const CssNode *css = zx_ui_css_node(index);
    snprintf(cause.tag, sizeof cause.tag, "%s", css->tag ? css->tag : "");
    snprintf(cause.classes, sizeof cause.classes, "%s", css->classes ? css->classes : "");
  }
  if (index == -2) strcpy(cause.id, "<shared-callback>");
  ZxValue result = __real_zx_event_call(runtime, handler, payload);
  trace_event_depth--;
  if (input_trace && trace_frames && outer && index != -1) {
    input_trace->callbacks++;
    /* Match the SDK's ordinary-request predicate exactly. Retained binding
     * failure is counted separately by its actual native return value. */
    int ordinary = result.type != ZX_OBJECT &&
                   !(result.type == ZX_BOOLEAN && !result.number);
    int binding = result.type == ZX_OBJECT &&
                  zx_truth(zx_ui_get(result, "bindings"));
    input_trace->requests += ordinary;
    if (ordinary || binding) {
      assert(input_trace->cause_count < TRACE_CAUSES);
      cause.result = ordinary ? ZX_FRAME_REBUILD : ZX_FRAME_LAYOUT;
      input_trace->causes[input_trace->cause_count++] = cause;
    }
  }
  return result;
}

int __real_zx_frames_call_with_types(const ZxUiFrames *, Bundle *, ZxRuntime *,
                                    ZxValue, double, ZxValue *);
int __wrap_zx_frames_call_with_types(const ZxUiFrames *frames, Bundle *bundle,
                                    ZxRuntime *runtime, ZxValue events,
                                    double time, ZxValue *types) {
  /* Nesting is not expected for this workload; fail rather than misattribute. */
  assert(!trace_frames);
  if (input_trace) {
    trace_frames = frames;
    trace_events = events;
  }
  int mode = __real_zx_frames_call_with_types(frames, bundle, runtime, events,
                                             time, types);
  if (input_trace) input_trace->callback_result = mode;
  trace_frames = NULL;
  return mode;
}

static void trace_string(const char *text) {
  putchar('"');
  for (const unsigned char *p = (const unsigned char *)text; *p; p++) {
    if (*p == '"' || *p == '\\') putchar('\\');
    if (*p < 32) printf("\\u%04x", *p);
    else putchar(*p);
  }
  putchar('"');
}

static void report_phases(const char *name, const InputTrace *trace) {
  /* Explicit zero spans distinguish an idle stage from lost instrumentation. */
  printf(",\"%s\":{\"layouts\":%u,\"controls\":%u,\"submissions\":%u,"
         "\"tree_ms\":%.6f,\"bindings_ms\":%.6f,\"layout_ms\":%.6f,\"submit_ms\":%.6f}",
         name, trace->layouts, trace->controls, trace->submissions, trace->tree_ms,
         trace->bindings_ms, trace->layout_ms, trace->submit_ms);
}

static void report_trace(const char *mode, int trial, int sample,
                         const InputTrace *input, const InputTrace *frame) {
  printf("BREEZE_INPUT_TRACE {\"mode\":\"%s\",\"trial\":%d,\"sample\":%d,"
         "\"input_ms\":%.6f,\"frame_ms\":%.6f,\"callback_result\":%d,"
         "\"frame_result\":%d,\"pending_after_input\":%d,\"deadline_due\":%d,"
         "\"input_trees\":%u,\"frame_trees\":%u,\"binding_calls\":%u,"
         "\"retained_bindings\":%u,\"binding_rebuilds\":%u,"
         "\"callbacks\":%u,\"ordinary_requests\":%u,\"causes\":[",
         mode, trial, sample, input->input_ms, frame->frame_ms,
         frame->callback_result, frame->frame_result, input->pending,
         input->deadline_due, input->trees, frame->trees, frame->bindings,
         frame->retained, frame->binding_rebuilds, frame->callbacks, frame->requests);
  for (size_t i = 0; i < frame->cause_count; i++) {
    const TraceCause *cause = &frame->causes[i];
    printf("%s{\"node\":%d,\"binding_mode\":%d,\"request\":\"%s\",\"id\":", i ? "," : "",
           cause->node, cause->binding_mode,
           cause->result == ZX_FRAME_REBUILD ? "ordinary" : "bindings");
    trace_string(cause->id);
    printf(",\"tag\":");
    trace_string(cause->tag);
    printf(",\"classes\":");
    trace_string(cause->classes);
    putchar('}');
  }
  putchar(']');
  report_phases("input_phases", input);
  report_phases("frame_phases", frame);
  puts("}");
}
