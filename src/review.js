const cm=m=>Math.round(Math.abs(m)*100)+' 厘米'
function median(values) {
  const sorted=values.sort((a,b)=>a-b),mid=sorted.length>>1
  return (sorted[mid]+sorted[(sorted.length-1)>>1])/2
}

export function advice({log,moving,lead,wrong=0,shots=0},combat){
  if(combat?.incoming>=5&&combat.evaded*2<combat.incoming){
    return {exercise:3,text:'本轮收到 '+combat.incoming+' 次来袭提示，避开 '+combat.evaded+' 次。再练一轮，观察预警期间的移动和遮挡反馈。'}
  }
  if(shots>=8&&wrong>=3&&wrong*5>=shots)
    return {exercise:2,text:'本轮有 '+wrong+' 发击中了其他人形。切靶练习只计带黄色标记的目标。'}
  const valid=log.filter(r=>!r.blocked&&!r.beyond&&!r.wrong&&!r.stale&&r.index!==-1&&Number.isFinite(r.dx)&&Number.isFinite(r.dy))
    .sort((a,b)=>a.number-b.number)
  if(valid.length<8){
    const excluded=log.some(r=>r.blocked||r.beyond)?'被掩体挡住或超出射程的弹着已排除。':''
    return {text:excluded+'有效样本不足 8 发，再练一组后观察偏移。'}
  }
  if(moving>=8&&Math.abs(lead/moving)>=.12){
    return {exercise:1,text:'横移时弹着平均'+(lead>0?'超前':'落后')+cm(lead/moving)+'。下一轮观察变向时准星能否跟上。'}
  }

  // 只比较同一次连续射击的两半，取中位数以免偶发偏弹左右结论。
  const groups=[]
  for(const r of valid){
    if(r.burst===0)groups.push([])
    const current=groups.at(-1)
    if(current&&r.burst===current.length&&(!current.length||
      r.index===current[0].index&&(r.number==null||r.number===current[0].number+r.burst)))current.push(r)
  }
  const bursts=groups.filter(g=>g.length>=8)
  if(bursts.length){
    const delta=axis=>median(bursts.map(g=>{
      const half=g.length>>1
      return median(g.slice(-half).map(r=>r[axis]))-median(g.slice(0,half).map(r=>r[axis]))
    }))
    const x=delta('dx'),y=delta('dy'),vertical=Math.abs(y)>=Math.abs(x)
    const shift=vertical?y:x
    if(Math.abs(shift)>=.12){
      const direction=vertical?(y>0?'高':'低'):(x>0?'右':'左')
      return {exercise:0,text:'连射后半段比前半段偏'+direction+cm(shift)+'。下轮用同一靶位观察偏移变化。'}
    }
  }
  const hits=valid.filter(r=>r.zone).length
  return {text:'最近 '+valid.length+' 发有效样本中命中 '+hits+' 发。'+(bursts.length?'连射前后两段没有明显偏移。':'拖动下方进度条，可以逐发回看弹着。')}
}

export const reviewTip=a=>advice(a).text
