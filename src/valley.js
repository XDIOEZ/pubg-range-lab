import * as T from 'three'
import {group,box,quad,cylinder,canvasMap,label,batch,randomSeq,mesh} from './mesh.js'
import {flora} from './flora.js'
import {groundHeight} from './grounds.js'
const steel=0x353f40,black=0x232625,amber=0xf4ae32,oxide=0xb34a29
function tower(root,x,z,sign){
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
  quad(t,0,6.86,1.585,2.3,.73,sign)
}
// 旗面共用几何与材质，批处理后所有旗帜只提交一次。
function flags(root){
  const cloth=new T.MeshLambertMaterial({color:0xdc421b,side:T.DoubleSide})
  const flag=new T.PlaneGeometry(3,1.3,12,2)
  const a=flag.attributes.position
  for(let i=0;i<a.count;i++){
    const x=a.getX(i)+1.5
    a.setZ(i,Math.sin(x*4)*.23);a.setY(i,a.getY(i)-.13*x)
  }
  flag.computeVertexNormals()
  const h=14.1
  for(const x of [-27.12,24.62])for(let d=50;d<=300;d+=50){
    cylinder(root,x,h*.5,-d,.047,h,steel)
    cylinder(root,x,h,-d,.075,.1,amber)
    mesh(root,flag,cloth,x+1.51,h-.74,-d)
  }
}

// 原有两张地表贴图分别用作细砂底纹与砌石表面，浅色接缝保留距离感。
function terrainMap(loader,wall){
  const tex=loader.load(wall?'concrete.webp':'rock_ground_02.webp',map=>{
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=1024
    const c=canvas.getContext('2d')
    if(wall){
      const rnd=randomSeq(590)
      c.fillStyle='#625443';c.fillRect(0,0,1024,1024)
      for(let j=0;j<8;j++)for(let i=0;i<4;i++){
        const sx=rnd()*640,sy=rnd()*764
        const tint='rgba(215,188,142,'+(.18+rnd()*.15)+')'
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
      c.fillStyle='#d9b789c2';c.fillRect(0,0,1024,1024)
      c.strokeStyle='#60482e32';c.lineWidth=3;c.strokeRect(0,0,1024,1024)
      c.strokeStyle='#fff4d438';c.strokeRect(3,3,1024,1024)
    }
    map.image=canvas
  })
  tex.colorSpace=T.SRGBColorSpace
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.anisotropy=8
  return tex
}

function surface(root,texture){
  const pos=[],uv=[],colors=[],index=[]
  function vertex(x,y,z,u,v,r,g,b,stride){
    const i=pos.length/3
    pos.push(x,y,z);uv.push(u,v);colors.push(r,g,b)
    if(stride)index.push(i-stride-1,i-stride,i,i-stride-1,i,i-1)
  }
  function create(){
    const g=new T.BufferGeometry().setIndex(index)
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    const slab=g.toNonIndexed()
    slab.computeVertexNormals()
    return mesh(root,slab,new T.MeshLambertMaterial({map:texture,vertexColors:true}),0,0,0)
  }
  return {vertex,create}
}
const smooth=T.MathUtils.smoothstep
function floor(root,ground){
  // 细分边始终落在真实坡面交线。将右墙遮阳、坡脚积尘和贴墙暗部烘进顶点色。
  const soilGrid=surface(root,ground)
  const rows=[20,19.6,18,16,14,11,6,1,-1.2,-3.8,-6.8,-8.2,-9.4]
  for(let z=-12;z>-307;z-=5)rows.push(z)
  rows.push(-307,-308,-310.8,-313,-315,-317,-319.5,-320)
  for(const [j,z] of rows.entries()){
    const edge=14+7*groundHeight(0,z)/4.4
    const side=[edge*.31,edge*.57,edge*.86,edge-.55,edge]
    for(const a of [.12,.35,.46,.56,.74,1])side.push(edge+(21-edge)*a)
    side.push(22.55,23.56,24)
    const n=side.length
    for(let k=-n;k<=n;k++){
      const x=k?Math.sign(k)*side[Math.abs(k)-1]:0,y=groundHeight(x,z)
      const gap=Math.min(24-Math.abs(x),20-z,320+z)
      const toe=Math.min(Math.abs(Math.abs(x)-edge),Math.abs(z+8.2),Math.abs(z+308))
      const sun=Math.min(y+(24-x)*45/35-10.85,y+(20-z)*45/21-10.67)
      const shade=1-smooth(sun,-.48,.55)
      const occlusion=.34*(1-smooth(gap,0,1.55))+.085*(1-smooth(toe,0,.96))
      const mottling=.031*Math.sin(z*.19+x*.32)+.021*Math.cos(x*1.45+z*.72)
      const base=1-occlusion+mottling
      soilGrid.vertex(x,y,z,x/5+.5,z/5,base*(1-.42*shade),base*(1-.33*shade),base*(1-.13*shade),j&&k>-n?n*2+1:0)
    }
  }
  const soil=soilGrid.create()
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

// 四面墙共用贴图和网格，顶沿与底沿按日照和背阴着色，避免相同砖纹整段重复。
function stoneWalls(root,stone){
  const wall=surface(root,stone),rnd=randomSeq(290)
  function face(cx,cz,nx,nz,w,y0,h){
    const cols=Math.ceil(w/3.5),rows=[0,.06,.22,.49,.76,.94,.988,1]
    for(const [j,v] of rows.entries())for(let i=0;i<=cols;i++){
      const u=i/cols,p=w*(u-.5)
      const light=.98+.088*Math.sin(p*.14)+.068*(rnd()-.5)
      const edge=.32*(1-smooth(v,0,.19))+.22*smooth(v,.94,1)+.17*(1-smooth(w*Math.min(u,1-u),0,3))
      wall.vertex(cx+p*nz,y0+h*v,cz-p*nx,u*w/10,v,light-edge,light-edge,light-edge*.9,j&&i?cols+1:0)
    }
  }
  for(const side of [-1,1])face(side*24,-150,-side,0,340,4.76,5.87)
  face(0,20,0,-1,48,3.36,7.1)
  face(0,-320,0,1,48,3.36,7.1)
  wall.create()
}
function plates(root,distances){
  // 共用号牌图集，预留边缘防止远处缩小时相邻数字串色。
  const rows=Math.ceil(distances.length/2),width=512,height=160
  const map=canvasMap(2*width,height*rows,c=>{
    c.fillStyle='#29302e';c.fillRect(0,0,width*2,height*rows)
    c.font='900 122px Arial';c.textAlign='center';c.textBaseline='middle'
    for(const [i,d] of distances.entries()){
      const x=i%2*width,y=(i>>1)*height
      c.fillStyle='#f2b43c';c.fillRect(x,y+141,width,15)
      c.fillStyle='#fff3d9';c.fillText(d+' M',x+width/2,y+76,width-50)
    }
  })
  const pos=[],uv=[],index=[]
  for(const [i,d] of distances.entries())for(const side of [-1,1]){
    const k=pos.length/3,u=i%2*.5,v=1-(i>>1)/rows
    for(const j of [-1,1])for(const s of [-1,1]){
      pos.push(side*23.983,7.62+j*1.29,-d+s*side*3.8)
      uv.push(u+.25+s*.241,v-(.5-j*.461)/rows)
    }
    index.push(k,k+1,k+2,k+2,k+1,k+3)
  }
  const geo=new T.BufferGeometry().setIndex(index)
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  mesh(root,geo,new T.MeshBasicMaterial({map,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}),0,0,0)
}
function enclose(root,stone){
  const cap=0xb9a583,base=0x766651
  stoneWalls(root,stone)
  flags(root)
  for(const side of [-1,1]){
    box(root,side*24.5,10.74,-150,1,.22,340,cap)
    box(root,side*24.5,4.58,-150,1,.36,340,base)
    for(const z of [20.46,-320.46])box(root,side*12,10.56,z,24,.21,.92,cap)
  }
  plates(root,[10,25,50,75,100,125,150,175,200,225,250,275,300])
  const sign=label('CONTROL','#222a2c','#ffffff',88)
  sign.transparent=false
  for(const [x,z] of [[28,-69],[-29,-112],[27,-213],[-13,-334]])tower(root,x,z,sign)
  // 近场阴影贴图只留给人形与掩体，避免围墙的长阴影在覆盖边缘突然截断。
  root.traverse(o=>{o.castShadow=false})
}
export function landscape(scene) {
  const world=group(scene),loader=new T.TextureLoader()
  // 发布包已按显示尺寸压缩，省去 8K 解码和首帧缩放。
  const sky=loader.load('sky.webp')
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
