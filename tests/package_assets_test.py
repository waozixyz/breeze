"""Check ZX resource inventories and the small native bootstrap table."""
from pathlib import Path
import io
import zipfile
import re
import struct
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from animation_inventory import inventory
from practice_content import NAMES, bundle_assets
from practice_media import MEDIA, media_path, packaged_path
from tai_chi_preview import preview_course

def assets(data):
    return bundle_assets(data)

def embedded_assets(data):
    # Inspect the complete locally built artifact. Downloaded practice packs
    # below retain their separate resource-parser size limit.
    return bundle_assets(data, maximum=len(data))

root = embedded_assets((ROOT / 'build/inbe.zx').read_bytes())
for name in ('apps', 'diary', 'lists', 'habits', 'practices', 'leaderboard'):
    path = 'assets/apps/icons/' + name + '.png'
    assert root[path] == (ROOT / path).read_bytes(), f'missing or stale launcher icon: {name}'
path = 'assets/app/back-home.webp'
assert root[path] == (ROOT / path).read_bytes(), 'missing or stale graphical Back control'
for name in ('radio', 'library'):
    shape = (ROOT / 'assets' / name / 'sidebar.shape').read_bytes()
    assert root['assets/apps/icons/' + name + '.shape'] == shape
    assert shape.startswith(b'S') and len(shape) < 4096
# Photos comes from the node; the root package carries neither its baseline nor its icon.
assert not any(name.startswith('assets/apps/bundled/photos') or name == 'assets/apps/icons/photos.shape'
               for name in root), 'the root package still bundles Photos'
assert set(name for name in root if name.startswith('cells/')) == {
    'cells/lumi.zx', 'cells/habits.zx', 'cells/practices.zx',
    'cells/lists.zx', 'cells/diary.zx', 'cells/leaderboard.zx'}
# This built-in app includes offline course voices. Individual download packs
# below still use the resource parser's separate, smaller size limit.
practices = embedded_assets(root['cells/practices.zx'])
assert not any(name.startswith('assets/practices/ui/') for name in practices), 'unused practice tab art'
assert root['cells/practices.zx'] == (ROOT / 'build/apps/practices.zx').read_bytes(), 'stale embedded Practices'
preview_prefix = 'assets/practices/taichi-preview/'
preview_outline = preview_prefix + 'flat-edge.png'
assert practices[preview_outline] == media_path('assets/practices/taichi/flat-edge.png').read_bytes()
preview, free_spoken = preview_course(media_path('assets/practices/taichi/course.tch').read_bytes())
with zipfile.ZipFile(io.BytesIO(practices[preview_prefix + 'course.zip'])) as archive:
    assert archive.namelist() == ['course.tch']
    assert archive.read('course.tch') == preview, 'packaged preview has stale or paid motion'
codes = [line.split('|', 1)[0] for line in (ROOT / 'locales/index.txt').read_text().splitlines() if '|' in line]
expected_preview_clips = {preview_prefix + voice + '/' + code + '/' + key + '.ogg'
                          for voice in ('voice', 'voice-male') for code in codes for key in free_spoken}
actual_preview_clips = {name for name in practices if name.startswith(preview_prefix) and name.endswith('.ogg')}
assert actual_preview_clips == expected_preview_clips, 'missing free speech or paid-only speech in shipped preview'
for name in sorted(expected_preview_clips):
    relative = name.removeprefix(preview_prefix)
    assert practices[name] == media_path('assets/practices/taichi/' + relative).read_bytes(), name
import json
catalog = json.loads(practices['assets/practices/catalog.json'])
content = {}
for pack in catalog['packs']:
    suffix = ('.' + pack['language'] if pack['language'] else '') + ('.' + pack['voice'] if pack.get('voice') else '')
    data = (ROOT / 'build/practice-content' / (pack['practice'] + suffix + '.zx')).read_bytes()
    from hashlib import sha256
    assert len(data) == pack['size'] and sha256(data).hexdigest() == pack['sha256']
    content.update(assets(data))
# Lumi's guide narration is downloaded per language, never shipped in Lumi.
codes = [line.split('|', 1)[0] for line in (ROOT / 'locales/index.txt').read_text().splitlines() if '|' in line]
assert sorted(pack['language'] for pack in catalog['guide']) == sorted(codes)
for pack in catalog['guide']:
    data = (ROOT / 'build/practice-content' / ('guide.' + pack['language'] + '.zx')).read_bytes()
    assert len(data) == pack['size'] and sha256(data).hexdigest() == pack['sha256']
    spoken = assets(data)
    folder = 'assets/practices/guide/voice/' + pack['language'] + '/'
    assert all(name.startswith(folder) for name in spoken), sorted(spoken)[:3]
    content.update(spoken)
lumi = assets(root['cells/lumi.zx'])
assert not any(name.endswith('.ogg') for name in lumi), [name for name in lumi if name.endswith('.ogg')][:3]
combined = root | practices | content
source = '\n'.join(path.read_text(errors='replace') for path in (ROOT / 'src').rglob('*')
                   if path.suffix in {'.zi', '.ts', '.tsx'})
paths = set(re.findall(r'"((?:assets/)?(?:practices|pet)/[^"\n]+\.(?:png|jpg|jpeg|webp))"', source))
assert paths
# The short Workout banner names select a painted scene without a flattened
# image. Check the exact layer resources used by that scene instead.
scene_source = (ROOT / 'src/screens/practice_banner_scene.zi').read_text()
scenes = {name: (landscape, character) for name, landscape, character in re.findall(
    r'if asset == "([^"]+)" \{\s*return \.\{landscape = "([^"]+)",\s*character = "([^"]+)"',
    scene_source)}
for path in paths:
    path = path if path.startswith('assets/') else 'assets/' + path
    required = (path,) if path in combined else scenes.get(path, (path,))
    for resource in required:
        assert resource in combined, f'image is absent from package: {resource}'
        original = resource.replace(preview_prefix, 'assets/practices/taichi/', 1)
        assert combined[resource] == media_path(original).read_bytes(), resource
for path in ('icons/ui.webp', 'icons/pfp.webp'):
    assert root[path] == (ROOT / 'build/packages/kryon' / path).read_bytes()
for file in (ROOT / 'locales').glob('*.txt'):
    assert root['locales/' + file.name] == file.read_bytes()
for file in (ROOT / 'assets/fonts/subset').glob('*-App-Regular.*'):
    path = file.relative_to(ROOT).as_posix()
    assert root[path] == file.read_bytes(), f'stale font in root package: {path}'
assert any(name.startswith('assets/sounds/') for name in practices)
assert not any(name.startswith('assets/practices/') for name in root)
for name in root:
    assert not any(part in name for part in (
        'test-background', 'source-icon', 'readme-', 'badge-', '-prompt.')), \
        f'development artwork shipped: {name}'
assert not any(name.endswith('/banner.png') for name in practices)
# Banners and the lesson gallery show practices before their packs download.
banner = re.compile(r'assets/practices/[a-z_]+/banner-(?:light|dark|(?:short-)?(?:landscape|character)(?:-dark)?)\.webp')
gallery_prefix = 'assets/practices/shared/tai-chi-gallery/thumbnails/'
gallery_source = (MEDIA / 'app/src/native/course_view.zi').read_text()
gallery = set(re.findall(r'"(' + re.escape(gallery_prefix) + r'[^"/]+\.webp)"', gallery_source))
assert gallery
assert {name for name in practices if name.startswith(gallery_prefix)} == gallery
for name in gallery:
    assert practices[name] == media_path(name).read_bytes(), name
assert not any(name.endswith(('.png', '.webp')) and name != preview_outline and name not in gallery and not banner.fullmatch(name)
               for name in practices), \
    [name for name in practices if name.endswith(('.png', '.webp')) and name != preview_outline and name not in gallery and not banner.fullmatch(name)]
for name in NAMES:
    for theme in ('light', 'dark'):
        path = f'assets/practices/{name}/banner-{theme}.webp'
        assert practices[path] == media_path(path).read_bytes(), path
for name, prefix in [(name, 'banner') for name in NAMES] + [('workout', 'banner-short')]:
    pair = [f'assets/practices/{name}/{prefix}-{layer}.webp' for layer in ('landscape', 'character')]
    if any(media_path(path).is_file() for path in pair):
        for path in pair:
            assert practices[path] == media_path(path).read_bytes(), path
for character in ('woman', 'man'):
    path = f'assets/practices/shared/figure/{character}.vrm'
    assert practices[path] == media_path(path).read_bytes(), f'missing or stale shared figure: {path}'
# The small practices ship installed with Practices, each its pack's exact
# bytes; Sun Salutation and Tai Chi download.
for name in ('whm', 'meditation', 'patterns', 'astral_projection', 'workout'):
    pack = next(pack for pack in catalog['packs'] if pack['practice'] == name and not pack['language'])
    shipped = practices['assets/practices/default/' + name + '.zx']
    assert len(shipped) == pack['size'] and sha256(shipped).hexdigest() == pack['sha256'], name
default_assets = {'assets/practices/default/' + name + '.zx'
                  for name in ('whm', 'meditation', 'patterns', 'astral_projection', 'workout')}
sun_voices = [pack for pack in catalog['packs']
              if pack['practice'] == 'sunsalutation' and pack['language']]
assert any(pack['language'] == 'en' and not pack.get('voice') for pack in sun_voices)
assert any(pack['language'] == 'en' and pack.get('voice') == 'male' for pack in sun_voices)
default_voices = [pack for pack in catalog['packs']
                  if pack['practice'] in ('sunsalutation', 'astral_projection', 'workout')
                  and pack['language']]
for practice in ('astral_projection', 'workout'):
    assert any(pack['practice'] == practice and pack['language'] == 'en'
               and not pack.get('voice') for pack in default_voices), practice
for pack in default_voices:
    assert not pack.get('product'), pack
    filename = pack['practice'] + '.' + pack['language']
    if pack.get('voice'):
        filename += '.' + pack['voice']
    path = 'assets/practices/default/' + filename + '.zx'
    audio = practices[path]
    assert len(audio) == pack['size'] and sha256(audio).hexdigest() == pack['sha256'], filename
    default_assets.add(path)
assert {name for name in practices if name.startswith('assets/practices/default/')} == default_assets
assert not any(name.startswith('assets/practices/shipped/') for name in practices)
paths, sources, unique_animation = inventory()
packaged_animation = {name for name in content if '/characters/' in name}
assert packaged_animation == {packaged_path(path) for path in unique_animation}
for index, original in enumerate(paths):
    stored = packaged_path(paths[sources[index]])
    assert content[stored] == original.read_bytes(), f'animation frame changed: {original}'
assert not any('/characters/' in name or
               (name.endswith('/course.zip') and name != preview_prefix + 'course.zip') for name in practices)
with (ROOT / 'build/obj/inbe_embedded_assets.c').open('rb') as native_source:
    native_source.seek(-4096, 2)
    native = native_source.read().decode('ascii')
entries = set(re.findall(r'\{(?:\(uint8_t \*\))?"([^"\n]+)"', native))
bootstrap = {'assets/app/icon.webp', 'apps/publishers.json', 'inbe.zx', 'apps.zx',
             'tests/fixtures/package-image.avif'}
bootstrap.update('assets/' + name + '/sidebar.shape'
                 for name in ('diary', 'habits', 'leaderboard', 'lists', 'lumi', 'practices'))
assert entries == bootstrap, entries
print(f'Package assets: {len(root)} root resources, {len(practices)} Practice resources; exact image/font/locale ownership passed')
