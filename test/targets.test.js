import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,PerspectiveCamera,Matrix4,Vector3} from 'three'
import {Targets} from '../src/targets.js'
import {Session,defaults} from '../src/session.js'
import {available,bodyState} from '../src/field.js'
import {samplePose} from '../src/pose.js'

function range(mode=0,layout=0){
  const scene=new Scene(),targets=new Targets(scene)
  const s=new Session({...structuredClone(defaults),mode,layout})
  const camera=new PerspectiveCamera(58.716,16/9,.5,1290)
  camera.position.set(s.x,s.y+s.floor,s.z)
  camera.rotation.set(s.pitch,-s.yaw,0,'YXZ')
  const draw=t=>{s.t=t;targets.update(s,camera,900)}
  const versions=()=>scene.children.map(m=>[m.instanceMatrix.version,m.instanceColor?.version])
  draw(0)
  return {targets,s,scene,camera,draw,versions}
}
test('静止人形与暂停的跑姿不重复上传，移动只更新已用实例',()=>{
  for(const mode of [0,1]){
    const {targets,s,draw,versions,camera}=range(mode)
    assert.equal(s.people.length,mode?43:67)
    const initial=versions()
    draw(0);assert.deepEqual(versions(),initial)
    camera.rotation.y+=.0001
    draw(.01)
    if(mode){
      assert.notDeepEqual(versions(),initial)
      for(const batch of targets.pools)if(batch.visible){
        assert.equal(batch.instanceMatrix.updateRanges[0].count,batch.count*16)
      }
      const moved=versions()
      draw(.01);assert.deepEqual(versions(),moved)
    }else assert.deepEqual(versions(),initial)
    targets.dispose()
  }
})
test('命中时刻可为零，击倒动画不延长受击判定且 2.25 秒重新出现',()=>{
  const {s,targets,draw,versions}=range(0,2)
  const o=s.people[0],initial=versions()
  o.lastHit=0;draw(0)
  assert.notDeepEqual(versions(),initial)
  o.downAt=0;draw(.16)
  assert.equal(available(o,s.t),false)
  assert.ok(targets.shadows.visible)
  draw(.51);assert.ok(!targets.shadows.visible)
  draw(2.249);assert.ok(!targets.shadows.visible)
  draw(2.25);assert.ok(targets.shadows.visible)
  assert.ok(available(o,s.t))
  targets.dispose()
})
test('远近切换保留同一姿势，实战敌人交给 Arena 单独绘制',()=>{
  const {scene,targets,s,camera,draw}=range(0,2)
  assert.equal(targets.people.count,0)
  camera.position.z=14;draw(0)
  assert.ok(targets.people.count>0)
  camera.position.z=0;draw(0)
  assert.equal(targets.people.count,0)
  s.p.mode=3;s.reset();draw(0)
  assert.ok(scene.children.every(m=>!m.visible))
  targets.dispose();assert.equal(scene.children.length,0)
})
test('中景头盔、背心和武器跟随站蹲卧骨架，近远切换不残留双份装备',()=>{
  const {s,targets,camera,draw}=range(1,2)
  const local=new Matrix4(),world=new Matrix4(),position=new Vector3()
  const triangles=()=>targets.pools.reduce((sum,p)=>sum+p.count*(p.geometry.index?.count??p.geometry.attributes.position.count)/3,0)
  const near=triangles()
  assert.ok(targets.gear.every(p=>!p.visible))
  camera.position.z=7
  for(const posture of [1,2,3]){
    s.p.posture=posture;s.reset()
    const o=s.people[0]
    for(const t of [0,.21,.68]){
      draw(t)
      const {x,yaw,speed,phase}=bodyState(o,t,s.p.motion)
      const pose=samplePose(o.stance,t,speed,phase)
      world.makeRotationY(yaw).setPosition(x,0,-o.d)
      for(const [i,point] of [pose.head,pose.origin,pose.weapon].entries()){
        const mesh=targets.gear[i]
        assert.equal(mesh.count,1)
        mesh.getMatrixAt(0,local)
        assert.ok(position.setFromMatrixPosition(local).distanceTo(point.applyMatrix4(world))<1e-5)
        assert.ok(mesh.geometry.attributes.color)
      }
      assert.ok(triangles()<near*.1)
    }
  }
  camera.position.z=80;draw(1)
  assert.ok(targets.people.visible)
  assert.ok(targets.gear.every(p=>!p.visible))
  targets.dispose()
})
