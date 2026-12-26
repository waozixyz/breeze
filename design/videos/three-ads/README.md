# Inner Breeze short films

Serve the checkout root locally and open one of these paths for a silent, looping preview.

- `/design/videos/three-ads/?bloom` guides a four-second inhale and a five-second exhale.
- `/design/videos/three-ads/?sun` shows the Sun Salutation practice and the upward salute.
- `/design/videos/three-ads/?week` turns floating beads into a weekly habit grid.

For export, append `#render` to the URL. Use a 720 × 1280 viewport and wait for
`window.frame` to become available. Capture the viewport after calling
`window.frame(i / 24)` for frames 0 through 287. The viewport includes the type
layer above the WebGL canvas. The soundtracks use 12 seconds of
`../one-breath/audio/score.mp3` starting at 3, 0 and 7 seconds respectively,
with a 350 ms fade in and a two-second fade out.

## Narrated Shorts

Run `node design/videos/three-ads/render.cjs` from the project root with Playwright,
Chromium and FFmpeg available. This writes three 14-second, 1080 × 1920 masters at
30 fps to `build/videos/shorts`. Wait for all three renders to finish before mixing.

Each row of `lines.txt` contains the language, version, voice, film and three spoken
lines separated by pipes. Use local `generate_speech` for each line in order with
Kokoro (`en-us` or `es`) or the German Victoria and Martin models (`de`). Use speed
0.93 for gentle and 1.0 for bright. Save the WAV and generated speech metadata in
`build/videos/shorts` under `LANG-VERSION-FILM-INDEX` with indexes 0 through 2.

Run `python3 design/videos/three-ads/shorts.py` with Pillow, Liberation fonts and
FFmpeg with libass. An optional prefix such as `es-bright` selects a subset.
The script checks the voice and text, fits the captions, lowers the score during
speech and exports to `~/Documents/waozi-studio/inner-breeze/threejs-ads/shorts/`.
