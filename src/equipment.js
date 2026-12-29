import {weapons,rpm,capacity,loadTime,modifiers,scopes} from './ballistics.js'
import {categories,parts,opticName,presetFor,presetNames,matches,kitFor,modeNames} from './arsenal.js'

const labels={scope:'瞄具',muzzle:'枪口',grip:'下挂握把',mag:'弹匣',stock:'枪托'}
const number=value=>Number(value.toFixed(2))
const slotName=i=>'ABC'[i]
const percent=ratio=>number(100*(1-ratio))+'%'
export const family=w=>w.type||'AR'
const choice=(key,i,n,chosen,disabled=false)=>'<button data-'+key+'="'+i+'" aria-pressed="'+chosen+'" class="'+(chosen?'on':'')+'" '+(disabled?'disabled':'')+'>'+n+'</button>'

function attachment(w,k,key) {
  const values=w.slots[key]
  if(values.length<2&&key!=='scope')return ''
  return '<label>'+labels[key]+'<select data-kit="'+key+'" '+(values.length===1?'disabled':'')+'>'+
    values.map(i=>'<option value="'+i+'" '+(k[key]===i?'selected':'')+'>'+(key==='scope'?opticName(w,i):parts[key][i])+'</option>').join('')+'</select></label>'
}
function savedKit(g,slot,i) {
  const name=slotName(i)
  const head='<b>'+name+'</b>'
  if(!slot)return '<div><button data-store="'+i+'">'+head+' 保存当前</button></div>'
  const w=weapons[slot.gun]
  const active=g.w===w&&matches(slot.kit,g.kit)
  const locked=g.p.mode>=2&&w.utility
  const apply=choice('use',i,head+'<span>'+w.name+'<small>'+(locked?'仅限练习':opticName(w,slot.kit.scope)+' · '+capacity(w,slot.kit.mag)+' 发')+'</small></span>',active,locked)
  return '<div>'+apply+'<button title="覆盖方案 '+name+'" aria-label="覆盖方案 '+name+'" data-store="'+i+'">存入</button></div>'
}
const aliases={'beryl-m762':'猛男枪','kar98k':'98k','groza':'狗杂','mk14':'妹控','slr':'大炮','vss':'滋水枪',
  vector:'维克托 短剑','dp-28':'大盘鸡',m249:'大菠萝',deagle:'沙鹰 沙漠之鹰','mosin-nagant':'莫辛纳甘',
  'tommy-gun':'汤姆逊','pp-19-bizon':'野牛',dragunov:'德拉贡诺夫',crossbow:'十字弩','repeating-crossbow':'连发弩'}
const normalize=s=>s.toLowerCase().replace(/[\s._-]/g,'')
const searchable=weapons.map(w=>[w.name,w.slug,aliases[w.slug]||'',categories[family(w)],w.ammo].map(normalize))
// 仅用预定义武器名生成按钮，键入的内容只参与匹配。
export function gunChoices(g,category,query=''){
  const term=normalize(query)
  const list=weapons.map((w,i)=>{
    if(w.utility&&g.p.mode>=2)return ''
    return (term?searchable[i].some(s=>s.includes(term)):family(w)===category)?choice('gun',i,w.name,w===g.w):''
  }).join('')
  return list||'<small>没有匹配的武器</small>'
}
export function equipment(g,category=family(g.w)){
  const {p,w,kit:k}=g
  const [v,h]=modifiers(w,k)
  const preset=presetFor(w,k)
  const slots=p.saved.map((s,i)=>savedKit(g,s,i)).join('')
  const tabs=Object.entries(categories).filter(([c])=>c!=='TOOL'||p.mode<2)
  return '<div class="armory">'+
    '<div class="group families">'+tabs.map(([c,n])=>choice('family',c,n,c===category)).join('')+'</div>'+
    '<div class="group guns">'+gunChoices(g,category)+'</div>'+
    '<div class="current"><strong>'+w.name+'</strong><small>'+w.fireModes.map(x=>modeNames[x]).join(' / ')+'</small><button data-open="data">查看参数</button></div>'+
    '<div class="line">'+[['基础伤害',w.pellets>1?w.damage+'×'+w.pellets:w.damage],['发 / 分钟',w.simulatedSpeed?'—':rpm(w)],['初速 m/s',w.simulatedSpeed?'—':w.speed],['弹匣容量',g.capacity]].map(([name,value])=>'<div><strong>'+value+'</strong>'+name+'</div>').join('')+'</div>'+
    (w.utility?'<p class="hint">'+w.note+' 仅限固定靶和移动靶。</p>':
      '<h3>快速配装</h3><div class="group presets">'+presetNames.map((n,i)=>presetFor(w,kitFor(w,i))===i?choice('preset',i,n,i===preset):'').join('')+'</div>'+
      '<div class="grid">'+Object.keys(labels).map(key=>attachment(w,k,key)).join('')+'</div>'+
      '<div class="effect"><span>垂直减幅 <b>'+percent(v)+'</b></span><span>水平减幅 <b>'+percent(h)+'</b></span><span>空仓换弹 <b>'+number(loadTime(w,k.mag,true))+' 秒</b></span><button data-open="tune">校准后坐力</button></div>')+
    '<h3>我的配装 <small>Shift + 1 / 2 / 3 切换</small></h3><div class="saved">'+slots+'</div></div>'
}
export function tuneRows(g,row){
  const {w,p}=g
  const tune=p.tuning[w.slug]||{}
  return '<div class="current"><strong>'+w.name+'</strong><small>姿势预览</small>'+
    '<select id="previewPose" aria-label="预览射击姿势"><option value="">站立</option><option value="crouch" '+(g.crouch?'selected':'')+'>蹲下</option><option value="prone" '+(g.prone?'selected':'')+'>卧倒</option></select></div>'+
    '<canvas id="pattern" width="940" height="350"></canvas>'+
    '<p class="hint">灰线为默认站姿，黄线为当前配装与校准。相同随机样本下，记录每发后 50 毫秒内的准星偏移，最多比较 20 发。1.00 为默认倍率。</p>'+
    row('first','首发上跳',tune.first??1,0,2,.01)+row('verticalKick','连续上跳',tune.vertical??1,0,2,.01)+row('horizontal','水平偏移',tune.horizontal??1,0,2,.01)+
    '<button class="minor" id="resetTune">还原本枪</button>'
}
