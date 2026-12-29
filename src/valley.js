import * as T from 'three'
import {group,box,quad,cylinder,canvasMap,decal,label,batch,randomSeq,mesh} from './mesh.js'
import {flora} from './flora.js'
const steel=0x353f40,black=0x232625,amber=0xf4ae32,oxide=0xb34a29
function tower(root,x,z){
  const t=group(root,x,7.6,z)
  t.rotation.y=x>0?-.36:.36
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
function signal(root,x,z){
  const h=14.1
  const pole=group(root,x,0,z)
  cylinder(pole,0,h*.5,0,.047,h,steel)
  cylinder(pole,0,h,0,.075,.1,amber)
  const flag=new T.PlaneGeometry(3,1.3,12,2)
  const a=flag.attributes.position
  for(let i=0;i<a.count;i++){a.setZ(i,Math.sin(a.getX(i)*4+5)*.23);a.setY(i,a.getY(i)-.13*(a.getX(i)+1.5))}
  flag.computeVertexNormals()
  mesh(pole,flag,new T.MeshLambertMaterial({color:0xe73713,side:T.DoubleSide}),1.51,h-.74,0)
}

// 原有两张地表贴图分别用作细砂底纹与砌石表面，浅色接缝保留距离感。
function terrainMap(loader,wall){
  const tex=loader.load(wall?'concrete.jpg':'rock_ground_02.jpg',map=>{
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=1024
    const c=canvas.getContext('2d')
    if(wall){
      const rnd=randomSeq(590)
      c.fillStyle='#625443';c.fillRect(0,0,1024,1024)
      for(let j=0;j<8;j++)for(let i=0;i<4;i++){
        const sx=rnd()*640,sy=rnd()*764
        const tint='rgba(215,188,142,'+(.18+rnd()*.21)+')'
        const left=i*256-(j%2)*128
        for(const x of left<0?[left,left+1024]:[left]){
          const y=j*128
          c.drawImage(map.image,sx,sy,350,246,x+2,y+2,253,125)
          c.fillStyle=tint;c.fillRect(x+2,y+2,253,125)
          c.fillStyle='#f7deb165';c.fillRect(x+2,y+2,253,3)
          c.fillStyle='#342e264a';c.fillRect(x+2,y+123,253,4)
        }
      }
    }else{
      c.drawImage(map.image,0,0,1024,1024)
      c.fillStyle='#cfb38adc';c.fillRect(0,0,1024,1024)
      c.strokeStyle='#60482e56';c.lineWidth=3;c.strokeRect(0,0,1024,1024)
      c.strokeStyle='#fff4d454';c.strokeRect(3,3,1024,1024)
    }
    map.image=canvas
  })
  tex.colorSpace=T.SRGBColorSpace
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.anisotropy=8
  return tex
}

function floor(root,ground){
  // 每排按端坡与侧坡的等高线分割，三角形顶点共边，角落也恰好取两坡最高值。
  const pos=[],uv=[],index=[]
  const profile=[[20,3.4],[-1.2,3.4],[-8.2,0],[-308,0],[-315,3.4],[-320,3.4]]
  for(const [z,y] of profile){
    const edge=14+7*y/4.4
    for(const x of [-24,-21,-edge,edge,21,24]){
      const i=pos.length/3
      pos.push(x,Math.abs(x)>=21?4.4:y,z)
      uv.push(x/5+.5,z/5)
      if(i>=6&&i%6)index.push(i-7,i-6,i,i-7,i,i-1)
    }
  }
  const g=new T.BufferGeometry().setIndex(index)
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const slab=g.toNonIndexed()
  slab.computeVertexNormals()
  const soil=mesh(root,slab,new T.MeshLambertMaterial({map:ground}),0,0,0)
  soil.castShadow=false
  const stripe=color=>new T.MeshLambertMaterial({color,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  const white=stripe(0xffedd3),gold=stripe(amber)
  function line(x,y,z,w,d,m){
    quad(root,x,y,z,w,d,m).rotation.x=-Math.PI/2
  }
  for(const side of [-1,1]){
    line(side*21.14,4.402,-150,.17,340,gold)
    line(side*13.81,.002,-158.1,.10,299.8,white)
    for(let d=10;d<=305;d+=5){
      const len=d%25===0?1.24:.49
      line(side*(13.76-len/2),.002,-d,len,.11,d%25===0?gold:white)
    }
    line(0,3.402,side<0?-1.05:-315.15,38.7,.16,gold)
  }
}

function distancePlate(d){
  const map=canvasMap(512,192,(c,w,h)=>{
    c.fillStyle='#29302e';c.fillRect(0,0,w,h)
    c.fillStyle='#f2b43c';c.fillRect(0,h-14,w,14)
    c.fillStyle='#fff3d9';c.font='bold 151px Arial';c.textAlign='center';c.textBaseline='middle'
    c.fillText(d+' M',w/2,h*.49,w-38)
  })
  return new T.MeshBasicMaterial({map})
}
function enclose(root,stone){
  const wall=new T.MeshLambertMaterial({map:stone})
  const cap=0xb9a583,base=0x766651
  for(const side of [-1,1]){
    for(let d=-15;d<=315;d+=10)box(root,side*24.48,7.43,-d,.9,6.4,10,wall)
    box(root,side*24.5,10.74,-150,1,.22,340,cap)
    box(root,side*24.5,4.58,-150,1,.36,340,base)
    for(const z of [20.46,-320.46]){
      for(let i=0;i<3;i++)box(root,side*(4+8*i),6.91,z,8,7.1,.92,wall)
      box(root,side*12,10.56,z,24,.21,.92,cap)
    }
  }
  for(const d of [10,25,50,75,100,125,150,175,200,225,250,275,300]){
    const plate=distancePlate(d)
    for(const side of [-1,1]){
      quad(root,side*24,7.62,-d,7.6,2.58,plate).rotation.y=-side*Math.PI/2
      if(d%50===0)signal(root,side<0?-27.12:24.62,-d)
    }
  }
  tower(root,28,-69)
  tower(root,-29,-112)
  tower(root,27,-213)
  tower(root,-13,-334)
  // 近场阴影贴图只留给人形与掩体，避免围墙的长阴影在覆盖边缘突然截断。
  root.traverse(o=>{o.castShadow=false})
}
export function landscape(scene) {
  const world=group(scene),loader=new T.TextureLoader()
  const sky=loader.load('sky.jpg',tex=>{
    // 天幕只需半尺寸贴图，减少显存和首帧上传。
    const c=document.createElement('canvas')
    c.width=4096;c.height=2048
    c.getContext('2d').drawImage(tex.image,0,0,c.width,c.height)
    tex.image=c
  })
  sky.colorSpace=T.SRGBColorSpace
  const dome=new T.Mesh(new T.SphereGeometry(1080,64,32),new T.MeshBasicMaterial({map:sky,side:T.BackSide,fog:false,color:0xf3f6ff}))
  // 以场地中点布置天幕，走到最深处回望仍在相机远裁面内。
  dome.position.z=-150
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
  floor(world,terrainMap(loader,false))
  enclose(group(world),terrainMap(loader,true))
  flora(world)
  batch(world)
}
