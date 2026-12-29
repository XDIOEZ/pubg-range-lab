import test from 'node:test'
import assert from 'node:assert/strict'
import {weapons,distances,cm360,modifiers,capacity,loadTime,rpm,zoneAt,travel,drop,damage,plate,recoil,laneStep,laneX,impact} from '../src/ballistics.js'
import {Session,defaults} from '../src/session.js'
const make=(setup={},events)=>new Session({...structuredClone(defaults),...setup},events)
const close=(a,b,tolerance=1e-7)=>assert.ok(Math.abs(a-b)<tolerance,a+' ≠ '+b)

test('PC 27400265 版本快照',()=>{
  assert.deepEqual(weapons.slice(0,7).map(w=>[w.damage,rpm(w),w.speed,w.mag]),[
    [40,700,880,30],[44,700,715,30],[40,720,890,30],[48,600,715,30],[43,680,720,30],[42,330,990,20],[79,39,760,5]])
})
test('帧率变化不影响枪械发射间隔',()=>{
  for(const gun of [0,1,2,3,4])for(const hz of [8,30,60,144,240]){
    const times=[]
    const g=make({gun},event=>{if(event==='fire')times.push(g.t)})
    g.pull()
    for(let i=0;i<hz*4;i++)g.advance(1/hz)
    assert.equal(g.mag,0)
    assert.equal(times.length,30)
    times.forEach((t,i)=>close(t,i*g.w.interval/1000))
  }
})
test('单发枪按住不连射，射击冷却生效',()=>{
  for(const gun of [5,6]){
    const g=make({gun})
    g.pull();g.advance(.1);g.pull();g.advance(2)
    assert.equal(g.stats.shots,1)
    g.pull();assert.equal(g.stats.shots,2)
  }
})
test('换弹区分空仓和战术换弹，快速扩容调整时长和容量',()=>{
  const g=make()
  g.pull();g.reload();g.advance(2.69);assert.equal(g.mag,29)
  g.advance(.02);assert.equal(g.mag,30)
  g.pull();g.advance(3);g.reload();g.advance(3.29);assert.equal(g.mag,0)
  g.advance(.02);assert.equal(g.mag,30)
  close(loadTime(g.w,2,true),3.3/1.15)
  assert.deepEqual([0,1,2,3].map(i=>capacity(g.w,i)),[30,42,40,30])
  assert.equal(capacity(weapons[6],1),5)
})
test('移动靶在弹着时刻判定，归零无下坠，飞行时间严格递增',()=>{
  for(const w of weapons){
    let prev=0
    for(let d=1;d<=300;d++){
      const t=travel(w,d)
      assert.ok(t>prev);prev=t
    }
    for(const d of [100,200,300])close(drop(w,d,d),0)
    for(const d of distances) assert.ok(laneStep(d)*2<7)
  }
  const w=weapons[0],at=travel(w,100)
  close(at,.121)
  close(drop(w,300,0),.8398404)
  const b={x:0,y:0,at}
  assert.equal(impact(b,[0],1,100,3).zone,'')
  b.x=laneX(0,1,100,at,3)
  assert.equal(impact(b,[0],1,100,3).zone,'body')
})
test('六区伤害与靶面轮廓一致',()=>{
  const w=weapons[0]
  assert.deepEqual([.36,.25,.16,0,-.2,-.44].map(y=>zoneAt(0,y)),['head','neck','upper','body','abdomen','pelvis'])
  close(damage(w,10,'body',2),24)
  close(damage(w,10,'upper',2),26.4)
  close(damage(w,10,'head',2),56.4)
  close(damage(w,10,'neck',2),42.3)
  close(damage(w,10,'abdomen',2),22.8)
  close(damage(w,10,'pelvis',2),24)
  close(damage(w,100,'body',2),24*(1-40*.25/390))
  for(let i=-62;i<=60;i++)for(let j=-31;j<=31;j++){
    const x=j/100+.0013,y=i/100+.0017
    let inside=false
    plate.forEach(([a,b],k)=>{
      const [c,d]=plate[(k+1)%plate.length]
      if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside
    })
    assert.equal(!!zoneAt(x,y),inside)
  }
})
test('配件、姿态、灵敏度',()=>{
  const kit={grip:2,muzzle:1,stock:1},w=weapons[0]
  const [v,h]=modifiers(w,kit)
  close(v,.85*.92*.9);close(h,.90*.84*.9)
  close(modifiers(weapons[3],kit)[0],.85)
  const kick=crouch=>recoil(w,kit,crouch,0,0,1,()=>.5).dy
  close(kick(true)/kick(false),.84)
  close(cm360(50,90,800),22.86);close(cm360(50,70,800),29.39,.01)
})
test('命中后切靶，跟枪覆盖与命中率分离，重置清空在途子弹',()=>{
  const g=make({mode:2})
  g.pull();g.release();g.advance(.2)
  assert.equal(g.stats.hits,1);assert.notEqual(g.lanes[0],0)
  g.p.mode=1;g.reset();g.advance(1)
  assert.equal(g.stats.shots,0);assert.ok(g.stats.tracked>0&&g.stats.tracked<.2)
  g.pull();g.reset();g.advance(1)
  assert.equal(g.stats.log.length,0)
})
