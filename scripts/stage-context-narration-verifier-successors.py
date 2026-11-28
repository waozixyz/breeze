"""Revalidate unchanged context recordings with the current narration verifier.

Stage new policy bindings after replaying every audio, PCM, ASR, source and
speaker check. Preserve the original measurements; never infer or encode audio.
"""
import argparse
import copy
import importlib.util
import json
from pathlib import Path

import local_narration_context as context
from practice_media import media_path, narration_text_path

ROOT = Path(__file__).resolve().parents[1]
HELPER_SHA = '8a1d08a8ad9a3bfec2e75150ebfa5ef9e76a2060857e14f352a4d1b18321e6cb'
VERIFIER_SHA = 'addcf54fedccb5fc2451374bfef6929bd67cdc3a6bafcee7f81201874bbc9673'
SUCCESSORS = {
    'design/narration/short-context-provider-v5.json': 'design/narration/short-context-provider-v6.json',
}
POLICY_SHAS = {
    'design/narration/short-context-provider-v5.json':
        '6dd41ce0fd1cfba7738483d780db918d5e4fcbf60f660ffea4d3271af871b1e2',
}
RECEIPT_SHA = '7a828948981258890d5c033cd143d338efca55761ca36365bf3c78aefe6bb55e'
EXPECTED = {('sunsalutation', code + '/sun_salutation_voice_breathe_' + direction)
            for code in ('cs', 'es', 'fr', 'pt', 'ru', 'zh') for direction in ('in', 'out')}

spec = importlib.util.spec_from_file_location('verifier_successors', ROOT / 'scripts/stage-context-narration-successors.py')
successors = importlib.util.module_from_spec(spec)
spec.loader.exec_module(successors)
migration = successors.migration
require = migration.require


def validate_policies():
    require(context.file_hash(context.__file__) == HELPER_SHA, 'Changed context helper')
    require(context.file_hash(ROOT / 'scripts/generate-lumi-guide-narration.py') == VERIFIER_SHA,
            'Changed successor verifier')
    for old, new in SUCCESSORS.items():
        require(context.file_hash(ROOT / old) == POLICY_SHAS[old], 'Changed predecessor policy')
        previous = migration.read_json(ROOT / old)
        current = context.load_policy(ROOT / new)
        require(current == dict(previous, verifier_sha256=VERIFIER_SHA),
                'Successor changed more than its verifier binding')


def stage():
    validate_policies()
    speech = migration.speech_module()
    surface = migration.read_json(ROOT / 'apps/practice/content.json')['narration']
    originals, candidates, evidence, seen = {}, {}, [], set()
    for practice in ('sunsalutation',):
        settings = surface[practice]
        config = migration.read_json(ROOT / settings['config'])
        require(not config.get('normalize_chinese_script'),
                'Context requests cannot acquire the separate Astral normalization rule')
        path = ROOT / settings['receipt']
        raw = path.read_bytes()
        require(context.pcm_hash(raw) == RECEIPT_SHA, 'Changed accepted predecessor receipt')
        document = json.loads(raw)
        candidate = copy.deepcopy(document)
        voice = media_path(settings['output_directory'])
        for full_key, row in document['clips'].items():
            if row.get('speaker_verification', {}).get('scope') != 'context_parent':
                continue
            require((practice, full_key) in EXPECTED, 'Changed accepted context scope')
            code, key = full_key.split('/', 1)
            text = speech.entries(narration_text_path(config, code,
                media_path(settings['text_directory'])))[key].strip()
            updated, proof = successors.reseal_row(
                speech, practice, config, code, key, text, row, copy.deepcopy(row),
                voice / code / (key + '.ogg'), scope=EXPECTED,
                successors=SUCCESSORS, policy_shas=POLICY_SHAS)
            candidate['clips'][full_key] = updated
            evidence.append(proof)
            seen.add((practice, full_key))
        originals[practice] = dict(path=path, raw=raw, sha256=context.pcm_hash(raw))
        candidates[practice] = candidate
    require(seen == EXPECTED and len(evidence) == 12, 'Incomplete 12-row successor set')
    for saved in originals.values():
        require(saved['path'].read_bytes() == saved['raw'], 'Live receipt writer changed')
    return originals, candidates, evidence


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    output = args.output.resolve()
    require(not output.is_relative_to(ROOT), 'Stage temporary evidence outside the project')
    require(not output.exists(), 'Output exists; inspect the previous outcome before retrying')
    originals, candidates, evidence = stage()
    output.mkdir()
    (output / 'original-receipts').mkdir()
    (output / 'receipt-candidates').mkdir()
    for practice, candidate in candidates.items():
        (output / 'original-receipts' / (practice + '.json')).write_bytes(originals[practice]['raw'])
        migration.write_json(output / 'receipt-candidates' / (practice + '.json'), candidate)
    migration.write_json(output / 'evidence.json', dict(
        rows=12, inference_executed=False, audio_written=False, production_written=False,
        verifier_sha256=VERIFIER_SHA, helper_sha256=HELPER_SHA, changes=evidence,
        original_receipt_sha256={k: v['sha256'] for k, v in originals.items()},
        successor_policies={new: context.file_hash(ROOT / new) for new in SUCCESSORS.values()}))
    print('12 context recordings revalidated; staged bindings preserve original audio and measurements.')


if __name__ == '__main__':
    main()
