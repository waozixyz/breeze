"""Mix local speech and the One Breath score into captioned portrait exports."""
import json
from pathlib import Path
import subprocess
import sys
from PIL import ImageFont

HERE = Path(__file__).resolve().parent
WORK = Path('build/videos/shorts')
OUT = Path.home() / 'Documents/waozi-studio/inner-breeze/threejs-ads/shorts-v2'
SCORE = HERE.parent / 'one-breath/audio/score.mp3'
CUES = [0, 4, 9, 14]


def typeset(text, font):
    words = text.split()
    candidates = [(' '.join(words[:i]), ' '.join(words[i:])) for i in range(1, len(words))]
    for size in range(94, 47, -2):
        face = ImageFont.truetype(font, size)
        pair = min(candidates, key=lambda p: max(map(face.getlength, p)))
        if max(map(face.getlength, pair)) <= 850:
            return size, r'\N'.join(pair)
    raise ValueError(text)


def caption_file(stem, film, lines):
    ink = {'bloom':'CEF3FF', 'sun':'192856', 'week':'363F14'}[film]
    serif = film != 'week'
    font = 'Liberation Serif' if serif else 'Liberation Sans'
    file = 'LiberationSerif-Regular.ttf' if serif else 'LiberationSans-Bold.ttf'
    data = f'''[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2
[V4+ Styles]
Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding
Style: Line,{font},80,&H00{ink},0,0,0,{0 if serif else -1},0,0,0,100,100,0,0,1,0,0,5,0,0,0,1
Style: Brand,Liberation Sans,42,&H00{ink},0,0,0,-1,0,0,0,100,100,7,0,1,0,0,5,0,0,0,1
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
'''
    def event(start, end, style, tags, text):
        return f'Dialogue: 0,0:00:{start:02}.00,0:00:{end:02}.00,{style},,0,0,0,,{{{tags}}}{text}\n'
    if film == 'sun':
        ink_tag = r'\1c&HDCF6FF&'
    else:
        ink_tag = ''
    data += event(7,14,'Brand',r'\pos(515,1560)\fsp1\fs52\fad(350,0)'+ink_tag,'innerbreeze.org')
    for i, text in enumerate(lines):
        size, title = typeset(text, file)
        data += event(CUES[i], CUES[i+1], 'Line',
                      rf'\move(515,383,515,354,0,350)\fs{size}\fad(120,130)', title)
    path = WORK / f'{stem}.ass'
    path.write_text(data)
    return path


def mix(stem, film, version, voice, lines):
    offset = {'bloom':3, 'sun':0, 'week':5}[film] + (3 if version == 'bright' else 0)
    args = ['ffmpeg','-y','-v','error','-ss',str(offset),'-t','14','-i',SCORE]
    filters = []
    for i, text in enumerate(lines):
        clip = WORK / f'{stem}-{i}'
        meta = json.loads(clip.with_suffix('.speech.json').read_text())
        assert meta['voice'] == voice and meta['text'] == text
        if meta['model'] != 'Qwen/Qwen3-TTS-12Hz-1.7B-Base':
            raise ValueError(f'Wrong narration model for {clip}')
        if meta['duration'] > CUES[i+1]-CUES[i]-.42:
            raise ValueError(f'Record shorter line for {clip}')
        args += ['-i',clip.with_suffix('.wav')]
        filters.append(f'[{i+1}:a]highpass=f=75,loudnorm=I=-17:TP=-3:LRA=7,'
                       f'aresample=48000,adelay={CUES[i]*1000+160}:all=1[v{i}]')
    gain = -8 if version == 'gentle' else -5
    filters += ['[v0][v1][v2]amix=inputs=3:normalize=0,apad=whole_dur=14,asplit=2[voice][key]',
                f'[0:a]aresample=48000,volume={gain}dB,afade=in:d=0.32,afade=out:st=12:d=2[bed]',
                '[bed][key]sidechaincompress=threshold=0.045:ratio=3:attack=30:release=400[duck]',
                '[duck][voice]amix=inputs=2:normalize=0,loudnorm=I=-15:TP=-2:LRA=8,aresample=48000[out]']
    path = WORK / f'{stem}.wav'
    subprocess.run(args+['-filter_complex',';'.join(filters),'-map','[out]','-ac','2','-t','14',path],check=True)
    return path


def export(row):
    lang, version, voice, film, *lines = row.split('|')
    stem = f'{lang}-{version}-{film}'
    if len(sys.argv)>1 and not stem.startswith(sys.argv[1]):
        return
    captions = caption_file(stem, film, lines)
    audio = mix(stem, film, version, voice, lines)
    dest = OUT / lang / f'inner-breeze-{film}-{version}-{lang}.mp4'
    dest.parent.mkdir(parents=True,exist_ok=True)
    subprocess.run(['ffmpeg','-v','error','-y','-i',WORK/f'{film}.mp4','-i',audio,
                    '-vf',f'ass={captions},scale=in_color_matrix=bt601:out_color_matrix=bt709',
                    '-c:v','libx264','-threads','4','-preset','veryfast','-crf','16',
                    '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
                    '-c:a','aac','-b:a','192k','-movflags','+faststart','-metadata:s:a:0',
                    'language='+{'en':'eng','es':'spa','de':'deu'}[lang],dest],check=True)
    print(dest,flush=True)


if __name__ == '__main__':
    for line in (HERE/'lines.txt').read_text().splitlines():
        export(line)
