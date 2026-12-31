/* Test-only entry into the production Breeze image. No desktop input. */
#include "zx/ui/internal.h"
#include <assert.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/select.h>
#include <time.h>

#include "paragraph-returns.h"

static int find(const char *id) {
  return ui_node_find(zx_ui.bundle, id);
}

static Node *require_node(const char *id) {
  int i = find(id);
  if (i < 0) {
    fprintf(stderr, "missing %s at height %d\n", id, zx_ui.bundle->scene.h);
    abort();
  }
  return &zx_ui.bundle->node[i];
}

static void touch(int x, int y) {
  if (zx_ui_pointer_down(x, y, "touch")) {
    zx_ui_pointer_up(x, y, 0);
  } else {
    zx_ui_pointer_tap(x, y);
  }
}

static void tap(const char *id) {
  Node *n = require_node(id);
  touch(n->x + n->w / 2, n->y + n->h / 2);
}

static int painted_icon(const Node *tab) {
  Bundle *b = zx_ui.bundle;
  AppClip box = {tab->x, tab->y, tab->w, tab->h};
  for (int i = 0; i < b->scene.npaint; i++) {
    AppPaint *paint = &b->scene.paint[i];
    if (paint->kind != PaintImage) {
      continue;
    }
    AppImage *image = &b->scene.image[paint->index];
    AppClip icon = {image->x, image->y, image->w, image->h};
    AppClip visible = app_clip_intersect(box, icon);
    if (paint->clipped) {
      visible = app_clip_intersect(visible, paint->clip);
    }
    if (image->svg && visible.w > 0 && visible.h > 0 && visible.w == image->w &&
        visible.h == image->h) {
      return 1;
    }
  }
  return 0;
}

static void check_bar(int height, const char *draft) {
  static const char *tabs[] = {"breeze-tab-lumi", "breeze-tab-habits",
                               "breeze-tab-practice", "breeze-tab-profile"};
  zx_ui_resize(390, height);
  Bundle *b = zx_ui.bundle;
  Node *bar = require_node("breeze-bottom-nav");
  assert(b->scene.h == height && bar->y + bar->h == height && bar->h >= 48);
  assert(!strcmp(zx_ui_focused_input(), "diary-entry-text"));
  AppEditor *e = &b->scene.editor;
  AppClip visible = {e->x, e->y, e->w, e->h};
  if (e->clipped) {
    visible = app_clip_intersect(visible, e->clip);
  }
  visible = app_clip_intersect(visible, (AppClip){0, 0, b->scene.w, height});
  assert(!strcmp(zx_ui.editor.value, draft));
  assert(e->visible && visible.w > 0 && visible.h > 0);
  assert(visible.y + visible.h <= bar->y);
  for (size_t i = 0; i < sizeof tabs / sizeof *tabs; i++) {
    Node *n = require_node(tabs[i]);
    assert(n->w >= 48 && n->h >= 48 && n->x >= 0 && n->x + n->w <= 390);
    assert(n->y >= bar->y && n->y + n->h <= height);
    int tab = find(tabs[i]);
    assert(ui_node_rendered(b, tab) && painted_icon(n));
    int columns[] = {n->x, n->x + n->w / 2, n->x + n->w - 1};
    for (int y = n->y; y < n->y + n->h; y++) {
      for (int j = 0; j < 3; j++) {
        assert(ui_node_contains(b, tab, ui_pointer_hit(b, columns[j], y)));
      }
    }
  }
  printf("height %d, bar [%d, %d), editor ends at %d\n", height, bar->y,
         bar->y + bar->h, visible.y + visible.h);
}

/* Present real-time frames, as the desktop host does between events. */
static void returns_pump(double ms) {
  double end = zx_frame_clock() + ms;
  while (zx_frame_clock() < end) {
    zx_ui_frame(zx_frame_clock());
    struct timespec pause = {0, 16000000};
    nanosleep(&pause, NULL);
  }
}

/* Keep presenting frames until the runner sends the next step. */
static int returns_next(void) {
  for (;;) {
    fd_set ready;
    FD_ZERO(&ready);
    FD_SET(0, &ready);
    struct timeval wait = {0, 16000};
    if (select(1, &ready, NULL, NULL, &wait) > 0) {
      char line[16];
      if (!fgets(line, sizeof line, stdin)) {
        returns_fail("runner closed the step input");
      }
      return line[0];
    }
    zx_ui_frame(zx_frame_clock());
  }
}

/* Diary's shared paragraph-returns scenario inside Breeze's Diary panel at a
 * keyboard-sized phone viewport. Diary's journal_outbox.py sends the steps
 * and checks the journal queued for sync between them. */
static int returns_run(ZxRuntime *runtime) {
  zx_ui_open(runtime);
  const char *offline = getenv("DIARY_OFFLINE");
  zx_ui_resize(offline ? 1024 : 390, 780);
  returns_pump(1500);
  if (find("breeze-guide-close") >= 0) {
    tap("breeze-guide-close");
  }
  tap("breeze-tab-profile");
  tap("breeze-open-diary");
  for (int i = 0; i < 200 && find("diary-entry-text") < 0; i++) {
    returns_pump(25);
  }
  tap("diary-entry-text");
  if (!offline) zx_ui_resize(390, 400);
  returns_pump(300);
  if (strcmp(zx_ui_focused_input(), "diary-entry-text")) {
    returns_fail("Diary panel focused %s", zx_ui_focused_input());
  }
  if (offline) {
    if (!strcmp(offline, "type")) {
      char *paste = returns_paste();
      returns_save("paste.txt", paste);
      free(paste);
      // Keep the version debounce pending across several draft checkpoints.
      for (int i = 0; i < 90; i++) {
        char key[] = {(char)('a' + i % 26), 0};
        zx_ui_key(key[0], key);
        returns_pump(100);
      }
      returns_save("kill.txt", "SIGKILL");
      raise(SIGKILL);
    }
    returns_pump(6000);
    zx_ui_close();
    puts("Diary reopened");
    return 0;
  }
  puts("ready");
  fflush(stdout);
  for (int step; (step = returns_next()) != 'q';) {
    if (!returns_step(step, zx_ui_key)) {
      returns_fail("unknown step %c", step);
    }
  }
  zx_ui_close();
  puts("Embedded Diary returns passed");
  fflush(stdout);
  return 0;
}

int __wrap_zx_ui_run(ZxRuntime *runtime) {
  if (getenv("DIARY_RETURNS_OUT")) {
    return returns_run(runtime);
  }
  zx_ui_open(runtime);
  zx_ui_resize(390, 780);
  double now = zx_frame_clock();
  for (int i = 0; i < 20; i++) {
    zx_ui_frame(now += 125);
  }
  if (find("breeze-guide-close") >= 0) {
    tap("breeze-guide-close");
  }
  tap("breeze-tab-profile");
  tap("breeze-open-diary");
  for (int i = 0; i < 20 && find("diary-entry-text") < 0; i++) {
    zx_ui_frame(now += 125);
  }
  tap("diary-entry-text");
  char draft[1201];
  memset(draft, 'a', sizeof draft - 1);
  draft[1200] = 0;
  zx_ui_text_selection(zx_utf8(runtime, draft), 1200, 1200);
  // The Android host supplies the measured area after system and IME insets.
  int heights[] = {780, 550, 400, 550, 780, 400};
  for (size_t i = 0; i < sizeof heights / sizeof *heights; i++) {
    check_bar(heights[i], draft);
  }
  // A drag delivered by Android's EditText has no scene pointer-down.
  // The scroll must follow the focused editor even after the pointer leaves.
  zx_ui_pointer_leave();
  int bottom = require_node("diary-entry-text")->y;
  zx_ui_scroll_input(-64);
  int moved = require_node("diary-entry-text")->y;
  printf("editor y %d -> %d, height %d\n", bottom, moved,
         require_node("diary-entry-text")->h);
  assert(moved == bottom + 64);
  zx_ui_update();
  assert(require_node("diary-entry-text")->y == moved);
  zx_ui_scroll_input(64);
  assert(require_node("diary-entry-text")->y == bottom);
  check_bar(400, draft);
  Node *apps = require_node("breeze-tab-profile");
  touch(apps->x + apps->w / 2, zx_ui.bundle->scene.h - 1);
  zx_ui_resize(390, 780);
  require_node("breeze-open-diary");
  assert(find("diary-entry-text") < 0 && !*zx_ui_focused_input());
  zx_ui_close();
  puts("Embedded Diary navigation passed");
  return 0;
}
