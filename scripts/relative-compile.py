#!/usr/bin/env python3
"""Keep ThinLTO source identifiers independent of the checkout's location."""

import os
import sys


def same_file(first, second):
    try:
        return os.path.samefile(first, second)
    except OSError:
        return False


def main():
    command = sys.argv[1:]
    if not command:
        raise SystemExit("relative-compile: missing compiler command")

    # The compiler resolves the relative input against its working directory.
    # Sandboxed callers can mount the same build directory at two paths, so
    # the working directory's physical path can disagree with the path view
    # the caller passes inputs and outputs in. When the output lives in the
    # working directory, anchor the relative input at the output's directory,
    # which is in the caller's view, keeping the rewritten name stable.
    working_directory = os.getcwd()
    output_directory = working_directory
    for index, argument in enumerate(command[:-1]):
        if argument == "-o" and os.path.isabs(command[index + 1]):
            directory = os.path.dirname(command[index + 1])
            if same_file(directory, working_directory):
                output_directory = directory

    # Clang's file-prefix maps normalize debug information and __FILE__, but
    # its LLVM source_filename still uses the compiler input verbatim. ThinLTO
    # hashes that name into promoted symbols and ultimately the ELF build ID.
    # CMake runs each compile from its build directory, whose relative layout
    # to the source is stable across release and F-Droid checkout locations.
    for index, argument in enumerate(command[:-1]):
        if argument == "-c" and os.path.isabs(command[index + 1]):
            source = command[index + 1]
            relative = os.path.relpath(source, output_directory)
            if output_directory != working_directory and not same_file(relative, source):
                relative = os.path.relpath(source, working_directory)
            command[index + 1] = relative

    os.execvp(command[0], command)


if __name__ == "__main__":
    main()
