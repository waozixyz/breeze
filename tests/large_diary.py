"""200 distinct, synthetic PNG originals and thumbnails. No image library needed."""
from datetime import date, timedelta
import hashlib
import json
from pathlib import Path
import struct
import zipfile
import zlib


def picture(index, width, height):
    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data))
    rows = (b'\0' + bytes([index, 150, 110]) * width) * height
    header = struct.pack('>IIBBBBB', width, height, 8, 2, 0, 0, 0)
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header) +
            chunk(b'IDAT', zlib.compress(rows, 0)) + chunk(b'IEND', b''))


def fixture(path, count=200, first=date(2024, 1, 1)):
    version = (Path(__file__).parents[1] / 'src/version.txt').read_text().strip()
    manifest = dict(format='breeze-export', version=1, appVersion=version,
                    created=1766400000000, apps=dict(diary=count), missing=0)
    days, photos = [], []
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED, compresslevel=1) as archive:
        def add(folder, data):
            digest = hashlib.sha256(data).hexdigest()
            filename = f'photos/{folder}{digest}.png'
            archive.writestr('diary/' + filename, data)
            return dict(file=filename, hash=digest, size=len(data), type='image/png')
        archive.writestr('manifest.json', json.dumps(manifest))
        for i in range(count):
            day = (first + timedelta(days=i)).isoformat()
            photo = add('', picture(i, 800, 500))
            # Distinguish the displayed thumbnail from the full-resolution file.
            photo['small'] = add('small/', picture(255 - i, 128, 80))
            photos.append(photo)
            image = 'photos/' + day.replace('-', '/') + '/' + photo['hash'] + '.png'
            days.append(dict(date=day, updated=day + 'T12:00:00Z', versions=[],
                             text=f'Day {i + 1}\n![]({image})'))
        archive.writestr('diary/diary.json', json.dumps(dict(version=1, days=days, photos=photos)))
    return sum(p['size'] for p in photos)
