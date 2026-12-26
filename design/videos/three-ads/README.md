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
