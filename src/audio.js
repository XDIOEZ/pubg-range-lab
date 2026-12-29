// 本地合成短促的击发、机械和金属靶反馈，无录音或背景音乐。
let ctx,noise,master
export function audioOn(p) {
  if(!ctx) {
    ctx=new AudioContext()
    master=ctx.createGain();master.connect(ctx.destination)
    noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.65),ctx.sampleRate)
    const samples=noise.getChannelData(0)
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
  }
  if(ctx.state==='suspended')ctx.resume()
  master.gain.value=p.sound?p.volume*.005:0
}
function voice(start,freq,end,time,amp,type) {
  const t=ctx.currentTime+start,g=ctx.createGain()
  let source
  if(type==='noise') {
    source=ctx.createBufferSource();source.buffer=noise
    const f=ctx.createBiquadFilter();f.type='lowpass';source.connect(f);f.connect(g)
    f.frequency.setValueAtTime(freq,t);f.frequency.exponentialRampToValueAtTime(end,t+time*.65)
  }else{
    source=ctx.createOscillator();source.type=type||'sine'
    source.frequency.setValueAtTime(freq,t);source.frequency.exponentialRampToValueAtTime(end,t+time)
    source.connect(g)
  }
  g.connect(master);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(amp,t+.002)
  g.gain.exponentialRampToValueAtTime(.0001,t+time)
  source.start(t);source.stop(t+time+.003)
}
export function sound(event,w,hit) {
  if(!ctx||!master.gain.value)return
  if(event==='fire'){
    const deep=w.ammo==='7.62'
    voice(0,deep?144:188,39,.176,1.26,'triangle')
    voice(0,12800,270,.24,2,'noise')
    voice(.047,2100,110,.54,.52,'noise')
    voice(.113,1000,430,.5,.19,'noise')
  }else if(event==='impact'&&hit.zone){
    voice(0,hit.zone==='head'?1710:1120,810,.22,.59)
    voice(0,2660,1930,.11,.25)
  }else if(event==='reload'||event==='ready'){
    voice(0,6100,700,.14,.84,'noise')
    voice(.105,4300,500,.09,.72,'noise')
    voice(.108,350,160,.05,.37)
  }
}
