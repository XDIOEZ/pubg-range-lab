import test from 'node:test'
import assert from 'node:assert/strict'
import {trace,available,nextFocus,bodyState,pointOn} from '../src/field.js'
import {groundHeight} from '../src/grounds.js'
import {cover} from '../src/combat.js'
import {drop,travel,weapons} from '../src/ballistics.js'
import {bodyZone} from '../src/hitbody.js'
import {samplePose} from '../src/pose.js'

const close=(a,b,epsilon=1e-4)=>assert.ok(Math.abs(a-b)<epsilon,a+' ≠ '+b)
const person=(id,d,x=0)=>({id,d,base:x,stance:'stand',sign:1,phase:0,speed:0,health:100,downAt:-10})
const scene=(x=0,z=-10,y=1.36)=>({
  x,z,y,t:0,d:25,yaw:0,floor:groundHeight(x,z),p:{zero:0,motion:0,fov:90},
  w:{...weapons[0],simulatedSpeed:true},people:[],random:()=>0
})
test('人体最先接触点决定击中顺序和距离，跟枪和复盘不混用表面与胸心',()=>{
  const s=scene()
  s.people=[person(0,180),person(1,15)]
  for(const z of [-10,-310]){
    s.z=z;s.floor=0
    const forward=z===-10,yaw=forward?0:Math.PI,dist=forward?5:130
    const b=trace(s,yaw,0)
    assert.equal(b.material,'body')
    assert.equal(b.result.index,forward?1:0)
    close(b.result.dx,0);close(b.result.dy,0)
    const depth=dist+(forward?-.019:.019)-Math.sqrt(.119**2-.032**2)
    close(b.range,depth)
    close(trace(s,yaw,0,true),depth)
    close(b.impactPoint.z,z+(forward?-1:1)*depth)
    close(b.at,travel(s.w,depth))
  }
})
test('横向回射、坡顶和地面均在首次接触位置停止',()=>{
  const s=scene(0,-25,1.63)
  const slope=trace(s,Math.PI/2,0)
  assert.equal(slope.material,'ground')
  close(slope.x,14+1.63*7/4.4)
  const deck=scene(0,10,.35)
  deck.people=[person(0,10)]
  const pitch=Math.atan((1.36-3.75)/20)
  const blocked=trace(deck,0,pitch)
  assert.equal(blocked.material,'ground')
  close(blocked.range,-.35/Math.tan(pitch))
  assert.equal(blocked.result.zone,'')
  assert.ok(blocked.result.blocked)
  assert.equal(trace(deck,0,pitch,true),0)
  // 高弹道在远端平台前落地，检验首次地势交点。
  s.w=weapons.find(w=>w.slug==='crossbow')
  const arc=trace(s,0,0)
  assert.equal(arc.material,'ground')
  close(drop(s.w,arc.range,0),s.y)
})
test('空场景按四面墙实际边界与高度判定，飞出上沿不画落点',()=>{
  const s=scene(0,-120,1.63)
  for(const [yaw,d,slope] of [[0,200,.024],[Math.PI,140,.04],[Math.PI/2,24,.2],[-Math.PI/2,24,.2]]){
    const wall=trace(s,yaw,Math.atan(slope))
    close(wall.range,d)
    assert.equal(wall.material,'wall')
    close(wall.impactPoint.y,s.y+d*slope)
    assert.equal(wall.result.index,-1)
    const air=trace(s,yaw,1.2)
    assert.equal(air.material,'air')
    assert.equal(air.impactPoint,null)
    assert.equal(air.result.zone,'')
  }
})
test('掩体正面、背面、侧面和顶面阻挡实弹与跟枪',()=>{
  for(const [x,z,yaw,d] of [[0,-10,0,1.75-cover.depth/2],[0,-14,Math.PI,2.25-cover.depth/2],[-4,-11.75,Math.PI/2,4-cover.w/2]]){
    const s=scene(x,z,1.09)
    s.combat={blocks:[cover]}
    s.people=[person(0,-z+Math.cos(yaw)*5,x+Math.sin(yaw)*5)]
    const b=trace(s,yaw,0)
    assert.equal(b.material,'cover')
    close(b.range,d)
    assert.equal(b.result.zone,'')
    assert.equal(b.result.blocked,true)
    assert.equal(trace(s,yaw,0,true),0)
  }
  const s=scene(0,-10,1.63)
  s.combat={blocks:[cover]}
  const top=trace(s,0,Math.atan((cover.h-s.y)/1.75))
  assert.equal(top.material,'cover')
  close(top.range,1.75);close(top.y,cover.h)
})
test('超过武器射程不产生命中和假落点，跟枪仍显示可见目标',()=>{
  const s=scene()
  s.w.maxRange=23
  s.people=[person(0,110)]
  const b=trace(s,0,0)
  assert.equal(b.range,23)
  assert.equal(b.result.zone,'')
  assert.equal(b.result.beyond,true)
  assert.equal(b.impactPoint,null)
  assert.ok(trace(s,0,0,true)>99)
})
test('侧向追踪移动人形，弹道依据抵达瞬间的前表面结算',()=>{
  const s=scene(-12,-35,1.32)
  s.w={...s.w,speed:160,flight:[312.5,625,1250,1875]}
  const o={...person(0,35),speed:6,primary:true}
  s.people=[o]
  const yaw=Math.PI/2,b=trace(s,yaw,0)
  assert.equal(b.material,'body')
  const state=bodyState(o,b.at,0)
  const pose=samplePose(o.stance,b.at,state.speed,state.phase)
  const contact={}
  assert.equal(bodyZone(pose,state.yaw+yaw,0,s.y,0,0,contact),b.result.zone)
  close(state.x-s.x+contact.offset,b.range,.001)
})
test('切换靶优先前方可见者，全倒后立即恢复最早倒下者',()=>{
  const s=scene()
  s.focus=0
  s.people=[person(0,20),person(1,30),person(2,37,4),person(3,9,2)]
  assert.equal(nextFocus(s),2)
  const a=pointOn(s,s.people[s.focus])
  assert.equal(trace(s,Math.atan2(a.x,s.z-a.z),0).result.index,2)
  s.t=1
  for(const o of s.people){o.downAt=1-o.id*.15;o.health=0}
  assert.equal(nextFocus(s),3)
  assert.equal(available(s.people[3],1),true)
  assert.equal(s.people[3].health,100)
})
