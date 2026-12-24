#!/usr/bin/env python3
"""Stop a release whose SDK cannot build Breeze's locked packages.

Every zx_* function a locked package calls must exist in the SDK, in its
compiler, runtime and own modules, or be defined by a locked package itself.
A package from another SDK era otherwise fails deep inside a platform build,
for example locked host calling zx_byte_string on a runtime without it.
"""
from pathlib import Path
import re
import sys

CALL = re.compile(r'\b(zx_[A-Za-z0-9_]+)\s*\(')
# Runtime constants and types, such as value tags.
CONSTANT = re.compile(r'\b(ZX_[A-Z0-9_]+)\b')
CONSTANT_DEFINED = re.compile(r'^\s*#\s*define\s+(ZX_[A-Z0-9_]+)'
                              r'|[{,]\s*(ZX_[A-Z0-9_]+)\s*(?==|,|})'
                              r'|\bextern\b[^;]*?\b(ZX_[A-Z0-9_]+)\s*\(', re.M)
# Build switches tested with #if/#ifdef need no definition.
CONDITIONAL = re.compile(r'^\s*#\s*(?:if|ifdef|ifndef|elif)\b[^\n]*', re.M)
NAME = re.compile(r'\bzx_[A-Za-z0-9_]+\b')
# What a package provides itself: a definition at the start of a line, a
# macro, an EM_JS body, or a static function pointer it calls.
DEFINED = re.compile(r'^(?:[A-Za-z_][\w \t\*]*?[\s\*])?(zx_[A-Za-z0-9_]+)\s*\([^;]*$'
                     r'|^\s*#\s*define\s+(zx_[A-Za-z0-9_]+)'
                     r'|\bEM_(?:ASYNC_)?JS\([^,]+,\s*(zx_[A-Za-z0-9_]+)'
                     r'|^static\s+[A-Za-z_]\w*\s+\*?(zx_[A-Za-z0-9_]+)\s*;', re.M)
# A declaration: a type before the name, not a call after return or an operator.
DECLARED = re.compile(r'(?<![\w])(?!return\b|else\b|case\b|sizeof\b)[A-Za-z_]\w*[\s\*]+'
                      r'(zx_[A-Za-z0-9_]+)\s*\(')
PROTOTYPE = re.compile(DECLARED.pattern + r'[^;{]*\)\s*;')
TYPEDEF = re.compile(r'\btypedef\b[^;]*?\b(zx_[A-Za-z0-9_]+)\s*;')
SOURCES = ('*.c', '*.h')
# Browser builds link functions from a package's own JavaScript libraries.
SCRIPTS = ('*.js', '*.mjs')


def files(root, patterns=SOURCES):
    for pattern in patterns:
        for path in root.rglob(pattern):
            parts = path.relative_to(root).parts
            # Generated hosts in a module's build/ can reference a different SDK.
            if parts[0] != 'build' and '.git' not in parts and path.is_file():
                yield path


def strip(text):
    """Drop comments and string literals so prose never counts as a call."""
    text = re.sub(r'/\*.*?\*/', ' ', text, flags=re.S)
    text = re.sub(r'//[^\n]*', ' ', text)
    return re.sub(r'"(?:\\.|[^"\\\n])*"', '""', text)


def main():
    # The SDK, then the folder of every locked package.
    sdk, packages = Path(sys.argv[1]), [Path(p) for p in sys.argv[2:]]
    # The SDK provides what its headers declare or define; a name merely used
    # somewhere in the SDK is not something a package can call.
    available = set()
    types = set()
    for part in ('src', 'zx-runtime/src'):
        for path in files(sdk / part):
            text = strip(path.read_text(errors='replace'))
            types.update(TYPEDEF.findall(text))
            # Headers declare; sources define functions the runtime links in.
            if path.suffix == '.h':
                available.update(match.group(1) for match in DECLARED.finditer(text))
                available.update(CONSTANT.findall(text))
            available.update(next(g for g in match.groups() if g)
                             for match in DEFINED.finditer(text))
    calls = {}
    for package in sorted(packages):
        # Release builds compile a package's sources, not its tests.
        for path in (p for p in files(package) if 'tests' not in p.relative_to(package).parts):
            text = strip(path.read_text(errors='replace'))
            types.update(TYPEDEF.findall(text))
            for match in DEFINED.finditer(text):
                available.add(next(group for group in match.groups() if group))
            # A package's own prototype, such as a weak hook, is its declaration.
            available.update(match.group(1) for match in PROTOTYPE.finditer(text))
            available.update(next(g for g in match.groups() if g)
                             for match in CONSTANT_DEFINED.finditer(text))
            used = CONDITIONAL.sub(' ', text)
            for name in set(CALL.findall(used)) | set(CONSTANT.findall(used)):
                calls.setdefault(name, []).append(path.relative_to(package.parent))
        for path in files(package, SCRIPTS):
            available.update(NAME.findall(path.read_text(errors='replace')))
    missing = {name: where for name, where in calls.items()
               if name not in available and name not in types}
    if missing:
        print('SDK ' + sdk.name + ' does not fit the locked packages. These runtime names '
              'are used but missing from the SDK:', file=sys.stderr)
        for name in sorted(missing):
            where = ', '.join(str(p) for p in sorted(missing[name])[:3])
            print(f'  {name}  ({where})', file=sys.stderr)
        sys.exit(1)
    print(f'SDK fits the locked packages: {len(calls)} runtime names checked')


if __name__ == '__main__':
    main()
