# Inner Breeze short films

## Current motion and creative handoff

Inner Breeze brings guided breathing, meditation, movement and habits together.
The app is free, with local practice available without an account. The films
invite someone to try a small action, then show where to continue at
**innerbreeze.org**. See the project README for supported features and links.

The second cut keeps the three concepts and all 18 voice tracks. Each film
has a gentle and a bright reading in English, Spanish and German. The voice
and captions change together. The product captures show the English UI.

| Film | Opening | From 4 seconds | From 9 seconds |
| --- | --- | --- | --- |
| Bloom | A cupped flower opens on the inhale | Petals fold inward for the five-second exhale | A second bloom invites another breath |
| Sun | Birds cross a sunrise behind moving hills | The practice screen turns to the upward salute | The phone moves aside to reveal the sun |
| Week | Floating beads assemble into a calendar | A wave crosses the days and forms a checkmark | The beads orbit the habit tracker |

For a new cut, start with `films.js` for scene timing and `lines.txt` for the
exact copy. Keep the breath cues aligned with the flower. Preserve the top
caption area and the lower address. The screenshot textures come from
`site/static/images/screens/` and the score comes from the One Breath film.
The original narrated exports remain in `shorts/` beside `shorts-v2/`.

## Interactive preview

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
lines separated by pipes. Use Jungle’s Qwen3-TTS 1.7B Base with the Bright Teacher
reference on Alpha. Follow `waozi/jungle/docs/local-narration.md` and verify
identity and pace against `waozi/jungle/speech.json`. Check each transcript and
keep the original pace. Save the WAV and generated speech metadata in
`build/videos/shorts` under `LANG-VERSION-FILM-INDEX` with indexes 0 through 2.

Run `python3 design/videos/three-ads/shorts.py` with Pillow, Liberation fonts and
FFmpeg with libass. An optional prefix such as `es-bright` selects a subset.
The script checks the voice and text, fits the captions, lowers the score during
speech and exports to `~/Documents/waozi-studio/inner-breeze/threejs-ads/shorts-v2/`.
