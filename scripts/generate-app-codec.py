#!/usr/bin/env python3
"""Generate src/apps/app_codec.zi with Kryon's widget codec generator.

Kryon encodes its own widget records in its widget_codec module. This adds
the frames and rows Inner Breeze's apps exchange with their screens.
Pass --check to verify the file is current."""
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent
KRYON = ROOT / 'build/packages/kryon'
# Kryon's raw support modules. Widget package records (TextField.Input, ...)
# come from each app source's own `Alias :: #import "kryon/..."` line.
KRYON_MODULES = ['session', 'geometry', 'drawing_props', 'control_props', 'text_input',
                 'semantic', 'text_align', 'swipe_props']
APP_TYPES = {
    'diary_ui_types': 'apps/diary/src/native',
    'inbe_ui_types': 'src/apps',
    'lists_ui_types': 'src/apps',
    'lumi_ui_types': 'src/apps',
    'lumi_types': 'src/apps',
    'habits_ui_types': 'apps/habits/src/host',
    'practice_ui_types': 'build/packages/practices/app/src/host',
}
ROOTS = ['DiaryUiFrame', 'InbeUiFrame', 'ListsUiFrame', 'ListsUiRow', 'ListsUiPerson', 'ListsUiRequest', 'LumiUiFrame',
         'LumiChatRow', 'LumiTask', 'LumiAction', 'LumiTools', 'LumiDonation',
         'HabitsUiFrame', 'HabitsShopFrame',
         'HabitsShopReward', 'HabitsShopActivity', 'HabitsListFrame', 'HabitsListRow',
         'HabitsListDay', 'HabitsDayFrame', 'HabitsDayEntry', 'HabitsDaySession',
         'HabitsEntryFrame', 'HabitsAnswer', 'HabitsEditFrame', 'HabitsEditQuestion',
         'HabitsEditPractice', 'HabitsStatsFrame', 'HabitsStatsChart', 'HabitsStatsPoint',
         'HabitsStatsRecent', 'HabitsStatsHold', 'HabitsStatsChange', 'PracticeHomeFrame',
         'PracticeHomeTab', 'PracticeManualFrame', 'PracticeSettingsFrame',
         'PracticeMusicTrack', 'PracticeNarrationChoice', 'PracticeCharacterChoice', 'PracticeResultsFrame',
         'PracticeResultRound', 'PracticeMeditationFrame', 'PracticePatternsFrame', 'PracticeWhmFrame',
         'PracticeMovementFrame', 'PracticeFigureRequest', 'PracticeCourseFrame', 'PracticeCourseRow']

command = [sys.executable, str(KRYON / 'scripts/generate-widget-codecs.py'),
           '--output', str(ROOT / 'src/apps/app_codec.zi'),
           '--uses', str(KRYON / 'src/backend/widget_codec.zi'),
           '--generated-by', 'scripts/generate-app-codec.py']
kryon_sources = {path.stem: path for path in (KRYON / 'src/ui').rglob('*.zi')
                 if path.name != 'module.zi'}
for module in KRYON_MODULES:
    command += ['--source', str(kryon_sources[module])]
for name, directory in APP_TYPES.items():
    command += ['--source', str(ROOT / directory / (name + '.zi'))]
for root in ROOTS:
    command += ['--root', root]
for line in ['"std/bundle_host"', '"std/byte_text_linux"', '"hosted_values"', '"widget_codec"',
             *(f'"practices/{name}"' if name == "practice_ui_types" else f'"{name}"' for name in APP_TYPES), *(f'"{module}"' for module in KRYON_MODULES)]:
    command += ['--import', line]
command += sys.argv[1:]
sys.exit(subprocess.run(command).returncode)
