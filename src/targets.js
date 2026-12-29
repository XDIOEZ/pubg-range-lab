import * as T from 'three'
import {weapons} from './ballistics.js'
import {bodyState,available,maxPeople} from './field.js'
import {samplePose} from './pose.js'
import {Trainee} from './thirdperson.js'
import {canvasMap} from './mesh.js'

const up=new T.Vector3(0,1,0),axis=new T.Vector3(),origin=new T.Vector3()
const sphere=new T.Sphere(new T.Vector3(),1.5)
const local=new T.Matrix4(),world=new T.Matrix4(),projection=new T.Matrix4(),frustum=new T.Frustum()
const helper=new T.Object3D()
const white=new T.Color(0xffffff),gold=new T.Color(0xffe179)
const colors={head:0xf1ce89,upper:0xd6a060,body:0xc84a31,abdomen:0xa1372b,arm:0xc7965e,leg:0x423f3c,pelvis:0x3b342b,neck:0x423735}
for(const key in colors)colors[key]=new T.Color(colors[key])

function pool(scene,geometry,material,count) {
  const mesh=new T.InstancedMesh(geometry,material,count)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled=false;mesh.count=0
  scene.add(mesh)
  return mesh
}
function put(batch,matrix,color){
  if(color)batch.setColorAt(batch.count,color)
  batch.setMatrixAt(batch.count++,matrix)
}
// 近处共用完整骨骼模型，远处以同一组肢体截面绘制，放大后自动恢复细节。
export class Targets{
  constructor(scene) {
    const actor=this.actor=new Trainee(new T.Group(),'target')
    actor.equip(weapons[0],{scope:0,mag:0,grip:0,stock:0,muzzle:0})
    this.parts=new Map()
    actor.root.traverse(o=>{
      if(o.isMesh&&!this.parts.has(o.geometry))this.parts.set(o.geometry,pool(scene,o.geometry,o.material,maxPeople*2))
    })
    this.people=pool(scene,new T.CapsuleGeometry(.5,1,2,6),new T.MeshLambertMaterial(),maxPeople*24)
    const map=canvasMap(64,64,ctx=>{
      const g=ctx.createRadialGradient(32,32,0,32,32,32)
      g.addColorStop(0,'#26160be7');g.addColorStop(.6,'#26160b7d');g.addColorStop(1,'#26160b00')
      ctx.fillStyle=g;ctx.fillRect(0,0,64,64)
    })
    this.shadows=pool(scene,new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),maxPeople)
    this.arrow=pool(scene,new T.ConeGeometry(.13,.23,4),new T.MeshBasicMaterial({color:0xffbd18}),1)
    this.pools=[...this.parts.values(),this.people,this.arrow,this.shadows]
  }
  update(s,camera,height){
    for(const batch of this.pools)batch.count=0
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const focal=height*camera.projectionMatrix.elements[5]*.5
    const actor=this.actor
    for(const o of s.people){
      if(!available(o,s.t))continue
      const state=bodyState(o,s.t,s.p.motion)
      const {x,yaw,speed,phase}=state,z=-o.d
      sphere.center.set(x,.87,z)
      if(!frustum.intersectsSphere(sphere))continue
      const distance=camera.position.distanceTo(sphere.center)
      const prone=o.stance==='prone'
      const active=s.p.mode===2&&s.focus===o.id
      const color=active?gold:white
      helper.position.set(x-.13,.02,z-.03)
      helper.rotation.set(-Math.PI/2,0,prone?yaw+Math.PI/2:.1)
      helper.scale.set(prone?2.8:1.45,prone?.96:.7,1)
      helper.updateMatrix()
      put(this.shadows,helper.matrix)
      if(active){
        helper.position.set(x,(prone?.74:o.stance==='crouch'?1.48:2.04)+Math.sin(s.t*5)*.04,z)
        helper.rotation.set(Math.PI,0,0)
        helper.scale.setScalar(Math.max(1,distance/focal*30));helper.updateMatrix()
        put(this.arrow,helper.matrix)
      }
      if(focal*1.8/distance>37){
        actor.targetPose(o.stance,s.t,speed,phase)
        actor.root.position.set(x,0,z);actor.root.rotation.y=yaw
        actor.root.updateMatrixWorld(true)
        actor.root.traverseVisible(m=>{if(m.isMesh)put(this.parts.get(m.geometry),m.matrixWorld,color)})
      }else{
        const pose=samplePose(o.stance,s.t,speed,phase)
        world.makeRotationY(yaw).setPosition(x,0,z)
        for(const {a,b,r,zone} of pose.capsules){
          const len=axis.subVectors(b,a).length()
          origin.lerpVectors(a,b,.5)
          helper.quaternion.setFromUnitVectors(up,axis.normalize())
          helper.scale.set(r*2,len*.5+r,r*2)
          local.compose(origin,helper.quaternion,helper.scale)
          put(this.people,local.premultiply(world),colors[zone])
        }
      }
    }
    for(const batch of this.pools){
      batch.visible=!!batch.count
      if(batch.count){
        batch.instanceMatrix.needsUpdate=true
        if(batch.instanceColor)batch.instanceColor.needsUpdate=true
      }
    }
  }
}
