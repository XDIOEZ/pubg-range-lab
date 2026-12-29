import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Trainee,ThirdPerson,shoulderCamera} from '../src/thirdperson.js'

const gear={scope:0,muzzle:0,stock:0,grip:0,mag:0}
function cameraFor(s){
  const camera=new T.PerspectiveCamera(60,16/9,1,1290)
  camera.position.set(s.x,s.y,0)
  camera.rotation.set(s.pitch,-s.yaw,0,'YXZ')
  return camera
}

test('左右肩、横移、蹲姿和过渡镜头均将原始瞄准点投影至屏幕中央',()=>{
  for(const y of [1.09,1.63])for(const side of [-1,1])for(const x of [-1.75,0,1.75])
  for(const d of [10,25,300])for(const yaw of [-.62,0,.47])for(const aim of [0,.17,.5,.9,1]){
    const pitch=Math.atan((1.36-y)*Math.cos(yaw)/d)
    const camera=cameraFor({x,y,yaw,pitch})
    shoulderCamera(camera,d,aim,side)
    camera.updateMatrixWorld()
    const ndc=new T.Vector3(x+Math.tan(yaw)*d,1.36,-d).project(camera)
    assert.ok(Math.abs(ndc.x)<1e-9&&Math.abs(ndc.y)<1e-9)
    assert.ok(ndc.z>-1&&ndc.z<1)
    if(aim===1)assert.deepEqual(camera.position.toArray(),[x,y,0])
  }
})

test('举镜、第一人称切换后隐藏人物，未开镜时保持近裁剪距离',()=>{
  const view=new ThirdPerson(new T.Scene())
  view.equip({slug:'m416'},gear)
  const s={t:1,strafe:0,aim:0,x:0,y:1.63,pitch:0,yaw:0,d:10}
  for(const shoulder of [-1,1]){
    const cam=cameraFor(s)
    assert.equal(view.update(cam,s,true,shoulder),false)
    assert.equal(Math.sign(cam.position.x),shoulder)
    const bounds=new T.Box3().setFromObject(view.avatar.root)
    assert.ok(bounds.max.z<cam.position.z-cam.near)
  }
  assert.equal(view.update(cameraFor(s),{...s,aim:1},true),true)
  assert.equal(view.avatar.root.visible,false)
  assert.equal(view.update(cameraFor(s),s,false),true)
  assert.equal(view.avatar.root.visible,false)
})

test('训练队员共享几何，动作与武器独立',()=>{
  const scene=new T.Scene(),a=new Trainee(scene,true),b=new Trainee(scene,true)
  a.equip({slug:'m416'},gear)
  b.equip({slug:'m416'},gear)
  a.pose({t:1,crouch:1,loading:.5})
  b.pose({t:1,kick:1})
  assert.equal(a.gun.geometry,b.gun.geometry)
  assert.equal(a.head.geometry,b.head.geometry)
  assert.ok(b.chest.position.y-a.chest.position.y>.53)
  assert.equal(b.flash.visible,true)
  assert.equal(a.flash.visible,false)
  b.equip({slug:'crossbow',type:'SPECIAL'},gear)
  b.pose({t:2,kick:1})
  assert.notEqual(a.gun.geometry,b.gun.geometry)
  assert.equal(b.flash.visible,false)
})
