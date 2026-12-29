import * as T from 'three'
import {canvasMap,mesh,quad,randomSeq} from './mesh.js'
const rnd=randomSeq(65142)
// 远处山脊逐层淡入天色，近处树冠由同一组枝条逐级分叉绘制。
function mountains(parent,z,height,base,shade) {
  const cols=360,rows=14
  const geometry=new T.PlaneGeometry(1900,1,cols,rows)
  const pos=geometry.attributes.position,colors=[]
  const temp=new T.Color()
  for(let i=0;i<=cols;i++){
    const x=pos.getX(i)
    const peak=height*(.82+.19*Math.sin(i*.094+z)+.07*Math.cos(i*.27)+.07*rnd())
    for(let j=0;j<=rows;j++){
      const k=i+j*(cols+1), v=j/rows
      const y=(1-v)*peak-8
      pos.setXYZ(k,x+3*rnd(),y,-rnd()*3-8*Math.cos(i/6)+v*42)
      temp.setHex(base).lerp(new T.Color(shade),Math.min(1,v*1.5)).multiplyScalar(.92+.13*rnd())
      colors[3*k]=temp.r;colors[3*k+1]=temp.g;colors[3*k+2]=temp.b
    }
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.computeVertexNormals()
  const ob=mesh(parent,geometry,new T.MeshBasicMaterial({vertexColors:true,fog:false}),0,0,z)
  ob.castShadow=false
}
function pine(type) {
  const map=canvasMap(400,768,c=>{
    c.fillStyle='#392e27'
    c.beginPath();c.moveTo(192,768);c.lineTo(201,30);c.lineTo(210,768);c.fill()
    for(let i=0;i<166;i++){
      const y=648-i*3.7
      const sign=rnd()<.5?-1:1
      const length=(y*.26+12)*(.35+.69*rnd())
      const dy=rnd()*.35-.23
      const a=['#202c24','#26392b','#344831','#485739','#424e2d','#627342','#82904a']
      c.strokeStyle='#302e22';c.lineWidth=2
      c.beginPath();c.moveTo(200,y);c.lineTo(200+length*sign,y+length*dy);c.stroke()
      for(let j=0;j<length;j+=2){
        const x=200+j*sign,y1=y+dy*j+Math.sin(j/length*Math.PI)*8
        const shade=1.8*(j/length)+rnd()*2.6+Number(sign>0)*1.1+type*.3
        for(let k=0;k<4;k++){
          const h=(.45+rnd()*.65)*(27-14*(j/length))
          c.fillStyle=a[Math.min(a.length-1,Math.floor(shade+k*.4))]
          c.beginPath();c.moveTo(x-3,y1);c.lineTo(x+h*sign*(rnd()-.15),y1-h);c.lineTo(x+3,y1+3);c.fill()
        }
      }
    }
  })
  return new T.MeshLambertMaterial({map,alphaTest:.4,side:T.DoubleSide,emissive:0x101511})
}
export function flora(root) {
  mountains(root,-715,179,0xcedaea,0x96afc7)
  mountains(root,-550,111,0x859cad,0x93a9b3)
  mountains(root,-455,73,0x607984,0x95a59f)
  const trees=[pine(0),pine(1),pine(2)]
  function tree(x,z,size){
    const m=trees[Math.floor(rnd()*3)]
    const ob=quad(root,x,size*.48,z,size*.56,size,m)
    ob.rotation.y=Math.atan2(-x,-z)+rnd()*.65-.325
    if(z>-335)quad(root,x,size*.48,z,size*.52,size,m).rotation.y=ob.rotation.y+Math.PI/2
  }
  for(let j=0;j<320;j++)tree((rnd()-.5)*520,-340-rnd()*70,14+rnd()*36)
  for(let j=0;j<100;j++)tree((rnd()-.5)*176,39+rnd()*36,9+rnd()*24)
  for(const side of [-1,1]) {
    for(let j=0;j<220;j++){
      const z=28-rnd()**1.35*375
      const x=side*(35+rnd()*45)
      tree(x,z,10+rnd()*19)
    }
  }
}
