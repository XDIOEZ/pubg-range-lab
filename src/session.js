import {weapons,distances,capacity,loadTime,clamp,lerp,damage,degree,recoil,centreY} from './ballistics.js'
import {makePeople,trace,pointOn,focusPerson,applyHit,countHit} from './field.js'
import {groundHeight,walk} from './grounds.js'
import {kitFor} from './arsenal.js'
import {Combat,battleLine} from './combat.js'

// 三类靶位各记自己的时长，沿用旧版本移动靶字段。
export const timers=['fixedSeconds','duration','switchSeconds']
export const defaults={
  fixedSeconds:0,switchSeconds:0,endless:0,difficulty:0,holdAds:0,quality:0,autoReload:0,
  gun:0,mode:0,range:0,layout:0,posture:0,armor:2,speed:3,motion:0,duration:0,zero:100,fov:90,dpi:800,sens:40,vertical:1,
  scoped:[40,40,40,40,40,40],mouseScale:1,touchScale:1,calibration:1,sound:true,volume:32,
  third:false,shoulder:1,saved:[null,null,null],tuning:{},
  kits:weapons.map(w=>({...kitFor(w),...(['mini14','kar98k'].includes(w.slug)?{scope:3}:{})}))
}
export class Session {
  constructor(settings,events=()=>{},random=Math.random){
    this.random=random
    this.p=settings
    this.events=events
    this.reset()
  }
  get people(){return this.combat?this.combat.foes:this.roster}
  get w(){return weapons[this.p.gun]}
  get kit(){return this.p.kits[this.p.gun]}
  get d(){return distances[this.p.mode===3?Math.min(3,this.p.range):this.p.range]}
  get automatic(){return this.fireMode==='auto'||this.fireMode==='fast'}
  get interval(){return this.fireMode==='fast'?this.w.fastInterval:this.w.interval}
  cycle(){
    if(this.remaining)return
    const modes=this.w.fireModes
    this.fireMode=modes[(modes.indexOf(this.fireMode)+1)%modes.length]
    this.remaining=0
  }
  get limit(){return this.p[timers[this.p.mode]]||0}
  get endless(){return this.p.mode<2&&!!this.p.endless}
  get capacity(){return capacity(this.w,this.kit.mag)}
  get loading(){return this.end>this.t?(this.t-this.begin)/(this.end-this.begin):0}
  reset(keepPosition=false){
    const previous=keepPosition&&!this.combat&&this.p.mode!==3?
      {x:this.x,z:this.z,floor:this.floor,y:this.y,yaw:this.yaw,pitch:this.pitch,crouch:this.crouch,prone:this.prone}:null
    this.t=0
    this.finished=false
    this.stats={hits:0,shots:0,heads:0,kills:0,total:0,log:[],tracked:0,elapsed:0,lead:0,moving:0,
      switches:0,markedAt:0,switchTime:0,wrong:0,blocked:0}
    this.queue=[]
    this.mag=this.capacity;this.end=0;this.next=0
    this.combat=this.p.mode===3?new Combat(this.d,this.p.difficulty):null
    this.fireMode=this.w.fireModes.includes('auto')?'auto':this.w.fireModes[0]
    this.crouch=false;this.prone=false;this.remaining=0;this.pair=0
    this.roster=this.combat?[]:makePeople(this.p,this.d)
    this.focus=this.combat?1:this.roster.find(o=>o.primary).id
    this.centre()
    if(previous)Object.assign(this,previous)
    this.release()
  }
  centre() {
    this.x=0;this.z=this.combat?-battleLine:0
    this.floor=groundHeight(this.x,this.z)
    this.y=this.prone?.35:this.crouch?1.09:1.63
    const target=this.combat?{x:0,y:centreY,z:-this.d-battleLine}:pointOn(this,focusPerson(this))
    this.yaw=Math.atan2(target.x,this.z-target.z)
    this.pitch=Math.atan2(target.y-this.floor-this.y,Math.hypot(target.x,this.z-target.z))
    this.pitchKick=0;this.yawKick=0;this.aim=0;this.ads=false
    this.kick=0;this.last=-10;this.burst=0;this.drift=0;this.recover=0
    this.gait=0;this.speed=0;this.lean=0;this.peek=0
  }
  stance(name){
    this.prone=name==='prone'&&!this.prone
    this.crouch=name==='crouch'&&!this.crouch
  }
  release() {this.lean=0;this.peek=0;this.trigger=false;this.strafe=0;this.forward=0;this.sprint=false;this.ads=false;this.remaining=0;this.speed=0}
  aimBy(dx,dy) {
    this.yaw=(this.yaw+dx)%(Math.PI*2)
    this.pitch=clamp(this.pitch-dy,-1.48,1.48)
  }
  reload() {
    if(this.finished||this.remaining||this.end>this.t||this.mag===this.capacity)return
    this.trigger=false;this.ads=false;this.remaining=0
    this.begin=this.t;this.end=this.t+loadTime(this.w,this.kit.mag,this.mag===0)
    this.events('reload')
  }
  pull() {
    if(this.finished)return
    this.trigger=true
    if(!this.mag){this.reload();return}
    if(this.next<=this.t&&this.end<=this.t){
      if(this.fireMode==='burst')this.remaining=Math.min(this.mag,this.w.burstCount||3)
      this.fire()
    }
  }
  fire() {
    const {w,kit,p}=this
    if(this.t-this.last>Math.max(.245,w.interval*.0016))this.burst=0
    const bloom=Math.min(5,this.burst)*(w.recoil?.adsGain??.02)
    const spread=(lerp(.36,.009+bloom*.23,this.aim)+Math.min(1,this.speed/3)*.11)*(this.prone?.64:this.crouch?.8:1)*degree
    const yaw=this.yaw+(this.random()-this.random())*spread
    const pitch=this.pitch+(this.random()-this.random())*spread
    const shot={number:++this.stats.shots,burst:this.burst,fired:this.t,mark:this.stats.switches,wave:this.combat?.wave}
    // 同一发的弹丸分开飞行，按抵达顺序命中，共用一条射击记录。
    if(w.pellets>1){
      shot.pellets=[]
      for(let i=0;i<w.pellets;i++){
        const radius=Math.sqrt(this.random())*degree*(w.type==='HG'?2.8:1.65)
        const theta=this.random()*Math.PI*2
        this.queue.push({...trace(this,yaw+radius*Math.cos(theta),pitch+radius*Math.sin(theta)),shot})
      }
    }else this.queue.push({...trace(this,yaw,pitch),shot})
    this.queue.sort((a,b)=>a.at-b.at)
    this.mag--
    if(w.pairDelay)this.pair=1-this.pair
    this.next=this.t+(w.pairDelay&&!this.pair?w.pairDelay:this.interval)/1000
    if(this.remaining>0)this.remaining--
    const k=recoil(w,kit,this.prone?'prone':this.crouch,this.burst++,this.drift,p.calibration,this.random,p.tuning[w.slug])
    this.drift=k.drift
    this.pitchKick+=k.dy;this.yawKick+=k.dx
    this.recover=Math.min(w.kick[6]*degree,this.recover+k.dy*.83)
    this.kick=1;this.last=this.t
    this.events('fire')
  }
  resolve(b,shot) {
    const {p,w,combat,stats:a}=this
    const r=applyHit(this,b)
    r.material=b.material;r.impactPoint=b.impactPoint;r.distance=b.d
    if(w.maxRange&&b.range>w.maxRange+.01){r.zone='';r.beyond=true}
    // 上一标记或上一波的在途弹不能命中新目标，即使复用同一编号。
    if((p.mode===2&&shot.mark!==a.switches)||(combat&&shot.wave!==combat.wave)){
      r.zone='';r.wrong=false;r.stale=true
    }
    r.amount=r.zone?damage(w,b.range,r.zone,p.armor):0
    if(r.zone&&!w.utility){
      const o=combat?combat.foes.find(o=>o.id===r.index):this.roster[r.index]
      o.lastHit=this.t
      if(combat)combat.damage(r,r.amount,this.t)
      else if(!this.endless)countHit(this,r)
      if(p.mode===2){
        // 首个目标已在准星处。之后只统计标记出现至有效开火的用时，扣除飞行时间。
        if(a.switches) a.switchTime+=Math.max(0,shot.fired-a.markedAt)
        a.switches++;a.markedAt=this.t
      }
    }
    if(w.utility)r.point={x:b.x,y:Math.max(.08,b.y),z:b.z}
    return r
  }
  land(b) {
    const s=this.stats,shot=b.shot||b
    const hit=this.resolve(b,shot)
    const {pellets,number,burst}=shot
    const first=!shot.record
    const r=shot.record??={number,burst}
    const wasHit=!!r.zone
    if(pellets){
      pellets.push(hit)
      const total=(r.amount||0)+hit.amount,down=r.down||hit.down
      if(first||hit.amount>shot.best){
        // 代表弹丸改为命中时，不沿用较早擦过掩体或误中别人的标记。
        Object.assign(r,{wrong:false,blocked:false,stale:false,beyond:false},hit)
        shot.best=hit.amount
      }
      Object.assign(r,{pellets,amount:total,down})
    }else Object.assign(r,hit)
    if(first){
      s.log.push(r)
      if(s.log.length>42)s.log.shift()
    }
    if(hit.zone){
      if(!wasHit)s.hits++
      if(hit.zone==='head'&&!shot.head){s.heads++;shot.head=true}
      s.total+=hit.amount
    }
    if(!pellets||pellets.length===this.w.pellets){
      if(r.wrong)s.wrong++
      if(r.material==='cover'||r.blocked&&r.index!==-1)s.blocked++
      if(this.p.mode===1&&!r.beyond&&!r.blocked&&Math.abs(r.velocity)>.25&&Math.abs(r.dx)<3){
        s.lead+=Math.sign(r.velocity)*r.dx;s.moving++
      }
    }
    // 一次扣扳机只播一次主要反馈，后续弹丸按各自落点补粒子和统计。
    if(!pellets||hit.zone&&!wasHit||hit.down||!r.zone&&pellets.length===this.w.pellets){
      this.events('impact',r,hit)
    }else this.events('pellet',hit)
  }
  advance(dt) {
    if(this.finished)return
    const limit=this.limit||Infinity
    const stop=this.t+dt>=limit-1e-9?limit:this.t+dt
    // 射击时刻切开帧间隔，低帧率下仍然在真实循环周期触发。
    while(this.t<stop){
      const firing=(this.remaining>0||this.trigger&&this.automatic)&&this.mag&&this.end<=this.t
      if(firing&&this.t>=this.next){this.fire();continue}
      const until=Math.min(stop,this.t+1/180,firing?this.next:Infinity)
      const s=until-this.t
      this.t=until
      walk(this,s)
      const lean=this.prone||this.sprint&&this.speed>4.25?0:this.peek
      this.lean=lerp(this.lean,lean,1-Math.exp(-s*15))
      if(Math.abs(lean-this.lean)<.001)this.lean=lean
      this.y=lerp(this.y,this.prone?.35:this.crouch?1.09:1.63,1-Math.exp(-s*15))
      this.aim=clamp(this.aim+(this.ads&&this.end<=this.t?1:-1)*s*6.7,0,1)
      this.kick*=Math.exp(-s*27)
      const [vs,hs,,,,rs]=this.w.kick
      const dy=this.pitchKick*(1-Math.exp(-vs*3.2*s))
      const dx=this.yawKick*(1-Math.exp(-hs*3.2*s))
      this.pitchKick-=dy;this.yawKick-=dx
      const recovery=this.t-this.last>.147?this.recover*(1-Math.exp(-rs*s)):0
      this.recover-=recovery
      this.aimBy(dx,recovery-dy)
      this.stats.elapsed=this.t
      // 跟枪只计准星覆盖人体的时间，不与子弹飞行后的命中率混算。
      if(this.p.mode===1&&trace(this,this.yaw,this.pitch,true))this.stats.tracked+=s
      if(this.end&&this.t>=this.end){
        this.mag=this.capacity;this.pair=0;this.end=0;this.events('ready')
      }
      while(this.queue.length&&this.queue[0].at<=this.t)this.land(this.queue.shift())
      if(this.p.autoReload&&!this.mag&&!this.end&&this.t>=this.next)this.reload()
      if(this.combat?.tick(this)){
        this.finish(false);return
      }
    }
    if(this.t===limit)this.finish()
  }
  finish(settle=true){
    if(this.finished)return
    this.finished=true
    this.release();this.end=0
    // 截止前已射出的子弹按抵达顺序结算，不延长跟枪计时。
    if(settle)for(const b of this.queue)this.land(b)
    this.queue.length=0
    this.events('finish')
  }
}
