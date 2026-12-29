import test from 'node:test'
import assert from 'node:assert/strict'
import {Session,defaults} from '../src/session.js'
import {groundHeight,groundBlocks} from '../src/grounds.js'
import {trace,focusPerson,pointOn,available,postures,location,bands,maxPeople} from '../src/field.js'
import {weapons,distances,drop} from '../src/ballistics.js'

const make=extra=>new Session({...structuredClone(defaults),...extra},()=>{},()=>.5)
const near=(a,b,epsilon=1e-6)=>assert.ok(Math.abs(a-b)<epsilon,a+' ≠ '+b)

test('全场多排、单排、单人都能在站蹲卧姿间切换',()=>{
  for(const mode of [0,1,2])for(const layout of [0,1,2])for(const posture of [0,1,2,3]){
    const g=make({mode,layout,posture})
    assert.ok(g.people.length<=maxPeople)
    assert.equal(new Set(g.people.map(o=>o.d)).size,layout===0?bands.length:1)
    if(layout===2&&mode!==2)assert.equal(g.people.length,1)
    if(posture)assert.ok(g.people.every(o=>o.stance===postures[posture-1]))
    if(!posture&&g.people.length>1)assert.equal(new Set(g.people.map(o=>o.stance)).size,3)
    assert.ok(focusPerson(g).primary)
    for(const o of g.people){
      for(const t of [0,1,6,42,70])assert.ok(Math.abs(location(o,t,0))<14)
    }
  }
})
test('行走可到达中央低地、两侧高台和远端平台，360 度回身后移动方向随视角变更',()=>{
  const g=make({mode:1})
  g.yaw=0;g.sprint=true;g.forward=1
  near(g.floor,3.4)
  g.advance(.6);assert.ok(g.floor>0&&g.floor<3.4)
  g.advance(.9);near(g.floor,0)
  g.forward=0;g.strafe=1;g.advance(3);near(g.floor,4.4)
  g.strafe=-1;g.advance(6);near(g.floor,4.4)
  g.strafe=1;g.advance(3);near(g.floor,0)
  g.forward=1;g.strafe=0;g.advance(44)
  near(g.floor,3.4);near(g.z,-319.4)
  g.aimBy(Math.PI,0);g.advance(2)
  near(g.floor,0);assert.ok(g.z> -308)
  g.centre();near(g.z,0);near(g.floor,3.4)
})
test('卧倒降低眼高并限制匍匐速度，坡面遮挡真实生效',()=>{
  const g=make({layout:2})
  g.stance('prone');g.advance(1)
  near(g.y,.35,.0001);assert.equal(g.crouch,false)
  g.forward=1;g.sprint=true;g.advance(1);near(g.z,-1.05)
  g.stance('crouch');g.advance(1);near(g.y,1.09,.0001)
  g.stance('crouch');g.advance(1);near(g.y,1.63,.0001)
  assert.equal(groundBlocks(0,10,0,-20,k=>3.75-2.4*k),true)
  assert.equal(groundBlocks(0,0,0,-10,k=>5.03-3.67*k),false)
  near(groundHeight(17.5,-50),2.2)
})
test('侧射、反向和高低差都按发射点、真实距离与人体求交',()=>{
  for(const posture of [1,2,3]){
    const g=make({layout:2,range:2,posture,zero:0})
    const o=focusPerson(g)
    for(const [x,z] of [[0,0],[22,-25],[-20,-20],[0,-48]]){
      g.x=x;g.z=z;g.floor=groundHeight(x,z)
      const a=pointOn(g,o),d=Math.hypot(a.x-x,a.z-z)
      const pitch=Math.atan2(a.y-g.floor-g.y+drop(g.w,d,0),d)
      const b=trace(g,Math.atan2(a.x-x,z-a.z),pitch)
      assert.ok(b.result.zone,JSON.stringify({posture,x,z,b}))
      near(b.d,Math.hypot(d,a.y-g.floor-g.y),.7)
      assert.equal(b.result.stance,o.stance)
    }
  }
})
test('击倒只计一次，恢复前不再吸收子弹',()=>{
  const g=make({gun:weapons.findIndex(w=>w.slug==='awm'),layout:2,armor:0})
  const o=focusPerson(g)
  g.pull();g.advance(.2)
  assert.equal(g.stats.kills,1)
  assert.equal(available(o,g.t),false)
  assert.equal(trace(g,g.yaw,g.pitch,true),0)
  g.advance(2.3)
  assert.ok(available(o,g.t));assert.equal(o.health,100)
})
test('VSS 在 300 米有正确专用瞄具与主排，换枪后保留坐标和姿态',()=>{
  const g=make({mode:1,gun:weapons.findIndex(w=>w.slug==='vss'),range:distances.indexOf(300),zero:300})
  assert.equal(g.kit.scope,3)
  assert.equal(focusPerson(g).d,300)
  assert.ok(Math.abs(g.pitch)<.02)
  g.stance('prone');g.strafe=1;g.advance(1)
  const x=g.x
  g.p.gun=0;g.reset(true)
  near(g.x,x);assert.equal(g.prone,true)
})
