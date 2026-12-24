#ifndef BREEZE_DISPLAY_H
#define BREEZE_DISPLAY_H

/* "fullscreen?", "fullscreen-on" or "fullscreen-off" answers "1", "0" or
   "" when this X11 host cannot manage the state. */
const char *breeze_display_fullscreen(const char *request);

#endif
