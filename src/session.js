import {weapons,distances,capacity,loadTime,clamp,lerp,shot,impact,damage,degree,recoil,centreY,laneX,zoneAt} from './ballistics.js'
export const defaults={
  gun:0,mode:0,range:0,armor:2,speed:3,zero:100,fov:90,dpi:800,sens:40,vertical:1,
  scoped:[40,40,40,40,40,40],mouseScale:1,calibration:1,sound:true,volume:32,
  kits:weapons.map(w=>({mag:0,muzzle:0,grip:0,stock:0,scope:w.type?3:0}))
}
export class Session {
  constructor(settings,events=()=>{}){
    this.p=settings
    this.events=events
    this.reset()
  }
  get w(){return weapons[this.p.gun]}
  get kit(){return this.p.kits[this.p.gun]}
  get d(){return distances[this.p.range]}
  get capacity(){return capacity(this.w,this.kit.mag)}
  get loading(){return this.end>this.t?(this.t-this.begin)/(this.end-this.begin):0}
  reset(){
    this.t=0
    this.stats={hits:0,shots:0,heads:0,total:0,log:[],tracked:0,elapsed:0}
    this.lanes=this.p.mode===0?[-2,-1,0,1,2]:[0]
    this.queue=[]
    this.mag=this.capacity;this.end=0;this.next=0
    this.automatic=!this.w.type;this.crouch=false
    this.centre()
    this.release()
  }
  centre() {
    this.x=0;this.y=this.crouch?1.09:1.63
    this.yaw=0;this.pitch=Math.atan((centreY-this.y)/this.d)
    this.pitchKick=0;this.yawKick=0;this.aim=0;this.ads=false
    this.kick=0;this.last=-10;this.burst=0;this.drift=0;this.recover=0
  }
  release() {this.trigger=false;this.strafe=0;this.ads=false}
  aimBy(dx,dy) {
    this.yaw=clamp(this.yaw+dx,-1.15,1.15)
    this.pitch=clamp(this.pitch-dy,-1.09,1.09)
  }
  reload() {
    if(this.end>this.t||this.mag===this.capacity)return
    this.trigger=false;this.ads=false
    this.begin=this.t;this.end=this.t+loadTime(this.w,this.kit.mag,this.mag===0)
    this.events('reload')
  }
  pull() {
    this.trigger=true
    if(!this.mag){this.reload();return}
    if(this.next<=this.t&&this.end<=this.t)this.fire()
  }
  fire() {
    const {w,kit,p,d}=this
    const spread=(lerp(.36,.009,this.aim)+Math.abs(this.strafe)*.11)*(this.crouch?.8:1)*degree
    const yaw=this.yaw+(Math.random()-Math.random())*spread
    const pitch=this.pitch+(Math.random()-Math.random())*spread
    const b=shot(w,d,this.x,this.y,yaw,pitch,p.zero,this.t)
    b.number=++this.stats.shots
    this.queue.push(b)
    this.mag--;this.next=this.t+w.interval/1000
    if(this.t-this.last>.245)this.burst=0
    const k=recoil(w,kit,this.crouch,this.burst++,this.drift,p.calibration)
    this.drift=k.drift
    this.pitchKick+=k.dy;this.yawKick+=k.dx
    this.recover=Math.min(w.kick[6]*degree,this.recover+k.dy*.83)
    this.kick=1;this.last=this.t
    this.events('fire')
  }
  land(b) {
    const r=impact(b,this.lanes,this.p.mode,this.d,this.p.speed)
    r.number=b.number;r.distance=b.d
    const s=this.stats
    r.amount=0
    if(r.zone) {
      s.hits++
      if(r.zone==='head')s.heads++
      r.amount=damage(this.w,b.d,r.zone,this.p.armor)
      s.total+=r.amount
      if(this.p.mode===2){
        let n=Math.floor(Math.random()*4)-2
        if(n>=this.lanes[0])n++
        this.lanes=[n]
      }
    }
    s.log.push(r)
    if(s.log.length>42)s.log.shift()
    this.events('impact',r)
  }
  advance(dt) {
    const stop=this.t+dt
    // 射击时刻切开帧间隔，低帧率下仍然在真实循环周期触发。
    while(this.t<stop){
      const firing=this.trigger&&this.automatic&&this.mag&&this.end<=this.t
      if(firing&&this.t>=this.next){this.fire();continue}
      const until=Math.min(stop,this.t+1/180,firing?this.next:Infinity)
      const s=until-this.t
      this.t=until
      this.x=clamp(this.x+this.strafe*s*(this.crouch?1.5:2.9),-1.75,1.75)
      this.y=lerp(this.y,this.crouch?1.09:1.63,1-Math.exp(-s*18))
      this.aim=clamp(this.aim+(this.ads&&this.end<=this.t?1:-1)*s*6.7,0,1)
      this.kick*=Math.exp(-s*27)
      const [vs,hs,,,,rs]=this.w.kick
      const dy=this.pitchKick*(1-Math.exp(-vs*3.2*s))
      const dx=this.yawKick*(1-Math.exp(-hs*3.2*s))
      this.pitchKick-=dy;this.yawKick-=dx
      const recovery=this.t-this.last>.147?this.recover*(1-Math.exp(-rs*s)):0
      this.recover-=recovery
      this.aimBy(dx,recovery-dy)
      this.stats.elapsed+=s
      // 跟枪只计准星覆盖靶面的时间，不与子弹飞行后的命中率混算。
      if(this.p.mode===1) {
        const tx=this.x+Math.tan(this.yaw)*this.d-laneX(0,1,this.d,this.t,this.p.speed)
        const ty=this.y+Math.tan(this.pitch)*this.d/Math.cos(this.yaw)-centreY
        if(zoneAt(tx,ty))this.stats.tracked+=s
      }
      if(this.end&&this.t>=this.end){
        this.mag=this.capacity;this.end=0;this.events('ready')
      }
      for(let i=this.queue.length-1;i>=0;i--)if(this.queue[i].at<=this.t)this.land(this.queue.splice(i,1)[0])
    }
  }
}
