import {Vector3 as V,Quaternion,Euler} from 'three'

const axis=new V(),angles=new Euler()
function turn(x,y=0,z=0){
  return new Quaternion().setFromEuler(angles.set(x,y,z,'YXZ'))
}
// 用骨段的长度与弯曲方向解肘膝，位置由同一份姿势驱动画面和判定。
function joint(a,b,x,y,z,length){
  const reach=axis.subVectors(b,a).length()*.5
  axis.normalize()
  const pole=new V(x,y,z)
  return pole.addScaledVector(axis,-axis.dot(pole)).normalize()
    .multiplyScalar(Math.sqrt(Math.max(0,length*length-reach*reach)))
    .addScaledVector(a,.5).addScaledVector(b,.5)
}

// 伏地时肘膝必须着地，在指定高度平面上求两段骨骼球面的外侧交点。
function planted(a,b,y,dir,length){
  const dx=b.x-a.x,dz=b.z-a.z,h=Math.hypot(dx,dz)
  const ra=length**2-(a.y-y)**2,rb=length**2-(b.y-y)**2
  const along=(ra-rb+h*h)/(2*h)
  const across=dir*Math.sqrt(Math.max(0,ra-along**2))
  return new V(a.x+(dx*along-dz*across)/h,y,a.z+(dz*along+dx*across)/h)
}

export function gaitHz(stance,speed){
  return Math.min(2.35,stance==='prone'?.38+speed*.72:.8+speed*.22)
}

// 坐标单位为米，朝向 -Z。速度控制摆幅和步频，相位使用弧度。
export function samplePose(stance,t,speed=0,phase=0){
  const prone=stance==='prone',low=stance==='crouch'
  const pace=Math.min(1,speed/(prone?.9:low?1.6:2.8))
  const cycle=t*Math.PI*2*gaitHz(stance,speed)+phase
  const stride=Math.sin(cycle)*pace,bob=Math.cos(cycle*2)*pace
  const crouch=low?1:0
  const origin=prone?new V(.019*stride,.373+.009*bob,-.705+.03*bob)
    :new V(.026*stride,1.63-.54*crouch-(.074*pace-.035*bob)*(low?.54:1),-.042*pace)
  const trunk=turn(prone?-1.254+.025*bob:-.235*crouch-.113*pace,.105*stride,prone?.078*stride:.043*stride)
  const local=(x,y,z)=>new V(x,y,z).applyQuaternion(trunk).add(origin)
  const head=origin.clone().add(new V(0,prone?-.02:0,prone?-.123:-.056-.062*crouch))
  const chest=local(0,prone?-.358:-.27,prone?-.034:0)
  const hip=local(0,-.679,.076)
  const weapon=prone?new V(.134+.021*stride,.272,-.696+.042*stride)
    :local(.149,-.264,-.146)
  const gun=turn(prone?.008:-.49+.10*pace,prone?.29:.06-.14*pace,prone?-.18:-.18-.06*stride)
  const capsules=[]
  const add=(a,b,r,zone)=>capsules.push({a,b,r,zone})
  const band=(y,z,half,r,zone)=>add(local(-half,y,z),local(half,y,z),r,zone)
  add(head,head.clone().add(new V(0,.04,0)),.126,'head')
  add(local(0,-.15,-.035),head.clone().add(new V(0,-.099,.02)),.068,'neck')
  band(-.205,-.043,.104,.076,'upper')
  band(-.302,-.019,.073,.119,'body')
  band(-.475,.017,.064,.128,'abdomen')
  band(-.644,.067,.077,.12,'pelvis')
  const limbs=[]
  for(const dir of [-1,1]){
    const step=dir*stride,lift=Math.max(0,Math.cos(cycle)*dir)*pace
    const shoulder=local(dir*.198,-.219,0),thigh=local(dir*.109,-.695,.079)
    const palm=new V(dir*.021,-.076,dir>0?-.165:prone?-.306:-.336).applyQuaternion(gun).add(weapon)
    let elbow,knee,foot,boot
    if(prone){
      // 伏地靠前臂支撑，收膝侧展与对侧探臂错半个周期。
      const flex=(pace+step)*.5
      foot=new V(thigh.x+dir*(.121+.166*flex),.117+.068*lift,thigh.z+.811-.196*flex)
      knee=planted(thigh,foot,.102+.033*lift,-dir,.44)
      boot=new Quaternion().setFromEuler(angles.set(-Math.PI/2,0,dir*1.42,'ZXY'))
      if(dir<0)palm.lerp(new V(shoulder.x-.034,.066+.048*lift,shoulder.z-.393-.077*stride),pace)
      elbow=planted(shoulder,palm,.074+.065*lift,dir,.308)
    }else{
      const swing=Math.min(low?.23:.425,speed*.16)
      foot=new V(dir*(.174+.032*crouch),.106+lift*(low?.089:.284),hip.z+.059*dir-swing*dir*Math.sin(cycle))
      boot=turn(-.45*lift,-dir*.14)
      knee=joint(thigh,foot,.2*dir,-.1,-1,.44)
      elbow=joint(shoulder,palm,dir*.87,-1,.21,.297)
    }
    limbs.push({shoulder,elbow,palm,hip:thigh,knee,foot,boot})
    add(shoulder,elbow,.076,'arm')
    add(elbow,palm,.061,'arm')
    add(thigh,knee,.094,'leg')
    add(knee,foot,.074,'leg')
    add(foot,new V(0,-.026,-.119).applyQuaternion(boot).add(foot),.068,'leg')
  }
  return {origin,trunk,head,chest,hip,weapon,gun,limbs,capsules}
}
