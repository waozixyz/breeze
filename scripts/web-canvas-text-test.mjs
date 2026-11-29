import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

function installCanvasTextProbe() {
  if (window.__inbeTextProbe) return;
  const probe = window.__inbeTextProbe = { originals: [], draws: [], measurements: new Map() };
  const prototypes = [CanvasRenderingContext2D.prototype];
  if (typeof OffscreenCanvasRenderingContext2D !== 'undefined') {
    prototypes.push(OffscreenCanvasRenderingContext2D.prototype);
  }
  function fontSize(font) {
    const match = font.match(/([\d.]+)px/);
    return match ? Number(match[1]) : 0;
  }
  for (const prototype of prototypes) {
    const measureText = prototype.measureText;
    const fillText = prototype.fillText;
    probe.originals.push({ prototype, measureText, fillText });
    prototype.measureText = function(text) {
      probe.measurements.set(String(text), this.font);
      return measureText.apply(this, arguments);
    };
    prototype.fillText = function(text) {
      const canvas = window.Module?.canvas;
      const measured = probe.measurements.get(String(text));
      // Text runs are measured in logical pixels, then rasterized into a
      // small atlas at the output scale. Observe that actual raster rather
      // than requiring a second canvas as large as the visible surface.
      if (canvas && measured && fontSize(measured) > 0) {
        const transform = this.getTransform();
        const scale = Math.hypot(transform.a, transform.b) * fontSize(this.font) / fontSize(measured);
        probe.draws.push({ text: String(text), font: this.font, scale,
          width: canvas.width, height: canvas.height });
        if (probe.draws.length > 2000) probe.draws.shift();
      }
      return fillText.apply(this, arguments);
    };
  }
}

export const canvasTextInstrumentation = `(${installCanvasTextProbe.toString()})()`;

export async function verifyCanvasTextResolution({ evaluate, resize, capture, callHook, browser }) {
  const output = process.env.WEB_SMOKE_ARTIFACT_DIR;
  if (output) mkdirSync(output, { recursive: true });
  const evidence = [];
  await evaluate(canvasTextInstrumentation);
  try {
    for (const width of [450, 1280]) {
      for (const dpi of [1, 1.25, 2]) {
        for (const [page, hook] of [
          ['appearance', 'app_web_test_show_appearance'],
          ['practice', 'app_web_test_show_practice_home']
        ]) {
          // A text atlas is shared across routes and viewport widths. Keep the
          // raster observations installed before startup, including atlases
          // already cached when this route paints, and select its output scale.
          await resize(width, 800, dpi);
          await callHook(hook);
          await delay(750);
          const state = await evaluate(`(() => {
            const canvas = Module.canvas;
            const rect = canvas.getBoundingClientRect();
            const draws = window.__inbeTextProbe.draws.filter(draw =>
              Math.abs(draw.scale - window.devicePixelRatio) < 0.01);
            return {
              width: canvas.width, height: canvas.height,
              cssWidth: rect.width, cssHeight: rect.height,
              dpi: window.devicePixelRatio,
              labels: [...new Set(draws.map(draw => draw.text))],
              fonts: [...new Set(draws.map(draw => draw.font))],
              scales: [...new Set(draws.map(draw => draw.scale))]
            };
          })()`);
          if (state.width !== Math.round(state.cssWidth * dpi) ||
              state.height !== Math.round(state.cssHeight * dpi) ||
              Math.abs(state.dpi - dpi) > 0.01) {
            throw new Error(`Canvas backing resolution is incorrect: ${JSON.stringify(state)}`);
          }
          if (state.labels.length < 4 || !state.fonts.length ||
              state.scales.some(scale => !Number.isFinite(scale) || Math.abs(scale - dpi) > 0.01)) {
            throw new Error(`Canvas text is not rasterized at output resolution: ${JSON.stringify(state)}`);
          }
          if (output) {
            writeFileSync(join(output, `${browser}-text-${page}-${width}-dpi-${dpi}.png`), await capture());
          }
          evidence.push({ page, viewport: width, ...state });
        }
      }
    }
  } finally {
    await evaluate(`(() => {
      for (const { prototype, measureText, fillText } of window.__inbeTextProbe.originals) {
        prototype.measureText = measureText;
        prototype.fillText = fillText;
      }
      delete window.__inbeTextProbe;
    })()`);
    await resize(1280, 800, 1);
  }
  if (output) {
    writeFileSync(join(output, `${browser}-text-resolution.json`), JSON.stringify(evidence, null, 2));
  }
  console.log(`web canvas text: final-resolution drawing at 100%, 125%, 200% on phone and desktop (${browser})`);
}
