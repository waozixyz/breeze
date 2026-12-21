/* The actual app.tsx entrypoint, without fixture controls or state markers. */
#include "zx/events.h"
#include "zx/ui/internal.h"
#include <assert.h>
#include <stdio.h>
#include <string.h>

static int find(const char *id) { return ui_node_find(zx_ui.bundle, id); }
static int ends, cancels;
int __real_zx_ui_dispatch_click(int index, int x, int y, int detail);
int __wrap_zx_ui_dispatch_click(int index, int x, int y, int detail) {
  int end = index == find("practice-mini-exit-confirm");
  int cancel = index == find("practice-mini-exit-cancel");
  int consumed = __real_zx_ui_dispatch_click(index, x, y, detail);
  if (end || cancel) {
    assert(consumed == 1);
    ends += end;
    cancels += cancel;
  }
  return consumed;
}
static Node *node(const char *id) {
  int i = find(id);
  if (i < 0) {
    fprintf(stderr, "missing control %s in tree of %d nodes\n", id,
            zx_ui.bundle->nnode);
  }
  assert(i >= 0);
  return &zx_ui.bundle->node[i];
}
static void touch(int x, int y) {
  if (zx_ui_pointer_down(x, y, "touch"))
    zx_ui_pointer_up(x, y, 0);
  else
    zx_ui_pointer_tap(x, y);
}
static void tap(const char *id) {
  Node n = *node(id);
  int hit = ui_pointer_hit(zx_ui.bundle, n.x + n.w / 2, n.y + n.h / 2);
  if (!ui_node_contains(zx_ui.bundle, find(id), hit)) {
    fprintf(stderr, "tap %s [%d,%d %dx%d] intercepted by node %d\n", id, n.x,
            n.y, n.w, n.h, hit);
    assert(0);
  }
  touch(n.x + n.w / 2, n.y + n.h / 2);
}
static double now = 1000;
double __wrap_zx_frame_clock(void) { return now; }
static void frames(void) {
  for (int i = 0; i < 12; i++)
    zx_ui_frame(now += 125);
}
static void focus_draft(void) {
  const char *id = "diary-entry-text";
  Node field = *node(id);
  /* The floating player may cover the field's center after a drag. Choose
     an exposed input point using the same native hit test as the touch. */
  for (int y = field.y + 12; y < field.y + field.h; y += 16) {
    for (int x = field.x + 12; x < field.x + field.w; x += 16) {
      if (ui_node_contains(zx_ui.bundle, find(id),
                           ui_pointer_hit(zx_ui.bundle, x, y))) {
        touch(x, y);
        return;
      }
    }
  }
  fprintf(stderr, "Diary field has no exposed touch point\n");
  assert(0);
}
static void draft(ZxRuntime *runtime, const char *value) {
  focus_draft();
  zx_ui_text_selection(zx_utf8(runtime, value), strlen(value), strlen(value));
}
static void check_draft(const char *value) {
  focus_draft();
  assert(!strcmp(zx_ui.editor.value, value));
}
static void rendered_text(int index, char *out, size_t capacity) {
  Node *n = &zx_ui.bundle->node[index];
  if (!ui_node_visible(zx_ui.bundle, index))
    return;
  if (n->text)
    strncat(out, n->text, capacity - strlen(out) - 1);
  for (int i = 0; i < n->nkids; i++)
    rendered_text(n->kids[i], out, capacity);
}
static int visible_seconds(const char *text) {
  int minutes, seconds, end = 0;
  assert(sscanf(text, "%2dm %2ds%n", &minutes, &seconds, &end) == 2);
  assert(end > 0 && minutes >= 0 && seconds >= 0 && seconds < 60);
  return minutes * 60 + seconds;
}
static void check_timer(int paused) {
  node("practice-picture");
  char before[1024] = "", after[1024] = "";
  rendered_text(find("practice-picture"), before, sizeof before);
  frames();
  rendered_text(find("practice-picture"), after, sizeof after);
  /* Twelve 125 ms frames cross one or two one-second display boundaries. */
  int elapsed = visible_seconds(before) - visible_seconds(after);
  assert(paused ? elapsed == 0 : (elapsed == 1 || elapsed == 2));
  fprintf(stderr, "PASS visible %s timer: %.80s -> %.80s\n",
          paused ? "paused" : "running", before, after);
}
static void start(void) {
  tap("breeze-tab-practice");
  frames();
  if (find("practice-start-meditation") < 0) {
    tap("practice-home-carousel-next");
    frames();
  }
  tap("practice-start-meditation");
  frames();
  node("practice-meditation-pause");
}
int __wrap_zx_ui_run(ZxRuntime *runtime) {
  zx_ui_open(runtime);
  zx_ui_resize(390, 780);
  frames();
  node("practice-home-carousel");
  if (find("breeze-guide-close") >= 0)
    tap("breeze-guide-close");
  tap("breeze-tab-profile");
  frames();
  Node *diary = node("breeze-open-diary");
  assert(diary->event != 0xffff);
  ZxValue diaryAction = zx_ui.events.heap->items[diary->event];
  ZxRoots guard = {runtime->roots, &diaryAction, 1};
  runtime->roots = &guard;
  for (int paused = 0; paused <= 1; paused++) {
    start();
    if (paused) {
      tap("practice-meditation-pause");
      /* Fullscreen hides navigation. Set up a paused host tab switch using
         its real, retained launcher action; confirmation input stays native. */
      zx_event_call(runtime, diaryAction, zx_click_event(runtime, 0, 0, 0, 0));
      zx_ui_update();
    } else {
      tap("practice-meditation-minimize");
      frames();
      tap("breeze-tab-profile");
      frames();
      tap("breeze-open-diary");
    }
    frames();
    node("breeze-mini-player");
    draft(runtime, "Earlier Diary text");
    draft(runtime, "Newest Diary text survives End");
    zx_ui_resize(390, 550);
    Node h = *node("breeze-drag-practice");
    zx_ui_pointer_down(h.x + 20, h.y + 65, "touch");
    zx_ui_pointer_move(h.x - 25, h.y + 5);
    zx_ui_pointer_up(h.x - 25, h.y + 5, 0);
    frames();
    node("breeze-mini-player");
    tap("breeze-hide-practice");
    tap("practice-mini-exit-cancel");
    frames();
    assert(find("practice-mini-exit-dialog") < 0);
    node("practice-picture");
    check_timer(paused);
    check_draft("Newest Diary text survives End");
    tap("breeze-hide-practice");
    Node confirm = *node("practice-mini-exit-confirm");
    tap("practice-mini-exit-confirm");
    assert(ends == paused + 1 && cancels == paused + 1);
    /* No intervening frame may hide a missed action refresh. */
    assert(find("breeze-mini-player") < 0);
    assert(find("practice-picture") < 0);
    assert(find("practice-mini-exit-dialog") < 0);
    frames();
    check_draft("Newest Diary text survives End");
    touch(confirm.x + confirm.w / 2, confirm.y + confirm.h / 2);
    frames();
    assert(find("breeze-mini-player") < 0);
    assert(ends ==
           paused + 1); /* The removed control cannot terminate twice. */
    check_draft("Newest Diary text survives End");
    tap("breeze-tab-practice");
    frames();
    node("practice-home-carousel");
    assert(find("practice-meditation-pause") < 0);
    zx_ui_resize(390, 780);
  }
  runtime->roots = guard.parent;
  zx_ui_close();
  puts("PASS actual Breeze app: running/paused End unmount, Cancel, newest "
       "Diary text, drag/resize, repeat without restart");
  return 0;
}
