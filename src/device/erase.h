#ifndef BREEZE_ERASE_H
#define BREEZE_ERASE_H
#include <stddef.h>

/* Clearing the data of Breeze on this device. Open databases and the app's memory
   would bring some of it back, so a request only leaves a note, and the next start
   erases the folders before anything opens them. */

/* The data folder of all apps, or the private one of Android. Returns 0 without one. */
int breeze_data_folder(char *path, size_t size);
/* Leaves the note; KEEP_KEYS spares the account keys of versions up to 2.1.62.
   Returns 0 when it cannot be written. */
int breeze_erase_request(int keep_keys);
/* Takes the note back. */
void breeze_erase_cancel(void);
/* Erases when there is a note: 0 without one, 1 when all is gone, -1 when some of it
   could not be erased. */
int breeze_erase_requested(void);

#endif
