import test from 'node:test'
import assert from 'node:assert/strict'
import {weapons,capacity,modifiers,recoil} from '../src/ballistics.js'
import {kitFor,slotKit,useSlot,restore} from '../src/arsenal.js'
import {Session,defaults} from '../src/session.js'
import {trace,pointOn} from '../src/field.js'
import {enemyAt,obstructed} from '../src/combat.js'
const use=(slug,overrides={},events)=>new Session({...structuredClone(defaults),gun:weapons.findIndex(w=>w.slug===slug),...overrides},events,()=>.5)
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' differs from '+b)

test('旧版配装迁移且三个配装栏互不污染',()=>{
  const p=restore(structuredClone(defaults),{kits:[{mag:2,scope:4,grip:2,stock:1,muzzle:1}]})
  assert.equal(p.kits.length,59)
  p.saved[0]=slotKit(p);p.kits[0].scope=1
  p.saved[1]=slotKit(p);p.gun=3
  assert.ok(useSlot(p,0));assert.equal(p.gun,0);assert.equal(p.kits[0].scope,4)
  p.kits[0].scope=2;assert.equal(p.saved[0].kit.scope,4)
  assert.ok(useSlot(p,1));assert.equal(p.kits[0].scope,1)
  p.gun=58;p.saved[2]=slotKit(p);p.gun=0;p.mode=3
  assert.equal(useSlot(p,2),false);assert.equal(p.gun,0)
})
test('全库预设限于兼容配件，循环射击和换弹无非法状态',()=>{
  for(const w of weapons)for(let i=0;i<4;i++){
    const g=use(w.slug),k=kitFor(w,i)
    for(const key in k)assert.ok(w.slots[key].includes(k[key]),w.slug+' '+key)
    assert.ok(modifiers(w,k).every(Number.isFinite))
    g.p.kits[g.p.gun]=k;g.reset()
    for(const mode of w.fireModes){
      g.fireMode=mode;g.pull();g.advance(.4);g.release();g.advance(4)
      assert.ok(g.mag>=0&&g.mag<capacity(w,k.mag),w.slug)
      assert.ok([g.pitch,g.yaw,g.stats.total].every(Number.isFinite),w.slug)
      g.reload();g.advance(10);assert.equal(g.mag,capacity(w,k.mag))
    }
  }
})
test('点射松开仍打完，泵动、双射速和霰弹计数独立',()=>{
  for(const slug of ['m16a4','mk47-mutant']){
    const g=use(slug);g.cycle();g.pull();g.trigger=false
    g.reload();g.cycle();g.advance(.32)
    assert.equal(g.stats.shots,slug==='m16a4'?3:2)
    assert.equal(g.fireMode,'burst')
  }
  const g=use('dbs',{calibration:0})
  g.pull();g.advance(.13)
  // 第一发已击倒正中人物，第二发对准同排蹲姿训练员。
  assert.equal(g.stats.kills,1)
  const aim=pointOn(g,g.people.find(o=>o.base===6.5))
  g.yaw=Math.atan2(aim.x,-aim.z)+.02
  g.pitch=Math.atan2(aim.y-g.floor-g.y,Math.hypot(aim.x,aim.z))
  g.pull();g.advance(.22);g.pull()
  assert.equal(g.stats.shots,2);assert.equal(g.stats.hits,2);assert.equal(g.stats.log[0].pellets.length,9)
  g.advance(.24);g.pull();assert.equal(g.stats.shots,3)
  const mg=use('mg3');mg.cycle();mg.pull();mg.advance(1)
  assert.equal(mg.stats.shots,17)
})
test('后坐力按站蹲、握把、首发和连发参数分开校准',()=>{
  const g=use('mg3')
  const kick=(c,n,tune)=>recoil(g.w,g.kit,c,n,.2,1,()=>.6,tune)
  close(kick(false,0).dy/kick(true,0).dy,.85/.5)
  close(kick(false,0,{first:.5}).dy,kick(false,0).dy*.5)
  close(kick(false,1,{vertical:.5}).dy,kick(false,1).dy*.5)
  close(kick(false,2,{horizontal:0}).dx,0)
})
test('实战掩体双向有效，角色上沿不算头部，能脱离遮挡并完成两波',()=>{
  const game=use('m416',{mode:3})
  const g=game.combat
  const hit=(x,h,y=1.63,t=0)=>{
    game.y=y;game.t=t
    return trace(game,Math.atan2(x,10),Math.atan2(h-y,Math.hypot(10,x))).result
  }
  assert.equal(hit(0,1.83).zone,'')
  assert.equal(hit(0,1.69).zone,'head')
  assert.equal(hit(0,1.36,1.09).blocked,true)
  assert.equal(hit(5.55,1.36).blocked,true)
  assert.ok(obstructed(g.blocks,10,0,1.09,0,1.7,0))
  assert.ok(!obstructed(g.blocks,10,.68,1.98,0,1.7,1.77))
  const s={events:()=>{},t:1.36,x:0,y:1.09,strafe:0}
  g.tick(s);assert.equal(g.health,100)
  s.y=1.63;s.t=2.25;g.tick(s);assert.equal(g.health,90)
  for(const wave of [1,2]){
    for(const o of g.foes){
      const t=o.start+1,r=hit(enemyAt(o,t),1.36,1.63,t)
      assert.equal(r.zone,'body')
      g.damage(r,100,t)
    }
    s.t+=2
    assert.equal(g.tick(s),wave===2)
  }
  assert.equal(g.kills,5)
})
test('实战失败只结算一次，重来清空敌方状态',()=>{
  let n=0
  const g=use('m416',{mode:3},evt=>{if(evt==='finish')n++})
  g.advance(50);g.advance(2)
  assert.equal(n,1);assert.equal(g.combat.health,0)
  g.reset();assert.equal(g.finished,false);assert.equal(g.combat.health,100)
})
