import * as T from 'three'
import {randomSeq} from './mesh.js'
import {groundHeight} from './grounds.js'
import {battleLine} from './combat.js'

const roll=randomSeq(73),unit=new T.Vector3(0,0,1),helper=new T.Object3D()
const colors={wall:[0xb7a48a,0x847969],ground:[0xe4c08c,0xa5845a],cover:[0xffbe54,0xffea99]}
const chip=new T.Color()

// 取命中面的外法线，贴花沿坡面或掩体表面铺开。
function normalAt({material,impactPoint:{x,y,z}},blocks){
  const n=new T.Vector3()
  if(material==='ground'){
    const h=(a,b)=>groundHeight(x+a,z+b)
    return n.set(h(-.02,0)-h(.02,0),.04,h(0,-.02)-h(0,.02)).normalize()
  }
  if(material==='wall')return Math.abs(x)>23.99?n.set(-Math.sign(x),0,0):n.set(0,0,z<0?1:-1)
  for(const b of blocks){
    const dx=x-b.x,dz=z+b.z+battleLine
    if(Math.abs(dx)>b.w/2+.001||Math.abs(dz)>b.depth/2+.001)continue
    if(y>=b.h-.001)return n.set(0,1,0)
    return Math.abs(dx)>=b.w/2-.001?n.set(Math.sign(dx),0,0):n.set(0,0,Math.sign(dz))
  }
  return n.set(0,1,0)
}

export class ImpactFx{
  constructor(scene){
    const pool=(geometry,material,limit)=>{
      const batch=new T.InstancedMesh(geometry,material,limit)
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
      batch.frustumCulled=false
      scene.add(batch)
      return batch
    }
    this.marks=pool(new T.CircleGeometry(1,9),new T.MeshBasicMaterial({color:0x35291c,opacity:.73,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}),48)
    this.dust=pool(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial(),48*6)
    this.clear()
  }
  clear(){
    this.stops=[]
    this.marks.visible=this.dust.visible=false
    this.lastStop=null
  }
  show(hit,s){
    const palette=colors[hit.material]
    if(!palette)return
    const normal=normalAt(hit,s.combat?.blocks)
    const {x,y,z}=hit.impactPoint
    const at=new T.Vector3(x,y,z).addScaledVector(normal,hit.material==='cover'?.036:.006)
    const size=.022+roll()*.018
    const spark=hit.material==='cover'
    const bits=Array.from({length:6},(_,i)=>({
      speed:new T.Vector3(roll()-.5,roll()-.35,roll()-.5).addScaledVector(normal,.38+roll()).multiplyScalar(spark?3.2:1.7),
      color:palette[i%2],time:.15+roll()*.19
    }))
    if(this.stops.length===48)this.stops.shift()
    this.stops.push({at,normal,size,spark,bits,t:s.t})
  }
  update(t){
    if(!this.stops.length)return
    const {marks,dust,stops}=this
    // 碎屑落定后复用弹孔矩阵，直至新增或进入消隐期。
    if(this.lastStop===stops.at(-1)&&!dust.visible&&t-stops[0].t<11)return
    this.lastStop=stops.at(-1)
    marks.count=dust.count=0
    while(stops.length&&t-stops[0].t>=12)stops.shift()
    for(const stop of stops){
      const {at,normal,size,spark,bits}=stop,age=t-stop.t
      helper.position.copy(at)
      helper.quaternion.setFromUnitVectors(unit,normal)
      helper.scale.setScalar(size*Math.min(1,12-age))
      helper.updateMatrix()
      marks.setMatrixAt(marks.count++,helper.matrix)
      if(age>.34)continue
      for(const {speed,color,time} of bits){
        const u=1-age/time
        if(u<=0)continue
        helper.position.copy(at).addScaledVector(speed,age)
        helper.position.y-=4.9*age*age
        helper.quaternion.setFromUnitVectors(unit,helper.scale.copy(speed).normalize())
        helper.scale.set(size*.42*u,size*.42*u,size*(spark?2.8:.94)*u)
        helper.updateMatrix()
        dust.setColorAt(dust.count,chip.setHex(color))
        dust.setMatrixAt(dust.count++,helper.matrix)
      }
    }
    for(const batch of [marks,dust]){
      batch.visible=batch.count>0
      if(!batch.visible)continue
      for(const attr of [batch.instanceMatrix,batch.instanceColor])if(attr){
        attr.clearUpdateRanges()
        attr.addUpdateRange(0,batch.count*attr.itemSize)
        attr.needsUpdate=true
      }
    }
  }
}
