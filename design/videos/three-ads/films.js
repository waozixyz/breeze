import * as T from '../../../site/static/assets/radio/three-r187.module.js'

const film = location.search.slice(1) || 'bloom'
const stage = document.querySelector('main')
stage.className = film
const renderer = new T.WebGLRenderer({alpha:true, antialias:true, preserveDrawingBuffer:true})
const clean = location.hash === "#shorts"
renderer.setSize(clean ? 1080 : 720, clean ? 1920 : 1280, false)
stage.append(renderer.domElement)
const scene = new T.Scene()
const camera = new T.PerspectiveCamera(53,9/16,.1,100)
camera.position.z = 10
const key = new T.DirectionalLight(0xfff3da,2.6)
key.position.set(-4,6,4)
scene.add(key,new T.HemisphereLight(0xffffff,0xffd9c4,1.65))
const tau = 2*Math.PI
const ease = x => .5-.5*Math.cos(Math.PI*T.MathUtils.clamp(x,0,1))
function mesh(geometry,color,parent=scene) {
  const item = new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:.32}))
  parent.add(item)
  return item
}
function copy(title,line) {
  if (clean) return
  stage.querySelector('h1').innerHTML = title
  stage.querySelector('footer').innerHTML = line+'<b>innerbreeze.org</b>'
}
// Time is absolute so the offline render and interactive preview match.
function ring(radius, thickness, color) {
  const arc = new T.Mesh(new T.TorusGeometry(radius,thickness,6,128),
    new T.MeshBasicMaterial({color,transparent:true,depthWrite:false}))
  scene.add(arc)
  return arc
}
function bloom() {
  const flower = new T.Group()
  scene.add(flower)
  const sphere = new T.SphereGeometry(1,24,16)
  const heart = mesh(sphere,0xffaf38,flower)
  heart.scale.setScalar(.34)
  heart.position.z=.39
  // Sweep a cupped, tapering petal from its hinge to a pointed tip.
  const blade = new T.PlaneGeometry(1,1,12,22)
  const points = blade.attributes.position
  for(let i=0;i<points.count;i++) {
    const u=points.getX(i)*2, v=points.getY(i)+.5
    const width=Math.sin(Math.PI*v)**.72
    points.setXYZ(i,u*.46*width,2*v,.24*u*u*width+.4*v*v-.15*width)
  }
  blade.computeVertexNormals()
  const petals = Array.from({length:36},(_,i)=>{
    const layer=Math.floor(i/12)
    const pivot=new T.Group()
    flower.add(pivot)
    pivot.rotation.order='ZXY'
    pivot.rotation.z=i*tau/12+layer*.27
    const leaf=mesh(blade,[0x22aa99,0x8ee8bc,0xffce75][layer],pivot)
    leaf.material.side=T.DoubleSide
    leaf.scale.setScalar(1-layer*.2)
    leaf.rotation.y=.48
    pivot.position.z=layer*.12
    return pivot
  })
  const ripples=Array.from({length:4},()=>ring(1,.006,0x85f0d4))
  const pollen=Array.from({length:108},(_,i)=>mesh(sphere,i%3?0xffd582:0x6ad3be))
  return t=>{
    const breath=x=>ease(x/4)-ease((x-4)/5)+ease((x-9)/4)
    const open=breath(t)
    flower.rotation.set(.52*Math.cos(t*.68),.31*Math.sin(t*.83),t*.24+open*.65)
    flower.scale.setScalar(.77+.36*open+.36*(1-ease(t/1.5)))
    petals.forEach((p,i)=>{
      const layer=Math.floor(i/12)
      const phase=breath(t-layer*.24-.12*Math.sin(i))
      p.rotation.x=.86-1.07*phase+layer*.18
      p.rotation.y=.16*Math.sin(i+t*1.2)
    })
    ripples.forEach((arc,i)=>{
      const k=(i/4+t/5)%1
      arc.position.z=-1
      arc.scale.setScalar(.6+2.7*k)
      arc.material.opacity=.42*Math.sin(k*Math.PI)
    })
    pollen.forEach((dot,i)=>{
      const a=i*2.4+t*.26+open*1.4
      const r=.72+(i%23)*.115+open*1.1
      dot.scale.setScalar(.012+.034*(.5+.5*Math.sin(i+t*2))**3)
      dot.position.set(r*Math.cos(a),2.48*Math.tanh(r*Math.sin(a)/2.5),Math.sin(i+t*.7)*1.3)
    })
    copy(t<4?'Breathe in.':t<9?'Breathe out.':'One more?',t<9?'Follow the flower.':'Try guided breathing for free.')
  }
}
async function screen(name,height) {
  const map = await new T.TextureLoader().loadAsync(`../../../site/static/images/screens/${name}.webp`)
  map.colorSpace=T.SRGBColorSpace
  const w=height*map.image.width/map.image.height
  const phone = new T.Group()
  scene.add(phone)
  const body=mesh(new T.BoxGeometry(w+.09,height+.09,.13),0x203336,phone)
  body.position.z=-.07
  phone.add(new T.Mesh(new T.PlaneGeometry(w,height),new T.MeshBasicMaterial({map})))
  return phone
}
function ridge(layer,color) {
  const path=new T.Shape()
  path.moveTo(-10,-10)
  for(let i=0;i<=160;i++) {
    const x=i/8-10
    path.lineTo(x,.5*Math.cos(x*1.6+layer*4)+.18*Math.sin(x*3+layer)-layer*.72)
  }
  path.lineTo(10,-10)
  const hill=new T.Mesh(new T.ShapeGeometry(path),new T.MeshBasicMaterial({color}))
  scene.add(hill)
  return hill
}
async function sun() {
  const phones=await Promise.all(['practice','sun-salutation'].map(name=>screen(name,4.38)))
  const hills=[0xe39768,0xc26b53,0x8e4847,0x542f3b].map((c,i)=>ridge(i,c))
  const disc=mesh(new T.SphereGeometry(1.75,48,32),0xffb338)
  disc.material.emissive.setHex(0xff970d)
  disc.material.emissiveIntensity=.52
  disc.position.z=-5
  const rays=Array.from({length:44},(_,i)=>mesh(new T.BoxGeometry(.026,i%2?.42:.83,.04),0xf39639))
  const birds=Array.from({length:5},()=>{
    const bird=new T.Group()
    scene.add(bird)
    for(const side of [-1,1]) {
      const wing=mesh(new T.ConeGeometry(.042,.31,5),0x512c33,bird)
      wing.geometry.translate(0,.155,0)
      wing.scale.z=.35
      wing.userData.side=side
    }
    return bird
  })
  return t=>{
    const rise=ease(t/3.6), reveal=ease((t-1.8)/1.65), turn=ease((t-3.55)/1.22)
    const close=ease((t-8.4)/1.6)-ease((t-11.3)/2.2)
    disc.position.y=-1.25+2.15*rise+.34*Math.sin(t*.8)
    disc.position.x=-1.1+1.1*rise+1.32*close
    hills.forEach((hill,i)=>hill.position.set(Math.sin(t*.42+i)*(.6+i*.38),-.32-.98*reveal,-3.1+i*.51))
    rays.forEach((ray,i)=>{
      const a=i*tau/rays.length+t*.13, r=2.25+.18*Math.sin(3*a+t)
      ray.rotation.z=a
      ray.position.set(disc.position.x-r*Math.sin(a),disc.position.y+r*Math.cos(a),-5)
    })
    birds.forEach((bird,i)=>{
      const k=(t*.123+i*.044)%1
      bird.position.set(-5.2+10.4*k,1.43+.64*Math.sin(k*4+i*.65),-2.8)
      bird.scale.setScalar(.51+i*.075)
      bird.children.forEach(wing=>wing.rotation.z=wing.userData.side*(1.28+.53*Math.sin(t*7+i)))
    })
    phones.forEach((phone,i)=>{
      phone.rotation.y=(turn-i)*Math.PI+.36*Math.cos(t*.91)
      phone.rotation.z=.22*(1-reveal)-.09*Math.sin(t*1.16)
      phone.visible=reveal>0 && Math.cos(phone.rotation.y)>0
      phone.position.set(-.68*close,-7+6.85*reveal+.11*Math.sin(t*1.5),.1-.84*close)
    })
    copy(t<4?'Morning<br><i>stretch?</i>':t<8?'Reach for<br><i>the sun.</i>':'Start your<br><i>Sun Salutation.</i>',t<4?'Roll out your mat.':t<8?'Follow the guide, pose by pose.':'Try Inner Breeze for free.')
  }
}
async function week() {
  const phone=await screen('habits',4.4)
  const beads=Array.from({length:35},(_,i)=>mesh(new T.SphereGeometry(.28,28,18),[0x147a60,0xff9049,0x9974dd,0x39bbaa,0xf65a74][Math.floor(i/7)]))
  const target=new T.Vector3()
  return t=>{
    const reveal=ease((t-7.9)/1.42)
    beads.forEach((bead,i)=>{
      const a=i*2.4+t*1.42, r=.37*Math.sqrt(i+1)
      const lock=ease((t-.58-i*.064)/1.12)
      const x=(i%7-3)*.65, y=(2-Math.floor(i/7))*.65
      const pulse=Math.exp(-((t-3.9-i%7*.17)**2)/.065)
      bead.position.set(r*Math.cos(a),r*Math.sin(a),1.44*Math.sin(a))
      bead.position.lerp(target.set(x,y+.18*pulse,.64*pulse),lock)
      const k=(i%18)/17, check=ease((t-5.12-i*.031)/1.06)
      bead.position.lerp(target.set(-1.95+3.9*k,Math.abs(k-.34)*4.4-1.36,(i<18?.15:-.26)),check)
      const orbit=ease((t-7.25-i*.036)/1.2), angle=i*tau/35+t*.65
      bead.position.lerp(target.set(2.37*Math.cos(angle),1.18*Math.sin(angle)+.4*Math.cos(angle),1.9*Math.sin(angle)-1.15),orbit)
      const beat=1+.21*Math.sin(i*.8+t*3)
      bead.scale.setScalar((1+.22*pulse-.26*check-.32*orbit)*beat)
    })
    phone.visible=reveal>0
    phone.position.set(0,-7.2+7.1*reveal+.1*Math.cos(t*1.8),.18)
    phone.rotation.set(.38*(1-reveal),.38*Math.sin(t*1.28),.14*Math.cos(t*.93))
    copy(t<3?'One small<br>habit.':t<6?'One day<br>at a time.':'See your<br>week grow.',t<3?'A walk. A stretch. A quiet minute.':t<6?'Check in after each practice.':'Track your habits for free.')
  }
}
const draw=await ({bloom,sun,week}[film])()
window.frame=t=>{draw(t); renderer.render(scene,camera)}
if(!clean && location.hash!=='#render') {
  const start=performance.now()
  function play(now){window.frame(((now-start)/1000)%12);requestAnimationFrame(play)}
  requestAnimationFrame(play)
}
