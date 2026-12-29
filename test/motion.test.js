import test from 'node:test'
import assert from 'node:assert/strict'
import {laneX,motionNames,distances,travel} from '../src/ballistics.js'
import {trace,focusPerson,location} from '../src/field.js'
import {Session,defaults} from '../src/session.js'

const moving=(settings={},events)=>new Session({...structuredClone(defaults),mode:1,layout:2,...settings},events)

test('三种轨迹可复现，限速并始终留在射道内',()=>{
  for(const motion of motionNames.keys())for(const d of [10,300])for(const speed of [1,3,8]){
    const x=t=>laneX(0,1,d,t,speed,motion)
    const edge=motion===2?1.1:Math.min(7,d*.48)
    assert.equal(x(0),0)
    let last=0,min=0,max=0,holds=0,still=0
    for(let i=1;i<=18000;i++){
      const current=x(i/60)
      assert.ok(Math.abs(current)<=edge+1e-7)
      assert.ok(Math.abs(last-current)<=speed/60+1e-7)
      // 正好跨过折返点时，两帧位置也可能相等，连续三帧同位才算停稳。
      still=last===current?still+1:0
      if(still>=2)holds++
      min=Math.min(min,current);max=Math.max(max,current)
      last=current
    }
    assert.ok(min<-.6*edge&&max>.6*edge)
    assert.equal(holds>0,motion===1)
    assert.equal(x(1),laneX(0,1,d,1,speed,motion))
  }
})
test('切换轨迹后跟枪和弹着点使用相同的靶位，采样不依赖帧率',()=>{
  for(const motion of motionNames.keys()){
    const g=moving({motion,speed:5,range:distances.indexOf(100)})
    for(let i=0;i<1200;i++){
      const at=(i+1)/120,x=laneX(0,1,g.d,at,g.p.speed,motion)
      g.yaw=Math.atan(x/g.d)
      g.advance(1/120)
      assert.equal(location(focusPerson(g),at,motion),x)
      assert.ok(trace(g,g.yaw,g.pitch,true)>0)
    }
    assert.equal(g.stats.tracked,g.stats.elapsed)
    g.reset()
    for(let i=0;i<60;i++)g.advance(1/60)
    const other=moving({motion,speed:5,range:g.p.range})
    other.advance(1)
    assert.ok(Math.abs(g.stats.tracked-other.stats.tracked)<=1/180)
  }
})
test('截止只计算赛时跟枪，先按实际抵达位置结算在途子弹，再结束一次',()=>{
  const events=[]
  const g=moving({motion:1,duration:30,range:6},kind=>events.push(kind))
  g.advance(29.9)
  const target=focusPerson(g)
  const x=location(target,g.t+travel(g.w,g.d),g.p.motion)
  const bullet=trace(g,Math.atan2(x,g.d),g.pitch)
  assert.ok(bullet.at>30&&bullet.result.zone)
  g.queue.push({...bullet,number:1})
  g.stats.shots=1
  g.advance(.5)
  assert.equal(g.finished,true)
  assert.equal(g.t,30)
  assert.equal(g.stats.elapsed,30)
  assert.equal(g.stats.hits,1)
  assert.equal(g.queue.length,0)
  g.pull();g.reload();g.advance(2)
  assert.deepEqual(events,['impact','finish'])
  g.reset()
  assert.equal(g.finished,false)
  assert.equal(g.t,0)
  g.pull();assert.equal(g.stats.shots,1)
})
test('限时仅在移动靶生效，暂停不走时，连射不超过截止时间',()=>{
  for(const mode of [0,2,3]){
    const g=moving({mode,duration:30})
    assert.equal(g.limit,0)
    // 实战有独立的击倒结算。移除对手只测移动靶倒计时是否串入。
    if(mode===3)g.combat.foes=[]
    g.advance(31)
    assert.equal(g.finished,false)
    assert.equal(g.stats.tracked,0)
    if(mode===3)assert.deepEqual(g.people,[])
  }
  const free=moving()
  free.advance(61);assert.equal(free.finished,false)
  const timed=moving({duration:60})
  for(let i=0;i<3594;i++)timed.advance(1/60)
  const before=timed.stats.elapsed
  timed.release();timed.advance(0)
  assert.equal(timed.stats.elapsed,before)
  timed.pull();timed.advance(.37)
  assert.equal(timed.stats.shots,2)
  assert.equal(timed.stats.elapsed,60)
  assert.equal(timed.finished,true)
})
