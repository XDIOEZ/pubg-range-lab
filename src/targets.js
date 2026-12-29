import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {weapons} from './ballistics.js'
import {bodyState,available,maxPeople,postures} from './field.js'
import {samplePose} from './pose.js'
import {Trainee} from './thirdperson.js'

const up=new T.Vector3(0,1,0),axis=new T.Vector3(),origin=new T.Vector3()
const sphere=new T.Sphere(new T.Vector3(),1.58)
const world=new T.Matrix4(),projection=new T.Matrix4(),frustum=new T.Frustum()
const local=new T.Matrix4(),model=new T.Matrix4(),helper=new T.Object3D()
const rotation=new T.Quaternion(),size=new T.Vector3()
const tint=new T.Color(),color=new T.Color()
const colors={head:0xe8cd91,upper:0xbf833e,body:0xb23b2b,abdomen:0x98362c,arm:0xd6b47a,leg:0x393f37,pelvis:0x352f27,neck:0x222327,
  guard:0x151c21,boot:0x222620,cuff:0x394238}
for(const key in colors)colors[key]=new T.Color(colors[key])
const still=Object.fromEntries(postures.map(name=>[name,samplePose(name,0)]))
const {smoothstep}=T.MathUtils

function pool(scene,geometry,material,count) {
  const mesh=new T.InstancedMesh(geometry,material,count)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled=false;mesh.count=0;mesh.visible=false
  scene.add(mesh)
  return mesh
}
function put(batch,matrix,paint){
  const index=batch.count++
  batch.setMatrixAt(index,matrix)
  if(!paint)return
  const array=batch.instanceColor?.array,i=index*3
  if(array&&array[i]===Math.fround(paint.r)&&array[i+1]===Math.fround(paint.g)&&array[i+2]===Math.fround(paint.b))return
  batch.setColorAt(index,paint)
  batch.changedColor=true
}
// WebGL 只更新实际占用的连续区间，不上传为最大人数预留的空槽。
function upload(attr,n){
  attr.clearUpdateRanges()
  attr.addUpdateRange(0,n*attr.itemSize)
  attr.needsUpdate=true
}
function finish(batch){
  batch.visible=batch.count>0
  if(!batch.visible)return
  upload(batch.instanceMatrix,batch.count)
  if(batch.changedColor){
    upload(batch.instanceColor,batch.count)
    batch.changedColor=false
  }
}
function shadowMap(){
  const data=new Uint8Array(64*64*4).fill(255)
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const distance=Math.hypot(x-31.5,y-31.5)/32
    data[(y*64+x)*4+3]=185*Math.max(0,1-distance)**1.54
  }
  const map=new T.DataTexture(data,64,64)
  map.magFilter=T.LinearFilter;map.needsUpdate=true
  return map
}
function spot(batch,x,z,w,h,yaw=0){
  helper.position.set(x,.012,z)
  helper.rotation.set(-Math.PI/2,0,yaw)
  helper.scale.set(w,h,1)
  helper.updateMatrix()
  put(batch,helper.matrix)
}
function shade(batch,pose,prone,detail,shrink){
  const base=origin.setFromMatrixPosition(world)
  if(prone)spot(batch,base.x,base.z,2.67*shrink,.9*shrink,Math.atan2(world.elements[0],world.elements[2]))
  else spot(batch,base.x-.13*shrink,base.z-.03*shrink,1.39*shrink,.74*shrink,.19)
  if(detail){
    for(const leg of pose.limbs){
      const p=origin.copy(leg.foot).applyMatrix4(world)
      const spread=shrink*Math.max(.3,1.18-leg.foot.y*2)
      spot(batch,p.x,p.z,.57*spread,.54*spread)
    }
  }
}
// 中景同一骨骼的装备合并为一件，材质色写进顶点，动画只更新头、躯干和武器三组变换。
const ink=0x151d23,strap=0x484834
const equipment=[
  [
    [ink,0,-.04,0,.223,.126,.231,true],
    [0xefd394,0,.078,0,.284,.103,.322,true],
    [ink,0,.008,0,.299,.02,.34,true],
    [0x304e59,0,-.039,-.112,.203,.058,.089],
    [0x94bdc3,0,-.023,-.158,.164,.014,.006],
    [ink,0,.079,-.141,.078,.073,.032],
    ...[-1,1].map(k=>[ink,k*.137,.002,0,.056,.145,.125])
  ],
  [
    [0xc49859,0,-.361,0,.414,.233,.28,true],
    [0xb7372b,0,-.39,-.092,.355,.365,.163],
    [strap,0,-.384,.129,.376,.422,.104],
    [ink,0,-.628,.068,.39,.145,.28],
    [0x8d302a,0,-.372,.227,.34,.414,.183],
    [strap,0,-.27,.303,.298,.176,.096],
    [0x7c2622,0,-.449,.302,.308,.153,.108],
    [ink,0,-.275,.352,.18,.079,.015],
    ...[-1,1].flatMap(k=>[
      [strap,k*.137,-.259,.006,.066,.225,.309],
      [0x73211d,k*.13,-.308,-.174,.065,.134,.037],
      [ink,k*.119,-.364,.356,.033,.344,.016]
    ])
  ],
  [
    [0x313a42,0,-.01,-.24,.089,.109,.681],
    [ink,0,0,-.68,.039,.049,.258],
    [ink,0,-.122,-.286,.058,.18,.088],
    [ink,0,.076,-.239,.065,.069,.114]
  ]
]
const identity=new T.Quaternion()
function rigid(parts){
  return mergeGeometries(parts.map(([paint,x,y,z,w,h,d,rounded])=>{
    const mesh=rounded?proxy():new T.BoxGeometry()
    mesh.scale(w,h,d).translate(x,y,z)
    const rgb=new Float32Array(mesh.attributes.position.count*3)
    color.setHex(paint)
    for(let i=0;i<rgb.length;i+=3)color.toArray(rgb,i)
    return mesh.setAttribute('color',new T.BufferAttribute(rgb,3))
  }))
}
function attach(part,at,turn){
  local.makeRotationFromQuaternion(turn).setPosition(at)
  put(part,model.multiplyMatrices(world,local),tint)
}
function simple(batch,pose,gear){
  const [left,right]=pose.limbs
  if(gear){
    attach(gear[0],pose.head,identity)
    attach(gear[1],pose.origin,pose.trunk)
    attach(gear[2],pose.weapon,pose.gun)
    for(const leg of pose.limbs){
      origin.copy(leg.knee);origin.z-=.025
      size.set(.184,.103,.192)
      local.compose(origin,identity,size)
      put(batch,model.multiplyMatrices(world,local),color.copy(colors.guard).multiply(tint))
    }
  }
  for(const {a,b,r,zone} of pose.capsules){
    if(gear&&zone!=='leg'&&zone!=='arm')continue
    const len=axis.subVectors(b,a).length()
    origin.lerpVectors(a,b,.5)
    rotation.setFromUnitVectors(up,axis.normalize())
    const sleeve=zone==='arm'&&(a===left.elbow||a===right.elbow)
    const foot=zone==='leg'&&len<.18
    if(foot)size.set(.158,.156,.158)
    else size.set(r*2,len*.5+r,r*2)
    local.compose(origin,rotation,size)
    const paint=foot?colors.boot:sleeve?colors.cuff:colors[zone]
    put(batch,model.multiplyMatrices(world,local),color.copy(paint).multiply(tint))
  }
}
// 六边形环与两个弧顶，共 24 面；保留头盔和肢体的圆润端部。
function proxy(){
  const g=new T.SphereGeometry(.5,6,3),p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const y=p.getY(i)
    p.setXYZ(i,p.getX(i)*2/Math.sqrt(3),Math.sign(y)*(Math.abs(y)>.4?1:.73),p.getZ(i)*2/Math.sqrt(3))
  }
  return g
}

// 击倒后停在命中地点，收膝俯身。仅改变当前帧的外观，复活与命中仍由 field 负责。
function lower(pose,age,stance){
  const mix=smoothstep(age,0,.31)
  const rest=still.prone
  const blend=(v,dst)=>v.clone().lerp(dst,mix)
  pose.capsules=pose.capsules.map(({a,b,r,zone},i)=>({
    a:blend(a,rest.capsules[i].a),b:blend(b,rest.capsules[i].b),r,zone
  }))
  for(const name of ['head','origin','weapon'])pose[name].lerp(rest[name],mix)
  pose.trunk.slerp(rest.trunk,mix);pose.gun.slerp(rest.gun,mix)
  for(let i=0;i<2;i++){
    const a=pose.limbs[i],b=rest.limbs[i]
    if(stance==='stand')a.knee.z-=.24*Math.sin(mix*Math.PI)
    for(const name of ['shoulder','elbow','palm','hip','knee','foot'])a[name].lerp(b[name],mix)
    a.boot.slerp(b.boot,mix)
  }
  return mix
}

export class Targets{
  constructor(scene) {
    const actor=this.actor=new Trainee(new T.Group(),'target')
    actor.equip(weapons[0],{scope:0,mag:0,grip:0,stock:0,muzzle:0})
    const parts=new Map()
    this.nodes=[]
    actor.root.traverseVisible(o=>{
      if(!o.isMesh||o===actor.flash)return
      if(!parts.has(o.geometry))parts.set(o.geometry,pool(scene,o.geometry,o.material,maxPeople*2))
      this.nodes.push({mesh:o,batch:parts.get(o.geometry)})
    })
    this.matrices=this.nodes.map(n=>n.mesh.matrixWorld)
    this.people=pool(scene,proxy(),new T.MeshLambertMaterial(),maxPeople*16)
    const gearMaterial=new T.MeshLambertMaterial({vertexColors:true})
    this.gear=equipment.map(parts=>pool(scene,rigid(parts),gearMaterial,maxPeople))
    const shadeMaterial=new T.MeshBasicMaterial({map:shadowMap(),color:0x251b11,transparent:true,depthWrite:false})
    this.shadows=pool(scene,new T.PlaneGeometry(1,1),shadeMaterial,maxPeople*3)
    this.arrow=pool(scene,new T.ConeGeometry(.13,.23,4),new T.MeshBasicMaterial({color:0xffbd18}),1)
    this.pools=[...parts.values(),...this.gear,this.people,this.shadows]
    this.staticRig={}
    for(const stance of postures)this.staticRig[stance]=this.rig(still[stance],stance==='prone').map(m=>m.clone())
    this.entries=[]
  }
  rig(pose,flat){
    this.actor.applyPose(pose,flat)
    this.actor.root.updateMatrixWorld(true)
    return this.matrices
  }
  putActor(entry){
    const {o,state,level,active,age,pulse,time,down}=entry
    const pose=o.speed||down?samplePose(o.stance,time,state.speed,state.phase):still[o.stance]
    const fall=down?lower(pose,age,o.stance):0
    const fade=down?smoothstep(age,.31,.49):0
    const flat=o.stance==='prone'||fall>.55
    const size=1-.94*fade
    world.makeRotationY(state.yaw)
    if(fade)world.scale(axis.setScalar(size))
    world.setPosition(state.x,0,-o.d)
    shade(this.shadows,pose,flat,level>1,size)
    tint.setHex(active?0xffe179:0xffffff)
    tint.multiplyScalar((1+pulse*.98)*(1-fall*.39))
    if(level===3){
      const matrices=o.speed||down?this.rig(pose,flat):this.staticRig[o.stance]
      for(let j=0;j<matrices.length;j++)put(this.nodes[j].batch,model.multiplyMatrices(world,matrices[j]),tint)
    }else simple(this.people,pose,level===2&&this.gear)
  }
  update(s,camera,height){
    const roster=s.people
    let dirty=this.roster!==roster
    if(dirty){
      this.roster=roster
      // 实战的红队由 Arena 独立绘制。
      this.entries=roster.filter(o=>!o.enemy).map(o=>({o,level:0,state:bodyState(o,s.t,s.p.motion)}))
    }
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const focal=height*camera.projectionMatrix.elements[5]*.5
    let arrow=false
    for(const entry of this.entries){
      const {o}=entry
      const age=s.t-o.downAt,down=age>=0&&age<.49,time=down?o.downAt:s.t
      const moved=o.speed&&entry.time!==time
      if(moved)entry.state=bodyState(o,time,s.p.motion)
      const {x}=entry.state
      const z=-o.d,prone=o.stance==='prone'
      sphere.center.set(x,prone?.31:.87,z)
      let level=0,distance
      if((available(o,s.t)||down)&&frustum.intersectsSphere(sphere)){
        distance=camera.position.distanceTo(sphere.center)
        // 窄屏保留最近一排的装备细节。阈值留出回差，避免走动时频繁切换。
        const px=1.8*Math.max(650,focal)/distance
        level=px>(entry.level===3?95:105)?3:px>(entry.level>=2?23:26)?2:1
      }
      const active=s.p.mode===2&&o.id===s.focus&&!down
      const hit=s.t-o.lastHit
      const pulse=hit>=0&&hit<.16?(1-hit/.16)**2:0
      dirty ||= level!==entry.level||level>0&&(moved||entry.active!==active||entry.pulse!==pulse||entry.down!==down||down&&entry.age!==age)
      entry.time=time;entry.level=level;entry.active=active;entry.age=age;entry.pulse=pulse;entry.down=down
      if(active&&level){
        const size=Math.max(1,distance/focal*26)
        const m=this.arrow
        arrow=true
        const y=(prone?.66:o.stance==='crouch'?1.43:1.97)+size*.13+Math.sin(s.t*5)*.04
        m.count=1
        if(m.position.x!==x||m.position.y!==y||m.position.z!==z||m.scale.x!==size){
          m.position.set(x,y,z)
          m.scale.setScalar(size)
          m.rotation.x=Math.PI
        }
      }
    }
    this.arrow.visible=arrow
    // 镜头小幅移动但可见集合与细节层级不变时，完全复用上一帧缓冲。
    if(!dirty)return
    for(const batch of this.pools)batch.count=0
    for(const e of this.entries)if(e.level)this.putActor(e)
    for(const batch of this.pools)finish(batch)
  }
  dispose(){
    this.actor.releaseGun()
    for(const mesh of [...this.pools,this.arrow]){mesh.removeFromParent();mesh.dispose()}
    for(const mesh of this.gear)mesh.geometry.dispose()
    this.gear[0].material.dispose()
    for(const mesh of [this.people,this.shadows,this.arrow]){
      mesh.geometry.dispose();mesh.material.map?.dispose();mesh.material.dispose()
    }
  }
}
