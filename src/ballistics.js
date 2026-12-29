import {extraWeapons,weaponMeta} from './catalog.js'
import {utilityWeapons} from './utility.js'

// 端游大逃杀模式，基础数据见 PUBG Planet（27400265），时间表见 pubg.gs，掉伤、换弹和配件见 Almanac。
export const weapons = [
  { name:'M416', slug:'m416', ammo:'5.56', damage:40, interval:85.7, speed:880, mag:30, reload:[2.7,3.3],
    flight:[59,121,258,414], kick:[12,12,.4,-.1,.84,7,2.4], rise:.74, stock:true },
  { name:'Beryl M762', slug:'beryl-m762', ammo:'7.62', damage:44, interval:85.7, speed:715, mag:30, reload:[2.25,2.9],
    flight:[70,146,315,514], kick:[16.5,11,.5,-.1,.88,8.2,2], rise:.96 },
  { name:'AUG', slug:'aug', planet:'aug-a3', ammo:'5.56', damage:40, interval:83.3, speed:890, mag:30, reload:[3,3.6666],
    flight:[58,119,253,405], kick:[10,10.8,.4,-.05,.86,6,3], rise:.82 },
  { name:'AKM', slug:'akm', ammo:'7.62', damage:48, interval:100, speed:715, mag:30, reload:[2.25,2.9],
    flight:[72,151,327,534], kick:[15,9.5,.42,-.2,.84,8.2,2], rise:.93, noGrip:true },
  { name:'ACE32', slug:'ace32', planet:'ace32', ammo:'7.62', damage:43, interval:88.2, speed:720, mag:30, reload:[2.7,3.3],
    flight:[72,149,322,526], kick:[15,9.5,.4,-.1,.84,8.2,2], rise:.86, stock:true },
  { name:'Mini14', slug:'mini14', planet:'mini-14', ammo:'5.56', damage:42, interval:181.8, speed:990, mag:20, reload:[2.7,3.6],
    flight:[52,107,227,364], kick:[11.2,11,.3,.15,.75,9,1.5], rise:1.05, type:'DMR', noGrip:true },
  { name:'Kar98k', slug:'kar98k', ammo:'7.62', damage:79, interval:1550, speed:760, mag:5, reload:[4,4],
    flight:[65,133,274,425], kick:[15,7,.4,.1,1,5.5,15], rise:2.5, type:'SR', noGrip:true }
]
for(const w of weapons)Object.assign(w,weaponMeta[w.slug])
weapons.push(...extraWeapons,...utilityWeapons)
export const distances=[10,15,25,50,75,100,150,200,300]
export const scopes=['红点','2 倍镜','3 倍镜','4 倍镜','6 倍镜','8 倍镜']
export const fovs=[70,40,80/3,19,80/6,10]
export const grips=[['无握把',1,1],['垂直握把',.85,1],['半截握把',.92,.84],['倾斜握把',.88,.94],['拇指握把',.90,1]]
export const muzzles=[['无枪口',1,1],['补偿器',.85,.9],['消焰器',.9,.9],['制退器',.9,.92]]
export const mags=['普通','扩容','快速扩容','快速']
export const modes=['固定靶','移动靶','切换靶','实战训练']
export const motionNames=['匀速折返','急停变向','短距摆身']
export const rpm=w=>Math.round(60000/w.interval)
export const capacity=(w,mag)=>w.magCaps?.[mag]??w.mag
export const loadTime=(w,mag,empty)=>w.reload[Number(empty)]/(w.magSpeeds?.[mag]||1)
export const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v))
export const lerp=(a,b,t)=>a+(b-a)*t
export const degree=Math.PI/180
export const gain=(sens,fov)=>.005*10**(sens/50)*fov/90
export const cm360=(sens,fov,dpi)=>914.4/(dpi*gain(sens,fov))

export function modifiers(w,kit) {
  let [,v,h]=muzzles[kit.muzzle]
  if(kit.muzzle===1&&w.comp)[v,h]=w.comp
  if(!w.noGrip){v*=grips[kit.grip][1]; h*=grips[kit.grip][2]}
  if(w.stock&&kit.stock){v*=.9;h*=.9}
  return [v,h]
}
// 毫秒表的首段用初速约束；其余区间按两个相邻距离插值。
export function travel(w,d) {
  const [a,b,c,e]=w.flight
  if(d<=50) return d/lerp(w.speed,50000/a,d/50)
  if(d<=100) return lerp(a,b,(d-50)/50)/1000
  return (d<=200?lerp(b,c,(d-100)/100):lerp(c,e,(d-200)/100))/1000
}
export function drop(w,d,zero=100) {
  if(w.simulatedSpeed)return 0
  return 4.9*(w.dropScale??1)*(travel(w,d)**2-(zero?travel(w,zero)**2*d/zero:0))
}
export const zoneName={head:'头部',neck:'颈部',upper:'上胸',body:'中胸',abdomen:'腹部',pelvis:'腰部',leg:'腿部',arm:'手臂'}
export function sample(points,x) {
  if(!points?.length)return 1
  if(x<=points[0][0])return points[0][1]
  for(let i=1;i<points.length;i++){
    const [t,b]=points[i]
    if(x<=t){
      const [from,a]=points[i-1]
      return lerp(a,b,(x-from)/(t-from))
    }
  }
  return points.at(-1)[1]
}
export function damage(w,d,zone,armor) {
  if(d>(w.maxRange||Infinity)||w.utility)return 0
  const neck=zone==='neck',head=zone==='head'||neck
  const limb=zone==='leg'||zone==='arm'
  const typeFactor=head?w.body.head:zone==='pelvis'?w.body.pelvis:limb?w.body[zone]:w.body.torso
  const bone=neck?.75:zone==='upper'?1.1:zone==='abdomen'?.95:limb?.55:1
  return w.damage*sample(w.falloff,d)*typeFactor*bone*(limb?1:[1,.7,.6,.45][armor])
}
export const centreY=1.36
// 固定种子生成急停路线。用绝对时间采样，显示、跟枪和在途子弹可独立查询同一位置。
function makeRoute(){
  let seed=49300,from=0,start=0
  const random=()=> (seed=seed*16807%2147483647)/2147483647
  const legs=[]
  for(let i=0;i<96;i++){
    let to=random()*2-1
    if(Math.abs(to-from)<.25)to=from>0?-.25:.25
    if(i===95)to=0
    const move=Math.abs(to-from)/(.62+.38*random())/.9
    const end=start+move+.04+.12*random()
    legs.push({start,end,move,from,to})
    start=end;from=to
  }
  return {legs,period:start}
}
const route=makeRoute()
export function laneX(i,mode,d,t,speed,motion=0) {
  if(mode!==1)return i
  const edge=Math.min(7,d*.48)
  const distance=t*speed
  if(motion===2)return 1.1*Math.sin(distance/1.1)
  if(motion===1){
    const phase=distance/edge%route.period
    const leg=route.legs.find(l=>phase<l.end)
    if(phase>=leg.start+leg.move)return edge*leg.to
    // 前后各用 10% 时间加减速，中段保持匀速，停稳后再换向。
    const u=(phase-leg.start)/leg.move
    const path=u<.1?5*u*u:u>.9?.9-5*(1-u)**2:u-.05
    return edge*lerp(leg.from,leg.to,path/.9)
  }
  return edge*2/Math.PI*Math.asin(Math.sin(distance*Math.PI/(edge*2)))
}
// 原始速度不是角度。分枪曲线决定相对走势，首发、连发和左右偏移分别允许实测校准。
export function recoil(w,kit,crouch,burst,drift,scale,random=Math.random,tune={}) {
  const [v,h]=modifiers(w,kit)
  const [,hs,min,bias,pose]=w.kick
  const spec=w.recoil||{},jitter=spec.variation??.1
  const k=scale*(crouch==='prone'?(spec.prone??pose*.8):crouch?pose:spec.stand??1)*degree
  if(burst%Math.max(1,spec.switch??2)===0)drift=random()*2-1+bias
  const climb=1+Math.min(.2,(spec.climb??.7)*burst*.018)
  const vertical=burst?climb*(tune.vertical??1):1.55*(tune.first??1)
  const dy=w.rise*k*v*(1+(2*random()-1)*jitter)*vertical
  const curve=w.horizontal?.length?sample(w.horizontal,burst):.18*(hs/12)
  const dx=k*h*curve*(drift*1.08+(random()-.5)*1.28)*(min+random()*(1-min))*(tune.horizontal??1)
  return {dx,dy,drift}
}
