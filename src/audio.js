// 本地合成短促的击发、机械和金属靶反馈，无录音或背景音乐。
let ctx,noise,master
function startAudio() {
  if(!ctx) {
    ctx=new AudioContext()
    master=ctx.createGain();master.connect(ctx.destination)
    noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.65),ctx.sampleRate)
    const samples=noise.getChannelData(0)
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
  }
  if(ctx.state==='suspended')ctx.resume()
}
export function audioOn(p) {
  startAudio()
  master.gain.value=p.sound?p.volume*.005:0
}
function voice(start,freq,end,time,amp,type,output=master) {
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
  g.connect(output);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(amp,t+.002)
  g.gain.exponentialRampToValueAtTime(.0001,t+time)
  source.start(t);source.stop(t+time+.003)
}
function rifle(deep,out=master) {
  voice(0,deep?144:188,39,.176,1.26,'triangle',out)
  voice(0,12800,270,.24,2,'noise',out)
  voice(.047,2100,110,.54,.52,'noise',out)
  voice(.113,1000,430,.5,.19,'noise',out)
}
export function sound(event,w,hit) {
  if(!ctx||!master.gain.value)return
  if(event==='fire'){
    if(w.type==='SPECIAL'){
      voice(0,420,70,.15,.6,'triangle')
      voice(.01,6300,360,.23,.62,'noise')
    }else if(w.utility){
      voice(0,1100,190,.16,.66,'noise')
      voice(0,w.slug==='stun-gun'?730:190,65,.2,.62,'triangle')
    }else rifle(w.ammo==='7.62'||w.type==='SG'||w.type==='SR')
  }else if(event==='impact'&&hit.zone){
    voice(0,hit.zone==='head'?1710:1120,810,.22,.59)
    voice(0,2660,1930,.11,.25)
  }else if(event==='reload'||event==='ready'){
    voice(0,6100,700,.14,.84,'noise')
    voice(.105,4300,500,.09,.72,'noise')
    voice(.108,350,160,.05,.37)
  }
}

// 对手枪声稍暗，声像跟随其屏幕位置，并共享靶场总开关。
export function enemyShot(pan) {
  if(!ctx||!master.gain.value)return
  const filter=ctx.createBiquadFilter(),stereo=ctx.createStereoPanner()
  filter.frequency.value=3700
  stereo.pan.value=pan
  filter.connect(stereo).connect(master)
  rifle(true,filter)
}

// 以听者面朝 -Z 为正前，沿顺时针每 45° 一个方向。远近与背向滤波仅用于练习。
export function soundPosition(direction,far) {
  const angle=direction*Math.PI/4
  const x=Math.sin(angle),z=-Math.cos(angle)
  return {x,z,level:far?.48:1,lowpass:(z>.5?2300:13400)*(far?.62:1)}
}
export function spatialCue(direction,far,steps,volume) {
  startAudio()
  const {x,z,level,lowpass}=soundPosition(direction,far)
  const filter=ctx.createBiquadFilter(),pan=ctx.createPanner(),out=ctx.createGain()
  filter.frequency.value=lowpass
  pan.panningModel='HRTF'
  pan.positionX.value=x
  pan.positionZ.value=z
  filter.connect(pan).connect(out).connect(ctx.destination)
  // 单独调节试听音量，不改靶场音量和静音状态。
  const setVolume=v=>out.gain.value=level*v*.005
  setVolume(volume)
  if(steps){
    for(const t of [0,.31,.64,.95]){
      const heel=t===0||t===.64
      voice(t,heel?156:141,55,.145,.95,'sine',filter)
      voice(t,1600,380,.14,1.82,'noise',filter)
      voice(t+.032,heel?6900:5300,940,.16,.64,'noise',filter)
      voice(t+.11,2700,440,.095,.49,'noise',filter)
    }
  }else rifle(false,filter)
  return {setVolume,stop:()=>out.disconnect()}
}
