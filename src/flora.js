import * as T from 'three'
import {canvasMap,mesh,quad,randomSeq} from './mesh.js'

// 将平滑噪声按山坡方向拉长，用一张小贴图保留远近山石的明暗纹理。
function rocks(){
  const rnd=randomSeq(864),side=256
  const values=new Float32Array(side*side),data=new Uint8ClampedArray(side*side*4)
  for(let n=4;n<=256;n*=2){
    const scale=n/side,layer=Float32Array.from({length:n*n},()=>2*rnd()-1)
    for(let y=0;y<side;y++)for(let x=0;x<side;x++){
      const i=x*scale,j=y*scale,u=i%1,v=j%1
      const a=i|0,b=(a+1)%n,k=(j|0)*n,l=(k+n)%layer.length
      const low=layer[k+a]*(1-u)+layer[k+b]*u
      values[y*side+x]+=low*(1-v)+(layer[l+a]*(1-u)+layer[l+b]*u)*v
    }
  }
  for(let i=0;i<values.length;i++){
    const value=226+17*(values[i]-values[(i+3)%values.length])
    data[4*i]=data[4*i+1]=data[4*i+2]=value
    data[4*i+3]=255
  }
  const tex=new T.DataTexture(new Uint8Array(data.buffer),side,side)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=true;tex.needsUpdate=true
  return tex
}
// 山脊围合整个场地。三层共享一个网格，褶皱的受光面、雪线与谷雾只在创建时计算。
function mountains(root) {
  const cols=596,rows=5
  const g=new T.PlaneGeometry(1,1,cols,rows)
  const pos=g.attributes.position,colors=[],sun=new T.Vector3(35,45,21).normalize()
  const normal=new T.Vector3(),paint=new T.Color(),snow=new T.Color(0xf3f2e9)
  const layers=[
    [596,181,0x8fa7bc,0xc0d2dc,3.5],
    [437,121,0x6b8b9b,0xb4c9ce,1.6],
    [328,74,0x526d6b,0x9bb7b0,5.2]
  ]
  const positions=[],indices=[],uv=[]
  for(const [radius,height,peak,fog,phase] of layers){
    const offset=positions.length/3
    const top=new T.Color(peak),haze=new T.Color(fog)
    for(let i=0;i<=cols;i++){
      const a=i*Math.PI*2/cols, s=Math.sin(a),c=Math.cos(a)
      const ridge=.78+.15*Math.sin(a*7+phase)+.084*Math.cos(a*19-phase)+.044*Math.sin(a*49+phase)+.019*Math.cos(a*118)
      for(let j=0;j<=rows;j++){
        const v=j/rows,t=a+phase+.04*v
        const fold=22*Math.sin(t*10)+9*Math.cos(t*28)+4*Math.sin(t*62+v)+1.7*Math.sin(t*157+v*4)
        const r=radius+fold-v*height*.54
        pos.setXYZ(i+j*(cols+1),s*r,(1-v)*ridge*height-7,-c*r)
      }
    }
    g.computeVertexNormals()
    for(let i=0;i<pos.count;i++){
      const v=Math.floor(i/(cols+1))/rows
      const light=normal.fromBufferAttribute(g.attributes.normal,i).dot(sun)
      paint.copy(top)
      if(height===181){
        const frost=T.MathUtils.smoothstep(pos.getY(i)/height+.15*normal.y,.75,1.13)
        paint.lerp(snow,frost*.71)
      }
      paint.multiplyScalar(.87+.32*light).lerp(haze,.11+.73*v).multiplyScalar(1.105)
      uv.push(i%(cols+1)/cols*Math.round(radius/90)+.26*v+.07*normal.x,v*.52)
      colors.push(paint.r,paint.g,paint.b)
      positions.push(pos.getX(i),pos.getY(i),pos.getZ(i))
    }
    for(const i of g.index.array)indices.push(i+offset)
  }
  const ring=new T.BufferGeometry().setIndex(indices)
  ring.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  ring.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  ring.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  mesh(root,ring,new T.MeshBasicMaterial({vertexColors:true,fog:false,map:rocks()}),0,0,-150).castShadow=false
}
function pine(type,rnd) {
  const map=canvasMap(320,608,c=>{
    c.scale(.8,.79)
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
  return new T.MeshBasicMaterial({map,alphaTest:.41,side:T.DoubleSide,color:0xf0f6ea})
}
export function flora(root) {
  mountains(root)
  const rnd=randomSeq(65142)
  const trees=[0,1,2].map(i=>pine(i,rnd))
  function tree(x,z,size){
    const m=trees[Math.floor(rnd()*3)]
    const ob=quad(root,x,size*.48,z,size*.56,size,m)
    ob.rotation.y=Math.atan2(-x,-z)+rnd()*.65-.325
    if(Math.abs(x)<54&&z>-335)quad(root,x,size*.48,z,size*.52,size,m).rotation.y=ob.rotation.y+Math.PI/2
  }
  for(let j=0;j<268;j++)tree((rnd()-.5)*520,-340-rnd()*70,14+rnd()*36)
  for(let j=0;j<76;j++)tree((rnd()-.5)*176,39+rnd()*36,9+rnd()*24)
  for(const side of [-1,1]) {
    for(let j=0;j<178;j++){
      const z=28-rnd()**1.35*375
      const x=side*(35+rnd()*45)
      tree(x,z,10+rnd()*19)
    }
  }
}
