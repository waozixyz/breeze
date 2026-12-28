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
const flower = new T.Group();
scene.add(flower);
// Each whorl pivots at the receptacle. The cross-section cups towards the tip.
const petal = new T.PlaneGeometry(1, 1, 32, 48),
  pos = petal.attributes.position;
for (let i = 0; i < pos.count; i++) {
  const u = pos.getX(i) * 2,
    v = pos.getY(i) + 0.5;
  const width = 0.315 * Math.sin(Math.PI * v ** 1.38) ** 0.71;
  pos.setXYZ(
    i,
    width * u,
    v,
    0.29 * v * v - 0.11 * v + width * (0.49 * u * u + 0.027 * Math.cos(17 * u)),
  );
}
petal.computeVertexNormals();
for (let j = 0; j < 5; j++) {
  const count = 14 - 2 * j;
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { layer: { value: j / 4 } },
    vertexShader: `varying vec3 n;varying vec2 st;void main(){st=uv;n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 n;varying vec2 st;uniform float layer;
 void main(){float u=st.x*2.-1.;float v=st.y;vec3 N=normalize(n);
 float l=.5+.5*dot(N,normalize(vec3(.5,.8,.4)));
 float vein=pow(abs(sin(u*57.+sin(u*9.)+v*3.)),10.);
 vec3 c=mix(vec3(.47,.105,.135),vec3(1.,.56,.42),smoothstep(.1,.88,v));
 c=mix(c,vec3(1.,.93,.71),.65*layer+.43*v*v);
 c*=.52+.54*l;c+=.045*vein+.12*pow(abs(u),5.)+.18*pow(1.-abs(N.z),3.);
 gl_FragColor=vec4(c,1.);}`,
  });
  for (let i = 0; i < count; i++) {
    const pivot = new T.Group(),
      leaf = new T.Mesh(petal, mat);
    pivot.rotation.z = (i * 2 * Math.PI) / count + j * 2.4;
    leaf.scale.setScalar(1 - 0.13 * j + 0.035 * Math.sin(i * 43));
    leaf.position.z = j * 0.047;
    pivot.add(leaf);
    flower.add(pivot);
    pivot.userData.layer = j;
  }
}
const pollen = new T.Mesh(
  new T.SphereGeometry(0.014, 8, 6),
  new T.MeshBasicMaterial({ color: 0xffdf86 }),
);
for (let i = 0; i < 105; i++) {
  const seed = pollen.clone(),
    r = 0.011 * Math.sqrt(i);
  seed.position.set(
    r * Math.cos(i * 2.4),
    r * Math.sin(i * 2.4),
    0.265 - r * r * 5,
  );
  flower.add(seed);
}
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
  const dt = paused ? 0 : Math.min(0.06, (now - last) / 1000);
  last = now;
  t += dt;
  uniforms.t.value = t;
  const target = held ? 1 : paused ? 0.4 : 0.38 + 0.32 * Math.sin(t * 0.75);
  open += (target - open) * (paused ? 1 : 1 - Math.exp(-dt * 5));
  flower.visible = mode === 1;
  if (flower.visible) {
    flower.rotation.set(-0.39, 0.14, 0.11 * Math.sin(0.34 * t));
    for (const pivot of flower.children) {
      const j = pivot.userData.layer;
      if (j != null)
        pivot.children[0].rotation.x = 0.49 + 0.15 * j - open * 0.68;
    }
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
  flower.position.set(phone ? 0 : a * 0.24, phone ? -0.19 : 0, 0);
  flower.scale.setScalar(
    phone ? Math.min(0.203, a * 0.43) : Math.min(0.35, a * 0.245),
  );
  renderer.setPixelRatio(
    Math.min(devicePixelRatio, Math.sqrt(1900000 / (w * h))),
  );
  renderer.setSize(w, h, false);
  refresh();
}
new ResizeObserver(resize).observe(canvas);
function select(i) {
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
    if (paused) for (const drop of drops) drop.z = -30;
    drops.push(
      drops
        .shift()
        .set(
          x,
          Math.min(y, uniforms.portrait.value ? 0.24 : 0.46),
          t - (paused ? 0.43 : 0.04),
        ),
    );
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
