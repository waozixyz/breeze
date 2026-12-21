/* Reuse the production-shell fixture and real native touch helpers. */
#ifndef _GNU_SOURCE
#define _GNU_SOURCE
#endif
#define __wrap_zx_ui_run close_regression_main
#include "../tests/practice-close.c"
#undef __wrap_zx_ui_run
#include <stdlib.h>
#include <time.h>
#include <link.h>
#include "zx/sha256.h"
#ifdef BREEZE_INPUT_TRACE
#include "input-trace.h"
#endif

enum { FRAME_SAMPLES = 240, INPUT_SAMPLES = 80, UPDATE_SAMPLES = 30, TRIALS = 5 };

static char input_id[128], initial[4096];
static uint64_t draft_hash;
static const char paragraph[] = "A local Diary paragraph for the Practice benchmark.";
static size_t initial_text_bytes;
static struct { char *id, *text; } *content;
static size_t content_count;

// FieldState contains only uncontrolled fields. RichEditor supplies value props,
// so its document lives in the actual textarea nodes instead of that cache.
static const char *diary_text(Node *field) {
  const char *pending = zx_ui_pending_text();
  if (pending && !strcmp(zx_ui_node_string(field, SEM_ID), zx_ui_focused_input()))
    return pending;
  return zx_ui_node_string(field, SEM_VALUE);
}

static int library_receipt(struct dl_phdr_info *info, size_t size, void *opaque) {
  (void)size;
  int *count = opaque;
  // The main executable is fingerprinted separately; vDSO has no file.
  if (!*info->dlpi_name || !strcmp(info->dlpi_name, "linux-vdso.so.1")) return 0;
  const char *name = strrchr(info->dlpi_name, '/');
  name = name ? name + 1 : info->dlpi_name;
  assert(!strpbrk(name, "\"\\\n\r"));
  FILE *file = fopen(info->dlpi_name, "rb");
  assert(file);
  ZxSha256 hash = zx_sha256_begin();
  unsigned char bytes[65536];
  size_t length, total = 0;
  while ((length = fread(bytes, 1, sizeof bytes, file))) {
    zx_sha256_update(&hash, bytes, length);
    total += length;
  }
  assert(!ferror(file));
  assert(!fclose(file));
  char digest[65];
  zx_sha256_finish(hash, digest);
  printf("%s{\"name\":\"%s\",\"sha256\":\"%s\",\"bytes\":%zu}",
         (*count)++ ? "," : "", name, digest, total);
  return 0;
}

static void runtime_receipt(ZxRuntime *runtime, const char *stage) {
  assert(runtime->program.mapped && runtime->program.mapped_size);
  char digest[65];
  zx_sha256_hex((const char *)runtime->program.mapped,
                runtime->program.mapped_size, digest);
  printf("BREEZE_RUNTIME {\"stage\":\"%s\",\"image_sha256\":\"%s\","
         "\"image_bytes\":%zu,\"module_count\":%u,\"function_count\":%u,"
         "\"resource_count\":%u,\"libraries\":[", stage, digest,
         runtime->program.mapped_size, runtime->program.module_count,
         runtime->program.function_count, runtime->program.resource_count);
  int count = 0;
  dl_iterate_phdr(library_receipt, &count);
  assert(count);
  puts("]}");
  fflush(stdout);
}

static void preserve_content(int capture, const char *active) {
  size_t count = 0;
  for (int i = 0; i < zx_ui.bundle->nnode; i++) {
    Node *field = &zx_ui.bundle->node[i];
    const char *id = zx_ui_node_string(field, SEM_ID);
    if (!select_tag(field, "textarea") || strncmp(id, "diary-entry-text", 16)) continue;
    const char *value = diary_text(field);
    count++;
    if (capture) {
      content = realloc(content, count * sizeof *content);
      assert(content);
      content[count - 1].id = strdup(id);
      content[count - 1].text = strdup(value);
      assert(content[count - 1].id && content[count - 1].text);
    } else {
      size_t j = 0;
      while (j < content_count && strcmp(content[j].id, id)) j++;
      assert(j < content_count);
      const char *expected = active && !strcmp(id, input_id)
                                 ? active : content[j].text;
      assert(!strcmp(value, expected));
    }
  }
  if (capture) {
    content_count = count;
    fprintf(stderr, "Diary native fields captured: %zu\n", count);
  }
  assert(count == content_count && count > 0);
}

double __wrap_zx_frame_clock(void) {
  return now;
}

static uint64_t document_hash(void) {
  uint64_t result = 0;
  for (int i = 0; i < zx_ui.bundle->nnode; i++) {
    Node *field = &zx_ui.bundle->node[i];
    const char *id = zx_ui_node_string(field, SEM_ID);
    if (!select_tag(field, "textarea") || strncmp(id, "diary-entry-text", 16)) {
      continue;
    }
    uint64_t hash = 1469598103934665603ULL;
    const char *parts[] = {id, diary_text(field)};
    for (int j = 0; j < 2; j++) {
      for (const unsigned char *p = (const unsigned char *)parts[j]; *p; p++) {
        hash = (hash ^ *p) * 1099511628211ULL;
      }
      hash *= 1099511628211ULL;
    }
    result ^= hash;
  }
  return result;
}

static void prepare_draft(ZxRuntime *runtime) {
  char draft[4096] = "";
  for (int i = 0; i < 48; i++) {
    strcat(draft, "A local Diary paragraph for the Practice benchmark.\n\n");
  }
  tap("fixture-diary");
  frames();
  tap("diary-entry-text");
  zx_ui_text_selection(zx_utf8(runtime, draft), strlen(draft), strlen(draft));
  frames();
  snprintf(input_id, sizeof input_id, "%s", zx_ui_focused_input());
  snprintf(initial, sizeof initial, "%s", zx_ui.editor.value);
  assert(!strncmp(input_id, "diary-entry-text", 16));
  draft_hash = document_hash();
  preserve_content(1, NULL);
  // Native editors may expose one multiline field or separate line fields.
  // Require the entire original document, including every empty line, either way.
  char reconstructed[4096] = "";
  size_t paragraphs = 0;
  for (size_t i = 0; i < content_count; i++) {
    const char *part = content[i].text;
    assert(strlen(reconstructed) + strlen(part) + (i != 0) < sizeof reconstructed);
    if (i) strcat(reconstructed, "\n");
    strcat(reconstructed, part);
    initial_text_bytes += strlen(part);
    while (*part) {
      if (*part == '\n' || *part == '\r') {
        part++;
      } else {
        assert(!strncmp(part, paragraph, strlen(paragraph)));
        part += strlen(paragraph);
        paragraphs++;
      }
    }
  }
  fprintf(stderr, "Diary content: fields=%zu bytes=%zu reconstructed=%zu expected=%zu paragraphs=%zu\n",
          content_count, initial_text_bytes, strlen(reconstructed), strlen(draft), paragraphs);
  assert(!strcmp(reconstructed, draft));
  assert(paragraphs == 48);
  printf("BREEZE_DRAFT characters=%zu active=%s active_characters=%zu\n", strlen(draft),
         input_id, strlen(initial));
}

static double milliseconds(clockid_t clock) {
  struct timespec value;
  clock_gettime(clock, &value);
  return value.tv_sec * 1000.0 + value.tv_nsec / 1000000.0;
}

static int compare(const void *a, const void *b) {
  double x = *(const double *)a, y = *(const double *)b;
  return (x > y) - (x < y);
}

static void report(const char *mode, const char *work, int trial, double *wall,
                   double cpu, int count, unsigned long updates) {
  double sum = 0;
  for (int i = 0; i < count; i++) {
    sum += wall[i];
  }
  qsort(wall, count, sizeof *wall, compare);
  printf("BREEZE_BENCH {\"mode\":\"%s\",\"work\":\"%s\",\"trial\":%d,"
         "\"samples\":%d,\"wall_mean_ms\":%.6f,\"wall_p50_ms\":%.6f,"
         "\"wall_p95_ms\":%.6f,\"cpu_mean_ms\":%.6f,\"updates\":%lu}\n",
         mode, work, trial, count, sum / count, wall[count / 2], wall[count * 95 / 100],
         cpu / count, updates);
  fflush(stdout);
}

static void measure(ZxRuntime *runtime, const char *mode, int trial) {
  zx_ui_input_focus(find(input_id));
  assert(!strcmp(zx_ui.editor.value, initial) && document_hash() == draft_hash);
  preserve_content(0, NULL);
  char draft[4096];
  strcpy(draft, initial);
  int length = strlen(draft);
  for (int i = 0; i < 60; i++) {
    zx_ui_frame(now += 1000.0 / 60);
  }
  double wall[FRAME_SAMPLES], cpu = milliseconds(CLOCK_PROCESS_CPUTIME_ID);
  unsigned long updates = zx_ui_update_count();
  char before[1024] = "", after[1024] = "";
  if (strcmp(mode, "diary")) {
    node("practice-picture");
  }
  if (find("practice-picture") >= 0) {
    text(find("practice-picture"), before, sizeof before);
  }
  for (int i = 0; i < FRAME_SAMPLES; i++) {
    double begin = milliseconds(CLOCK_MONOTONIC);
    zx_ui_frame(now += 1000.0 / 60);
    wall[i] = milliseconds(CLOCK_MONOTONIC) - begin;
  }
  report(mode, "frame", trial, wall, milliseconds(CLOCK_PROCESS_CPUTIME_ID) - cpu,
         FRAME_SAMPLES, zx_ui_update_count() - updates);
  if (find("practice-picture") >= 0) {
    text(find("practice-picture"), after, sizeof after);
    assert(*before && *after);
    if (!strcmp(mode, "floating_ticking")) {
      assert(strcmp(before, after));
    } else {
      assert(!strcmp(before, after));
    }
  }
#ifdef BREEZE_INPUT_TRACE
  /* Buffer outside timing, then emit after the entire input group. */
  InputTrace *traces = calloc(INPUT_SAMPLES * 2, sizeof *traces);
  assert(traces);
  /* Commit every buffer page before timing, including future cause records. */
  volatile unsigned char *trace_bytes = (volatile unsigned char *)traces;
  for (size_t i = 0; i < INPUT_SAMPLES * 2 * sizeof *traces; i++) trace_bytes[i] = 0;
#endif
  cpu = milliseconds(CLOCK_PROCESS_CPUTIME_ID);
  updates = zx_ui_update_count();
  for (int i = 0; i < INPUT_SAMPLES; i++) {
    draft[length++] = 'a' + i % 26;
    draft[length] = 0;
#ifdef BREEZE_INPUT_TRACE
    InputTrace *input = &traces[i * 2], *frame = input + 1;
    input_trace = input;
#endif
    double begin = milliseconds(CLOCK_MONOTONIC);
    zx_ui_text_selection(zx_utf8(runtime, draft), length, length);
#ifdef BREEZE_INPUT_TRACE
    double input_end = milliseconds(CLOCK_MONOTONIC);
    input->input_ms = input_end - begin;
    input->pending = zx_ui.refresh_pending;
    input->deadline_due = zx_ui.editor_refresh_at &&
                         now + 1000.0 / 60 >= zx_ui.editor_refresh_at;
    input_trace = frame;
#endif
    int frame_result = zx_ui_frame(now += 1000.0 / 60);
    wall[i] = milliseconds(CLOCK_MONOTONIC) - begin;
#ifdef BREEZE_INPUT_TRACE
    frame->frame_ms = wall[i] - input->input_ms;
    frame->frame_result = frame_result;
    input_trace = NULL;
#else
    (void)frame_result;
#endif
  }
  report(mode, "input_and_frame", trial, wall,
         milliseconds(CLOCK_PROCESS_CPUTIME_ID) - cpu, INPUT_SAMPLES,
         zx_ui_update_count() - updates);
#ifdef BREEZE_INPUT_TRACE
  for (int i = 0; i < INPUT_SAMPLES; i++)
    report_trace(mode, trial, i, &traces[i * 2], &traces[i * 2 + 1]);
  free(traces);
#endif
  assert(!strcmp(zx_ui.editor.value, draft));
  preserve_content(0, draft);
  cpu = milliseconds(CLOCK_PROCESS_CPUTIME_ID);
  updates = zx_ui_update_count();
  for (int i = 0; i < UPDATE_SAMPLES; i++) {
    double begin = milliseconds(CLOCK_MONOTONIC);
    zx_ui_update_frame(now += 1000.0 / 60, 1);
    wall[i] = milliseconds(CLOCK_MONOTONIC) - begin;
  }
  report(mode, "scene_update", trial, wall,
         milliseconds(CLOCK_PROCESS_CPUTIME_ID) - cpu, UPDATE_SAMPLES,
         zx_ui_update_count() - updates);
  assert(zx_ui_update_count() - updates >= UPDATE_SAMPLES);
  preserve_content(0, draft);
  zx_ui_text_selection(zx_utf8(runtime, initial), strlen(initial), strlen(initial));
  frames();
  assert(!strcmp(zx_ui.editor.value, initial) && document_hash() == draft_hash);
  preserve_content(0, NULL);
}

static void close_session(void) {
  tap("breeze-hide-practice");
  tap("practice-mini-exit-confirm");
  frames();
  assert(find("fixture-running") < 0 && find("fixture-mini") < 0);
  preserve_content(0, NULL);
}

int __wrap_zx_ui_run(ZxRuntime *runtime) {
  zx_ui_open(runtime);
  zx_ui_resize(390, 780);
  frames();
  if (find("breeze-guide-close") >= 0) {
    tap("breeze-guide-close");
  }
  prepare_draft(runtime);
  runtime_receipt(runtime, "before");
#ifdef BREEZE_INPUT_TRACE
  InputTrace calibration = {0};
  input_trace = &calibration;
  zx_ui_update_frame(now, 1);
  input_trace = NULL;
  assert(calibration.trees > 0);
  assert(calibration.layouts && calibration.controls && calibration.submissions);
  assert(calibration.tree_ms > 0 && calibration.layout_ms > 0);
  preserve_content(0, NULL);
  printf("BREEZE_TRACE_CALIBRATION {\"forced_tree_refreshes\":%u,"
         "\"layouts\":%u,\"controls\":%u,\"submissions\":%u}\n",
         calibration.trees, calibration.layouts, calibration.controls, calibration.submissions);
#endif
  for (int trial = 0; trial < TRIALS; trial++) {
    // Reverse order on alternate trials to control warmup and ordering effects.
    for (int step = 0; step < 3; step++) {
      int mode = trial % 2 ? 2 - step : step;
      if (mode == 0) {
        tap("fixture-diary");
        frames();
      } else {
        floating();
        if (mode == 2) {
          tap("breeze-expand-practice");
          tap("practice-meditation-pause");
          tap("fixture-diary");
          frames();
        }
      }
      measure(runtime,
              mode == 0   ? "diary"
              : mode == 1 ? "floating_ticking"
                          : "floating_paused",
              trial);
      if (mode) {
        close_session();
      }
    }
  }
  runtime_receipt(runtime, "after");
  zx_ui_close();
  printf("BREEZE_CONTENT {\"fields\":%zu,\"text_bytes\":%zu,\"document_bytes\":2544,\"paragraphs\":48,"
         "\"trials\":15,\"preserved\":true}\n", content_count, initial_text_bytes);
  for (size_t i = 0; i < content_count; i++) {
    free(content[i].id);
    free(content[i].text);
  }
  free(content);
  return 0;
}
