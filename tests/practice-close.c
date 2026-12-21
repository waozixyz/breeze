/* Production image and native touch dispatch, exclusively on a private display. */
#include "zx/ui/internal.h"
#include <assert.h>
#include <stdio.h>
#include <string.h>

static int find(const char *id) { return ui_node_find(zx_ui.bundle, id); }
static Node *node(const char *id) {
  int i = find(id);
  if (i < 0) { fprintf(stderr, "missing %s\n", id); assert(i >= 0); }
  return &zx_ui.bundle->node[i];
}
static void touch(int x, int y) {
  if (zx_ui_pointer_down(x, y, "touch")) zx_ui_pointer_up(x, y, 0);
  else zx_ui_pointer_tap(x, y);
}
static void tap(const char *id) {
  Node n = *node(id);
  int hit = ui_pointer_hit(zx_ui.bundle, n.x + n.w / 2, n.y + n.h / 2);
  if (!ui_node_contains(zx_ui.bundle, find(id), hit)) {
    fprintf(stderr, "tap %s [%d,%d %dx%d] intercepted by node %d\n", id,n.x,n.y,n.w,n.h,hit);
    assert(0);
  }
  touch(n.x + n.w / 2, n.y + n.h / 2);
}
static double now = 1000;
static void frames(void) {
  for (int i = 0; i < 12; i++) zx_ui_frame(now += 125);
}
static void floating(void) {
  tap("fixture-start");
  frames();
  assert(find("fixture-running") >= 0);
  tap("fixture-diary");
  frames();
  node("breeze-mini-player");
  node("fixture-mini");
  node("diary-entry-text");
}
static void geometry(void) {
  Node p = *node("breeze-mini-player"), c = *node("breeze-hide-practice");
  Node e = *node("breeze-expand-practice");
  assert(c.w >= 44 && c.h >= 44);
  assert(c.x >= p.x + 4 && c.y >= p.y + 4);
  assert(c.x + c.w <= p.x + p.w - 4);
  assert(c.y + c.h <= p.y + p.h - 4);
  assert(e.x + e.w <= c.x);
  // Verify the actual painted control has one complete circular border.
  int painted = 0;
  App *scene = &zx_ui.bundle->scene;
  for (int i = 0; i < scene->npaint; i++) {
    AppPaint *pnt = &scene->paint[i];
    if (pnt->kind != PaintButton) continue;
    AppButton *button = &scene->button[pnt->index];
    if (button->x != c.x || button->y != c.y || button->w != c.w || button->h != c.h) continue;
    assert(button->radius == 22 && button->css_box.active);
    for (int side = 0; side < 4; side++) {
      assert(button->css_box.width[side] == 1);
      assert(button->css_box.style[side] == CSS_BORDER_SOLID);
      assert(button->css_box.color[side] != 0);
      assert(button->css_box.radius[side * 2] == 22);
      assert(button->css_box.radius[side * 2 + 1] == 22);
    }
    if (pnt->clipped) {
      AppClip clip = app_clip_intersect((AppClip){c.x,c.y,c.w,c.h}, pnt->clip);
      assert(clip.w == c.w && clip.h == c.h);
    }
    painted++;
  }
  assert(painted == 1);
  int close = find("breeze-hide-practice");
  for (int y = c.y; y < c.y + c.h; y++) {
    for (int x = c.x; x < c.x + c.w; x++) {
      int hit = ui_pointer_hit(zx_ui.bundle, x, y);
      if (!ui_node_contains(zx_ui.bundle, close, hit)) {
        fprintf(stderr, "close [%d,%d %dx%d], parent [%d,%d %dx%d], miss %d,%d hit %d (close %d)\n", c.x,c.y,c.w,c.h,p.x,p.y,p.w,p.h,x,y,hit,close);
        assert(0);
      }
    }
  }
}
static void text(int index, char *out, size_t capacity) {
  Node *n = &zx_ui.bundle->node[index];
  if (n->text) strncat(out, n->text, capacity - strlen(out) - 1);
  for (int i = 0; i < n->nkids; i++) text(n->kids[i], out, capacity);
}
int __wrap_zx_ui_run(ZxRuntime *runtime) {
  zx_ui_open(runtime);
  zx_ui_resize(390, 780);
  frames();
  if (find("breeze-guide-close") >= 0) tap("breeze-guide-close");
  floating();
  geometry();
  tap("diary-entry-text");
  const char *draft = "Diary draft survives floating Practice close";
  zx_ui_text_selection(zx_utf8(runtime, draft), strlen(draft), strlen(draft));
  geometry();
  tap("breeze-hide-practice");
  tap("practice-mini-exit-cancel");
  char before[1024] = "", after[1024] = "";
  node("practice-picture");
  text(find("practice-picture"), before, sizeof before);
  frames();
  text(find("practice-picture"), after, sizeof after);
  assert(strcmp(before, after)); // Cancel leaves the real runner clock advancing.
  // Resizing and dragging retain the full close touch target.
  zx_ui_resize(390, 550);
  geometry();
  Node h = *node("breeze-drag-practice");
  int x = h.x + 20, y = h.y + 65;
  zx_ui_pointer_down(x, y, "touch");
  zx_ui_pointer_move(x - 45, y - 60);
  zx_ui_pointer_up(x - 45, y - 60, 0);
  frames();
  node("fixture-running");
  geometry();
  tap("breeze-expand-practice");
  frames();
  assert(find("fixture-mini") < 0 && find("fixture-running") >= 0);
  // Ordinary runner controls still receive input after expand.
  tap("practice-meditation-pause");
  tap("fixture-diary");
  frames();
  geometry();
  tap("breeze-hide-practice");
  node("practice-mini-exit-dialog");
  node("fixture-running");
  tap("practice-mini-exit-cancel");
  frames();
  node("fixture-running");
  assert(find("practice-mini-exit-dialog") < 0);
  tap("breeze-hide-practice");
  Node confirm = *node("practice-mini-exit-confirm");
  tap("practice-mini-exit-confirm");
  frames();
  assert(find("fixture-running") < 0 && find("fixture-mini") < 0);
  assert(find("breeze-mini-player") < 0);
  node("fixture-in-diary");
  tap("diary-entry-text");
  assert(!strcmp(zx_ui.editor.value, draft));
  // A second touch at the removed confirmation must not restart/save again.
  touch(confirm.x + confirm.w / 2, confirm.y + confirm.h / 2);
  frames();
  assert(find("fixture-running") < 0 && find("fixture-mini") < 0);
  node("fixture-in-diary");
  tap("diary-entry-text");
  assert(!strcmp(zx_ui.editor.value, draft));
  // Fresh running session: tap the edge of the close touch area.
  floating();
  geometry();
  Node c = *node("breeze-hide-practice");
  touch(c.x + 2, c.y + c.h / 2);
  node("practice-mini-exit-dialog");
  tap("practice-mini-exit-confirm");
  frames();
  assert(find("fixture-running") < 0 && find("fixture-mini") < 0);
  zx_ui_close();
  puts("PASS Breeze Practice close: complete border, full touch target, Cancel/clock, confirm, drag, resize, expand, pause, repeat, Diary draft");
  return 0;
}
