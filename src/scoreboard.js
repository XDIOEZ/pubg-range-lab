import {exercises,modeTitle,gunTitle,kitTitle,timeName,switchMs,metric,comparison,resultText} from './training.js'

import {advice} from './review.js'
import {weapons} from './ballistics.js'
import {matches} from './arsenal.js'

const tag=(icon,id)=>'<i class="flagIcon">'+icon(id)+'</i>'
const startIcon=id=>['fixed','move','switch','battle'][id]
const openBook='<button class="textAction" data-open="history">训练记录 ›</button>'
const fmt=n=>n==null?'—':n+'%'
export const stageName=i=>(i+1)+' / 3 · '+exercises[i].name

export function plans(g,icon){
  const cards=exercises.map(({mode,name,goal,d},i)=>
    '<button data-exercise="'+i+'">'+tag(icon,startIcon(i))+'<span><strong>'+name+'</strong><small>'+goal+'</small></span>'+
    '<span class="measure">'+d+' m<small>'+(mode===3?'2 波':'30 秒')+'</small></span></button>').join('')
  const recent=g.book?.[0]
  return '<div class="sessionBar"><span>当前武器　<b>'+(g.w.utility?'M416':g.w.name)+'</b></span>'+openBook+'</div>'+
    '<button class="warmup" data-exercise="course"><span>'+icon('play')+'<b>90 秒热身</b></span>'+
    '<small>连射 → 跟枪 → 切靶　每项 30 秒</small></button>'+
    '<h3>单项练习</h3><div class="drills">'+cards+'</div>'+
    (recent?'<div class="sessionBar last"><span>最近一轮　'+modeTitle(recent)+' · '+resultText(recent)+'</span><button class="textAction" data-replay="0">再练一次 ›</button></div>':'')+
    '<p class="hint">选中即开始新一轮，沿用当前枪械和配件。道具枪会切换为 M416。</p>'
}
export function historyList(book){
  const rows=book.map((r,i)=>{
    const when=new Date(r.at)
    const stamp=(when.getMonth()+1)+'/'+when.getDate()+' '+when.toTimeString().slice(0,5)
    return '<div class="runRow"><span><b>'+modeTitle(r)+'</b> · '+r.d+' 米<small>'+stamp+'</small></span>'+
      '<span><b>'+gunTitle(r)+'</b><small>'+kitTitle(r)+'</small></span>'+
      '<span><b>'+resultText(r)+'</b><small>命中率 '+fmt(r.accuracy)+(r.ms!=null?' · '+timeName(r.ms):'')+'</small></span>'+
      '<button class="textAction" data-replay="'+i+'">再练 ›</button></div>'
  })
  return '<div class="sessionBar"><span>本机最近 '+book.length+' 轮</span><button class="textAction" data-open="plans">专项训练 ›</button></div>'+
    (book.length?rows.join(''):'<p class="hint">完成限时或实战训练后，会在这里自动保存成绩。自由练习可在复盘时手动保存。</p>')+
    (book.length?'<p class="hint">再练会载入当时的枪械、配件和靶位，保留当前灵敏度与后坐力校准。</p>':'')
}
function trend(result){
  const {same,r}=result
  if(!same.length)return ''
  const series=[r,...same].reverse()
  const best=Math.max(...series.map(metric))
  const bars=series.map(v=>'<i style="height:'+Math.max(5,Math.round(100*metric(v)/(best||1)))+'%" title="'+gunTitle(v)+' · '+resultText(v)+'"></i>').join('')
  return '<div class="trend"><div><b>'+comparison(result)+'</b><small>同条件近 '+series.length+' 轮 · 最佳 '+resultText(series.find(v=>metric(v)===best))+'</small></div>'+
    '<div class="bars" aria-label="成绩从左至右，末列为本轮">'+bars+'</div></div>'
}
export function reviewHeader(g){
  const {stats:a,combat,circuit,result}=g
  const ms=switchMs(a)
  const info=['爆头率 '+(a.hits?Math.round(a.heads/a.hits*100)+'%':'—')+'（按命中计）']
  if(g.p.mode===1)info.push('跟枪覆盖 '+(a.elapsed?Math.round(100*a.tracked/a.elapsed):0)+'%')
  if(g.p.mode===2)info.push('平均切靶 '+(ms==null?'—':timeName(ms)),'误击 '+a.wrong+' 次')
  if(combat)info.push('避开 '+combat.evaded+' / '+combat.incoming+' 次','被挡 '+a.blocked+' 发')
  const summary=circuit?'<div class="legs">'+exercises.slice(0,3).map(({name},i)=>
    '<div class="'+(i===circuit.index?'here':'')+'"><small>'+(i+1)+'　'+name+'</small><b>'+(circuit.runs[i]?resultText(circuit.runs[i]):i===circuit.index?'进行中':'待练习')+'</b></div>').join('')+'</div>':''
  return summary+'<div class="sessionBar"><span>'+g.w.name+'　'+g.d+' 米 · '+a.elapsed.toFixed(1)+' 秒</span>'+openBook+'</div>'+
    (combat?'<h3>'+(g.finished?(combat.kills===5?'训练完成':'训练结束'):'实战进度')+' · 击倒 '+combat.kills+' / 5 · 剩余生命 '+combat.health+'</h3>':'')+
    '<div class="extraStats">'+info.join('　')+'</div>'+(result?trend(result):'')
}
export function reviewActions(g){
  const end=!g.w.utility&&!g.finished&&!g.combat&&!g.limit&&g.stats.shots
  return '<div class="sessionBar last"><button class="textAction" data-open="plans">专项训练 ›</button>'+
    (end?'<button class="textAction" id="finishRound">结束并保存本轮</button>':'')+
    '<button class="textAction" id="newRound">清空本轮记录</button></div>'
}

export function recommendation(g){
  if(g.w.utility)return '<p class="tip">本次为道具模拟，独立统计命中，不计伤害。</p>'
  const {text,exercise}=advice(g.stats,g.combat)
  const action=exercise==null||g.circuit&&g.circuit.index<2?'':'<button class="textAction" data-exercise="'+exercise+'">练习 · '+exercises[exercise].name+' ›</button>'
  const buttons=g.result&&g.limit?g.p.saved.map((slot,i)=>{
    if(!slot||weapons[slot.gun].utility||slot.gun===g.p.gun&&matches(slot.kit,g.kit))return ''
    return '<button class="textAction" data-compare="'+i+'">'+'ABC'[i]+' · '+weapons[slot.gun].name+' ›</button>'
  }).join(''):''
  return '<div class="tip">'+text+(action?'<div>'+action+'</div>':'')+'</div>'+
    (buttons?'<div class="sameRun"><span>相同靶位换配装再练</span>'+buttons+'</div>':'')
}
