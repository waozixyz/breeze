import { createBloom } from "./bloom.js";
import * as T from "../../site/static/assets/radio/three-r187.module.js";
import landscape from "./landscape.js";
const canvas = document.querySelector("canvas"),
  cue = document.querySelector("#cue"),
  motion = document.querySelector("#motion");
const renderer = new T.WebGLRenderer({ canvas, antialias: true });
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-1, 1, 0.5, -0.5, 0.01, 8);
camera.position.z = 3;
const drops = Array.from({ length: 6 }, () => new T.Vector3(0, 0, -30));
const uniforms = {
  drops: { value: drops },
  breath: { value: 0.5 },
  pixels: { value: 1 },
  bloomRadius: { value: 1 },
  t: { value: 0 },
  mode: { value: 0 },
  portrait: { value: 0 },
  aspect: { value: 1 },
  lightPos: { value: 0.64 },
};
const landscapeMesh = new T.Mesh(
  new T.PlaneGeometry(2, 2),
  new T.ShaderMaterial({
    uniforms,
    depthWrite: false,
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,.999,1.);}`,
    fragmentShader: landscape,
  }),
);
landscapeMesh.renderOrder = -1;
scene.add(landscapeMesh);
const bloom = createBloom(uniforms);
scene.add(bloom.group);
let cycle = 0;
const reduced = matchMedia("(prefers-reduced-motion: reduce)"),
  buttons = [...document.querySelectorAll("section button")];
let paused = reduced.matches,
  mode = 0,
  t = 0,
  held = false,
  open = 0.4,
  frame,
  last = 0,
  lastDrop = -2;
function render(now) {
  cancelAnimationFrame(frame);
  const dt = paused ? 0 : Math.min(0.5, Math.max(0, (now - last) / 1000));
  last = now;
  t += dt;
  uniforms.t.value = t;
  bloom.group.visible = mode === 1;
  if (bloom.group.visible) {
    // Four seconds in, six out. Resume on the exhale after a manual hold.
    cycle = held ? 4 : (cycle + dt) % 10;
    const phase = cycle < 4 ? cycle / 4 : (10 - cycle) / 6;
    const target = held
      ? 1
      : paused
        ? 0.55
        : 0.5 - 0.5 * Math.cos(Math.PI * phase);
    open += (target - open) * (paused ? 1 : 1 - Math.exp(-dt * (held ? 4 : 8)));
    bloom.animate(open);
    const label =
      paused || held
        ? "Hold to open the petals"
        : (cycle < 4 ? "Inhale" : "Exhale") + "  ·  Hold to open";
    if (cue.textContent !== label) cue.textContent = label;
  }
  renderer.render(scene, camera);
  if (!paused) frame = requestAnimationFrame(render);
}
function refresh() {
  render(performance.now());
}
function resize() {
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    a = w / h;
  const phone =
    !matchMedia("(max-height:625px) and (orientation:landscape)").matches &&
    matchMedia("(max-aspect-ratio:1/1),(max-width:740px)").matches;
  uniforms.portrait.value = +phone;
  uniforms.aspect.value = a;
  camera.left = -a / 2;
  camera.right = a / 2;
  camera.updateProjectionMatrix();
  bloom.group.position.set(phone ? 0 : a * 0.24, phone ? -0.19 : 0, 0);
  bloom.group.scale.setScalar(
    phone ? Math.min(0.175, a * 0.36) : Math.min(0.3, a * 0.214),
  );
  renderer.setPixelRatio(
    Math.min(devicePixelRatio, Math.sqrt(1900000 / (w * h))),
  );
  uniforms.bloomRadius.value = bloom.group.scale.x;
  uniforms.pixels.value =
    h * renderer.getPixelRatio() * uniforms.bloomRadius.value;
  renderer.setSize(w, h, false);
  refresh();
}
new ResizeObserver(resize).observe(canvas);
function select(i) {
  if (i === 1 && mode !== 1) {
    cycle = 0;
    open = 0;
  }
  mode = uniforms.mode.value = i;
  held = false;
  buttons.forEach((b, k) => b.setAttribute("aria-pressed", k === i));
  cue.textContent = [
    "Touch the water to make ripples",
    "Hold to open the petals",
    "Drag sideways from night to day",
  ][i];
  refresh();
}
buttons.forEach((b, i) => (b.onclick = () => select(i)));
function setMotion(stop) {
  paused = stop;
  const label = paused ? "Play" : "Pause";
  motion.setAttribute("aria-label", label + " motion");
  motion.innerHTML = `<svg viewBox="0 0 24 24"><path d="${paused ? "M6 4l13 8-13 8Z" : "M8 5v14M16 5v14"}"/></svg><span>${label}</span>`;
  refresh();
}
reduced.onchange = () => setMotion(reduced.matches);
motion.onclick = () => setMotion(!paused);
function interact(x, y) {
  if (mode === 0) {
    if (y >= (uniforms.portrait.value ? 0.25 : 0.47)) return;
    if (paused) for (const drop of drops) drop.z = -30;
    drops.push(drops.shift().set(x, y, t - (paused ? 0.43 : 0.04)));
    lastDrop = t;
  }
  if (mode === 2) uniforms.lightPos.value = Math.max(0, Math.min(1, x));
  refresh();
}
function pointer(e) {
  interact(e.offsetX / canvas.clientWidth, 1 - e.offsetY / canvas.clientHeight);
}
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  held = true;
  pointer(e);
};
canvas.onpointermove = (e) => {
  if (held && (mode === 2 || (mode === 0 && (paused || t - lastDrop > 0.13))))
    pointer(e);
};
canvas.onlostpointercapture = () => {
  held = false;
  refresh();
};
canvas.onkeydown = (e) => {
  if (e.key.startsWith("Arrow") || e.code === "Space") {
    e.preventDefault();
    held = true;
    interact(
      uniforms.lightPos.value + (/Left|Down/.test(e.key) ? -0.1 : 0.1),
      0.17,
    );
  }
};
canvas.onkeyup = canvas.onblur = () => {
  held = false;
  refresh();
};
resize();
select(0);
setMotion(paused);
