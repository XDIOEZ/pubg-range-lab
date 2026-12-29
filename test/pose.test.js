import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Vector3,PerspectiveCamera} from 'three'
import {Trainee,ThirdPerson} from '../src/thirdperson.js'
import {samplePose} from '../src/pose.js'
import {groundHeight} from '../src/grounds.js'

function actor(scene){
  const target=new Trainee(scene,'target')
  target.equip({slug:'m416'},{scope:0,mag:0})
  return target
}
const same=(a,b)=>assert.ok(a.distanceTo(b)<1e-8)
const world=(mesh,y=0)=>new Vector3(0,y,0).applyMatrix4(mesh.matrixWorld)

test('站、蹲、伏地的头和四肢渲染端点与判定骨骼一致',()=>{
  const rig=actor(new Scene())
  for(const stance of ['stand','crouch','prone'])for(const speed of [0,.85,3.2])for(let i=0;i<10;i++){
    const args=[stance,i*.09,speed,.7]
    const pose=samplePose(...args)
    rig.targetPose(...args)
    rig.root.updateMatrixWorld()
    same(world(rig.head),pose.head)
    rig.sides.forEach(({arm,leg,palm,foot},idx)=>{
      const b=pose.limbs[idx]
      same(world(arm[0]),b.shoulder);same(world(arm[0],1),b.elbow)
      same(world(arm[1]),b.elbow);same(world(arm[1],1),b.palm)
      same(world(palm),b.palm)
      same(world(leg[0]),b.hip);same(world(leg[0],1),b.knee)
      same(world(leg[1]),b.knee);same(world(leg[1],1),b.foot)
      same(world(foot),b.foot)
      assert.ok(pose.capsules.some(c=>c.a===b.shoulder&&c.b===b.elbow))
      assert.ok(pose.capsules.some(c=>c.a===b.knee&&c.b===b.foot))
      if(stance==='prone'){
        assert.ok(b.elbow.y<.15&&b.knee.y<.15)
        assert.ok(b.palm.z<b.shoulder.z&&b.knee.z<b.foot.z)
        assert.ok(b.elbow.distanceTo(b.palm)>.28&&b.elbow.distanceTo(b.palm)<.34)
      }
    })
  }
})
test('训练员共享网格，实例矩阵不依赖负缩放',()=>{
  const scene=new Scene()
  const meshes=()=>{
    const rig=actor(scene)
    rig.targetPose('prone',.32,.9,.87)
    rig.root.updateMatrixWorld()
    const list=[]
    rig.root.traverse(obj=>{if(obj.isMesh)list.push(obj)})
    return list
  }
  const a=meshes(),b=meshes()
  for(const [i,mesh] of a.entries()){
    assert.equal(mesh.geometry,b[i].geometry)
    assert.equal(mesh.material,b[i].material)
    assert.ok(mesh.matrixWorld.determinant()>0)
  }
})
test('架高射击台使用相对眼高，趴姿仍对齐原始准星',()=>{
  const view=new ThirdPerson(new Scene())
  view.equip({slug:'m416'},{scope:0})
  const s={x:.12,y:.35,floor:2.1,yaw:0,pitch:-.09,d:20,t:0,strafe:0,aim:0}
  const cam=new PerspectiveCamera(60,16/9,1,1290)
  cam.position.set(s.x,s.y+s.floor,0)
  cam.rotation.x=s.pitch
  view.update(cam,s,true,1)
  cam.updateMatrixWorld()
  assert.equal(view.avatar.root.position.y,s.floor)
  const target=new Vector3(s.x,s.y+s.floor+Math.tan(s.pitch)*s.d,-s.d).project(cam)
  assert.ok(Math.hypot(target.x,target.y)<1e-8)
  assert.ok(view.avatar.chest.position.y<.4)
})
test('前进与后退交替抬脚，移动枪摆随位移推进，停步不原地跑',()=>{
  for(const y of [1.63,1.09,.35])for(const forward of [-1,1]){
    const view=new ThirdPerson(new Scene())
    view.equip({slug:'m416'},{scope:0})
    const s={x:0,y,z:-10,floor:0,forward,speed:1.5,gait:0,yaw:0,pitch:0,d:10,t:0,strafe:0,aim:0}
    const camera=new PerspectiveCamera()
    let swing=false,lift=false
    for(let i=0;i<24;i++){
      s.gait=i*.09
      camera.position.set(0,y,-10);camera.rotation.set(0,0,0)
      view.update(camera,s,true,1)
      const [left,right]=view.avatar.sides
      if(Math.abs(left.foot.position.y-right.foot.position.y)>.05)lift=true
      if(Math.abs(view.sway)>.002)swing=true
    }
    assert.ok(lift&&swing)
    s.speed=0
    view.update(camera,s,true,1)
    assert.equal(view.sway,0)
    const [left,right]=view.avatar.sides
    assert.equal(left.foot.position.y,right.foot.position.y)
  }
})
test('连续切换斜坡、平台边界和朝向后，脚底与伏地姿态稳定',()=>{
  const view=new ThirdPerson(new Scene())
  view.equip({slug:'m416'},{scope:0})
  const camera=new PerspectiveCamera()
  for(const [x,z,yaw] of [[0,-5,0],[0,-5,Math.PI],[18,-21,Math.PI/2],[18,-21,0],[14,-21,Math.PI/2],[0,-1.2,0],[0,-8.2,0]]){
    for(const y of [.35,1.63,1.09]){
      const s={x,y,z,floor:groundHeight(x,z),yaw,pitch:0,d:25,t:.1,strafe:0,aim:0}
      camera.position.set(x,s.floor+y,z)
      camera.rotation.set(0,-yaw,0)
      view.update(camera,s,true,1)
      view.avatar.root.updateMatrixWorld()
      const clearance=mesh=>{
        const p=world(mesh)
        return p.y-groundHeight(p.x,p.z)
      }
      for(const {foot} of view.avatar.sides){
        const h=clearance(foot)
        assert.ok(h>.085&&h<.16)
      }
      if(y<.5){
        const h=clearance(view.avatar.head)
        assert.ok(h>.3&&h<.45)
      }
    }
  }
})
