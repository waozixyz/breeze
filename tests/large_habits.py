"""Synthetic 60-habit export, matching the Habits two-year regression fixture."""
from datetime import date, timedelta
import json
from pathlib import Path
import zipfile


def fixture(path):
    times = 1766400000
    dates = [int((date(2024, 1, 1) + timedelta(days=i)).strftime('%Y%m%d')) for i in range(730)]
    habits = [dict(id=f'habit-{i}', name=f'Habit {i}', description='', color_r=99,
                   color_g=196, color_b=165, sort_order=i, sync_mode=0, sync_activity=0,
                   counter_enabled=False, counter_target=1, weekdays=127, reminder_hour=-1,
                   deactivated=False, icon=1, difficulty=0, custom_coins=False, coin_halves=2,
                   coins_from=20240101, schedules=[], questions=[], span=False,
                   span_goal=dict(kind=7, low=0, high=0), updated_at=times, deleted_at=0)
              for i in range(60)]
    version = (Path(__file__).parents[1] / 'src/version.txt').read_text().strip()
    manifest = dict(format='breeze-export', version=1, appVersion=version,
                    created=times * 1000, apps=dict(habits=60), missing=0)
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as archive:
        archive.writestr('manifest.json', json.dumps(manifest))
        with archive.open('habits/habits.json', 'w') as out:
            out.write(b'{"version":1,"habits":' + json.dumps(habits).encode() + b',"days":[')
            for i, habit in enumerate(habits):
                for j, day in enumerate(dates):
                    row = dict(habit_id=habit['id'], local_date=day, completed=True,
                               count=1 + (i + j) % 3, session_count=0, updated_at=times + j,
                               completion_minute=480)
                    if i or j:
                        out.write(b',\n')
                    out.write(json.dumps(row, separators=(',', ':')).encode())
            out.write(b'],"entries":[],"changes":[],"rewards":[],"wallet":[],"settings":[]}')
