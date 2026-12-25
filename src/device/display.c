/* Breeze's own desktop fullscreen toggle through the EWMH window manager. */
#include "display.h"

#include <X11/Xlib.h>
#include <X11/Xatom.h>
#include <string.h>
#include <unistd.h>

static long window_number(Display *display, Window window, Atom property, long absent) {
  unsigned char *data = NULL;
  Atom type = None;
  int format = 0;
  unsigned long count = 0;
  unsigned long left = 0;
  long value = absent;
  if (XGetWindowProperty(display, window, property, 0, 1, False, XA_CARDINAL, &type,
                         &format, &count, &left, &data) == Success &&
      data && type == XA_CARDINAL && format == 32 && count) {
    value = ((long *)data)[0];
  }
  if (data) {
    XFree(data);
  }
  return value;
}

static int owns_window(Display *display, Window window, Atom owner, long process) {
  return window_number(display, window, owner, 0) == process;
}

/* Reparenting hides top-level windows from the root's children; EWMH keeps
   the managed order in this list. */
static Window *managed_windows(Display *display, Window root, Atom clients,
                               unsigned long *count) {
  unsigned char *data = NULL;
  Atom type = None;
  int format = 0;
  unsigned long left = 0;
  Window *windows = NULL;
  *count = 0;
  if (XGetWindowProperty(display, root, clients, 0, 256, False, XA_WINDOW, &type,
                         &format, count, &left, &data) == Success &&
      data && type == XA_WINDOW && format == 32) {
    windows = (Window *)data;
  } else if (data) {
    XFree(data);
  }
  return windows;
}

static int has_atom(Display *display, Window window, Atom property, Atom value) {
  unsigned char *data = NULL;
  Atom type = None;
  int format = 0;
  unsigned long count = 0;
  unsigned long left = 0;
  int on = 0;
  if (XGetWindowProperty(display, window, property, 0, 64, False, XA_ATOM, &type, &format,
                         &count, &left, &data) == Success &&
      data && format == 32) {
    unsigned long *values = (unsigned long *)data;
    for (unsigned long at = 0; at < count; at++) {
      on |= (Atom)values[at] == value;
    }
  }
  if (data) {
    XFree(data);
  }
  return on;
}

static void set_fullscreen(Display *display, Window root, Window window, Atom state,
                           Atom fullscreen, int enabled) {
  XClientMessageEvent message;
  memset(&message, 0, sizeof message);
  message.type = ClientMessage;
  message.window = window;
  message.message_type = state;
  message.format = 32;
  message.data.l[0] = enabled ? 1 : 0;
  message.data.l[1] = (long)fullscreen;
  message.data.l[3] = 1;
  XSendEvent(display, root, False, SubstructureRedirectMask | SubstructureNotifyMask,
             (XEvent *)&message);
}

const char *breeze_display_fullscreen(const char *request) {
  Display *display = XOpenDisplay(NULL);
  if (!display) {
    return "";
  }
  Window root = DefaultRootWindow(display);
  Atom owner = XInternAtom(display, "_NET_WM_PID", False);
  Atom type = XInternAtom(display, "_NET_WM_WINDOW_TYPE", False);
  Atom utility = XInternAtom(display, "_NET_WM_WINDOW_TYPE_UTILITY", False);
  Atom clients = XInternAtom(display, "_NET_CLIENT_LIST", False);
  Atom state = XInternAtom(display, "_NET_WM_STATE", False);
  Atom fullscreen = XInternAtom(display, "_NET_WM_STATE_FULLSCREEN", False);
  unsigned long count;
  long process = getpid();
  int answer = -1;
  Window *windows = managed_windows(display, root, clients, &count);
  if (windows) {
    for (unsigned long at = 0; at < count; at++) {
      if (!owns_window(display, windows[at], owner, process) ||
          has_atom(display, windows[at], type, utility)) {
        continue;
      }
      int enabled = has_atom(display, windows[at], state, fullscreen);
      if (strcmp(request, "fullscreen?") == 0) {
        answer = enabled;
        continue;
      }
      enabled = strcmp(request, "fullscreen-on") == 0;
      set_fullscreen(display, root, windows[at], state, fullscreen, enabled);
      answer = enabled;
    }
    XFree(windows);
  }
  XCloseDisplay(display);
  return answer < 0 ? "" : answer ? "1" : "0";
}
