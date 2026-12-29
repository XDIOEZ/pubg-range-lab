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
  const locked=g.combat&&w.utility
  const apply=choice('use',i,head+'<span>'+w.name+'<small>'+(locked?'仅限练习':opticName(w,slot.kit.scope)+' · '+capacity(w,slot.kit.mag)+' 发')+'</small></span>',active,locked)
  return '<div>'+apply+'<button title="覆盖方案 '+name+'" aria-label="覆盖方案 '+name+'" data-store="'+i+'">存入</button></div>'
}
export function equipment(g,category=family(g.w)){
  const {p,w,kit:k}=g
  const [v,h]=modifiers(w,k)
  const preset=presetFor(w,k)
  const slots=p.saved.map((s,i)=>savedKit(g,s,i)).join('')
  const tabs=Object.entries(categories).filter(([c])=>c!=='TOOL'||!g.combat)
  return '<div class="armory">'+
    '<div class="group families">'+tabs.map(([c,n])=>choice('family',c,n,c===category)).join('')+'</div>'+
    '<div class="group guns">'+weapons.map((a,i)=>family(a)===category?choice('gun',i,a.name,w===a):'').join('')+'</div>'+
    '<div class="current"><strong>'+w.name+'</strong><small>'+w.fireModes.map(x=>modeNames[x]).join(' / ')+'</small><button data-open="data">查看参数</button></div>'+
    '<div class="line">'+[['基础伤害',w.pellets>1?w.damage+'×'+w.pellets:w.damage],['发 / 分钟',w.simulatedSpeed?'—':rpm(w)],['初速 m/s',w.simulatedSpeed?'—':w.speed],['弹匣容量',g.capacity]].map(([name,value])=>'<div><strong>'+value+'</strong>'+name+'</div>').join('')+'</div>'+
    (w.utility?'<p class="hint">'+w.note+' 仅限人形靶练习。</p>':
      '<h3>快速配装</h3><div class="group presets">'+presetNames.map((n,i)=>presetFor(w,kitFor(w,i))===i?choice('preset',i,n,i===preset):'').join('')+'</div>'+
      '<div class="grid">'+Object.keys(labels).map(key=>attachment(w,k,key)).join('')+'</div>'+
      '<div class="effect"><span>垂直减幅 <b>'+percent(v)+'</b></span><span>水平减幅 <b>'+percent(h)+'</b></span><span>空仓换弹 <b>'+number(loadTime(w,k.mag,true))+' 秒</b></span><button data-open="tune">校准后坐力</button></div>')+
    '<h3>我的配装 <small>Shift + 1 / 2 / 3 切换</small></h3><div class="saved">'+slots+'</div></div>'
}
export function tuneRows(g,row){
  const {w,p}=g
  const tune=p.tuning[w.slug]||{}
  return '<div class="current"><strong>'+w.name+'</strong><small>独立保存</small></div>'+
    '<p class="hint">对照端游训练场的同一套装备调节。1.00 为默认模拟值，调高会加大该项跳动。</p>'+
    '<canvas id="pattern" width="940" height="350"></canvas>'+
    '<p class="hint">固定随机样本 · 无鼠标输入 · '+Math.min(g.capacity,20)+' 发模拟落点。图中十字为起点，越亮表示越晚射出。</p>'+
    row('first','首发上跳',tune.first??1,0,2,.01)+row('verticalKick','连续上跳',tune.vertical??1,0,2,.01)+row('horizontal','水平偏移',tune.horizontal??1,0,2,.01)+
    '<button class="minor" id="resetTune">还原本枪</button>'
}
