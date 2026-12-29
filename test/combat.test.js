import test from 'node:test'
import assert from 'node:assert/strict'
import {Combat,enemyAt,enemyPose,battleLine} from '../src/combat.js'
import {trace,applyHit} from '../src/field.js'
import {weapons} from '../src/ballistics.js'

function battle(d=10,level=1,seed=918){
  const random=()=> (seed=seed*16807%2147483647)/2147483647
  const combat=new Combat(d,level,random)
  const log=[]
  const s={combat,log,t:0,x:0,z:-battleLine,y:1.63,floor:0,speed:0,w:weapons[0],p:{zero:100},
    get people(){return combat.foes},
    events(name,data){log.push({name,data})}
  }
  return s
}

test('进阶实战的每次露面有时机差异，动作按时间确定，对手可越过掩体边缘看见起点',()=>{
  for(const d of [10,15,25,50]){
    const s=battle(d)
    const fight=s.combat
    for(const wave of [1,2]){
      const walls=fight.blocks
      for(const o of fight.foes){
        assert.ok(new Set(o.steps.map(l=>l.fire)).size>1)
        assert.deepEqual(new Set(o.steps.map(l=>Math.sign(l.shift))),new Set([-1,1]))
        for(const [i,leg] of o.steps.entries()){
          const at=o.start+o.period*i+leg.fire
          const x=enemyAt(o,at)
          assert.equal(fight.hidden(s,o,at),false)
          assert.equal(enemyAt(o,at+.94),o.wall)
          assert.equal(enemyAt(o,at),x)
          assert.ok(walls[o.id+1].z+walls[o.id+1].depth/2<d-1)
        }
        fight.damage({index:o.id},100,s.t)
      }
      s.t+=1.7
      assert.equal(fight.tick(s),wave===2)
    }
  }
})

test('可预警后移出瞄准线或回到掩体，反馈包含正确世界位置和计数',()=>{
  for(const kind of ['hit','move','cover']){
    const s=battle(),fight=s.combat,o=fight.foes[0]
    s.t=o.next-o.warning+.01
    fight.tick(s)
    assert.ok(o.aim)
    assert.equal(fight.incoming,0)
    if(kind==='move')s.x=1
    if(kind==='cover')s.y=1.09
    s.t=o.next
    fight.tick(s)
    const {name,data}=s.log[0]
    assert.equal(name,'enemy')
    assert.equal(data.x,enemyAt(o,s.t))
    assert.equal(data.z,-o.d)
    assert.equal(data.blocked,kind==='cover')
    assert.equal(data.evaded,kind!=='hit')
    assert.equal(fight.evaded,kind==='hit'?0:1)
    assert.equal(fight.health,kind==='hit'?84:100)
    assert.ok(o.next>o.last+2)
    fight.tick(s)
    assert.equal(fight.incoming,1)
  }
})

test('站姿和蹲姿的可见头部共用模型姿态，旧波次子弹不会击中下一波同号人物',()=>{
  const s=battle(),fight=s.combat
  let old
  for(const o of s.people){
    s.t=o.next-.17
    const x=enemyAt(o,s.t),yaw=Math.atan2(x,fight.d)
    const pose=enemyPose(o,s.t)
    const pitch=Math.atan2(pose.head.y-s.y,Math.hypot(x,fight.d))
    const b=trace(s,yaw,pitch)
    assert.equal(b.result.index,o.id)
    assert.equal(b.result.zone,'head')
    assert.equal(b.result.stance,o.stance)
    old=b
    fight.damage(b.result,100,s.t)
  }
  s.t+=1.61
  fight.tick(s)
  assert.equal(fight.wave,2)
  assert.equal(applyHit(s,old).zone,'')
  assert.equal(fight.foes[old.result.index].health,100)
})
