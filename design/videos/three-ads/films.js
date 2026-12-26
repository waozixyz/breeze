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
function bloom() {
  const flower = new T.Group()
  scene.add(flower)
  const sphere = new T.SphereGeometry(1,36,22)
  const heart = mesh(sphere,0xffbc48,flower)
  heart.scale.setScalar(.49)
  heart.position.z=.45
  const petals = Array.from({length:36},(_,i)=>{
    const layer = Math.floor(i/12)
    const pivot = new T.Group()
    flower.add(pivot)
    pivot.rotation.order = "ZXY"
    pivot.rotation.z = i*tau/12+layer*.27
    const leaf = mesh(sphere,[0x188779,0x53cfac,0xffdda0][layer],pivot)
    leaf.scale.set(.36,.98-layer*.17,.15)
    leaf.position.y = leaf.scale.y
    leaf.rotation.y = .52
    pivot.position.z = layer*.16
    return pivot
  })
  const pollen = Array.from({length:92},(_,i)=>{
    const dot = mesh(sphere,i%3?0xffd582:0x6ad3be)
    dot.scale.setScalar(.009+.022*(i%5)/5)
    return dot
  })
  return t=>{
    const open = ease(t/4)-ease((t-4)/5)
    flower.rotation.set(.25*Math.cos(t*.55),.18,t*.14)
    flower.scale.setScalar(.74+.45*open)
    petals.forEach((p,i)=>p.rotation.x=(.75-.92*open)+Math.floor(i/12)*.23)
    pollen.forEach((dot,i)=>{
      const a=i*2.4+t*.07, r=1.4+(i%23)*.105+open*.87
      dot.position.set(r*Math.cos(a),r*Math.sin(a),Math.sin(i)*1.4)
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
async function sun() {
  const phones=await Promise.all(['practice','sun-salutation'].map(name=>screen(name,4.38)))
  const disc=mesh(new T.SphereGeometry(2.2,64,40),0xffb338)
  disc.position.z=-3.5
  const rays=Array.from({length:44},(_,i)=>{
    const ray=mesh(new T.BoxGeometry(.025,i%2?.42:.83,.04),0xd96934)
    return ray
  })
  return t=>{
    const turn=ease((t-3.3)/1.4)
    disc.position.y=-1.0+.88*ease(t/5)
    rays.forEach((ray,i)=>{
      const a=i*tau/rays.length+t*.064
      ray.rotation.z=a
      ray.position.set(-2.52*Math.sin(a),disc.position.y+2.52*Math.cos(a),-3.5)
    })
    phones.forEach((phone,i)=>{
      phone.rotation.y=(turn-i)*Math.PI+.24*Math.cos(t*.65)
      phone.visible=Math.cos(phone.rotation.y)>0
      phone.position.y=-.36+.09*Math.sin(t*1.5)
    })
    copy(t<4?'Morning<br><i>stretch?</i>':t<8?'Reach for<br><i>the sun.</i>':'Start your<br><i>Sun Salutation.</i>',t<4?'Roll out your mat.':t<8?'Follow the guide, pose by pose.':'Try Inner Breeze for free.')
  }
}
async function week() {
  const phone=await screen('habits',4.65)
  const beads=Array.from({length:35},(_,i)=>mesh(new T.SphereGeometry(.28,28,18),[0x147a60,0xff9049,0x9974dd,0x39bbaa,0xf65a74][Math.floor(i/7)]))
  return t=>{
    const reveal=ease((t-5.5)/1.35)
    beads.forEach((bead,i)=>{
      const a=i*2.4+t*.68, r=.33*Math.sqrt(i+1)
      const lock=ease((t-1.3-i*.068)/1.1)
      const x=(i%7-3)*.66, y=(2-Math.floor(i/7))*.66
      bead.position.set(r*Math.cos(a)*(1-lock)+x*lock*(1+reveal),r*Math.sin(a)*(1-lock)+y*lock,Math.sin(a)*.9*(1-lock)-reveal)
      bead.scale.setScalar((1-.52*reveal)*(1+.15*Math.sin(i+t*3)*(1-lock)))
    })
    phone.visible = reveal>0
    phone.position.set(0,-8.4+8.15*reveal,.32)
    phone.rotation.y=.34*Math.sin(t*.7)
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
