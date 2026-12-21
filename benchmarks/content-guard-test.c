/* Exercise the actual benchmark guard with controlled textarea nodes and an
 * empty uncontrolled-field cache. No UI execution or performance measurement. */
#include "diary-practice.c"
#include <sys/wait.h>
#include <signal.h>
#include <unistd.h>

ZxUiState zx_ui;
static Bundle fixture_bundle;
static const char *fixture_pending;

const char *zx_ui_node_string(const Node *n, int key) {
  for (int i = 0; i < n->nsem; i++)
    if (n->sem[i].key == key) return n->sem[i].str;
  return "";
}
int select_tag(const Node *n, const char *tag) {
  return n->tag == UI_TAG_textarea && !strcmp(tag, "textarea");
}
const char *zx_ui_pending_text(void) { return fixture_pending; }
const char *zx_ui_focused_input(void) { return input_id; }

static void rejects(int change) {
  pid_t child = fork();
  assert(child >= 0);
  if (!child) {
    if (change == 0) fixture_bundle.node[1].sem[1].str = "changed inactive text";
    if (change == 1) fixture_bundle.nnode = 1;
    if (change == 2) fixture_bundle.node[1].sem[0].str = "diary-entry-text-new";
    preserve_content(0, NULL);
    _exit(0);
  }
  int status;
  assert(waitpid(child, &status, 0) == child);
  assert(WIFSIGNALED(status) && WTERMSIG(status) == SIGABRT);
}

int main(void) {
  zx_ui.bundle = &fixture_bundle;
  fixture_bundle.nnode = 2;
  for (int i = 0; i < 2; i++) {
    fixture_bundle.node[i].tag = UI_TAG_textarea;
    fixture_bundle.node[i].nsem = 2;
    fixture_bundle.node[i].sem[0] = (SemAttr){.key=SEM_ID, .type=SEM_STRING,
        .str=i ? "diary-entry-text-1" : "diary-entry-text"};
    fixture_bundle.node[i].sem[1] = (SemAttr){.key=SEM_VALUE, .type=SEM_STRING,
        .str=i ? "second paragraph" : "first paragraph"};
  }
  strcpy(input_id, "diary-entry-text");
  assert(zx_ui.fields.count == 0);
  preserve_content(1, NULL);
  uint64_t original = document_hash();
  assert(content_count == 2);
  preserve_content(0, NULL);
  fixture_pending = "first paragraph+";
  preserve_content(0, fixture_pending);
  assert(document_hash() != original);
  fixture_pending = NULL;
  assert(document_hash() == original);
  for (int i = 0; i < 3; i++) rejects(i);
  for (size_t i = 0; i < content_count; i++) {
    free(content[i].id);
    free(content[i].text);
  }
  free(content);
  puts("PASS actual controlled-field content guard and corruption rejection");
}
