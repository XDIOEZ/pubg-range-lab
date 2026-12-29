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
export const distances=[10,15,25,50,75,100,150,200,300]
export const scopes=['红点','2 倍镜','3 倍镜','4 倍镜','6 倍镜','8 倍镜']
export const fovs=[70,40,80/3,19,80/6,10]
export const grips=[['无握把',1,1],['垂直握把',.85,1],['半截握把',.92,.84],['倾斜握把',.88,.94],['拇指握把',.90,1]]
export const muzzles=[['无枪口',1,1],['补偿器',.85,.9],['消焰器',.9,.9],['制退器',.9,.92]]
export const mags=['普通','扩容','快速扩容','快速']
export const modes=['固定靶','移动靶','切换靶']
export const rpm=w=>Math.round(60000/w.interval)
export const capacity=(w,mag)=>w.mag+(w.type==='SR'?0:[0,12,10,0][mag])
export const loadTime=(w,mag,empty)=>w.reload[Number(empty)]/(w.type==='SR'?1:[1,1,1.15,1.6][mag])
export const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v))
export const lerp=(a,b,t)=>a+(b-a)*t
export const degree=Math.PI/180
export const gain=(sens,fov)=>.005*10**(sens/50)*fov/90
export const cm360=(sens,fov,dpi)=>914.4/(dpi*gain(sens,fov))

export function modifiers(w,kit) {
  let [,v,h]=muzzles[kit.muzzle]
  if(kit.muzzle===1 && w.type){ v=.8; h=w.type==='SR'?.8:.9 }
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
  return 4.9*(travel(w,d)**2-(zero?travel(w,zero)**2*d/zero:0))
}
export const zoneName={head:'头部',neck:'颈部',upper:'上胸',body:'中胸',abdomen:'腹部',pelvis:'腰部'}
export function damage(w,d,zone,armor) {
  const [from,to,min]=w.type==='SR'?[100,500,.95]:w.type==='DMR'?[90,400,.79]:
    w.ammo==='5.56'?[60,450,.75]:[50,300,.75]
  const factor=lerp(1,min,clamp((d-from)/(to-from),0,1))
  const neck=zone==='neck',head=zone==='head'||neck
  const typeFactor=head?(w.type==='SR'?2.5:2.35):w.type==='SR'?1.3:w.type==='DMR'?1.05:1
  const bone=neck?.75:zone==='upper'?1.1:zone==='abdomen'?.95:1
  return w.damage*factor*typeFactor*bone*[1,.7,.6,.45][armor]
}
// 靶面的轮廓和命中区域共用同一组米制坐标。原点是胸靶中心。
export const plate=[[-.205,-.55],[.205,-.55],[.255,.135],[.18,.22],[.102,.24],[.102,.456],[.063,.495],[-.063,.495],[-.102,.456],[-.102,.24],[-.18,.22],[-.255,.135]]
export function zoneAt(x,y){
  const a=Math.abs(x)
  if(y<-.55||y>.495)return ''
  if(y>=.24)return a>.102-Math.max(0,y-.456)?'':y>=.278?'head':'neck'
  const half=y>.22?lerp(.18,.102,(y-.22)/.02):y>.135?lerp(.255,.18,(y-.135)/.085):lerp(.205,.255,(y+.55)/.685)
  if(a>half)return ''
  return y>.10?'upper':y>-.11?'body':y>-.33?'abdomen':'pelvis'
}
export const centreY=1.36
export const laneStep=d=>clamp(d*.29,2.65,3.45)
export function laneX(i,mode,d,t,speed) {
  if(mode===1) {
    const edge=Math.min(7,d*.48)
    return edge*2/Math.PI*Math.asin(Math.sin(t*speed*Math.PI/(edge*2)))
  }
  return i*laneStep(d)
}
export function shot(w,d,x,y,yaw,pitch,zero,now) {
  const distance=d/Math.max(.1,Math.cos(yaw))
  return { x:x+Math.tan(yaw)*d, y:y+Math.tan(pitch)*distance-drop(w,distance,zero)-centreY,
    d:distance, at:now+travel(w,distance) }
}
export function impact(b,lanes,mode,d,speed) {
  let dx=Infinity, index=0
  for(const i of lanes){
    const delta=b.x-laneX(i,mode,d,b.at,speed)
    if(Math.abs(delta)<Math.abs(dx)){dx=delta;index=i}
  }
  return {dx,dy:b.y,index,zone:zoneAt(dx,b.y)}
}
// 原始字段无法还原引擎逐发角度。rise、扩散和回正混合为靶场估计，可用回坐倍率校准。
export function recoil(w,kit,crouch,burst,drift,scale,random=Math.random) {
  const [v,h]=modifiers(w,kit)
  const [,hs,min,bias,pose]=w.kick
  const k=scale*(crouch?pose:1)*degree
  if(burst%(w.type?1:2)===0)drift=(random()*2-1+bias)
  const dy=w.rise*k*v*(.9+.2*random())*(burst===0?1.55:Math.min(1.17,.94+burst*.014))
  const dx=k*h*(hs/12)*(drift*.38+(random()-.5)*.46)*(min+random()*(1-min))*(w.ammo==='7.62'?1.27:1)
  return {dx,dy,drift}
}
