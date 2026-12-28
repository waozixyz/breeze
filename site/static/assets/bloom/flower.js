import * as T from "../radio/three-r187.module.js";

// The dust lanes and individual stars share the same polar coordinates.
const galaxy = `
varying vec2 v;
uniform float aspect,t,portrait,breath,bloomRadius;
float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float mist(vec2 p){float f=0.;float a=.52;for(int i=0;i<6;i++){f+=a*noise(p);p=mat2(1.72,1.13,-1.13,1.72)*p+14.;a*=.5;}return f;}
void main(){
 float grain=(hash(gl_FragCoord.xy)-.5)*.034;
 vec2 p=(v-mix(vec2(.74,.5),vec2(.5,.31),portrait))*vec2(aspect,1.);

 vec2 g=p/(bloomRadius*(.81+.19*breath));
 float r=length(g);
 float a=atan(g.y,g.x)+2.65*r-.18*breath-.017*t;
 float dust=mist(g*2.8+mist(g*4.));
 float arms=pow(.5+.5*cos(3.*a+3.*(dust-.5)),3.);
 float glow=exp(-.64*r*r);
 vec3 c=vec3(.018,.028,.105)+vec3(.07,.06,.22)*mist(p*3.);
 c+=vec3(.28,.14,.54)*glow;
 c+=mix(vec3(.08,.47,.94),vec3(.82,.26,.7),.5+.5*sin(a+1.))
     *arms*pow(dust,2.)*2.9*exp(-.55*pow(abs(r-1.),2.));
 c+=vec3(.68,.43,.95)*pow(mist(g*5.),4.)*glow;
 vec2 cell=p*116.;vec2 id=floor(cell);
 float h=hash(id);
 float dist=length(fract(cell)-.16-.68*vec2(hash(id+17.),hash(id-31.)));
 c+=vec3(.76,.86,1.)*smoothstep(.85,1.,h)*exp(-dist*17.)*(.75+.25*sin(t+h*538.));
 gl_FragColor=vec4(c+grain*.52,1.);
}
`;

function starlight(core, uniforms) {
  const data = [];
  // Deterministic distribution keeps the same stars when switching scenes.
  let seed = 439;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < (core ? 233 : 5100); i++) {
    const r = core ? 0.19 * Math.sqrt(i / 233) : 0.53 + 1.92 * rand() ** 1.5;
    const a = core
      ? i * 2.39996
      : ((i % 3) * 2 * Math.PI) / 3 -
        2.65 * r +
        (rand() + rand() - 1) * (0.28 + 0.45 * rand());
    data.push(r, a, rand());
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(data, 3));
  const points = new T.Points(
    geo,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `uniform float t,breath,pixels; varying float h;
  void main(){h=position.z;
   float a=position.y+.18*breath+.017*t;
   float r=position.x*(.81+.19*breath);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(r*cos(a),r*sin(a),${core ? ".72" : "-.4"},1.);
   gl_PointSize=max(2.,pixels*(${core ? ".034+.042*h" : ".009+.024*h+.13*pow(h,42.)"}));
  }`,
      fragmentShader: `uniform float t,breath; varying float h;
  void main(){vec2 d=abs(gl_PointCoord-.5)*2.;float r=length(d);
   float rays=exp(-min(d.x,d.y)*33.-r*3.8);
   float l=exp(-r*r*72.)+.29*exp(-r*4.)+rays*.55;
   vec3 tone=${core ? "vec3(1.,.58,.23)" : "mix(vec3(.38,.66,1.),vec3(1.,.73,.55),step(.63,fract(h*71.)))"};
   gl_FragColor=vec4(tone,l*(.55+.45*h+.18*sin(t*1.2+238.*h))*(.73+.36*breath)*(1.-smoothstep(.65,1.,r)));
  }`,
    }),
  );
  points.frustumCulled = false;
  return points;
}

export function createBloom(uniforms) {
  const group = new T.Group(),
    flower = new T.Group();
  const sky = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      depthWrite: false,
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,.999,1.);}`,
      fragmentShader: galaxy,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  group.add(sky);
  group.add(flower, starlight(false, uniforms), starlight(true, uniforms));
  const petal = new T.PlaneGeometry(1, 1, 32, 48),
    pos = petal.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) * 2,
      v = pos.getY(i) + 0.5;
    const width = 0.285 * Math.sin(Math.PI * v ** 1.23) ** 0.83;
    pos.setXYZ(
      i,
      width * u + 0.12 * v * v,
      v,
      0.19 * v * v +
        width * (0.56 * u * u + 0.022 * Math.cos(18 * u)) +
        0.085 * u * v,
    );
  }
  petal.computeVertexNormals();
  for (let j = 0; j < 5; j++) {
    const count = 15 - 2 * j;
    const mat = new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { layer: { value: j / 4 }, breath: uniforms.breath },
      vertexShader: `varying vec3 n;varying vec2 st;void main(){st=uv;n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 n;varying vec2 st;uniform float layer,breath;
   void main(){float u=st.x*2.-1.;float v=st.y;vec3 N=normalize(n);
    float l=.5+.5*dot(N,normalize(vec3(.5,.8,.4)));
    float vein=pow(abs(sin(u*57.+sin(u*9.)+v*3.)),10.);
    vec3 c=mix(vec3(.13,.048,.34),vec3(.63,.44,.99),smoothstep(.12,1.,v));
    c=mix(c,vec3(1.,.55,.71),layer*.83);
    c=mix(c,vec3(1.,.74,.33),exp(-v*3.)*layer);
    c*=.45+.63*l+.12*breath;
    c+=vec3(.39,.72,1.)*(.11*vein+.52*pow(abs(u),8.)+.35*v*v)*(1.-layer);
    c+=vec3(1.,.78,.53)*layer*(.51*pow(abs(u),7.)+.43*v*v);
    c+=.23*pow(1.-abs(N.z),3.);
    gl_FragColor=vec4(c,1.);}`,
    });
    for (let i = 0; i < count; i++) {
      const pivot = new T.Group(),
        leaf = new T.Mesh(petal, mat);
      pivot.userData = { j, angle: (i * 2 * Math.PI) / count + j * 2.4 };
      leaf.scale.setScalar(1 - 0.154 * j + 0.024 * Math.sin(i * 43));
      leaf.position.set(0, 0.065, j * 0.052);
      pivot.add(leaf);
      flower.add(pivot);
    }
  }
  // A convex amber seed bed closes the center even at full extension.
  const heart = new T.Mesh(
    new T.SphereGeometry(1, 48, 24),
    new T.ShaderMaterial({
      vertexShader: `varying vec3 n;void main(){n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 n;void main(){float light=smoothstep(.0,1.,n.z);gl_FragColor=vec4(mix(vec3(.65,.18,.23),vec3(1.,.65,.19),light),1.);}`,
    }),
  );
  heart.position.z = 0.54;
  group.add(heart);
  const halo = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms,
      vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 st;uniform float breath;void main(){float r=length(st-.5)/(.81+.19*breath);gl_FragColor=vec4(1.,.46,.15,exp(-r*8.)*(1.-smoothstep(.32,.49,r)));}`,
    }),
  );
  halo.position.z = 0.7;
  group.add(halo);
  function animate(open) {
    uniforms.breath.value = open;
    const radius = 0.143 * (0.81 + 0.19 * open);
    heart.scale.set(radius, radius, 0.065);
    flower.scale.setScalar(0.86 + 0.14 * open);
    flower.rotation.set(-0.14, 0.065, 0.05 * open);
    for (const pivot of flower.children) {
      const { j, angle } = pivot.userData;
      pivot.rotation.z = angle + open * (0.14 - 0.04 * j);
      pivot.children[0].rotation.x = 0.55 + 0.104 * j - open * 0.63;
    }
  }
  let cycle = 0,
    open = 0;
  function reset() {
    cycle = open = 0;
  }
  function update(dt, paused, held) {
    // Four seconds in, six out. Resume on the exhale after a manual hold.
    cycle = held ? 4 : (cycle + dt) % 10;
    const phase = cycle < 4 ? cycle / 4 : (10 - cycle) / 6;
    const target = held
      ? 1
      : paused
        ? 0.55
        : 0.5 - 0.5 * Math.cos(Math.PI * phase);
    open += (target - open) * (paused ? 1 : 1 - Math.exp(-dt * (held ? 4 : 8)));
    animate(open);
    return cycle < 4;
  }
  function resize(renderer, camera, w, h, phone) {
    const a = w / h;
    uniforms.portrait.value = +phone;
    uniforms.aspect.value = a;
    camera.left = -a / 2;
    camera.right = a / 2;
    camera.updateProjectionMatrix();
    group.position.set(phone ? 0 : a * 0.24, phone ? -0.19 : 0, 0);
    group.scale.setScalar(
      phone ? Math.min(0.175, a * 0.36) : Math.min(0.3, a * 0.214),
    );
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, Math.sqrt(1900000 / (w * h))),
    );
    uniforms.bloomRadius.value = group.scale.x;
    uniforms.pixels.value =
      h * renderer.getPixelRatio() * uniforms.bloomRadius.value;
    renderer.setSize(w, h, false);
  }
  return { group, update, resize, reset };
}
