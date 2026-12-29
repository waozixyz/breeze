/* A restart keeps the arguments, and the descriptors that they name. */
#include "restart.h"

#include <assert.h>
#include <fcntl.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

int main(int argc, char **argv) {
  if (argc == 1) {
    int given = open(argv[0], O_RDONLY), other = open(argv[0], O_RDONLY);
    char name[64], closed[16];
    snprintf(name, sizeof name, "/proc/self/fd/%d", given);
    snprintf(closed, sizeof closed, "%d", other);
    assert(given > 2 && other > 2);
    execl(argv[0], argv[0], name, "two words", closed, NULL);
  }
  assert(argc == 4 && !strcmp(argv[2], "two words"));
  if (!getenv("BREEZE_RESTARTED")) {
    setenv("BREEZE_RESTARTED", "1", 1);
    breeze_restart();
    return 1;
  }
  assert(fcntl(atoi(argv[3]), F_GETFD) < 0);
  char start[4] = "";
  int image = open(argv[1], O_RDONLY);
  assert(image >= 0 && read(image, start, 4) == 4 && !memcmp(start, "\177ELF", 4));
  puts("restart: ok");
  return 0;
}
