import {clamp,drop,laneX,travel} from './ballistics.js'
import {bodyCentre,bodyZone} from './hitbody.js'
import {samplePose,gaitHz} from './pose.js'
import {enemyAt,enemyPose,obstructed,battleLine} from './combat.js'
import {groundBlocks,groundHeight,viewpoint} from './grounds.js'

export const postures=['stand','crouch','prone']
export const postureName={stand:'站立',crouch:'蹲姿',prone:'卧姿'}
export const chestY={stand:1.36,crouch:.82,prone:.24}
export const bands=[10,15,25,35,50,75,100,150,200,250,300]
export const maxPeople=(bands.length-1)*6+7
const stationary=Object.fromEntries(postures.map(name=>[name,samplePose(name,0)]))
const rate={stand:1,crouch:.63,prone:.26}

// 每一排交错布置。选中距离在中线留一个主练习目标，其余人各走一条互不相撞的路线。
export function makePeople(p,d){
  const people=[]
  const rows=p.layout===0?bands:[d]
  for(const [row,depth] of rows.entries()){
    const focus=d===depth
    const moving=p.mode===1
    let xs
    if(p.layout===2&&p.mode!==2)xs=[0]
    else if(focus&&moving)xs=[-10,0,10]
    else if(focus)xs=[-11,-6.5,-3.18,0,3.18,6.5,11]
    else if(moving)xs=[-10,-3.3,3.3,10]
    else xs=row%2?[-10.8,-5.9,-1.85,1.85,5.9,10.8]:[-12,-8,-3.95,3.95,8,12]
    for(const [j,base] of xs.entries()){
      const primary=base===0
      const kind=primary?0:focus?(base===-6.5||base===3.18||base===10?2:1):(row+j)%3
      const stance=p.posture?postures[p.posture-1]:postures[kind]
      const sign=(j+row)%2?-1:1
      const speed=moving?p.speed*rate[stance]:0
      people.push({id:people.length,d:depth,base,primary,stance,sign,speed,
        phase:primary?0:(j*1.912+row*.94)%6.28,health:100,downAt:-10})
    }
  }
  return people
}
export function location(o,t,motion){
  if(o.enemy)return enemyAt(o,t)
  if(!o.speed)return o.base
  if(o.primary)return laneX(0,1,o.d,t,o.speed,motion)
  const width=o.stance==='prone'?1.36:2.2
  return o.base+o.sign*laneX(0,1,width/.48,t+o.phase,o.speed,motion)
}
export function bodyState(o,t,motion){
  const x=location(o,t,motion)
  const vx=o.speed?(location(o,t+.02,motion)-location(o,t-.02,motion))/.04:0
  const speed=Math.abs(vx)
  // 转身时保留动作相位，避免变速直接乘以累计比赛时间造成步频跳变。
  const prone=o.stance==='prone'
  const phase=o.phase+(gaitHz(o.stance,o.speed)-gaitHz(o.stance,speed))*t*Math.PI*2
  const turn=o.speed?(location(o,t+.16,motion)-location(o,t-.16,motion))/(.32*o.speed):0
  const yaw=o.speed?Math.PI+clamp(turn,-1,1)*Math.PI/2:
    prone?o.sign*1.8:Math.PI+Math.atan2(-x,o.d)
  return {x,vx,yaw,speed,phase}
}
export const available=(o,t)=>o.enemy?o.health>0:t-o.downAt>=2.25
export function focusPerson(s){
  return s.people.find(o=>o.id===s.focus)
}
export function pointOn(s,o){
  const state=bodyState(o,s.t,s.p.motion)
  const pose=state.speed?samplePose(o.stance,s.t,state.speed,state.phase):stationary[o.stance]
  const c=pose.chest
  return {x:state.x+c.x*Math.cos(state.yaw)+c.z*Math.sin(state.yaw),y:c.y,z:-o.d+c.z*Math.cos(state.yaw)-c.x*Math.sin(state.yaw)}
}
// 每个区间地势是若干直线的最大值，弹高是凹函数，只需检查坡顶和速度表节点。
// 一旦越过表面，二分定位该段最早交点，不按固定步长扫描整条射道。
function crossing(lo,hi,above){
  for(let i=0;i<21;i++){
    const mid=(lo+hi)*.5
    if(above(mid))lo=mid
    else hi=mid
  }
  return hi
}

function terrain(x,z,sin,cos,height,limit){
  const above=d=>height(d)>groundHeight(x+d*sin,z-d*cos)
  let lo=0
  const checks=[50,100,200]
  if(sin)checks.push((21-x)/sin,(-21-x)/sin)
  if(cos)checks.push((z+1.2)/cos,(z+315)/cos)
  for(const d of checks.sort((a,b)=>a-b)){
    if(d<=lo||d>=limit)continue
    if(!above(d))return crossing(lo,d,above)
    lo=d
  }
  return above(limit)?Infinity:crossing(lo,limit,above)
}

// 先裁剪掩体在水平方向的进出区间，再区分迎弹面和顶面。
function coverRange(blocks,x,z,sin,cos,height,limit){
  let nearest=Infinity
  for(const b of blocks){
    const dx=b.x-x,dz=battleLine+b.z+z
    if((!sin&&Math.abs(dx)>b.w*.5)||(!cos&&Math.abs(dz)>b.depth*.5))continue
    const tx=sin?dx/sin:0,tz=cos?dz/cos:0
    const rx=sin?b.w*.5/Math.abs(sin):Infinity,rz=cos?b.depth*.5/Math.abs(cos):Infinity
    const lo=Math.max(0,tx-rx,tz-rz),hi=Math.min(limit,nearest,tx+rx,tz+rz)
    if(lo>hi)continue
    if(height(lo)<=b.h)nearest=lo
    else if(height(hi)<=b.h)nearest=crossing(lo,hi,d=>height(d)>b.h)
  }
  return nearest
}

function sceneStop({w,combat},x,z,sin,cos,height,limit){
  const side=sin?(Math.sign(sin)*24-x)/sin:Infinity
  const end=cos?(z+(cos>0?320:-20))/cos:Infinity
  const edge=Math.min(side,end)
  const range=Math.min(limit,edge,w.maxRange)
  const cover=combat?coverRange(combat.blocks,x,z,sin,cos,height,range):Infinity
  const ground=terrain(x,z,sin,cos,height,Math.min(range,cover))
  if(ground<=range)return {range:ground,material:'ground'}
  if(cover<=range)return {range:cover,material:'cover'}
  if(range===limit)return {range,material:'body'}
  const wall=range===edge&&height(edge)<=(side<end?10.85:10.665)
  return {range,material:wall?'wall':'air'}
}

// 只对可能穿过人体的射线采样骨骼，未命中时最后再取一次最近偏角的胸心。
function body(o,at,motion,yaw,dist,dx,y,slope,contact,secondsPerMeter=0){
  const state=bodyState(o,at,motion)
  const pose=o.enemy?enemyPose(o,at):state.speed?samplePose(o.stance,at,state.speed,state.phase):stationary[o.stance]
  const facing=o.enemy?Math.PI+Math.atan2(dx,dist):state.yaw+yaw
  contact.pose=pose
  contact.facing=facing
  contact.velocity=state.vx*Math.cos(yaw)
  // 在目标随动系中求相对射线，避免慢弹沿侧向掠过时只碰到上一刻的身体。
  const forward=1-state.vx*Math.sin(yaw)*secondsPerMeter
  const zone=bodyZone(pose,facing,dx,y,-contact.velocity*secondsPerMeter/forward,slope/forward,contact)
  contact.offset/=forward
  return zone
}

function resultAt(o,contact,dx,y,zone){
  const c=bodyCentre(contact.pose,contact.facing)
  return {index:o.id,wave:o.wave,stance:o.stance,yaw:contact.facing,dx:dx-c.x,dy:y-c.y,zone,velocity:contact.velocity}
}

export function trace(s,yaw,pitch,tracking=false,expected=null){
  const {t,w,p}=s,{x,y:eye,z}=viewpoint(s)
  const sin=Math.sin(yaw),cos=Math.cos(yaw),slope=Math.tan(pitch)
  const rise=tracking||!p.zero?slope:slope+drop(w,p.zero,0)/p.zero
  const height=tracking?d=>eye+d*slope:d=>eye+d*rise-drop(w,d,0)
  const contact={}
  let nearest=Infinity,score=Infinity,hit,miss
  for(const o of s.people){
    const dz=o.d+z,side=o.base-x
    const base=cos*dz+sin*side
    const prone=o.stance==='prone',radius=prone?1.12:.74
    const swing=!o.speed?0:o.steps?2.65:o.enemy?Math.abs(o.exposed-o.wall):p.motion===2?1.1:o.primary?7:prone?1.36:2.2
    const span=Math.abs(sin)*swing
    if(base+span+radius<=0||base-span-radius>=nearest)continue
    const offset=Math.abs(sin*dz-cos*side)-Math.abs(cos)*swing
    if(offset>radius&&(tracking||hit||offset*offset>=score*(base+span)**2))continue
    if(tracking&&Math.abs(eye+base*slope-1)>1.05+Math.abs(slope)*(span+radius))continue

    // 侧向开火时，目标横移也会改变飞行距离。按抵达时刻校正两次。
    let at=tracking?t:t+travel(w,Math.max(0,base))
    let delta=o.speed?location(o,at,p.motion)-x:side
    let dist=cos*dz+sin*delta
    if(!tracking&&o.speed&&Math.abs(dist-base)>.001){
      for(let i=0;i<2;i++){
        at=t+travel(w,Math.max(0,dist))
        delta=location(o,at,p.motion)-x
        dist=cos*dz+sin*delta
      }
    }
    if(dist+radius<=0||dist-radius>=nearest)continue
    let dx=sin*dz-cos*delta
    if((tracking||hit)&&Math.abs(dx)>radius)continue
    if(!tracking)at=t+travel(w,Math.max(0,dist))
    if(!available(o,at))continue
    let y=height(dist)
    if(!tracking&&!hit&&dist>0){
      const error=(dx*dx+(y-chestY[o.stance])**2)/(dist*dist)
      if(error<score){score=error;miss={o,at,dx,y,dist}}
    }
    if(Math.abs(dx)>radius)continue
    const dy=tracking?slope:(height(dist+.025)-height(dist-.025))*20
    const extent=radius*Math.abs(dy)
    if(y<-.06-extent||y>(prone?.56:o.stance==='crouch'?1.28:1.82)+extent)continue
    const dt=!tracking&&o.speed?(travel(w,dist+.025)-travel(w,dist-.025))*20:0
    let zone=body(o,at,p.motion,yaw,dist,dx,y,dy,contact,dt)
    if(!zone)continue
    let range=dist+contact.offset
    if(range<=0||range>=nearest)continue
    if(!tracking&&o.speed){
      at=t+travel(w,range)
      delta=location(o,at,p.motion)-x
      dx=sin*dz-cos*delta
      dist=cos*dz+sin*delta
      y=height(dist)
      zone=body(o,at,p.motion,yaw,dist,dx,y,dy,contact)
      range=dist+contact.offset
      if(!zone||range<=0||range>=nearest||!available(o,at))continue
    }
    nearest=range
    hit=tracking?o:resultAt(o,contact,dx,y,zone)
  }

  if(tracking){
    if(!hit||expected&&hit!==expected)return 0
    const vx=sin*nearest,vz=-cos*nearest
    if(height(nearest)<groundHeight(x+vx,z+vz))return 0
    if(groundBlocks(x,z,vx,vz,k=>eye+slope*nearest*k))return 0
    if(s.combat&&obstructed(s.combat.blocks,-vz-z-battleLine,x,eye,x+vx,height(nearest),z+battleLine))return 0
    return nearest
  }
  const {range,material}=sceneStop(s,x,z,sin,cos,height,nearest)
  let result=hit
  if(!result&&miss){
    const {o,at,dx,y,dist}=miss
    body(o,at,p.motion,yaw,dist,dx,y,slope,contact)
    result=resultAt(o,contact,dx,y,'')
  }
  if(!result)result={dx:0,dy:0,zone:'',blocked:true,index:-1}
  if(material!=='body'){
    result.zone=''
    if(material==='cover'||hit)result.blocked=true
    if(range===w.maxRange&&material==='air')result.beyond=true
  }
  const point={x:x+range*sin,y:height(range),z:z-range*cos}
  if(material==='ground')point.y=groundHeight(point.x,point.z)
  return {at:t+travel(w,range),range,d:Math.hypot(range,point.y-eye),...point,result,
    material,impactPoint:material==='air'?null:point}
}

export function applyHit(s,b) {
  const r={...b.result}
  const o=s.combat?s.people.find(o=>o.id===r.index):s.people[r.index]
  if(!o||o.wave!==r.wave){r.zone='';return r}
  if(!r.zone)return r
  if(!available(o,b.at)){r.zone='';return r}
  if(s.p.mode===2&&r.index!==s.focus){r.zone='';r.wrong=true;return r}
  return r
}
export function countHit(s,r){
  const o=s.people[r.index]
  if(!o)return
  o.health=Math.max(0,o.health-r.amount)
  if(o.health<=0){
    o.downAt=s.t;o.health=100
    s.stats.kills++;r.down=true
  }
  if(s.p.mode===2)nextFocus(s)
}

export function nextFocus(s){
  const eye=viewpoint(s)
  const sin=Math.sin(s.yaw),cos=Math.cos(s.yaw),fov=Math.cos(s.p.fov*Math.PI/360)
  const near=Math.max(35,s.d*1.5)
  const groups=[[],[],[],[]]
  let oldest
  for(const o of s.people){
    if(!available(o,s.t)){
      if(!oldest||o.downAt<oldest.downAt)oldest=o
      continue
    }
    if(o.id===s.focus)continue
    const x=o.base-eye.x,z=o.d+eye.z
    const forward=cos*z+sin*x,d=Math.hypot(x,z)
    groups[forward<=0?3:forward<d*fov?2:d>near?1:0].push(o)
  }
  // 优先视野内的近靶，按随机起点逐个核对实际视线。胸口被挡但头部可见的也可切换。
  let fallback
  for(const group of groups){
    if(!group.length)continue
    const start=Math.floor(s.random()*group.length)
    fallback??=group[start]
    for(let i=0;i<group.length;i++){
      const o=group[(i+start)%group.length],pose=stationary[o.stance]
      const {x,yaw}=bodyState(o,s.t,s.p.motion)
      const c=Math.cos(yaw),a=Math.sin(yaw)
      for(const point of [pose.chest,pose.head]){
        const dx=x-eye.x+c*point.x+a*point.z,dz=o.d+eye.z+a*point.x-c*point.z
        const pitch=Math.atan2(point.y-eye.y,Math.hypot(dx,dz))
        if(trace(s,Math.atan2(dx,dz),pitch,true,o))return s.focus=o.id
      }
    }
  }
  if(fallback)return s.focus=fallback.id
  const current=focusPerson(s)
  if(!current||!available(current,s.t)){
    oldest.downAt=-10
    oldest.health=100
    s.focus=oldest.id
  }
  return s.focus
}
