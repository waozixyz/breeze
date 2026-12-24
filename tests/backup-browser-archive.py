"""Add synthetic personal music or compare the selected browser transfer payload."""
import hashlib
import io
import json
import os
from pathlib import Path
import sys
import wave
import zipfile


def records(path):
    with zipfile.ZipFile(path) as archive:
        assert archive.testzip() is None
        assert len(set(archive.namelist())) == len(archive.namelist())
        manifest = json.loads(archive.read('manifest.json'))
        assert manifest['missing'] == 0
        data = {name: archive.read(name) for name in archive.namelist() if name != 'manifest.json'}
        assert set(manifest['apps']) == {name.split('/')[0] for name in data}
        return data


def content(key, payload):
    if not key.endswith('.json'):
        return payload
    data = json.loads(payload)
    if key == 'practice/awards.json':
        # Legacy achievements are inferred from imported entries in the background.
        # Their insertion order and local write time depend on which app ran first.
        data['awards'].sort(key=lambda award: award['id'])
        for award in data['awards']:
            if award['earned'] == award['day'] == 0:
                assert award.pop('updated_at') > 0
    return data


original = records(sys.argv[1])
if sys.argv[2] == 'picked':
    from PIL import Image
    diary = json.loads(original['diary/diary.json'])
    photo, = diary['photos']
    day, = diary['days']
    assert photo['hash'] in day['text']
    size = tuple(map(int, sys.argv[3:])) if len(sys.argv) > 3 else (800, 600)
    assert len(size) == 2 and 0 < min(size) <= max(size) <= 2560
    scale = min(1, 512 / max(size))
    preview = tuple(max(1, int(edge * scale + 0.5)) for edge in size)
    for part, size in [(photo, size), (photo['small'], preview)]:
        data = original['diary/' + part['file']]
        assert len(data) == part['size'] and hashlib.sha256(data).hexdigest() == part['hash']
        with Image.open(io.BytesIO(data)) as image:
            assert image.format == 'JPEG' and image.size == size and not image.getexif()
    print('PASS picked photo and preview survived reload and export')
    sys.exit(0)
if len(sys.argv) == 3:
    photo, = [key for key in original if key.startswith('diary/photos/')]
    assert photo == 'diary/photos/' + hashlib.sha256(original[photo]).hexdigest() + '.png'
    assert len(original[photo]) > 65536
    if sys.argv[2] == 'photo':
        print(sys.argv[1])
        sys.exit(0)
    assert sys.argv[2] == 'music'
    audio = io.BytesIO()
    with wave.open(audio, 'wb') as sound:
        sound.setparams((1, 2, 44100, 0, 'NONE', 'NONE'))
        sound.writeframes(b'\x00\x10\x00\xf0' * 22050)
    track = dict(slot=3, title='Test.wav', file='music/03 Test.wav', size=len(audio.getvalue()))
    path = Path(os.environ['XDG_DATA_HOME']) / 'mixed.zip'
    with zipfile.ZipFile(sys.argv[1]) as source, zipfile.ZipFile(path, 'w') as target:
        for name in source.namelist():
            target.writestr(name, source.read(name))
        target.writestr('practice/music.json', json.dumps(dict(version=1, tracks=[track])))
        target.writestr('practice/' + track['file'], audio.getvalue())
    print(path)
else:
    actual = records(sys.argv[2])
    app = sys.argv[3]
    expected = {k: v for k, v in original.items() if not app or k.startswith(app + '/')}
    assert actual.keys() == expected.keys(), actual.keys() ^ expected.keys()
    for key, payload in expected.items():
        left, right = content(key, actual[key]), content(key, payload)
        if key == 'practice/awards.json':
            # The fresh profile can finish deriving these after the first export.
            # Always require every source award and reject duplicates or other additions.
            for name in ('diary.days.1', 'diary.photo_days.1', 'habits.created.1',
                         'habits.days.1', 'practices.sessions.1', 'whm.sessions.1'):
                inferred = dict(id=name, earned=0, day=0)
                if inferred not in right['awards'] and inferred in left['awards']:
                    left['awards'].remove(inferred)
        assert left == right, key
