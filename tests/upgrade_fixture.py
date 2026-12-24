"""Synthetic 2.1.62 recordings, break history and a disabled reminder."""
import io
import json
from pathlib import Path
import sqlite3
import wave


def silent_fixture():
    # Silent PCM, matching the Practice backup test. No personal media.
    audio = io.BytesIO()
    with wave.open(audio, 'wb') as pcm:
        pcm.setparams((1, 2, 8000, 0, 'NONE', 'NONE'))
        pcm.writeframes(bytes(1600))
    return audio.getvalue()


def seed(data, yesterday):
    # Start from an upgrade on which the older history import already finished.
    import runpy
    launch = runpy.run_path(str(Path(__file__).with_name('launch-state.py')))
    store = data / 'ziran'
    launch['seed'](store, True)
    # A newer local recording occupies the slot used by the 2.1.62 library.
    scope = 'practice.scope:' + launch['encoded'](['', '', 'launch-fixture'])
    with sqlite3.connect(store / 'practice/data.db') as db:
        db.execute('CREATE TABLE app_state(instance TEXT NOT NULL,key TEXT NOT NULL,'
                   'kind INTEGER NOT NULL,value INTEGER NOT NULL,text TEXT,'
                   'PRIMARY KEY(instance,key)) WITHOUT ROWID')
        db.execute('INSERT INTO app_state VALUES(?,?,?,?,?)',
                   ('main', launch['encoded']([scope, 'local_track_3']), 1, 0, 'v:Keep me'))
    history = store / 'breeze/legacy-android-v1.history.json'
    old = json.loads(history.read_text())
    old['settings'].update(audio_cue_bell='1', practice_music_track_meditation='3')
    history.write_text(json.dumps(old))
    old.update(breaks=[dict(localDate=yesterday, breakType=0, taken=7, natural=2,
                           skipped=3, postponed=1, updatedAt=100)],
               settings=dict(reminder_count='1', reminder_0_practice='1', reminder_0_hour='8',
               reminder_0_enabled='0', audio_custom_music_count='1',
               audio_custom_music_0_title='Track A', audio_custom_sound_count='1',
               audio_custom_sound_0_title='Cue B'))
    (store / 'breeze/legacy-v1.settings.json').write_text(json.dumps(old))
    (store / 'breeze/backup-case').write_text('upgrade')
    source = data / 'inbe'
    source.mkdir()
    with sqlite3.connect(source / 'inbe.db') as db:
        db.execute('CREATE TABLE settings(user_id TEXT,key TEXT,value TEXT,updated_at INTEGER)')
    sample = silent_fixture()
    for kind in ('music', 'sounds'):
        folder = source / 'audio' / kind
        folder.mkdir(parents=True)
        (folder / 'custom-01.wav').write_bytes(sample)
    return sample


def verify(breeze, practice):
    assert breeze.get('legacy-audio-v1-local-launch-fixture') == 'done'
    history = json.loads(breeze['breaks-local-launch-fixture'])
    assert history['historyVersion'] == 2
    assert len(history['week']) == 1, history['week']
    assert history['week'][0]['counts'][0] == dict(taken=7, natural=2, skipped=3, postponed=1)
    settings = {json.loads(k)[1]: v for k, v in practice.items() if k.startswith('[')}
    assert settings.get('local_track_3') == 'v:Keep me', settings
    assert settings.get('local_track_4') == 'v:Track A', settings
    assert settings.get('practice_music_track_meditation') == 'v:4', settings
    assert settings.get('local_sound_1') == 'v:Cue B', settings
    assert settings.get('local_cue_bell') == 'v:1', settings


def verify_reminder(state, width):
    assert state['supported'], state
    assert state['rows'] == [dict(slot=0, practice=1, hour=8, enabled=False, lastDay=0)], state
    button = state.get('button')
    assert button and button['x'] >= 0 and button['width'] > 0, state
    assert button['x'] + button['width'] <= width, button
