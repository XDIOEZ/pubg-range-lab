import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Session,defaults} from '../src/session.js'
import {weapons} from '../src/ballistics.js'
import {focusPerson,pointOn} from '../src/field.js'
import {chooseExercise,switchMs,conditions,toRecord,remember,readBook,applyRecord,comparison} from '../src/training.js'
import {avoidCover,converge} from '../src/camera.js'
import {ImpactFx} from '../src/impact.js'

const create=(overrides={},events,random=()=>.5)=>new Session({...structuredClone(defaults),calibration:0,...overrides},events,random)
function face(g,target=focusPerson(g)){
  const {x,y,z}=pointOn(g,target)
  g.yaw=Math.atan2(x-g.x,g.z-z)
  g.pitch=Math.atan2(y-g.floor-g.y,Math.hypot(x-g.x,g.z-z))
}
function tap(g){
  g.pull();g.trigger=false;g.advance(.2)
}

test('热身三段各计 30 秒，各自截止一次。掩体实战不沿用倒计时',()=>{
  let rounds=0
  const g=create({},kind=>{if(kind==='finish')rounds++})
  for(const i of [0,1,2]){
    chooseExercise(g.p,i);g.reset()
    assert.equal(g.p.mode,i)
    assert.equal(g.limit,30)
    g.advance(29.99)
    tap(g);g.advance(2);g.finish()
    assert.equal(g.t,30);assert.equal(g.stats.shots,1)
    assert.ok(g.finished);assert.equal(rounds,i+1)
    assert.equal(g.queue.length,0)
  }
  chooseExercise(g.p,3);g.reset()
  assert.equal(g.limit,0)
  assert.equal(g.combat.difficulty,1)
  assert.ok(g.people[0].steps)
})
test('三类时长互不污染，持续靶可打完整弹匣，手动结算不漏在途弹',()=>{
  const g=create({endless:1,fixedSeconds:60,duration:0,switchSeconds:30,layout:2})
  g.pull();g.advance(2.9)
  assert.equal(g.stats.shots,g.capacity);assert.equal(g.stats.hits,g.capacity)
  assert.equal(g.stats.kills,0);assert.equal(g.roster[0].health,100)
  assert.equal(g.end,0)
  g.p.autoReload=1;g.advance(.01)
  assert.ok(g.end>0)
  g.advance(4);assert.equal(g.mag,g.capacity)
  const book=[]
  for(const mode of [0,1,2]){
    g.p.mode=mode;g.reset()
    assert.equal(g.limit,[60,0,30][mode])
    g.pull();g.finish()
    assert.equal(g.stats.hits,1);assert.equal(g.stats.shots,1)
    assert.equal(remember(g,book).previous,undefined)
  }
})
test('切靶计时跳过第一人形，按命中弹开火时间计算，连发不能追记旧标记',()=>{
  const g=create({mode:2,range:7,layout:1,posture:1,zero:200})
  face(g)
  g.pull();g.advance(.13);g.trigger=false
  assert.equal(g.queue.length,2)
  assert.equal(g.stats.hits,0)
  g.advance(.5)
  assert.equal(g.stats.hits,1)
  assert.equal(g.stats.wrong,0)
  assert.equal(g.stats.log[1].stale,true)
  assert.equal(switchMs(g.stats),null)
  face(g)
  const react=g.t-g.stats.markedAt
  tap(g);g.advance(.4)
  assert.equal(g.stats.hits,2)
  assert.equal(switchMs(g.stats),Math.round(react*1000))
  assert.equal(g.stats.switches,2)
})
test('霰弹按各自撞击时间结算，多弹丸只计一次命中和一次切换',()=>{
  let seed=33
  const g=create({gun:weapons.findIndex(w=>w.slug==='s686'),mode:2,layout:1,posture:1},undefined,()=>((seed=seed*16807%2147483647)/2147483647))
  g.pull();g.trigger=false
  assert.equal(g.queue.length,g.w.pellets)
  const times=g.queue.map(b=>b.at)
  assert.deepEqual(times,times.slice().sort((a,b)=>a-b))
  assert.ok(times.at(-1)>times[0])
  g.advance((times[0]+times.at(-1))*.5)
  assert.ok(g.queue.length>0&&g.queue.length<g.w.pellets)
  g.advance(1)
  assert.equal(g.stats.hits,1)
  assert.equal(g.stats.switches,1)
  assert.equal(g.stats.log.length,1)
  assert.equal(g.stats.log[0].pellets.length,g.w.pellets)
  assert.equal(g.stats.log[0].amount,g.stats.total)
})
test('换枪可比较，距离、姿态、时长和轨迹有别时不比较，保留本地最近 50 轮',()=>{
  const book=[],g=create({mode:1,duration:30})
  g.stats.tracked=15;g.stats.elapsed=30;g.stats.hits=5
  const first=remember(g,book,0).r
  for(const [key,value] of [['speed',5],['range',2],['motion',1],['posture',2],['duration',60],['endless',1],['zero',0],['armor',1]]){
    const saved=g.p[key]
    g.p[key]=value
    assert.equal(remember(g,[first]).previous,undefined,key)
    g.p[key]=saved
  }
  g.p.gun=2;g.stats.tracked=21;g.stats.hits=7
  const result=remember(g,book,1)
  assert.equal(result.previous,first)
  assert.match(comparison(result),/M416.*\+20 个百分点.*\+2 发/)
  for(let i=2;i<55;i++)remember(g,book,i)
  assert.equal(book.length,50)
  assert.equal(book[49].at,5)
  assert.equal(readBook(JSON.stringify(book)).length,50)
  g.p.duration=0
  assert.equal(remember(g,book).previous,undefined)
  assert.equal(remember(g,book).previous,undefined)
})
test('所有武器的本地成绩可还原枪械和靶位，保留当前输入设置',()=>{
  for(const [i,w] of weapons.entries()){
    const g=create({gun:i,range:3,mode:i%4,difficulty:1,layout:1})
    const r=toRecord(g)
    const records=readBook(JSON.stringify([r]))
    assert.equal(records.length,1,w.name)
    const other=create({sens:88})
    applyRecord(other.p,records[0]);other.reset()
    assert.deepEqual(other.kit,g.kit)
    assert.equal(other.w,w)
    assert.deepEqual(conditions(other),conditions(g))
    assert.equal(other.p.sens,88)
  }
})
test('过肩收敛不受帧率影响，掩体会拉近第三人称镜头',()=>{
  const half=converge(10,300,.05)
  assert.ok(half>10&&half<300)
  assert.ok(Math.abs(converge(half,300,.05)-converge(10,300,.1))<1e-8)
  const g=create({mode:3}),pos=new T.Vector3(0,1,-10)
  g.z=-12.5;g.y=1
  avoidCover(g,pos)
  assert.ok(pos.z< -11.96&&pos.z> -12.5)
  g.y=1.63;pos.set(0,1.9,-10)
  avoidCover(g,pos);assert.equal(pos.z,-10)
})
test('命中材质与场景特效一致，离场、过时和重置不留残影',()=>{
  const fx=new ImpactFx(new T.Scene()),g=create()
  fx.show({material:'air'},g)
  fx.show({material:'body'},g)
  assert.equal(fx.stops.length,0)
  for(let i=1;i<=90;i++)fx.show({material:'ground',impactPoint:{x:0,y:0,z:-i}},g)
  fx.update(0);assert.equal(fx.marks.count,48);assert.equal(fx.dust.count,48*6)
  fx.update(.45);assert.equal(fx.dust.visible,false)
  fx.update(13);assert.equal(fx.marks.visible,false)
  fx.clear();assert.equal(fx.stops.length,0)
})
