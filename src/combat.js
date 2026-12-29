import {centreY,clamp,zoneAt,lerp} from './ballistics.js'

// 实战靶场规则独立于端游数据。掩体的尺寸和坐标同时给画面与双向射线使用。
export const cover={x:0,z:1.75,w:2.15,h:1.32,depth:.43}
export const barricades=d=>[-5.55,-1.35,5.55].map(x=>({x,z:d-.88,w:1.52,h:1.95,depth:.54}))
export function obstructed(blocks,d,x0,y0,x1,y1,eyeZ=0) {
  for(const b of blocks){
    const lo=(b.z+eyeZ-b.depth/2)/(d+eyeZ),hi=(b.z+eyeZ+b.depth/2)/(d+eyeZ)
    if(hi<0||lo>1)continue
    const x=lerp(x0,x1,lo),end=lerp(x0,x1,hi)
    if(Math.min(x,end)>b.x+b.w/2||Math.max(x,end)<b.x-b.w/2)continue
    if(Math.min(lerp(y0,y1,lo),lerp(y0,y1,hi))<=b.h)return true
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
function squad(wave,t,blocks) {
  return (wave===1?[1,2]:[0,1,2]).map((id,i)=>({
    id,wall:blocks[id+1].x,exposed:[-4.1,0,4.1][id],health:100,
    start:t+i*.88-(wave===1?.75:0),period:5.1+.28*id,
    last:-10,next:t+i*.88+2.08-(wave===1?.75:0)
  }))
}
export class Combat {
  constructor(d) {
    this.d=d;this.blocks=[cover,...barricades(d)]
    this.wave=1;this.kills=0;this.health=100
    this.foes=squad(1,0,this.blocks)
    this.hitTime=-10;this.attacker=0;this.nextWave=0
  }
  hidden(s,o,t=s.t){
    return obstructed(this.blocks,this.d,s.x,s.y,enemyAt(o,t),1.49)
  }
  impact(b) {
    const r={dx:Infinity,dy:b.y,zone:'',blocked:false}
    for(const o of this.foes){
      const dx=b.x-enemyAt(o,b.at)
      if(o.health>0&&Math.abs(dx)<Math.abs(r.dx)){r.dx=dx;r.foe=o}
    }
    if(!r.foe){r.dx=b.x;return r}
    r.blocked=obstructed(this.blocks,this.d,b.fromX,b.fromY,b.x,b.y+centreY)
    if(!r.blocked){
      const h=r.dy+centreY
      if(h<=1.8)r.zone=zoneAt(r.dx,r.dy)
      if(!r.zone&&Math.abs(r.dx)<.217&&h>.07&&h<.82)r.zone='leg'
    }
    return r
  }
  damage(r,amount,t) {
    const o=r.foe
    o.health=Math.max(0,o.health-amount)
    if(!o.health){
      r.down=true;this.kills++
      if(this.kills===2)this.nextWave=t+1.6
    }
  }
  tick(s) {
    if(this.nextWave&&s.t>=this.nextWave){
      this.foes=squad(++this.wave,s.t,this.blocks);this.nextWave=0
      s.events('wave')
    }
    for(const o of this.foes){
      if(!o.health||s.t<o.next)continue
      o.last=o.next;o.next+=o.period
      const blocked=this.hidden(s,o,o.last)
      if(!blocked){
        this.health=Math.max(0,this.health-(Math.abs(s.strafe)>0?6:10))
        this.hitTime=s.t;this.attacker=enemyAt(o,o.last)
      }
      s.events('enemy',{x:enemyAt(o,o.last),blocked})
      if(!this.health)break
    }
    return this.health===0||this.kills===5
  }
}
