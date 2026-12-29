import {clamp} from './ballistics.js'

// 世界坐标 Y 是高度，Z 负向进入场地。渲染用的各块坡面与这里共用边界。
export function groundHeight(x,z){
  const bank=4.4*clamp((Math.abs(x)-14)/7,0,1)
  const deck=3.4*clamp(Math.max(z+8.2,-z-308)/7,0,1)
  return Math.max(bank,deck)
}
export function groundBlocks(x,z,dx,dz,atHeight){
  // 从平台背后瞄向低地时，检查经过的平台边缘，防止隔着脚下地表命中。
  function blocked(k){
    return k>0&&k<1&&atHeight(k)<groundHeight(x+k*dx,z+k*dz)
  }
  return !!(dz&&(blocked((-1.2-z)/dz)||blocked((-315-z)/dz))||
    dx&&(blocked((-21-x)/dx)||blocked((21-x)/dx)))
}
export const battleLine=10
function clear(s,x,z,margin,eye=0){
  return !s.combat||!s.combat.blocks.some(o=>eye<o.h+.1&&
    Math.abs(x-o.x)<o.w/2+margin&&Math.abs(z+battleLine+o.z)<o.depth/2+margin)
}
// 探身只移动上身。相机、射线和对手共用同一视点，不能把头伸进掩体。
export function viewpoint(s){
  const z=s.z??-battleLine,y=(s.floor??0)+s.y
  if(!s.lean)return {x:s.x,y,z,lean:0}
  const dx=.31*Math.cos(s.yaw),dz=.31*Math.sin(s.yaw)
  let lean=s.lean
  const free=k=>clear(s,s.x+dx*k,z+dz*k,.15,y-.07*k*k)
  if(!free(lean)){
    let lo=0,hi=lean
    for(let i=0;i<7;i++){
      const mid=(lo+hi)*.5
      if(free(mid))lo=mid
      else hi=mid
    }
    lean=lo
  }
  return {x:s.x+dx*lean,y:y-.07*lean*lean,z:z+dz*lean,lean}
}
export function walk(s,dt){
  const length=Math.hypot(s.strafe,s.forward)
  if(!length){s.speed=0;return}
  const speed=s.prone?1.05:s.crouch?2.05:s.sprint&&!s.ads?7.3:4.25
  const step=dt*speed*(1-s.aim*.49)/Math.max(length,1)
  const cos=Math.cos(s.yaw),sin=Math.sin(s.yaw)
  const x=clamp(s.x+step*(cos*s.strafe+sin*s.forward),-23.44,23.44)
  const z=clamp(s.z+step*(sin*s.strafe-cos*s.forward),-319.4,19.4)
  // 轴向滑移，斜着撞到掩体仍能沿边缘行走。
  const prevX=s.x,prevZ=s.z
  if(clear(s,x,s.z,.26))s.x=x
  if(clear(s,s.x,z,.26))s.z=z
  // 静止训练员周围留出与姿势相符的空间，阻止相机走进人物内部。
  if(s.p.mode===0||s.p.mode===2)for(const o of s.people){
    const dz=s.z+o.d
    if(Math.abs(dz)>.7||s.t-o.downAt<2.25)continue
    const dx=s.x-o.base,rx=o.stance==='prone'?1.28:.56
    const length=Math.hypot(dx/rx,dz/.56)
    if(length>0&&length<1){
      s.x=o.base+dx/length
      s.z=dz/length-o.d
    }
  }
  s.floor=groundHeight(s.x,s.z)
  s.speed=Math.hypot(s.x-prevX,s.z-prevZ)/dt
  s.gait+=dt*s.speed
}
