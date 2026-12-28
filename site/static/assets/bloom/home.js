import {
  WebGLRenderer,
  Scene,
  OrthographicCamera,
} from "../radio/three-r187.module.js";
import { createBloom } from "./flower.js";

const canvas = document.querySelector(".scene");
const controls = document.querySelector(".breath-controls");
const cue = controls.querySelector("span");
const toggle = controls.querySelector("button");
const renderer = new WebGLRenderer({ canvas, antialias: true });
const camera = new OrthographicCamera(-1, 1, 0.5, -0.5, 0.01, 8);
camera.position.z = 3;
const scene = new Scene();
const uniforms = {
  t: { value: 0 },
  breath: { value: 0 },
  pixels: { value: 1 },
  bloomRadius: { value: 1 },
  aspect: { value: 1 },
  portrait: { value: 0 },
};
const bloom = createBloom(uniforms);
scene.add(bloom.group);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let paused = reduced.matches,
  held = false,
  visible = false,
  frame,
  last = 0;
function draw(now) {
  if (!visible || document.hidden) return;
  frame = undefined;
  if (!paused) frame = requestAnimationFrame(draw);
  // Limit continuous GPU work and suspend the clock outside the viewport.
  if (last && now - last < 32) return;
  const dt = paused || !last ? 0 : Math.min(0.5, (now - last) / 1000);
  last = now;
  uniforms.t.value += dt;
  const inhaling = bloom.update(dt, paused, held);
  const label = held
    ? "Release to close"
    : paused
      ? "Hold to open"
      : inhaling
        ? "Inhale"
        : "Exhale";
  if (cue.textContent !== label) cue.textContent = label;
  renderer.render(scene, camera);
}
function refresh() {
  cancelAnimationFrame(frame);
  last = 0;
  draw(performance.now());
}
function resize() {
  bloom.resize(
    renderer,
    camera,
    canvas.clientWidth,
    canvas.clientHeight,
    matchMedia(
      "(max-width: 48rem) and (orientation: portrait), (max-width: 35rem)",
    ).matches,
  );
  refresh();
}
new ResizeObserver(resize).observe(canvas);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  refresh();
}).observe(canvas);
document.addEventListener("visibilitychange", refresh);
canvas.addEventListener("webglcontextrestored", resize);
function setMotion(stop) {
  paused = stop;
  toggle.textContent = paused ? "Play motion" : "Pause motion";
  refresh();
}
toggle.onclick = () => setMotion(!paused);
reduced.onchange = () => setMotion(reduced.matches);
function hold(value) {
  if (value === held) return;
  held = value;
  canvas.setAttribute("aria-pressed", String(held));
  refresh();
}
canvas.onpointerdown = (e) => {
  if (e.isPrimary) {
    canvas.setPointerCapture(e.pointerId);
    hold(true);
  }
};
canvas.onlostpointercapture = canvas.onblur = () => hold(false);
canvas.onkeydown = canvas.onkeyup = (e) => {
  if (e.code === "Space" || e.key === "Enter") {
    e.preventDefault();
    hold(e.type === "keydown");
  }
};
controls.hidden = false;
resize();
setMotion(paused);
