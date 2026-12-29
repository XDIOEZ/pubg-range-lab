import * as T from 'three'
import {group,box,quad,cylinder,canvasMap,decal,label,batch,randomSeq,mesh} from './mesh.js'
import {flora} from './flora.js'
const rng=randomSeq(607)
const steel=0x353f40,black=0x232625,cream=0xeee5c4,amber=0xf4ae32,oxide=0xb34a29,blue=0x325967
const dash=decal(canvasMap(512,64,(c,w,h)=>{
  c.fillStyle='#212323';c.fillRect(0,0,w,h)
  c.fillStyle='#f3ae33'
  for(let i=-1;i<10;i++){
    c.beginPath();c.moveTo(i*64,0);c.lineTo(i*64+32,0);c.lineTo(i*64-8,h);c.lineTo(i*64-40,h);c.fill()
  }
}),{transparent:false,depthWrite:true})
const shadow=new T.MeshBasicMaterial({map:canvasMap(128,128,(c,w,h)=>{
  const gr=c.createRadialGradient(64,64,2,64,64,63)
  gr.addColorStop(0,'#130e09c0');gr.addColorStop(.72,'#130e0938');gr.addColorStop(1,'#130e0900')
  c.fillStyle=gr;c.fillRect(0,0,w,h)
}),transparent:true,depthWrite:false})
export function shade(root,x,z,w,d) {
  quad(root,x,.016,z,w,d,shadow).rotation.x=-Math.PI/2
}
function container(root,x,z,c,turn,tag){
  const g=group(root,x,0,z)
  g.rotation.y=turn
  box(g,0,1.32,0,6,2.64,2.46,c)
  for(let j=0;j<30;j++) box(g,-2.9+j*.2,1.35,1.24,.084,2.4,.057,c)
  for(const i of [-1,1]){
    box(g,2.95*i,1.32,0,.13,2.72,2.55,c)
    for(const y of [.08,2.6])box(g,0,y,1.25,6,.12,.11,c)
    for(let j=0;j<4;j++) box(g,i*3.025,1.32,-.94+j*.62,.045,2.36,.047,steel)
    for(const y of [.31,1.97,2.38])box(g,i*3.025,y,0,.05,.065,2.42,steel)
  }
  quad(g,-.67,1.45,1.282,3.2,.92,label(tag,'#0000','#eee6ce',145))
  quad(g,2.28,1.97,1.29,.82,.29,label('VR  6081','#0000'))
  box(g,2.26,1.63,1.29,.3,.21,.03,amber)
  shade(root,x,z,10,5)
}
function tower(root,x,z){
  const t=group(root,x,0,z)
  t.rotation.y=-.2
  for(const a of [-1,1])for(const b of [-1,1]){
    box(t,a*1.52,3.7,b*1.52,.2,7.4,.2,steel)
    box(t,a*1.52,3.1,0,.12,6.5,.12,steel).rotation.x=b*.47
    box(t,0,3.1,b*1.52,.12,6.5,.12,steel).rotation.z=a*.47
    box(t,a*1.9,6.57,b*1.9,.065,1.17,.065,steel)
    box(t,a*1.44,7.84,b*1.44,.105,1.4,.105,steel)
  }
  box(t,0,6.09,0,4.26,.26,4.26,black)
  box(t,0,6.83,0,3.11,1.3,3.13,0xb6ab8f)
  box(t,0,7.94,0,2.82,1.02,2.82,0x2e4247)
  for(const i of [-1,1]) {
    for(const y of [6.69,7.18]){
      box(t,0,y,i*1.9,4,.045,.045,steel)
      box(t,i*1.9,y,0,.045,.045,4,steel)
    }
    box(t,i*.5,7.94,1.45,.08,1,.08,steel)
    box(t,i*.26,3,2,.04,6.1,.04,steel)
  }
  for(let j=0;j<20;j++)box(t,0,j*.3,2,.55,.035,.04,steel)
  box(t,0,8.51,0,3.94,.23,3.94,oxide)
  cylinder(t,1,9.8,0,.04,3,black)
  cylinder(t,1,11.23,0,.105,.18,oxide)
  quad(t,0,6.86,1.585,2.3,.73,label('CONTROL','#222a2c','#ffffff',88))
}
function signal(root,x,z,h){
  const pole=group(root,x,0,z)
  cylinder(pole,0,h*.5,0,.047,h,steel)
  cylinder(pole,0,h,0,.075,.1,amber)
  const flag=new T.PlaneGeometry(1.5,.75,12,2)
  const a=flag.attributes.position
  for(let i=0;i<a.count;i++){a.setZ(i,Math.sin(a.getX(i)*7+5)*.14);a.setY(i,a.getY(i)-.13*(a.getX(i)+.75))}
  flag.computeVertexNormals()
  mesh(pole,flag,new T.MeshLambertMaterial({color:0xe73713,side:T.DoubleSide}),.76,h-.42,0)
}
function tireStack(root,x,z,n){
  for(let i=0;i<n;i++){
    const t=group(root,x+rng()*.08,.14+.275*i,z)
    t.rotation.z=rng()*.07-.035
    cylinder(t,0,0,0,.47,.25,black)
    for(const y of [-.073,.0,.073])cylinder(t,0,y,0,.483,.046,0x323330)
    cylinder(t,0,.122,0,.299,.012,0x131610)
  }
  shade(root,x,z,2.4,2.2)
}
function lights(root,x,z,h){
  box(root,x,h*.5,z,.16,h,.16,steel)
  box(root,x,h-.8,z,2.26,.12,.11,steel)
  for(let i=-1;i<=1;i++){
    const g=group(root,x+i*.68,h-.42,z)
    g.rotation.x=.49
    box(g,0,0,0,.62,.57,.22,black)
    box(g,0,0,.12,.52,.47,.04,cream)
    box(g,0,0,.15,.57,.04,.03,steel)
  }
}
function fenced(root,side,concrete){
  for(let j=0;j<32;j++){
    const z=-5-j*10
    box(root,side*13.2,1,z,1,2,10,concrete)
    box(root,side*13.2,2.05,z,1.08,.1,10,steel)
    box(root,side*13.2,3.1,z+4.9,.09,2.12,.09,steel)
    for(let y=2.3;y<=4.1;y+=.4)box(root,side*13.2,y,z,.012,.015,10,steel)
    if(j<6) {
      const berm=mesh(root,hill,0x837855,side*18,.1,z,5.2,4.5+rng()*2,11)
      berm.rotation.y=rng()*.36
    }
  }
}
const hill=new T.DodecahedronGeometry(1,1)
const crateMark=label('F R A G I L E','#141a19','#e9dda9',85)
function crate(g,x,y,z,s){
  const p=group(g,x,y,z)
  const wood=0x90704a
  box(p,0,.5*s,0,1.4*s,s,s,wood)
  for(const i of [-1,1]){
    box(p,.6*s*i,.5*s,.51*s,.1*s,s,.07*s,0xb69260)
    box(p,.41*s*i,.5*s,0,.043*s,s*1.05,s*1.06,0x453f30)
    box(p,0,(.5+i*.41)*s,.51*s,1.38*s,.08*s,.07*s,0xb69260)
  }
  quad(p,0,.68*s,.51*s,.5*s,.14*s,crateMark)
}
export function landscape(scene) {
  const world=group(scene),loader=new T.TextureLoader()
  const ground=loader.load('rock_ground_02.jpg')
  ground.colorSpace=T.SRGBColorSpace;ground.wrapS=ground.wrapT=T.RepeatWrapping
  ground.repeat.set(16,66);ground.anisotropy=8
  const cement=loader.load('concrete.jpg')
  cement.colorSpace=T.SRGBColorSpace;cement.anisotropy=4
  const concrete=new T.MeshLambertMaterial({map:cement,color:0xcdced0})
  const soil=new T.MeshLambertMaterial({map:ground,color:0xd8cabc})
  const sky=loader.load('sky.jpg',tex=>{
    // 天幕只需半尺寸贴图，减少显存和首帧上传。
    const c=document.createElement('canvas')
    c.width=4096;c.height=2048
    c.getContext('2d').drawImage(tex.image,0,0,c.width,c.height)
    tex.image=c
  })
  sky.colorSpace=T.SRGBColorSpace
  const dome=new T.Mesh(new T.SphereGeometry(1120,64,32),new T.MeshBasicMaterial({map:sky,side:T.BackSide,fog:false,color:0xf3f6ff}))
  dome.rotation.y=1.8
  scene.add(dome)
  scene.background=new T.Color(0xb9daeb)
  scene.fog=new T.FogExp2(0xacc9de,.00185)
  scene.add(new T.HemisphereLight(0xe0efff,0xddcec2,2.1))
  const sun=new T.DirectionalLight(0xffefda,2.78)
  sun.position.set(35,45,9)
  sun.target.position.set(0,0,-12)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-26,right:26,top:21,bottom:-21,near:1,far:120})
  sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.022;sun.shadow.bias=-.00014
  scene.add(sun,sun.target)
  quad(world,0,0,-175,100,412,soil).rotation.x=-Math.PI/2
  flora(world)
  for(const side of [-1,1]) {
    fenced(world,side,concrete)
    for(let i=0;i<21;i++){
      const g=group(world,side*9.43,0,-3-i*15)
      box(g,0,.31,0,.74,.61,15,concrete)
      box(g,0,.75,0,.42,.32,15,concrete)
      box(g,0,.92,0,.43,.052,15,amber)
    }
    for(let j=0;j<20;j++)box(world,side*3,.012,-1.25-j*1.45,.063,.012,1,cream)
    for(let i=0;i<27;i++){
      const z=-8-i*12
      box(world,side*8,.065,z,2.3,.13,.16,black)
      if(i<4)box(world,side*8,.134,z,.95,.02,.17,amber)
    }
    lights(world,side*8.75,-18,8.4)
    lights(world,side*9.5,-60,11)
    signal(world,side*6.8,-12.8,4.4)
    signal(world,side*9.1,-33,6.6)
    tireStack(world,side*4.7,-5.9,4)
    tireStack(world,side*5.65,-6.2,3)
    const bar=group(world,side*3.7,0,-3.2)
    bar.rotation.y=-side*.45
    box(bar,0,.43,0,2.5,.86,.5,concrete)
    box(bar,0,.2,0,2.62,.4,.78,concrete)
    quad(bar,0,.67,.258,2.49,.24,dash)
    shade(world,side*3.7,-3.2,4,2)
    for(let j=0;j<18;j++){
      const base=group(world,side*10.1,.48,-46-j*15)
      for(let k=0;k<3;k++)box(base,0,k,0,1.55,.97,6.5,0x74634a)
    }
  }
  container(world,-9.4,-15.7,oxide,.38,'VALLEY')
  container(world,-10.2,-20.6,blue,.32,'VR  12')
  container(world,10.82,-20.5,blue,-.64,'DEPOT')
  container(world,9.51,-40.8,oxide,-.73,'VR  26')
  tower(world,8.76,-28)
  tower(world,-11.18,-53)
  crate(world,-7.04,0,-8.6,1.06)
  crate(world,-8.62,0,-8.8,1.06)
  crate(world,-8.04,1.07,-8.7,.93)
  for(let i=0;i<4;i++)tireStack(world,7.45,-8.8-i,5)
  for(let i=0;i<5;i++){
    const p=group(world,0,0,-10-i*20)
    for(const side of [-1,1]){
      box(p,side*8.86,1.22,0,.12,2.52,.1,steel)
      quad(p,side*8.86,2.31,.06,2.2,.71,label((10+i*20)+' M','#202828','#ffcf51',119))
    }
  }
  box(world,0,.02,-1.6,14,.09,.33,steel)
  box(world,0,.072,-1.55,14,.02,.087,amber)
  box(world,0,1.8,-321,30,3.6,2,concrete)
  batch(world)
}
