import {distances,modes,weapons} from './ballistics.js'
import {parts,opticName} from './arsenal.js'
import {timers} from './session.js'

export const exercises=[
  {id:'control',name:'短点与连射',goal:'看连续射击的前后偏移',mode:0,d:15,posture:1,layout:2,endless:1},
  {id:'track',name:'急停跟枪',goal:'尽量让准星跟住移动人形',mode:1,d:25,posture:1,layout:2,endless:1,motion:1,speed:4},
  {id:'switch',name:'快速切靶',goal:'只命中黄色标记的人形',mode:2,d:15,posture:0,layout:1},
  {id:'duel',name:'掩体对抗',goal:'应对两波进阶对手',mode:3,d:15,difficulty:1}
]
// 专项覆盖靶位期间保留原来的自由练习设置，切回模式或下次打开时恢复。
const fieldKeys=['mode','range','layout','posture','speed','motion','armor','endless','difficulty','zero',...timers]
export const keepField=p=>Object.fromEntries(fieldKeys.map(key=>[key,p[key]]))
export const timeName=ms=>ms>=1000?(ms/1000).toFixed(2)+' 秒':ms+' ms'
export const switchMs=a=>a.switches>1?Math.round(1000*a.switchTime/(a.switches-1)):null
const fields=Object.keys(parts)
export const modeTitle=r=>modes[r.mode]+' · '+(r.mode===3?(r.difficulty?'进阶':'标准'):r.limit?r.limit+' 秒':'自由')
export const gunTitle=r=>weapons[r.gun].name+' · '+opticName(weapons[r.gun],r.kit[0])
export const kitTitle=r=>fields.slice(1).map((k,i)=>parts[k][r.kit[i+1]]).filter((x,i)=>r.kit[i+1]).join(' · ')||'基础配件'
export function chooseExercise(p,i){
  const {mode,d,layout,posture,endless=0,difficulty,motion,speed}=exercises[i]
  if(weapons[p.gun].utility)p.gun=0
  Object.assign(p,{range:distances.indexOf(d),mode,armor:2,zero:100})
  if(mode===3)p.difficulty=difficulty
  else{
    Object.assign(p,{layout,posture,[timers[mode]]:30})
    if(mode<2)p.endless=endless
    if(mode===1)Object.assign(p,{motion,speed})
  }
}

// 同条件比较允许换枪和配件，靶位、护甲、计时和路线必须一致。
export function conditions(g){
  const {p,limit,d}=g
  return {mode:p.mode,limit,d,armor:p.armor,zero:p.zero,
    ...(p.mode===3?{difficulty:p.difficulty}:{layout:p.layout,posture:p.posture,endless:g.endless}),
    ...(p.mode===1?{speed:p.speed,motion:p.motion}:{})}
}
export function toRecord(g,now=Date.now()){
  const {p,stats:a,combat}=g
  const accuracy=a.shots?Math.round(100*a.hits/a.shots):null
  return {...conditions(g),at:now,gun:p.gun,kit:fields.map(k=>g.kit[k]),
    shots:a.shots,hits:a.hits,heads:a.heads,accuracy,seconds:Math.round(a.elapsed*10)/10,
    kills:combat?combat.kills:a.kills,
    ...(combat?{hp:combat.health,incoming:combat.incoming,evaded:combat.evaded}:{}),
    ...(p.mode===1?{track:a.elapsed?Math.round(100*a.tracked/a.elapsed):0}:{}),
    ...(p.mode===2?{ms:switchMs(a),wrong:a.wrong}:{})}
}
export function applyRecord(p,r){
  const {mode,d,limit,layout,posture,armor,endless,zero,speed,motion,difficulty,gun,kit}=r
  Object.assign(p,{mode,range:distances.indexOf(d),armor,zero,gun})
  if(mode===3)p.difficulty=difficulty
  else {
    Object.assign(p,{layout,posture,[timers[mode]]:limit})
    if(mode<2)p.endless=Number(endless)
    if(mode===1)Object.assign(p,{speed,motion})
  }
  p.kits[gun]=Object.fromEntries(fields.map((k,i)=>[k,kit[i]]))
}
export function remember(g,book,now){
  const r=toRecord(g,now),test=Object.entries(conditions(g))
  const same=r.limit||g.combat?book.filter(prev=>test.every(([k,v])=>prev[k]===v)):[]
  const record={r,previous:same[0],same:same.slice(0,7)}
  book.unshift(r)
  if(book.length>50)book.pop()
  return record
}
export function readBook(text){
  const items=JSON.parse(text||'[]')
  return Array.isArray(items)?items.filter(r=>r&&weapons[r.gun]&&Object.hasOwn(modes,r.mode)&&
    distances.includes(r.d)&&fields.every((key,i)=>weapons[r.gun].slots[key].includes(r.kit?.[i]))&&
    Object.entries(r).every(([k,v])=>k==='kit'||typeof v==='boolean'||v==null||Number.isFinite(v))).slice(0,50):[]
}

export function metric(r){
  return [r.hits,r.track,r.hits,r.kills][r.mode]
}
export function resultText(r){
  return [r.hits+' 发命中',r.track+'% 覆盖',r.hits+' 次命中',r.kills+' / 5 击倒'][r.mode]
}
export function comparison({r,previous}){
  if(!previous)return ''
  const diff=(x,unit)=>x===0?'持平':(x>0?'+':'−')+Math.abs(x)+unit
  const change=diff(metric(r)-metric(previous),[' 发',' 个百分点',' 次',' 人'][r.mode])
  let extra=''
  if(r.mode===2&&r.ms!=null&&previous.ms!=null)extra=' · 平均切靶 '+diff(r.ms-previous.ms,' ms')
  else if(r.mode===3&&r.kills===5&&previous.kills===5)extra=' · 用时 '+diff(+((r.seconds-previous.seconds).toFixed(1)),' 秒')
  else if(r.mode!==1&&r.accuracy!=null&&previous.accuracy!=null)extra=' · 命中率 '+diff(r.accuracy-previous.accuracy,' 个百分点')
  else if(r.mode===1)extra=' · 命中数 '+diff(r.hits-previous.hits,' 发')
  return '对比上一轮（'+gunTitle(previous)+'） · '+['命中数','跟枪覆盖率','有效命中','击倒'][r.mode]+' '+change+extra
}
