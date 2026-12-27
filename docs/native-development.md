# Native development install

Build the full shell, including the locally linked Routines app, from Breeze:

```sh
sh android/current-tree.sh
../../ziran/ziran/ziran build app.tsx --target native -o build/breeze
python3 ../practice/figure/pack-models.py assets/figure build/assets/figure
install -m755 release/native-launcher.sh build/launch
```

Install `breeze`, `launch`, `assets/` and required shared libraries in a dedicated
application directory. Put libraries in its `lib/` directory. Verify `ldd` on
the destination with that library directory before launching. The launcher
resolves its own directory through symlinks and uses assets beside the executable.
It does not change HOME, account storage or existing app installations.

The development installation on Luna (`ssh luna-laptop`, user `luna`) uses
`/home/luna/.local/lib/inner-breeze/`, with the stable launcher symlink
`/home/luna/.local/bin/inner-breeze`. Omega's launcher is
`/home/wao/.local/bin/inner-breeze`, pointing to this checkout's `build/launch`.
These are full native Breeze installations, including Routines in Apps.
Installing a build does not publish a release.
