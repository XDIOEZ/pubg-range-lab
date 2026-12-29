import {clamp,lerp} from './ballistics.js'
import {groundBlocks,viewpoint,battleLine} from './grounds.js'
import {samplePose} from './pose.js'

export {battleLine}
// 实战靶场规则独立于端游数据。掩体的尺寸和坐标同时给画面与双向射线使用。
export const cover={x:0,z:1.75,w:2.15,h:1.32,depth:.43}
export const barricades=d=>[-5.55,-1.35,5.55].map(x=>({x,z:d-1.35,w:1.52,h:1.95,depth:.54}))
export function obstructed(blocks,d,x0,y0,x1,y1,eyeZ=0){
  // 线段与掩体在两个水平方向分别求交，支持侧绕、回身与高台俯视。
  for(const b of blocks){
    let near=0,far=1
    for(const [x,v,r] of [[x0-b.x,x1-x0,b.w/2],[-eyeZ-b.z,d+eyeZ,b.depth/2]]){
      if(Math.abs(v)<1e-8){if(Math.abs(x)>r)near=2;continue}
      const a=(-r-x)/v,e=(r-x)/v
      near=Math.max(near,Math.min(a,e));far=Math.min(far,Math.max(a,e))
    }
    if(near<=far&&Math.min(lerp(y0,y1,near),lerp(y0,y1,far))<=b.h)return true
  }
  return false
}
const smooth=x=>x*x*(3-2*x)
// 每次建局只抽取一次路线。渲染、射线和预警可以独立查询同一时刻的目标。
function pattern(id,random){
  return Array.from({length:10},(_,i)=>{
    const side=random()<.5?-1:1
    const outside=side===(id-1)
    const shift=side*(outside?2.23+random()*.21:1.38+random()*.15)
    const move=random()<.5?-.14:.14
    const fire=1.27+random()*.48+(i?random()*.5:0)
    return {shift,move,fire}
  })
}
export function enemyAt(o,t) {
  const u=t-o.start
  if(u<0)return o.wall
  const phase=u%o.period
  if(o.steps){
    const step=o.steps[Math.floor(u/o.period)%o.steps.length]
    const dt=phase-step.fire
    const exposure=clamp(Math.min((dt+1.27)/.55,(.92-dt)/.53),0,1)
    const follow=step.move*Math.sin((dt+.21)*4)
    return o.wall+(step.shift+follow)*smooth(exposure)
  }
  const exposure=clamp(Math.min(phase/.51,(3.86-phase)/.56),0,1)
  return lerp(o.wall,o.exposed,smooth(exposure))
}
export function enemyPose(o,t){
  const vx=(enemyAt(o,t+.02)-enemyAt(o,t-.02))/.04
  const pose=samplePose(o.stance,t,Math.min(2.8,Math.abs(vx)),o.phase)
  // 对手在掩体后收枪，露面时将武器和双手一起抬起。手臂命中胶囊共用掌心端点。
  const lean=clamp(Math.abs(enemyAt(o,t)-o.wall)/1.15,0,1)
  const angle=-.36*(1-lean)+(t>=o.last?.04*Math.max(0,1-(t-o.last)*6):0)
  pose.gun.set(Math.sin(angle/2),0,0,Math.cos(angle/2))
  for(let i=0;i<2;i++){
    pose.limbs[i].palm.set(i?.021:-.021,-.076,i?-.165:-.39).applyQuaternion(pose.gun).add(pose.weapon)
  }
  return pose
}
function squad(fight,t) {
  const {wave,blocks,d,difficulty,random}=fight
  return (wave===1?[1,2]:[0,1,2]).map((id,i)=>{
    const steps=difficulty?pattern(id,random):null
    const start=t+i*(steps?.74:.88)-(wave===1?(steps?.27:.75):0)
    const period=steps?3.62+random()*.58:5.1+.28*id
    const stance=steps&&((wave===1&&id===2)||(wave===2&&id===0))?'crouch':'stand'
    return {
      id,enemy:true,wave,d:battleLine+d,stance,base:blocks[id+1].x,phase:id*1.84,speed:1,downAt:-10,
      wall:blocks[id+1].x,exposed:[-4.1,0,4.1][id],health:100,
      start,period,steps,cycle:0,last:-10,warning:steps?.61:.72,
      next:start+(steps?steps[0].fire:2.08)
    }
  })
}
export class Combat {
  constructor(d,difficulty=0,random=Math.random) {
    this.d=d;this.blocks=[cover,...barricades(d)]
    this.difficulty=difficulty;this.random=random
    this.wave=1;this.kills=0;this.health=100
    this.foes=squad(this,0)
    this.incoming=0;this.evaded=0
    this.hitTime=-10;this.attacker=0;this.nextWave=0
  }
  hidden(s,o,t=s.t){
    const x=enemyAt(o,t),{x:playerX,y,z}=viewpoint(s)
    const aim=o.stance==='crouch'?.95:1.49
    return obstructed(this.blocks,this.d,playerX,y,x,aim,z+battleLine)||
      groundBlocks(playerX,z,x-playerX,-o.d-z,k=>lerp(y,aim,k))
  }
  damage(r,amount,t) {
    const o=this.foes.find(v=>v.id===r.index)
    o.health=Math.max(0,o.health-amount)
    if(!o.health){
      o.downAt=Infinity;r.down=true;this.kills++
      if(this.kills===2)this.nextWave=t+1.6
    }
  }
  tick(s) {
    if(this.nextWave&&s.t>=this.nextWave){
      this.wave++;this.foes=squad(this,s.t);this.nextWave=0
      s.events('wave')
    }
    for(const o of this.foes){
      if(!o.health||s.t<o.next-o.warning)continue
      const {x:playerX,y,z}=viewpoint(s)
      if(o.steps&&!o.aim)o.aim={x:playerX,z,y}
      if(s.t<o.next)continue
      o.last=o.next
      const x=enemyAt(o,o.last)
      const blocked=this.hidden(s,o,o.last)
      // 进阶对手在预警开始时锁定一个位置，判定窗口结束后不会追着玩家修正。
      let evaded=blocked
      if(o.aim){
        const dx=o.aim.x-x,dz=o.aim.z+o.d
        const lateral=Math.abs((playerX-x)*dz-(z+o.d)*dx)
        evaded||=lateral>.48*Math.hypot(dx,dz)||Math.abs(y-o.aim.y)>.42
        o.aim=null
      }
      const damage=evaded?0:o.steps?16:s.speed>0?6:10
      this.incoming++
      if(evaded)this.evaded++
      else{
        this.health=Math.max(0,this.health-damage)
        this.hitTime=s.t;this.attacker=x
      }
      o.cycle++
      o.next=o.start+o.cycle*o.period+(o.steps?o.steps[o.cycle%o.steps.length].fire:2.08)
      this.recent={x,z:-o.d,blocked,evaded,damage,at:s.t}
      s.events('enemy',this.recent)
      if(!this.health)break
    }
    return this.health===0||this.kills===5
  }
}
