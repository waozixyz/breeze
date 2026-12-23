#ifndef BREEZE_OLD_KEYS_H
#define BREEZE_OLD_KEYS_H

/* The versions up to 2.1.62 kept the account's private key in their database, and an
   update leaves it there when the account was not syncing. Clearing must not cost the
   only copy of it. */

/* What a cleared folder keeps: the accounts of the old database, without its records.
 */
#define BREEZE_KEPT_KEYS "account-key.db"

/* The public ids with a private key in the old databases, one per line, and "?" for a
   database that cannot be read. The caller frees it. */
char *breeze_old_keys(const char *data);
/* Writes BREEZE_KEPT_KEYS for the databases of FOLDER. Returns 0 when that fails. */
int breeze_keep_old_keys(const char *folder);

#endif
