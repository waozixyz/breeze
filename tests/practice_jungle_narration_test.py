#!/usr/bin/env python3
"""Check Jungle cue planning and recovery without loading a speech model."""
import hashlib
import json
from pathlib import Path
import runpy
import shutil
import subprocess
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch
import wave


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
import practice_jungle_narration as producer
import practice_media


class JungleFixture:
    FORMAT = 'jungle-ming-narration-1'

    @staticmethod
    def read(path):
        return json.loads(path.read_text(encoding='utf-8'))

    @staticmethod
    def write(path, value):
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(value), encoding='utf-8')

    @staticmethod
    def request_for(entry, profile):
        return dict(entry, profile=profile, task='BASIC')

    @staticmethod
    def identity(request):
        return hashlib.sha256(json.dumps(request, sort_keys=True).encode()).hexdigest()

    @staticmethod
    def digest(path):
        with path.open('rb') as stream:
            return hashlib.file_digest(stream, 'sha256').hexdigest()


class PracticeJungleNarrationTests(unittest.TestCase):
    def test_plan_preserves_the_localized_text_and_excludes_male(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            media = root / 'media'
            config = dict(keys=['intro'], locale_text_files={
                'en': 'assets/practices/workout/text/en-reviewed.txt'})
            JungleFixture.write(root / 'workout.json', config)
            settings = dict(config='workout.json',
                            text_directory='assets/practices/workout/text',
                            output_directory='assets/practices/workout/voice')
            JungleFixture.write(root / 'apps/practice/content.json', {
                'narration': dict(workout=settings, workout_male=settings)})
            text_dir = media / 'workout/text'
            text_dir.mkdir(parents=True)
            (text_dir / 'en-reviewed.txt').write_text('[intro]\nStand tall.\n---\n')
            (text_dir / 'ko.txt').write_text('[intro]\n똑바로 서세요.\n---\n', encoding='utf-8')
            guide = runpy.run_path(str(ROOT / 'scripts/generate-lumi-guide-narration.py'))
            with patch.object(producer, 'ROOT', root), patch.object(practice_media, 'ROOT', root):
                plan, _ = producer.cue_plan(JungleFixture, guide, media, ('workout',),
                                            ('en', 'ko'), False, 'fixture')
                revised, _ = producer.cue_plan(
                    JungleFixture, guide, media, ('workout',), ('en', 'ko'), False, 'fixture',
                    {'workout/voice-jungle/ko/intro.ogg': 'alternate'})
                with self.assertRaises(FileNotFoundError):
                    producer.cue_plan(JungleFixture, guide, media, ('workout',),
                                      ('en', 'fr'), False, 'fixture')
            self.assertEqual([cue['path'] for cue in plan['cues']], [
                'workout/voice-jungle/en/intro.ogg', 'workout/voice-jungle/ko/intro.ogg'])
            self.assertEqual([request['text'] for request in plan['requests'].values()],
                             ['Stand tall.', '똑바로 서세요.'])
            self.assertEqual(revised['cues'][0], plan['cues'][0])
            original_request = plan['requests'][plan['cues'][1]['request']]
            revised_request = revised['requests'][revised['cues'][1]['request']]
            self.assertEqual(revised_request, dict(original_request, adapter='alternate'))
            bundle = root / 'bundle'
            spec = dict(embedding_tensor_sha256=producer.APPROVED_EMBEDDING)
            JungleFixture.write(bundle / 'generation/plan.json', plan)
            JungleFixture.write(bundle / 'bundle.json', dict(spec, plan_sha256=JungleFixture.identity(plan)))
            selected = dict(plan, cues=plan['cues'][1:])
            producer.check_plan(JungleFixture, bundle, selected, spec)
            mismatch = dict(selected, cues=[dict(selected['cues'][0], maximum_seconds=20)])
            with self.assertRaisesRegex(ValueError, 'differs from the current cue text'):
                producer.check_plan(JungleFixture, bundle, mismatch, spec)

    def test_publish_can_resume_and_preserves_a_replaced_clip(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            file = 'workout/voice-jungle/en/cue.ogg'
            bundle = root / 'bundle'
            source = bundle / 'generation/recordings/request.opus'
            source.parent.mkdir(parents=True)
            target = root / file
            target.parent.mkdir(parents=True)
            source.write_bytes(b'first recording')
            target.write_bytes(source.read_bytes())
            provenance = root / producer.PROVENANCE
            recovery = root / 'backup'
            sha = JungleFixture.digest(source)
            first = dict(sha256=sha, request_sha256='request', practices={'workout': {}})
            producer.publish_locked(JungleFixture, bundle, root, recovery, {file: first})
            self.assertEqual(JungleFixture.read(provenance)['clips'][file], first)
            source.write_bytes(b'second recording')
            second = dict(first, sha256=JungleFixture.digest(source))
            producer.publish_locked(JungleFixture, bundle, root, recovery, {file: second})
            self.assertEqual(JungleFixture.digest(recovery / sha / file), sha)
            self.assertEqual(target.read_bytes(), source.read_bytes())
            target.write_bytes(b'peer recording')
            with self.assertRaisesRegex(ValueError, 'outside this producer'):
                producer.publish_locked(JungleFixture, bundle, root, recovery, {file: second})
            self.assertEqual(target.read_bytes(), b'peer recording')

    def test_verify_opus_demands_complete_timing(self):
        with tempfile.TemporaryDirectory() as temporary:
            clip = Path(temporary) / 'cue.ogg'
            subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-f', 'lavfi', '-i',
                            'sine=frequency=400:sample_rate=48000:duration=1', '-c:a',
                            'libopus', '-b:a', '32k', str(clip)], check=True)
            self.assertGreater(producer.verify_clip(clip, 48000), 0.005)
            with self.assertRaisesRegex(ValueError, 'Unexpected decoded duration'):
                producer.verify_clip(clip, 48001)

    def test_count_cut_leaves_quiet_padding(self):
        rate = 1000
        samples = [1000] * 600 + [0] * 150 + [1000] * 450
        self.assertEqual(producer.quiet_count_end(samples, rate, 0.95), 730)
        self.assertIsNone(producer.quiet_count_end([1000] * 1200, rate, 0.95))

    def test_count_transcript_requires_the_same_number(self):
        guide = runpy.run_path(str(ROOT / 'scripts/generate-lumi-guide-narration.py'))
        compare = producer.workout_count_transcript
        self.assertEqual(compare(guide, 'de', 'Drei.', '3'), 'Drei.')
        self.assertEqual(compare(guide, 'ja', 'いち。', '１。'), 'いち。')
        self.assertEqual(compare(guide, 'en', 'Two.', 'Too.'), 'Two.')
        self.assertEqual(compare(guide, 'fr', 'Trois.', '2'), '2')
        self.assertEqual(compare(guide, 'fr', 'Trois.', '3 %'), '3 %')
        self.assertEqual(compare(guide, 'es', 'Tres.', '3 de la semana.'), '3 de la semana.')

    def test_long_cue_slices_preserve_exact_reviewed_text_and_voice(self):
        request = {'text': '立ちます。 右に向きます。', 'language': 'ja', 'adapter': 'fixture'}
        parts = producer.sentence_slices(JungleFixture, request, [5])
        self.assertEqual([fragment['text'] for _, fragment in parts], ['立ちます。', '右に向きます。'])
        self.assertEqual(''.join(request['text'][part['start']:part['end']] for part, _ in parts),
                         request['text'])
        for part, fragment in parts:
            self.assertEqual(part['request'], JungleFixture.identity(fragment))
            self.assertEqual(fragment, dict(request, text=fragment['text']))
        for invalid in ([4], [5, 5], [True]):
            with self.assertRaisesRegex(ValueError, 'ordered punctuation offsets'):
                producer.sentence_slices(JungleFixture, request, invalid)
        with self.assertRaisesRegex(ValueError, 'ordered punctuation offsets'):
            producer.sentence_slices(JungleFixture, dict(request, text='Wait 1.5 seconds.'), [7])

    def test_mandarin_breath_slice_uses_existing_comma(self):
        request = {'language': 'zh', 'text': '呼气，向前屈体。', 'adapter': 'fixture'}
        parts = producer.sentence_slices(JungleFixture, request, [3])
        self.assertEqual([fragment['text'] for _, fragment in parts], ['呼气，', '向前屈体。'])
        with self.assertRaisesRegex(ValueError, 'ordered punctuation offsets'):
            producer.sentence_slices(JungleFixture, request, [2])

    def test_japanese_workout_matches_the_same_spoken_exercise(self):
        guide = runpy.run_path(str(ROOT / 'scripts/generate-lumi-guide-narration.py'))
        config = json.loads((ROOT / 'design/workout/narration.json').read_text())
        score, _ = producer.transcript_alignment(
            guide, config, 'ja', '休憩。次はもも上げです。', '休憩、次はももあげです。', 2.5, None)
        self.assertEqual(score, 1)
        score, _ = producer.transcript_alignment(
            guide, config, 'ja', 'もも上げ。スタート！', 'おもあげスタート', 1.6, None)
        self.assertLess(score, config['minimum_match'])

    def test_mandarin_breath_direction_rejects_negation(self):
        guide = runpy.run_path(str(ROOT / 'scripts/generate-lumi-guide-narration.py'))
        config = json.loads((ROOT / 'design/sun-salutation/narration/narration.json').read_text())
        expected = '呼气，膝盖、胸部和下巴落地。'
        heard = '不呼气 膝盖胸部和下巴落地'
        score, _ = producer.transcript_alignment(guide, config, 'zh', expected, heard, 3.3, None)
        self.assertEqual(score, 0)

    def test_mandarin_spelling_comparison_keeps_direction_checks(self):
        guide = runpy.run_path(str(ROOT / 'scripts/generate-lumi-guide-narration.py'))
        config = {'minimum_match': 0.92, 'verify_directions': True}
        text = '看向左边。轻轻放松。'
        heard = '看向左邊。輕輕放鬆。'
        with patch.object(producer.subprocess, 'run', return_value=SimpleNamespace(stdout=text)):
            score, comparison = producer.transcript_alignment(guide, config, 'zh', text, heard, 3, 'uconv')
        self.assertEqual(score, 1)
        self.assertEqual(comparison['transcript'], text)
        opposite = text.replace('左', '右')
        converted = [SimpleNamespace(stdout=value) for value in (opposite, 'zuǒ', 'yòu')]
        with patch.object(producer.subprocess, 'run', side_effect=converted):
            score, comparison = producer.transcript_alignment(
                guide, config, 'zh', text, heard.replace('左', '右'), 3, 'uconv')
        self.assertEqual((score, comparison), (0, None))

    @unittest.skipUnless(shutil.which('uconv'), 'requires ICU transliteration')
    def test_mandarin_homophones_preserve_tones_and_complete_phrase(self):
        guide = runpy.run_path(str(ROOT / 'scripts/generate-lumi-guide-narration.py'))
        config = {'minimum_match': 0.92, 'verify_directions': True, 'verify_numbers': True}
        text = '接下来原地慢走。左右脚交替抬起。'
        heard = '接下来原地慢走，左右角交替台起。'
        score, comparison = producer.transcript_alignment(guide, config, 'zh', text, heard, 3, 'uconv')
        self.assertEqual(score, 1)
        self.assertEqual(comparison['transform'], 'ICU Han-Latin with tones')
        for wrong in (heard.replace('角', '教'), heard.replace('左右', '右右'), heard[:-3]):
            score, _ = producer.transcript_alignment(guide, config, 'zh', text, wrong, 3, 'uconv')
            self.assertLess(score, config['minimum_match'])

    def test_equivalent_time_spellings_keep_numeric_and_direction_checks(self):
        guide = runpy.run_path(str(ROOT / 'scripts/generate-lumi-guide-narration.py'))
        config = {'minimum_match': 0.92, 'verify_directions': True}
        text = 'Move left in two or three comfortable seconds.'
        spoken = 'Move left in 2 or 3 comfortable seconds.'
        score, comparison = producer.transcript_alignment(guide, config, 'en', text, spoken, 3, None)
        self.assertEqual(score, 1)
        self.assertEqual(comparison['transcript'], spoken)
        self.assertEqual(comparison['expected'], spoken)
        for wrong in (spoken.replace('3', '4'), spoken.replace('2 or ', ''),
                      spoken.replace('left', 'right'), text.replace('three', 'four')):
            with self.subTest(heard=wrong):
                score, _ = producer.transcript_alignment(guide, config, 'en', text, wrong, 3, None)
                self.assertEqual(score, 0)
        self.assertEqual(producer.transcript_alignment(
            guide, config, 'en', spoken, spoken.replace('3', '4'), 3, None), (0, None))

    def test_long_cue_joins_verified_pcm_in_reviewed_order(self):
        first, second = b'\x11\x00' * 7, b'\x22\x00' * 13

        def receipt(jungle, recordings, key, request, embeddings):
            samples = {'first': first, 'second': second}[key]
            return dict(pcm={'frame_count': len(samples) // 2}, raw_sha256=key,
                        speaker_embedding_sha256='approved', waveform_processing={},
                        decoder_completion={'stopped': True}, runtime_environment={})

        def encode(source, destination, frames):
            self.assertEqual(frames, 20)
            with wave.open(str(source), 'rb') as wav:
                self.assertEqual(wav.getparams()[:3], (1, 2, 22050))
                self.assertEqual(wav.readframes(frames), first + second)
            return {'frames': frames}

        with tempfile.TemporaryDirectory() as temporary:
            folder = Path(temporary)
            for key, pcm in (('first', first), ('second', second)):
                with wave.open(str(folder / (key + '.wav')), 'wb') as wav:
                    wav.setparams((1, 2, 22050, 0, 'NONE', 'not compressed'))
                    wav.writeframes(pcm)
            composition = {'parts': [dict(request='first', start=0, end=7),
                                     dict(request='second', start=7, end=16)]}
            with patch.object(producer, 'checked_recording', receipt), \
                    patch.object(JungleFixture, 'measure', return_value={'frame_count': 20}, create=True), \
                    patch.dict(sys.modules, {'speech_codec': SimpleNamespace(EncodeOpusFile=encode)}):
                combined = producer.compose_sentences(JungleFixture, folder, 'join', composition,
                                                       {'first': {}, 'second': {}}, {'approved'})
            self.assertEqual([part['start_frame_22050'] for part in combined['composition']], [0, 7])


if __name__ == '__main__':
    unittest.main()
