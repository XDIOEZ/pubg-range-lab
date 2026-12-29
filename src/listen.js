import {spatialCue} from './audio.js'

const labels=['正前','右前','正右','右后','正后','左后','正左','左前']
const shortcuts='WEDCXZAQ'
const rounds=10

export class ListeningDrill {
  results=[]
  mistakes=[]
  totalError=0
  totalTime=0
  get done(){return this.results.length===this.count}
  get correct(){return this.results.filter(Boolean).length}
  constructor(mode='all',cards=[]){
    this.mode=mode
    // 错题仅保留声源条件，打乱次序后在本次弹窗中重听。
    this.cards=[...cards]
    for(let i=this.cards.length-1;i>0;i--){
      const n=Math.floor(Math.random()*(i+1))
      const card=this.cards[n];this.cards[n]=this.cards[i];this.cards[i]=card
    }
    this.count=this.cards.length||rounds
    this.next()
  }
  allowed(i){return this.mode!=='axis'||i===0||i===4}
  next(){
    if(this.done)return
    const card=this.cards[this.results.length]
    this.direction=card?.direction??(this.mode==='axis'?Math.floor(Math.random()*2)*4:Math.floor(Math.random()*8))
    this.far=card?.far??Math.random()<.5
    this.steps=card?.steps??Math.random()<.5
    this.played=false
    this.choice=-1
  }
  start(now=performance.now(),steps=this.steps){
    if(!this.played)this.started=now
    if(this.choice===-1)this.heardSteps=steps
    this.played=true
  }
  answer(dir,now=performance.now()){
    if(!this.played||this.choice!==-1||!this.allowed(dir))return
    this.choice=dir
    const diff=Math.abs(dir-this.direction)
    this.error=Math.min(diff,8-diff)*45
    this.seconds=(now-this.started)/1000
    this.totalError+=this.error
    this.totalTime+=this.seconds
    this.results.push(dir===this.direction)
    if(dir!==this.direction)this.mistakes.push({direction:this.direction,far:this.far,steps:this.heardSteps})
  }
}

const headphones='<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="M4 22v-6a12 12 0 0 1 24 0v6"/><rect x="3" y="16" width="7" height="12" rx="3"/><rect x="22" y="16" width="7" height="12" rx="3"/></svg>'
function directionButton(name,i){
  const a=i*Math.PI/4
  const pos='left:'+(50+37*Math.sin(a))+'%;top:'+(50-37*Math.cos(a))+'%'
  return '<button class="ear-way" style="'+pos+'" aria-label="'+name+'" data-dir="'+i+'">'+name+'<small>'+shortcuts[i]+'</small></button>'
}

export function openListening(p){
  const dialog=document.createElement('dialog')
  dialog.id='listening'
  dialog.setAttribute('aria-labelledby','ear-heading')
  dialog.innerHTML=`
    <div class="dialogTitle"><h2 id="ear-heading">听声辨位</h2>
      <button class="ear-close" aria-label="关闭"><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M5 5l14 14M5 19 19 5"/></svg></button>
    </div>
    <div class="ear-main">
      <div class="ear-score"><span></span><div>${'<i></i>'.repeat(rounds)}</div><strong></strong></div>
      <div class="ear-compass" role="group" aria-label="八方位，面朝正前">
        ${labels.map(directionButton).join('')}
        <button class="ear-play">${headphones}<span></span></button>
      </div>
      <div class="ear-controls">
        <div class="ear-types ear-modes" role="group" aria-label="听声专项">
          <button data-drill="all">八向综合</button><button data-drill="axis">前后专项</button>
          <button data-drill="retry" title="完成一轮后重练错题">错题重练</button>
        </div>
        <div class="ear-types">${['混合','脚步','枪声'].map((s,i)=>'<button data-kind="'+i+'">'+s+'</button>').join('')}</div>
        <label>试听音量<input type="range" min="0" max="100" value="${p.sound?p.volume:0}"><output></output></label>
        <div class="ear-message" role="status"><b></b><p></p><small></small></div>
        <div class="ear-actions"><button class="ear-reset">重置</button><button class="accent"></button></div>
      </div>
    </div>
    <div class="dialogFoot"><span>戴上立体声耳机，面朝正前。声音为模拟音效。</span><span>空格重听 · 回车下一题</span></div>`
  document.querySelector('#app').append(dialog)
  const find=q=>dialog.querySelector(q)
  const ways=dialog.querySelectorAll('[data-dir]')
  const volume=find('input'),action=find('.accent'),play=find('.ear-play')
  const title=find('.ear-message b'),hint=find('.ear-message p'),mean=find('.ear-message small')
  let d=new ListeningDrill(),kind=0,cue
  const steps=()=>d.choice!==-1?d.heardSteps:d.mode==='retry'||kind===0?d.steps:kind===1
  function render(){
    const answered=d.choice!==-1
    const wasRight=d.choice===d.direction
    const muted=!volume.valueAsNumber
    const number=Math.min(d.count,d.results.length+Number(!answered))
    find('.ear-score span').textContent='第 '+number+' / '+d.count+' 题'
    find('.ear-score strong').textContent='答对 '+d.correct+' 题'
    dialog.querySelectorAll('.ear-score i').forEach((b,i)=>{
      b.hidden=i>=d.count
      b.className=i<d.results.length?d.results[i]?'correct':'wrong':i===d.results.length?'current':''
    })
    dialog.querySelectorAll('[data-drill]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.drill===d.mode))
    const retry=find('[data-drill=retry]')
    retry.disabled=!d.done||!d.mistakes.length
    retry.textContent=!retry.disabled?'重练 '+d.mistakes.length+' 题':'错题重练'
    dialog.querySelectorAll('[data-kind]').forEach(b=>{
      b.disabled=d.mode==='retry'
      b.setAttribute('aria-pressed',!b.disabled&&+b.dataset.kind===kind)
    })
    find('output').textContent=volume.value+'%'
    find('.ear-play span').textContent=muted?'开声':d.played?'重听':'播放'
    action.textContent=answered?(d.done?d.mode==='retry'?'返回综合':'再来一轮':'下一题'):muted?'开声试听':d.played?'再听一次':'播放声音'
    ways.forEach((b,i)=>{
      b.hidden=!d.allowed(i)
      b.setAttribute('aria-disabled',!d.played||answered)
      b.classList.toggle('correct',answered&&i===d.direction)
      b.classList.toggle('wrong',d.choice===i&&!wasRight)
    })
    title.className=answered?wasRight?'correct':'wrong':''
    const count=d.results.length
    mean.textContent=count?'平均误差 '+Number((d.totalError/count).toFixed(1))+'° · 平均用时 '+(d.totalTime/count).toFixed(2)+' 秒':'从首次播放开始计时，重听不重置。'
    if(answered) {
      title.textContent=(wasRight?'答对了':'答案是')+' · '+labels[d.direction]
      hint.textContent=(d.far?'远处':'近处')+(steps()?'脚步声':'枪声')+' · 误差 '+d.error+'° · '+d.seconds.toFixed(2)+' 秒'
      if(d.done)title.textContent+=' · 正确率 '+Math.round(100*d.correct/d.count)+'%'
    }else if(muted){
      title.textContent='试听已静音'
      hint.textContent='点开声试听，仅本次生效。'
    }else{
      title.textContent=d.played?'声音来自哪个方向？':'先听一段声音'
      hint.textContent=d.mode==='retry'?'按原声源重练，次序已打乱。':d.mode==='axis'?'只选正前（W）或正后（X）。':d.played?'点击方位或按对应字母作答。':'每轮 10 题，声音有远有近。'
    }
  }
  function listen(){
    if(!volume.valueAsNumber)volume.value=p.volume||32
    cue?.stop()
    try{
      cue=spatialCue(d.direction,d.far,steps(),volume.valueAsNumber)
      d.start(performance.now(),steps())
      render()
    }catch{
      title.textContent='无法播放声音'
      hint.textContent='请检查浏览器的声音权限。'
    }
  }
  function restart(mode=d.mode,cards=d.cards){
    cue?.stop()
    d=new ListeningDrill(mode,cards)
    render()
    play.focus({preventScroll:true})
  }
  function advance(){
    if(d.done)d=new ListeningDrill(d.mode==='retry'?'all':d.mode)
    else if(d.choice!==-1)d.next()
    listen()
  }
  ways.forEach((b,i)=>b.onclick=()=>{d.answer(i);render()})
  dialog.querySelectorAll('[data-drill]').forEach(b=>b.onclick=()=>{
    const mode=b.dataset.drill
    if(mode==='retry')restart(mode,d.mistakes)
    else if(mode!==d.mode)restart(mode,[])
  })
  dialog.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>{
    kind=+b.dataset.kind
    if(d.played&&d.choice===-1&&volume.valueAsNumber)listen()
    else render()
  })
  volume.oninput=()=>{cue?.setVolume(volume.valueAsNumber);render()}
  play.onclick=listen
  action.onclick=advance
  find('.ear-reset').onclick=()=>restart()
  find('.ear-close').onclick=()=>dialog.close()
  dialog.onkeydown=e=>{
    // 让 Tab 保留对话框内的焦点导航，不触发靶场快捷键。
    e.stopPropagation()
    if(e.repeat||e.altKey||e.ctrlKey||e.metaKey)return
    if(e.code==='Space'){e.preventDefault();listen()}
    else if(e.code==='Enter'&&d.choice!==-1){e.preventDefault();advance()}
    else if(e.code.startsWith('Key')&&shortcuts.includes(e.code[3])){
      d.answer(shortcuts.indexOf(e.code[3]));render()
    }
  }
  dialog.onclose=()=>{cue?.stop();dialog.remove()}
  render()
  dialog.showModal()
  play.focus()
}
