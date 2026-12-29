import {clamp,drop,laneX,travel} from './ballistics.js'
import {bodyCentre,bodyZone} from './hitbody.js'
import {samplePose,gaitHz} from './pose.js'
import {enemyAt,obstructed,battleLine} from './combat.js'
import {groundBlocks} from './grounds.js'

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
function sample(o,at,motion,yaw,dx,y,slope,detail) {
  const state=bodyState(o,at,motion)
  const pose=state.speed&&!o.enemy?samplePose(o.stance,at,state.speed,state.phase):stationary[o.stance]
  const facing=o.enemy?Math.PI:state.yaw+yaw
  const zone=bodyZone(pose,facing,dx,y,0,slope)
  if(!detail)return zone
  const c=bodyCentre(pose,facing)
  return {index:o.id,stance:o.stance,yaw:facing,dx:dx-c.x,dy:y-c.y,zone,velocity:state.vx*Math.cos(yaw)}
}
// 将每一发投到各人体所在的垂直视平面，按弹着时刻采样，再取第一个命中的身体。
// 这种局部坐标允许沿场地侧向或从远端朝起点回射。
export function trace(s,yaw,pitch,tracking=false){
  const {x,z,t,w,p}=s,eye=s.floor+s.y
  const sin=Math.sin(yaw),cos=Math.cos(yaw),slope=Math.tan(pitch)
  let hit=null,miss,score=Infinity,line=Infinity
  for(const o of s.people){
    const dz=o.d+z
    const base=cos*dz+sin*(o.base-x)
    if(base< -8)continue
    if(tracking&&Math.abs(eye+base*slope-1)>1.5+Math.abs(slope)*8)continue
    const fast=tracking||!o.speed
    let at=tracking?t:t+travel(w,Math.max(0,base))
    let side=location(o,at,p.motion)-x,dist=cos*dz+sin*side
    if(!fast&&Math.abs(sin)>.01){
      for(let i=0;i<2;i++){
        at=t+travel(w,Math.max(.1,dist))
        side=location(o,at,p.motion)-x;dist=cos*dz+sin*side
      }
    }
    if(dist<.18||dist>=line||hit&&dist>=hit.range)continue
    if(!tracking)at=t+travel(w,dist)
    if(!available(o,at))continue
    const dx=sin*dz-cos*side
    const radius=o.stance==='prone'?1.32:.86
    if(tracking&&Math.abs(dx)>radius)continue
    const y=eye+dist*slope-(tracking?0:drop(w,dist,p.zero))
    const error=(dx*dx+(y-chestY[o.stance])**2)/(dist*dist)
    const close=Math.abs(dx)<radius&&y>-.1-Math.abs(slope)*radius&&y<2+Math.abs(slope)*radius
    if(!close&&(tracking||error>=score))continue
    const dy=tracking?slope:slope-(drop(w,dist+.05,p.zero)-drop(w,dist-.05,p.zero))*10
    const result=sample(o,at,p.motion,yaw,dx,y,dy,!tracking)
    const blocked=(tracking?result:result.zone)&&groundBlocks(x,z,sin*dist,-cos*dist,k=>
      eye+dist*k*slope-(tracking?0:drop(w,dist*k,p.zero)))
    if(tracking){if(result&&!blocked)line=dist;continue}
    if(blocked||s.combat&&obstructed(s.combat.blocks,dist*cos-z-battleLine,x,eye,x+sin*dist,y,z+battleLine)){
      result.zone='';result.blocked=true
    }
    const plan={at,range:dist,d:Math.hypot(dist,y-eye),x:x+sin*dist,y,z:z-cos*dist,result}
    if(result.zone)hit=plan
    else if(error<score){miss=plan;score=error}
  }
  if(tracking)return Number.isFinite(line)?line:0
  if(hit)return hit
  if(miss)return miss
  return {at:t+.015,range:1,d:1,x:x+sin,y:eye+slope,z:z-cos,result:{dx:0,dy:0,zone:'',blocked:true,index:-1}}
}

export function applyHit(s,b) {
  const r={...b.result}
  const o=s.combat?s.people.find(o=>o.id===r.index):s.people[r.index]
  if(!r.zone||!o)return r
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
  if(s.p.mode===2){
    const next=s.people.filter(v=>v.id!==s.focus&&available(v,s.t))
    if(next.length){
      const local=next.filter(v=>v.d<=Math.max(35,s.d*1.5)&&
        (v.d+s.z)*Math.cos(s.yaw)+(v.base-s.x)*Math.sin(s.yaw)>0)
      const choices=local.length?local:next
      s.focus=choices[Math.floor(s.random()*choices.length)].id
    }
  }
}
