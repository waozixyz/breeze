"""Run after tests/build-skins-android.sh. Requires Pillow, Tesseract and USB Moto.

Use --themes to check all palettes on the practice screens. Set SKIN_SCREENSHOTS
for a visual record and BREEZE_SECTIONS to repeat selected sections.
"""
import hashlib
import io
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time

from PIL import Image, ImageChops, ImageOps

SERIAL = 'ZE2223BQZT'
PKG = 'xyz.waozi.inbe.skintest'
APK = 'build/skins-check.apk'
BASE = 'files/ziran/breeze/'


def adb(*args, data=None, check=True):
    return subprocess.run(['adb', '-s', SERIAL, *args], input=data, stdout=subprocess.PIPE,
                          check=check, timeout=90).stdout


def shell(command, **kwargs):
    return adb('shell', command, **kwargs).decode().strip()


def foreground():
    if ' ' + PKG + '/' not in shell('dumpsys activity activities | grep mResumedActivity'):
        raise RuntimeError('Isolated app lost focus')


def wait(control, condition=lambda s: True):
    end = time.monotonic() + 25
    state = {}
    while time.monotonic() < end:
        try:
            state = json.loads(shell(f'run-as {PKG} cat {BASE}skin-observation 2>/dev/null', check=False))
        except ValueError:
            pass
        assert 'skin-done' not in state.get('visible', {}), 'Unexpected Done button'
        if state.get('guest') and control in state['visible'] and condition(state):
            return state
        time.sleep(.2)
    raise TimeoutError((control, state.get('theme'), state.get('start'), list(state.get('visible', {}))))


def launch(startup=False):
    shell('am force-stop ' + PKG)
    shell(f'run-as {PKG} rm -f {BASE}skin-observation')
    shell(f'am start -W -n {PKG}/com.ziran.app.ZxActivity')
    if startup and os.getenv('SKIN_SCREENSHOTS'):
        capture('launch')
    return home()


def home():
    return wait('skin-shop', lambda s: not s['running'] and 'practice-home-carousel' in s['visible']
                and not {'skin-dialog-close', 'skin-preview', 'skin-confirm'}.intersection(s['visible']))


# Moto e6 play density and status bar inset, as in check-backup-android.py.
def point(box):
    return (round((box['x'] + box['width']/2)*1.75),
            round((box['y'] + box['height']/2)*1.75 + 45))


def tap(control):
    print('tap', control, flush=True)
    state = wait(control)
    box = state['visible'][control]
    x, y = point(box)
    foreground()
    assert 0 < x < 720 and 45 < y < 45 + state['height']*1.75
    shell(f'input tap {x} {y}')
    time.sleep(.45)


def saved(state, name):
    raw = state[name]
    assert raw.startswith('v:'), (name, raw)
    return json.loads(raw[2:])


def capture(label):
    foreground()
    image = Image.open(io.BytesIO(adb('exec-out', 'screencap', '-p')))
    foreground()
    folder = os.getenv('SKIN_SCREENSHOTS')
    if folder and label:
        image.crop((0, 45, image.width, image.height-84)).save(Path(folder)/(label+'.png'))
    return image


def preview(state):
    # Compare only the paused scene, excluding the buttons and selection highlights.
    box = state['visible']['skin-preview']
    pause = state['visible']['skin-pause']
    left = round(box['x'] * 1.75)
    right = round((box['x'] + box['width']) * 1.75)
    top = round(box['y'] * 1.75) + 45
    bottom = round(pause['y'] * 1.75) + 45
    return capture(None).crop((left, top, right, bottom)).convert('RGB')


def choose(control, skin, **expected):
    before = wait(control)
    scene = preview(before)
    tap(control)
    # The same tab must still be open when the storage change is observed.
    state = wait(control, lambda s: s['looks'] != before['looks'])
    assert 'skin-dialog-close' in state['visible']
    assert 'skin-apply' not in state['visible'] and 'skin-confirm' not in state['visible']
    appearance = saved(state, 'looks')
    assert appearance['active'] == skin, appearance
    look = appearance['looks'][skin]
    for key, value in expected.items():
        assert look[key] == value, (control, key, value, look)
    assert ImageChops.difference(scene, preview(state)).getbbox(), ('Unchanged preview', control)
    return state


def png_bytes(image):
    data = io.BytesIO()
    image.save(data, 'PNG')
    return data.getvalue()


def white_text(region):
    # Keep white type separate from the moving cyan petals behind it.
    red, green, blue = region.convert('RGB').split()
    white = ImageChops.darker(red, ImageChops.darker(green, blue))
    return white.point(lambda p: 0 if p > 220 else 255)


def digits(box, name, index):
    # Inspect the actual rendered center, independent of the accessible label.
    x, y = point(box)
    image = capture(name if not index else f'{name}-{index}')
    ink = white_text(image.crop((x-86, y-48, x+86, y+48)))
    bounds = ImageOps.invert(ink).getbbox()
    assert bounds and bounds[3]-bounds[1] >= 20, 'Missing center glyph'
    # These short sessions show plain single digits, with no seconds suffix.
    glyph = ink.crop(bounds)
    data = png_bytes(ImageOps.expand(glyph, 16, 255))
    for mode in ['10', '8']:
        result = subprocess.check_output(['tesseract', 'stdin', 'stdout', '--psm', mode,
                                          '-c', 'tessedit_char_whitelist=0123456789'],
                                         input=data, timeout=10).decode().strip()
        if re.fullmatch(r'[0-9]', result):
            return int(result)
    raise AssertionError(f'Unreadable {name} center at sample {index}')


def select_practice(name):
    start = 'practice-start-' + name
    for _ in range(4):
        state = wait('practice-home-carousel')
        if state['start'] == start:
            break
        _, y = point(state['visible']['practice-home-carousel'])
        foreground()
        shell(f'input swipe 580 {y} 140 {y} 350')
        wait('practice-home-carousel', lambda s: s['start'] != state['start'])
        time.sleep(.7)
    state = wait('practice-home-carousel', lambda s: s['start'] == start)
    controls = state['visible']
    assert ('skin-shop' in controls) == (name != 'astral_projection')
    start_box = controls[start]
    gap = controls['breeze-bottom-nav']['y'] - start_box['y'] - start_box['height']
    print(name, 'gap above navigation', gap, flush=True)
    assert 0 <= gap <= 20, (name, gap)
    return start


def session(name):
    tap(select_practice(name))
    prefix = 'practice-' + name
    circle = prefix + '-circle'
    wait(circle, lambda s: s['running'])
    time.sleep(1)
    if name == 'meditation':
        state = wait(circle)
        box = state['visible'][circle]
        assert abs(box['x'] + box['width']/2 - state['width']/2) < 2, box
        image = capture(name)
        x, y = point(box)
        region = white_text(image.crop((x-156, y-45, x+156, y+45)))
        text = subprocess.check_output(['tesseract', 'stdin', 'stdout', '--psm', '7',
                                        '-c', 'tessedit_char_whitelist=0123456789ms'],
                                       input=png_bytes(region), timeout=10).decode()
        print('meditation rendered clock', text.strip(), flush=True)
        assert re.fullmatch(r'14m\s*5[0-9]s', text.strip()), text
    else:
        samples = []
        for index in range(7):
            samples.append(digits(wait(circle)['visible'][circle], name, index))
            time.sleep(.45)
        print(name, 'rendered center samples', samples, flush=True)
        assert len(set(samples)) >= 2, (name, samples)
    tap(prefix + '-exit')
    tap(prefix + '-exit-discard')
    wait('practice-home-carousel', lambda s: not s['running'])


def earned_purchase():
    # main() verifies that this isolated APK has no network permission.
    shell(f"run-as {PKG} sh -c 'echo -n 1 > {BASE}skin-week'")
    assert saved(launch(), 'wallet')['claims'] == 7
    tap('skin-shop')
    tap('skin-tile-1')  # Tidal, 60 earned Stars
    tap('skin-apply')
    assert saved(wait('skin-confirm'), 'wallet')['unlocked'] == []
    tap('skin-confirm')
    bought = wait('skin-preview', lambda s: saved(s, 'looks')['active'] == 1)
    assert 'skin-apply' not in bought['visible']
    assert saved(bought, 'wallet')['unlocked'] == [1]
    assert saved(bought, 'wallet')['activity'] == [-1]
    capture('purchased')
    tap('skin-dialog-close')
    for state in (home(), launch()):
        assert state['wallet'] == bought['wallet'] and state['looks'] == bought['looks']
    tap('skin-shop')
    tap('skin-tile-0')
    tap('skin-tile-1')
    again = wait('skin-preview', lambda s: saved(s, 'looks')['active'] == 1)
    assert 'skin-apply' not in again['visible'] and again['wallet'] == bought['wallet']
    tap('skin-dialog-close')
    print('PASS one earned Tidal purchase, no second unlock after restart', flush=True)


def prepare_guest():
    shell(f'run-as {PKG} mkdir -p {BASE}')
    for key, content in [('guide', '{"version":1,"step":3,"done":true}'), ('skin-test', 'guest')]:
        shell(f"run-as {PKG} sh -c 'cat > {BASE}{key}'", data=content.encode())
    initial = launch(startup=True)
    assert not initial['wallet'] and not initial['looks']
    time.sleep(2)
    return initial


def regression():
    prepare_guest()
    capture('home')
    tap('skin-chest')
    assert 'skin-wallet' not in wait('skin-claim')['visible']
    capture('daily')
    tap('skin-claim')
    claimed = wait('skin-dialog-close', lambda s: bool(s['wallet']))
    time.sleep(.6)
    capture('daily-open')
    wallet = saved(claimed, 'wallet')
    assert wallet['claims'] == 1 and wallet['activity'] == [10] and wallet['lastDay'] > 0
    tap('skin-dialog-close')
    home()
    tap('skin-chest')
    tap('skin-claim')
    tap('skin-dialog-close')
    assert home()['wallet'] == claimed['wallet']
    tap('skin-shop')
    shop = wait('skin-balance')
    controls = shop['visible']
    assert 'skin-tab-2' not in controls
    wallet_box = controls['skin-balance']
    middle = wallet_box['y'] + wallet_box['height'] / 2
    for key in ('skin-filter-0', 'skin-filter-1'):
        button = controls[key]
        assert button['y'] <= middle < button['y'] + button['height'], controls
        assert button['x'] + button['width'] <= wallet_box['x'], controls
    assert wallet_box['x'] + wallet_box['width'] <= shop['width']
    capture('skin-filters')
    tap('skin-balance')
    packs = wait('skin-pack-0')['visible']
    assert 'skin-claim' not in packs and 'skin_looks' not in packs
    capture('packs')
    tap('skin-wallet-back')
    tap('skin-pause')
    choose('skin-tile-0', 0)
    tap('skin_background')
    assert 'skin-tile-0' not in wait('skin-background-0')['visible']
    for sky in [2, 3, 0, 1]:
        choose(f'skin-background-{sky}', 0, background=sky)
    capture('backgrounds')
    tap('skin_looks')
    for skin in [5, 0]:
        choose(f'skin-tile-{skin}', skin, background=1)
    capture('lotus')
    tap('skin_timer')
    for placement, style in [(1, 1), (2, 2)]:
        choose(f'skin-position-{placement}', 0, placement=placement)
        choose(f'skin-style-{style}', 0, placement=placement, style=style)
    equipped = choose('skin-style-3', 0, background=1, placement=2, style=3)
    capture('ring')
    tap('skin-dialog-close')
    assert home()['looks'] == equipped['looks']

    # A locked skin is preview-only. Never authorize a purchase.
    tap('skin-shop')
    tap('skin-tile-2')
    assert wait('skin-apply')['looks'] == equipped['looks']
    capture('ember')
    tap('skin-apply')
    confirmation = wait('skin-confirm')
    assert 'skin-preview' not in confirmation['visible'] and 'skin-cancel' in confirmation['visible']
    assert {'skin-product', 'skin-payment-balance'} <= confirmation['visible'].keys()
    assert 'skin-balance' not in confirmation['visible']
    assert confirmation['wallet'] == claimed['wallet'] and confirmation['looks'] == equipped['looks']
    capture('cancel')
    tap('skin-cancel')
    assert 'skin-preview' in wait('skin-apply')['visible']
    tap('skin-dialog-close')
    for state in [home(), launch()]:
        assert state['wallet'] == claimed['wallet'] and state['looks'] == equipped['looks']
    print('PASS guest claim, live selections, X, Ember cancel and restart', flush=True)
    # The counter follows the exercise automatically.
    tap('skin-shop')
    tap('skin_timer')
    foreground()
    shell('input keyevent KEYCODE_BACK')
    assert home()['looks'] == equipped['looks']
    session('whm')
    session('meditation')
    session('patterns')
    select_practice('astral_projection')
    capture('astral')
    select_practice('whm')
    earned_purchase()


def theme_request(mode, name, control):
    value = mode + '/' + name
    shell(f"run-as {PKG} sh -c 'cat > {BASE}skin-theme'", data=value.encode())
    state = wait(control, lambda s: s['theme'] == value)
    time.sleep(.35)
    return state


def review_palettes(view, control, themes):
    for mode in ['light', 'dark']:
        samples = set()
        for name in ['default', *themes]:
            state = theme_request(mode, name, control)
            label = f'{view}-{mode}-{name}'
            image = capture(label).convert('RGB')
            if view == 'yoga':
                # An empty canvas can still have valid layout bounds. Check the
                # center of each portrait for actual shaded geometry as well.
                for index in range(2):
                    x, y = point(state['visible'][f'custom-sun_character-model-{index}'])
                    portrait = image.crop((x-64, y-110, x+64, y+110))
                    assert portrait.getcolors(128) is None, ('Missing portrait', label, index)
            colors = image.crop((20, 145, 700, image.height - 120)).getcolors(image.width * image.height)
            surface = max(colors)[1]
            print(label, surface, flush=True)
            samples.add(surface)
        assert len(samples) == len(themes) + 1, (view, mode, samples)


def check_guide(image, box, label):
    # A populated 3D scene can be completely hidden behind a fixed sky. Check
    # the foreground at shoulder, torso and leg height on the final display.
    x, y = point(box)
    area = image.convert('RGB').crop((x-132, y-216, x+132, y+216))
    for top in (0, 144, 288):
        band = area.crop((0, top, area.width, top+144))
        # On the night sky a navy trouser outline can have the same luminance
        # as the sky. Check all channels and require a sustained silhouette
        # across rows so a scattering of bright stars cannot satisfy the test.
        delta = ImageChops.difference(band.crop((0, 0, 258, 144)), band.crop((6, 0, 264, 144)))
        red, green, blue = delta.split()
        edges = ImageChops.lighter(ImageChops.lighter(red, green), blue).tobytes()
        rows = sum(sum(v > 18 for v in edges[i:i+258]) >= 6 for i in range(0, len(edges), 258))
        assert rows > 85, ('Missing guide', label, top, rows)


def check_motion(label):
    tap('practice-salutation-pause')
    # The settling breaths are intentionally still. Wait for the start of
    # the first round, comparing only pixels inside the stage.
    first = capture(label + '-1').convert('RGB').crop((145, 400, 575, 1000))
    for _ in range(12):
        time.sleep(2)
        second = capture(label + '-2').convert('RGB').crop((145, 400, 575, 1000))
        if sum(ImageChops.difference(first, second).convert('L').histogram()[36:]) > 3000:
            break
    else:
        raise AssertionError('Frozen pose')


def check_banners():
    missing = []
    for tab, names in [(1, ['whm', 'meditation', 'patterns', 'astral_projection']),
                       (3, ['taichi']), (4, ['workout', 'workout-short', 'workout-custom']),
                       (2, ['yoga'])]:
        if tab != 1:
            tap(f'practice-kinds-tab-{tab}')
        for name in names:
            if tab in (1, 4):
                select_practice(name)
            else:
                start = 'practice-start-' + ('sunsalutation' if tab == 2 else name)
                wait('practice-home-carousel', lambda s: s['start'] == start)
            for mode in ('light', 'dark'):
                theme_request(mode, 'default', 'practice-home-carousel')
                label = f'{name}-banner-{mode}'
                image = capture(label).convert('RGB')
                # The central strip between the four controls must show sky.
                # A missing sky exposes the flat page surface, even at night.
                sky = image.crop((220, 158, 500, 248))
                span = max(high-low for low, high in sky.getextrema())
                print(label, 'channel range', span, flush=True)
                if span < 6:
                    missing.append(label)
        if tab == 4:
            select_practice('workout')
    assert not missing, ('Blank banner skies', missing)


def check_session_guides(practice):
    tai = practice == 'taichi'
    tap('practice-kinds-tab-3' if tai else 'practice-kinds-tab-4')
    start = 'practice-start-' + practice
    wait(start)
    home()
    tap(start)
    if tai:
        tap('practice-taichi-item-0')
    stage = 'practice-taichi-figure' if tai else 'workout-figure'
    state = wait(stage)
    assert 'skin-dialog-close' not in state['visible']
    if not tai:
        pid = shell('pidof ' + PKG)
        uid = shell('run-as ' + PKG + ' id -u')
        assert pid.isdigit() and uid.isdigit()
        # Check only this offline app's output during the opening instruction.
        for _ in range(12):
            audio = shell(f'dumpsys audio | grep -F "u/pid:{uid}/{pid} " || true')
            if 'state:started' in audio.lower():
                print('Offline workout audio started', flush=True)
                break
            time.sleep(.15)
        else:
            raise AssertionError('No workout playback during introduction')
    tap('practice-taichi-pause' if tai else 'workout-pause')
    card = 'custom-' + practice + '_character-'
    for index, sky in enumerate(('starry', 'sunrise', 'twilight', 'theme')):
        tap('practice-' + practice + '-skins')
        wait(card + 'model-0')
        wait(card + 'model-1')
        if not index:
            capture(practice + '-guides')
        tap(card + str(1 - index % 2))
        tap('skin_background')
        tap('skin-background-' + str((1, 3, 2, 0)[index]))
        tap('skin-dialog-close')
        state = wait(stage, lambda s: 'skin-dialog-close' not in s['visible'])
        label = practice + '-' + sky
        check_guide(capture(label), state['visible'][stage], label)
    foreground()
    shell('input keyevent KEYCODE_BACK')
    tap('practice-taichi-exit-exit' if tai else 'workout-discard')
    home()


def theme_review():
    initial = prepare_guest()
    themes = initial['themes']
    assert len(themes) == 13
    allowed = {'skins', 'details', 'yoga', 'workout', 'live', 'banners', 'figures'}
    sections = set(os.getenv('BREEZE_SECTIONS', ','.join(allowed)).split(','))
    if not sections <= allowed:
        raise ValueError(sections - allowed)
    if 'skins' in sections:
        tap('skin-shop')
        tap('skin-pause')
        review_palettes('shop', 'skin-preview', themes)
        tap('skin-dialog-close')
        home()
    if 'details' in sections:
        theme_request('light', 'default', 'skin-shop')
        tap('skin-shop')
        tap('skin-pause')
        for i, name in enumerate(['lotus', 'tidal', 'ember', 'orbit', 'bloom', 'classic']):
            tap(f'skin-tile-{i}')
            state = wait('skin-preview')
            assert ('skin-apply' in state['visible']) == (i not in [0, 5])
            capture('skin-' + name)
            if i == 1:
                tap('skin-apply')
                assert 'skin-confirm' not in wait('skin-pack-0')['visible']
                capture('star-packs')
                tap('skin-wallet-back')
            if i == 2:
                tap('skin-apply')
                wait('skin-confirm')
                capture('ember-confirmation')
                tap('skin-cancel')
        tap('skin_background')
        for sky, name in enumerate(['starry', 'twilight', 'sunrise', 'theme'], 1):
            choose('skin-background-' + str(sky % 4), 5, background=sky % 4)
            capture('breathing-' + name)
        tap('skin_timer')
        choose('skin-position-2', 5, placement=2)
        capture('timing')
        tap('skin_looks')
        foreground()
        shell('input swipe 360 1020 360 460 500')
        time.sleep(1)
        before = wait('skin-palette-1')
        tap('skin-palette-1')
        after = wait('skin-palette-1', lambda s: s['looks'] != before['looks'])
        assert abs(before['visible']['skin-palette-1']['y'] - after['visible']['skin-palette-1']['y']) < 2
        looks = saved(after, 'looks')['looks']
        assert len(looks) == 6 and all(a['color'] == 0x63cfff and a['accent'] == 0x6759ed for a in looks)
        capture('shared-palette')
        tap('skin-dialog-close')
        assert launch()['looks'] == after['looks']
        earned_purchase()
    if 'banners' in sections:
        check_banners()
    elif sections & {'yoga', 'live'}:
        tap('practice-kinds-tab-2')
        wait('practice-start-sunsalutation')
        for mode in ('light', 'dark'):
            theme_request(mode, 'default', 'practice-start-sunsalutation')
            capture('yoga-banner-' + mode)
    if 'yoga' in sections:
        tap('skin-shop')
        wait('custom-sun_character-model-0')
        wait('custom-sun_character-model-1')
        review_palettes('yoga', 'custom-sun_character-model-0', themes)
        tap('skin-dialog-close')
    if 'live' in sections:
        theme_request('dark', 'default', 'practice-start-sunsalutation')
        tap('practice-start-sunsalutation')
        wait('practice-salutation-stage')
        tap('practice-salutation-pause')
        for index in range(8):
            sky = index % 4
            name = ('theme', 'starry', 'twilight', 'sunrise')[sky]
            if index >= 4:
                name += '-alternate'
            tap('practice-salutation-skins')
            tap('custom-sun_character-' + str((sky + index // 4) % 2))
            tap('skin_background')
            tap('skin-background-' + str(sky))
            wait('skin-dialog-close')
            capture('sky-picker-' + name)
            tap('sun-guide')
            wait('custom-sun_character-model-1')
            capture('live-guide-' + name)
            tap('skin-dialog-close')
            state = wait('practice-salutation-stage')
            check_guide(capture('sky-' + name), state['visible']['practice-salutation-stage'], name)
        # Resume each guide without leaving the live session.
        check_motion('moving')
        tap('practice-salutation-pause')
        tap('practice-salutation-skins')
        tap('custom-sun_character-1')
        tap('skin-dialog-close')
        wait('practice-salutation-stage')
        check_motion('man-moving')
        foreground()
        shell('input keyevent KEYCODE_BACK')
        tap('practice-salutation-exit-discard')
        home()
    if 'figures' in sections:
        check_session_guides('workout')
        check_session_guides('taichi')
    if 'workout' in sections:
        tap('practice-kinds-tab-4')
        wait('practice-start-workout')
        for name, mode in [('workout', 'light'), ('workout-short', 'dark'), ('workout-custom', 'light')]:
            start = 'practice-start-' + name
            theme_request(mode, 'default', start)
            capture(name + '-banner')
            tap(start)
            if name == 'workout-custom':
                wait('workout-builder')
                capture(name)
                pages = set()
                for i in range(6):
                    page = capture('exercises-' + str(i+1)).crop((28, 425, 692, 580))
                    pages.add(hashlib.sha256(page.tobytes()).digest())
                    tap('workout-picker-next')
                assert len(pages) == 6, 'Repeated exercise page'
                review_palettes(name, 'workout-builder', themes)
                break
            state = wait('workout-figure')
            assert not {'workout-new', 'workout-character-0', 'workout-character-1'}.intersection(state['visible'])
            tap('workout-pause')
            capture(name)
            review_palettes(name, 'workout-figure', themes)
            foreground()
            shell('input keyevent KEYCODE_BACK')
            tap('workout-discard')
            wait('practice-home-carousel', lambda s: not s['running'])
            foreground()
            shell('input swipe 580 500 140 500 350')
            wait('practice-home-carousel', lambda s: s['start'] != start)
    print('PASS Moto theme review', sections, flush=True)


def main():
    if not __debug__:
        raise RuntimeError('Run with Python assertions enabled')
    os.chdir(Path(__file__).resolve().parents[1])
    if os.getenv('SKIN_SCREENSHOTS'):
        Path(os.environ['SKIN_SCREENSHOTS']).mkdir(parents=True, exist_ok=True)
    permissions = subprocess.check_output(['aapt', 'dump', 'permissions', APK], text=True)
    if 'android.permission.INTERNET' in permissions or f'package: {PKG}\n' not in permissions:
        raise RuntimeError('Expected offline skin test APK')
    with (Path.home()/'.cache/harmony/moto.lock').open('a') as lock:
        subprocess.run(['flock', '-w', '600', str(lock.fileno())], pass_fds=(lock.fileno(),), check=True)
        if shell('getprop ro.serialno') != SERIAL or shell('pm path ' + PKG, check=False):
            raise RuntimeError('Wrong phone or test package already present')
        if b'Success' not in adb('install', '-t', APK):
            raise RuntimeError('Install failed')
        try:
            installed = shell('pm path ' + PKG).removeprefix('package:')
            with open(APK, 'rb') as source:
                digest = hashlib.file_digest(source, 'sha256').hexdigest()
            assert shell('sha256sum ' + installed).split()[0] == digest
            print('Moto APK verified', digest, flush=True)
            shell('input keyevent KEYCODE_WAKEUP')
            if '--themes' in sys.argv:
                theme_review()
            else:
                regression()
        except Exception:
            if ' ' + PKG + '/' in shell('dumpsys activity activities | grep mResumedActivity'):
                capture('failure')
            raise
        finally:
            if b'Success' not in adb('uninstall', PKG):
                raise RuntimeError('Failed to remove test package')
    print('PASS Moto skins and cleanup')


if __name__ == '__main__':
    main()
