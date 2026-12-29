import {weapons,distances,capacity,loadTime,clamp,lerp,damage,degree,recoil,centreY} from './ballistics.js'
import {makePeople,trace,pointOn,focusPerson,applyHit,countHit} from './field.js'
import {groundHeight,walk} from './grounds.js'
import {kitFor} from './arsenal.js'
import {Combat,battleLine} from './combat.js'

export const defaults={
  gun:0,mode:0,range:0,layout:0,posture:0,armor:2,speed:3,motion:0,duration:0,zero:100,fov:90,dpi:800,sens:40,vertical:1,
  scoped:[40,40,40,40,40,40],mouseScale:1,calibration:1,sound:true,volume:32,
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
  get limit(){return this.p.mode===1?this.p.duration:0}
  get capacity(){return capacity(this.w,this.kit.mag)}
  get loading(){return this.end>this.t?(this.t-this.begin)/(this.end-this.begin):0}
  reset(keepPosition=false){
    const previous=keepPosition&&!this.combat&&this.p.mode!==3?
      {x:this.x,z:this.z,floor:this.floor,y:this.y,yaw:this.yaw,pitch:this.pitch,crouch:this.crouch,prone:this.prone}:null
    this.t=0
    this.finished=false
    this.stats={hits:0,shots:0,heads:0,kills:0,total:0,log:[],tracked:0,elapsed:0,lead:0,moving:0}
    this.queue=[]
    this.mag=this.capacity;this.end=0;this.next=0
    this.combat=this.p.mode===3?new Combat(this.d):null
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
    this.gait=0;this.speed=0
  }
  stance(name){
    this.prone=name==='prone'&&!this.prone
    this.crouch=name==='crouch'&&!this.crouch
  }
  release() {this.trigger=false;this.strafe=0;this.forward=0;this.sprint=false;this.ads=false;this.remaining=0;this.speed=0}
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
    const b=trace(this,yaw,pitch)
    b.burst=this.burst
    b.number=++this.stats.shots
    // 霰弹每发独立散布，命中率按扣扳机次数，伤害累计每颗命中弹丸。
    if(w.pellets>1){
      b.pellets=Array.from({length:w.pellets},()=>{
        const radius=Math.sqrt(this.random())*degree*(w.type==='HG'?2.8:1.65)
        const theta=this.random()*Math.PI*2
        return trace(this,yaw+radius*Math.cos(theta),pitch+radius*Math.sin(theta))
      })
    }
    this.queue.push(b)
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
  resolve(b) {
    const {p,w,combat}=this
    const r=applyHit(this,b)
    if(w.maxRange&&b.range>w.maxRange+.01){r.zone='';r.beyond=true}
    r.amount=r.zone?damage(w,b.range,r.zone,p.armor):0
    r.distance=b.d
    if(r.zone&&!w.utility){
      if(combat)combat.damage(r,r.amount,this.t)
      else countHit(this,r)
    }
    return r
  }
  land(b) {
    const s=this.stats
    const pellets=b.pellets?.map(item=>this.resolve(item))
    const r=pellets?{...pellets.reduce((a,c)=>a.amount>=c.amount?a:c)}:this.resolve(b)
    if(pellets){
      r.pellets=pellets
      r.amount=pellets.reduce((sum,a)=>sum+a.amount,0)
      r.down=pellets.some(a=>a.down)
    }
    r.number=b.number;r.burst=b.burst
    if(this.w.utility)r.point={x:b.x,y:Math.max(.08,b.y),z:b.z}
    if(this.p.mode===1&&!r.beyond&&!r.blocked&&Math.abs(r.velocity)>.25&&Math.abs(r.dx)<3){
      s.lead+=Math.sign(r.velocity)*r.dx;s.moving++
    }
    if(r.zone) {
      s.hits++
      if(r.zone==='head')s.heads++
      s.total+=r.amount
    }
    s.log.push(r)
    if(s.log.length>42)s.log.shift()
    this.events('impact',r)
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
      for(let i=0;i<this.queue.length;){
        if(this.queue[i].at<=this.t)this.land(this.queue.splice(i,1)[0])
        else i++
      }
      if(this.combat?.tick(this)){
        this.finished=true;this.queue.length=0
        this.release();this.end=0;this.events('finish');return
      }
    }
    // 截止前已射出的子弹仍按各自抵达时刻结算，不延长跟枪计时。
    if(this.t===limit){
      this.finished=true
      this.release();this.end=0
      for(const b of this.queue.sort((a,b)=>a.at-b.at))this.land(b)
      this.queue.length=0
      this.events('finish')
    }
  }
}
