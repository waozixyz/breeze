#ifndef BREEZE_DEVICE_H
#define BREEZE_DEVICE_H
#include "erase.h"
#include "old_keys.h"
#include "services.h"
#include <limits.h>
#include <stdlib.h>
#include <string.h>

typedef struct {
  /* What the clearing at this start said, until the app has asked for it. */
  int erased;
  void *platform;
} BreezeDevice;

/* Answers "cleared" with "done", "partial" or "". */
static inline const char *breeze_cleared(BreezeDevice *device) {
  int erased = device->erased;
  device->erased = 0;
  return erased > 0 ? "done" : erased < 0 ? "partial" : "";
}

static inline int breeze_is(ZxRuntime *runtime, ZxValue request, const char *name) {
  size_t size = 0;
  char *text = zx_to_utf8_bytes(runtime, request, &size);
  int same = text && size == strlen(name) && memcmp(text, name, size) == 0;
  free(text);
  return same;
}

/* Answers "old-keys": the accounts whose key only the old version may have. */
static inline ZxValue breeze_old_key_list(ZxRuntime *runtime) {
  char data[PATH_MAX];
  char *list = breeze_data_folder(data, sizeof data) ? breeze_old_keys(data) : NULL;
  ZxValue result = zx_utf8(runtime, list ? list : "?");
  free(list);
  return result;
}

#endif
