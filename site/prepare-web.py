"""Publish the Ziran browser build without changing the other distributions."""

import argparse
import base64
import gzip
import hashlib
import json
import re
import shutil
from pathlib import Path


SOURCE = Path(__file__).resolve().parent
PART_SIZE = 20 * 1024 * 1024  # Cloudflare Pages limits individual files to 25 MiB.


def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def pack(path, output):
    data = gzip.compress(path.read_bytes(), compresslevel=6, mtime=0)
    names = []
    for offset in range(0, len(data), PART_SIZE):
        part = f'{path.name}.gz.{len(names):03d}'
        (output / part).write_bytes(data[offset:offset + PART_SIZE])
        names.append(part)
    return names


def write_loader(compiled, runtime, parts):
    # Adapt only the generated image request and keep all other runtime and
    # worker URLs intact. The loader checks the reassembled image against the
    # digest of the compiled image before it runs.
    script = (compiled / 'index.js').read_text()
    image = hashlib.sha256((compiled / 'index-web.zx').read_bytes()).digest()
    options = {'integrity': 'sha256-' + base64.b64encode(image).decode()}
    request = ('fetch(new URL("./index-web.zx",import.meta.url),'
               f'{{integrity:"{options["integrity"]}"}})')
    if script.count(request) != 1:
        raise ValueError('Expected exactly one Ziran web image request')
    loader = 'import { fetchBundle } from "./bundle.js";\n'
    script = script.replace(request, f'fetchBundle({json.dumps(parts)},{json.dumps(options)})')
    (runtime / 'index.js').write_text(loader + script)
    shutil.copyfile(SOURCE / 'bundle.js', runtime / 'bundle.js')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('published', type=Path, nargs='?', help='verified production Pages snapshot')
    parser.add_argument('compiled', type=Path, help='Ziran browser output with basename index')
    parser.add_argument('output', type=Path, help='new staging directory outside the checkout')
    args = parser.parse_args()
    published = args.published.resolve() if args.published else None
    compiled, output = args.compiled.resolve(), args.output.resolve()
    if any(output.is_relative_to(p) for p in (SOURCE.parent, published, compiled) if p):
        parser.error('Choose a separate output directory outside the checkout.')
    # The web host for ziran/assets reads these URLs on demand. Preloading
    # them into Emscripten's private filesystem would also charge every
    # breathing session for both models without making either URL available.
    files = [compiled / name for name in ('index.js', 'index.wasm', 'index-native-module.mjs',
             'index-native-derive-worker.js', 'index-web.zx', 'assets/figure/woman.vrm',
             'assets/figure/man.vrm')]
    if (compiled / 'index-native-module.data').exists():
        parser.error('Build Breeze in a fresh directory without ZIRAN_WEB_ASSETS.')
    sums = ''.join(f'{digest(p)}  {p.relative_to(compiled).as_posix()}\n' for p in files)
    version = hashlib.sha256(sums.encode() + (SOURCE / 'bundle.js').read_bytes()).hexdigest()[:16]
    if published:
        shutil.copytree(published, output)
    else:
        from PIL import Image
        (output / 'build/web').mkdir(parents=True)
        (output / 'site-icons').mkdir()
        with Image.open(SOURCE.parent / 'assets/icon.png') as icon:
            for size in (32, 192, 512):
                name = 'favicon' if size == 32 else 'icon'
                icon.resize((size, size), Image.Resampling.LANCZOS).save(
                    output / f'site-icons/{name}-{size}x{size}.png')
        manifest = (SOURCE / 'static/manifest.json').read_text().replace('${asset_version}', version)
        (output / 'build/web/webmanifest.json').write_text(manifest)
    worker = (SOURCE / 'static/_worker.js').read_text().replace('${app_host}', 'innerbreeze.org')
    (output / '_worker.js').write_text(worker)
    web = output / 'build/web'
    # Keep the explicit, origin-bound export route for users with old sessions.
    if published and not (web / 'legacy-export.html').exists():
        (web / 'index.html').rename(web / 'legacy-export.html')
    for path in web.iterdir():
        if path.is_dir() and re.fullmatch(r'app-[a-f0-9]{16}', path.name):
            shutil.rmtree(path)
    runtime = web / f'app-{version}'
    runtime.mkdir()
    parts = pack(compiled / 'index-web.zx', runtime)
    write_loader(compiled, runtime, parts)
    for path in files:
        if path.name not in ('index.js', 'index-web.zx'):
            target = runtime / path.relative_to(compiled)
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(path, target)
    # Early Hints run before the base tag. Preload the modules by absolute URL,
    # and consume the large binary responses directly in the loader.
    preloads = [f'<link rel="modulepreload" href="/build/web/{runtime.name}/{name}">'
                for name in ('index.js', 'bundle.js', 'index-native-module.mjs')]
    shell = (SOURCE / 'web.html').read_text()
    shell = shell.replace('${runtime}', runtime.name).replace('${preloads}', '\n    '.join(preloads))
    (web / 'index.html').write_text(shell)
    manifest = web / 'webmanifest.json'
    settings = json.loads(manifest.read_text())
    settings.update(start_url='/build/web/#/start', scope='/build/web/')
    manifest.write_text(json.dumps(settings, indent=2) + '\n')
    (web / 'source-build.txt').write_text(version + '\n')
    (web / 'source-build.sha256').write_text(''.join(
        f'{digest(p)}  {p.relative_to(runtime).as_posix()}\n'
        for p in sorted(runtime.rglob('*')) if p.is_file()
    ))
    print(f'Prepared {output} with browser runtime {runtime.name}')


if __name__ == '__main__':
    main()
