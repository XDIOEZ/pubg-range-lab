import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Session,defaults} from '../src/session.js'
import {weapons} from '../src/ballistics.js'
import {viewpoint,battleLine} from '../src/grounds.js'
import {trace} from '../src/field.js'
import {gunChoices} from '../src/equipment.js'
import {kitFor} from '../src/arsenal.js'
import {recoilPreview} from '../src/recoilview.js'
import {ThirdPerson} from '../src/thirdperson.js'
import {keepField,chooseExercise} from '../src/training.js'
import {advice} from '../src/review.js'

const game=(options={})=>new Session({...structuredClone(defaults),...options},()=>{},()=>.5)

test('探身方向跟随朝向，松开、冲刺、卧倒和暂停恢复直立视点',()=>{
  const g=game()
  for(const side of [-1,1])for(const yaw of [0,Math.PI*.5,Math.PI]){
    g.yaw=yaw;g.peek=side
    g.advance(.6)
    const eye=viewpoint(g)
    assert.ok(Math.abs(eye.x-.31*Math.cos(yaw)*side)<1e-6)
    assert.ok(Math.abs(eye.z-.31*Math.sin(yaw)*side)<1e-6)
    assert.equal(eye.lean,side)
    g.peek=0;g.advance(.6)
    assert.equal(viewpoint(g).lean,0)
  }
  g.peek=1;g.advance(.6)
  g.sprint=true;g.forward=1;g.advance(.6);assert.equal(g.lean,0)
  g.sprint=false;g.forward=0;g.stance('prone')
  g.advance(.6);assert.equal(g.lean,0)
  g.stance('crouch');g.advance(.6);assert.equal(g.lean,1)
  g.release();g.advance(.4);assert.equal(g.lean,0)
})
test('近掩体的探身受边界限制，开火、跟枪和实战可见性共用眼睛位置',()=>{
  const g=game({mode:3})
  g.stance('crouch');g.advance(.6)
  const foe=g.combat.foes[0]
  g.x=1.08
  const aim=()=>{
    const {x,y,z}=viewpoint(g)
    const d=g.d+battleLine+z
    g.yaw=Math.atan2(-x,d)
    return [g.yaw,Math.atan2(1.36-y,Math.hypot(x,d))]
  }
  assert.equal(trace(g,...aim()).material,'cover')
  assert.equal(trace(g,...aim(),true),0)
  assert.ok(g.combat.hidden(g,foe))
  g.peek=1;g.advance(.5)
  assert.equal(trace(g,...aim()).material,'body')
  assert.ok(trace(g,...aim(),true)>0)
  assert.equal(g.combat.hidden(g,foe),false)
  g.x=1.34;g.z=-battleLine-1.75;g.yaw=0
  g.peek=-1;g.advance(.6)
  const eye=viewpoint(g)
  assert.ok(eye.x>=1.225&&eye.x<1.34)
  assert.ok(eye.lean>-.4&&eye.lean<0)
})
test('肩位切换时上身倾斜方向正确，双脚不随肩位飘移',()=>{
  const g=game(),view=new ThirdPerson(new T.Scene())
  view.equip(g.w,g.kit)
  for(const shoulder of [-1,1])for(const direction of [-1,1]){
    g.peek=direction;g.advance(.6)
    const camera=new T.PerspectiveCamera()
    const eye=viewpoint(g)
    camera.position.copy(eye)
    view.update(camera,g,true,shoulder,null,eye.lean)
    const a=view.avatar
    assert.equal(Math.sign(a.chest.position.x*shoulder),direction)
    for(const {foot} of a.sides)assert.ok(foot.position.y>.09&&foot.position.y<.13)
  }
})
test('全库预览与实际训练共用后坐力模型，结果可复现且不改动弹药和当前姿势',()=>{
  for(const [gun,w] of weapons.entries()){
    if(w.utility)continue
    const g=game({gun})
    const preview=recoilPreview(g,'')
    assert.deepEqual(preview.current,preview.base,w.slug)
    assert.ok(preview.current.every(pt=>Number.isFinite(pt.x)&&Number.isFinite(pt.y)))
    assert.equal(g.t,0);assert.equal(g.mag,g.capacity);assert.equal(g.stats.shots,0)
  }
  const g=game(),standing=recoilPreview(g,''),crouch=recoilPreview(g,'crouch'),prone=recoilPreview(g,'prone')
  const peak=r=>Math.max(...r.current.map(p=>p.y))
  assert.ok(peak(standing)>peak(crouch)&&peak(crouch)>peak(prone))
  g.p.kits[0]=kitFor(g.w,2);g.p.tuning[g.w.slug]={first:.5}
  const tuned=recoilPreview(g,'')
  assert.deepEqual(standing.base,tuned.base)
  assert.ok(tuned.current[1].y<standing.current[1].y)
  assert.deepEqual(tuned,recoilPreview(g,''))
  assert.equal(g.prone,false)
})
test('枪库支持中英文、大小写和口径，实战不列出道具',()=>{
  const g=game()
  for(const [q,name] of [['m-416','M416'],['大菠萝','M249'],['98k','Kar98k'],['76 2','AKM'],['4.0mm','M79'],['野牛','Bizon']]){
    assert.ok(gunChoices(g,'AR',q).includes(name))
  }
  assert.doesNotMatch(gunChoices(g,'AR','<img>'),/<img>/)
  assert.doesNotMatch(gunChoices(game({mode:3}),'AR','信号枪'),/信号枪/)
})
test('专项不覆盖之前的自由靶位，换枪等用户选择仍被保留',()=>{
  const g=game({layout:0,range:6,mode:1,posture:3,duration:60,speed:7})
  const initial=keepField(g.p)
  for(const i of [0,1,2,3])chooseExercise(g.p,i)
  g.p.gun=2;g.p.sens=28
  Object.assign(g.p,initial)
  assert.deepEqual(keepField(g.p),initial)
  assert.equal(g.p.gun,2);assert.equal(g.p.sens,28)
})
test('复盘建议排除误中、旧标记和不同目标的连射，样本不足时无结论',()=>{
  const log=Array.from({length:10},(_,i)=>({number:i+1,burst:i,dx:0,dy:i*.1,index:i<5?1:2}))
  assert.equal(advice({log}).exercise,undefined)
  log.forEach(r=>r.index=1)
  assert.equal(advice({log}).exercise,0)
  assert.equal(advice({log,moving:12,lead:-2}).exercise,1)
  log[2].wrong=true;log[3].stale=true;log[4].stale=true
  assert.match(advice({log}).text,/不足/)
  assert.equal(advice({log,shots:9,wrong:4}).exercise,2)
  assert.equal(advice({log},{incoming:6,evaded:1}).exercise,3)
})
