const cm=m=>Math.round(Math.abs(m)*100)+' 厘米'
function median(values) {
  const sorted=values.sort((a,b)=>a-b),mid=sorted.length>>1
  return (sorted[mid]+sorted[(sorted.length-1)>>1])/2
}

export function reviewTip({log,moving,lead}){
  const valid=log.filter(r=>!r.blocked&&!r.beyond&&Number.isFinite(r.dx)&&Number.isFinite(r.dy))
  if(valid.length<8){
    const excluded=log.some(r=>r.blocked||r.beyond)?'被掩体挡住或超出射程的弹着已排除。':''
    return excluded+'有效样本不足 8 发，再练一组后观察偏移。'
  }
  if(moving>=8&&Math.abs(lead/moving)>=.12){
    return '横移时弹着平均'+(lead>0?'超前':'落后')+cm(lead/moving)+'。下一轮试着'+(lead>0?'减少':'增加')+'一点预瞄量。'
  }

  // 只比较同一次连续射击的两半，取中位数以免偶发偏弹左右结论。
  const groups=[]
  for(const r of valid){
    if(r.burst===0)groups.push([])
    const current=groups.at(-1)
    if(current&&r.burst===current.length)current.push(r)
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
      return '连射后半段比前半段偏'+direction+cm(shift)+'。下轮保持同一靶距，观察后半段偏移是否缩小。'
    }
  }
  const hits=valid.filter(r=>r.zone).length
  return '最近 '+valid.length+' 发有效样本中命中 '+hits+' 发。'+(bursts.length?'连射前后两段没有明显偏移。':'试一次连续 8 发以上的练习，比较前后半段弹着。')
}
