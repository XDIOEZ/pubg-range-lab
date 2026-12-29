import {clamp,lerp} from './ballistics.js'
import {groundBlocks} from './grounds.js'

export const battleLine=10
// 实战靶场规则独立于端游数据。掩体的尺寸和坐标同时给画面与双向射线使用。
export const cover={x:0,z:1.75,w:2.15,h:1.32,depth:.43}
export const barricades=d=>[-5.55,-1.35,5.55].map(x=>({x,z:d-.88,w:1.52,h:1.95,depth:.54}))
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
export function enemyAt(o,t) {
  const u=t-o.start
  if(u<0)return o.wall
  const phase=u%o.period
  const exposure=clamp(Math.min(phase/.51,(3.86-phase)/.56),0,1)
  return lerp(o.wall,o.exposed,smooth(exposure))
}
function squad(wave,t,blocks,d) {
  return (wave===1?[1,2]:[0,1,2]).map((id,i)=>({
    enemy:true,d:battleLine+d,stance:'stand',base:blocks[id+1].x,phase:0,speed:1,downAt:-10,
    id,wall:blocks[id+1].x,exposed:[-4.1,0,4.1][id],health:100,
    start:t+i*.88-(wave===1?.75:0),period:5.1+.28*id,
    last:-10,next:t+i*.88+2.08-(wave===1?.75:0)
  }))
}
export class Combat {
  constructor(d) {
    this.d=d;this.blocks=[cover,...barricades(d)]
    this.wave=1;this.kills=0;this.health=100
    this.foes=squad(1,0,this.blocks,d)
    this.hitTime=-10;this.attacker=0;this.nextWave=0
  }
  hidden(s,o,t=s.t){
    const x=enemyAt(o,t),z=s.z??-battleLine,y=(s.floor??0)+s.y
    return obstructed(this.blocks,this.d,s.x,y,x,1.49,z+battleLine)||
      groundBlocks(s.x,z,x-s.x,-o.d-z,k=>lerp(y,1.49,k))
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
      this.foes=squad(++this.wave,s.t,this.blocks,this.d);this.nextWave=0
      s.events('wave')
    }
    for(const o of this.foes){
      if(!o.health||s.t<o.next)continue
      o.last=o.next;o.next+=o.period
      const blocked=this.hidden(s,o,o.last)
      if(!blocked){
        this.health=Math.max(0,this.health-(s.speed>0?6:10))
        this.hitTime=s.t;this.attacker=enemyAt(o,o.last)
      }
      s.events('enemy',{x:enemyAt(o,o.last),blocked})
      if(!this.health)break
    }
    return this.health===0||this.kills===5
  }
}
