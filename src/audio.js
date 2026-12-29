// 每种音效首次使用时合成单声道短采样。连射复用同一份波形，每发只需一个播放器。
const rate=24000
const buffers=new Map()
let ctx,master,output
function startAudio(){
  if(!ctx){
    ctx=new AudioContext()
    output=ctx.createWaveShaper()
    // 同时击发、命中、走动时平滑收束峰值，保留单独脚步的动态。
    output.curve=Float32Array.from({length:2049},(_,i)=>.85*Math.tanh((i-1024)/870))
    output.connect(ctx.destination)
    master=ctx.createGain()
    master.gain.value=0
    master.connect(output)
  }
  if(ctx.state==='suspended')ctx.resume()
}
export function audioOn(p){
  startAudio()
  master.gain.value=p.sound?p.volume/100:0
}

// 各层依次指定延迟、时长、振幅、起止频率、起音时长，时间单位为毫秒。
const tone=(delay,length,amp,from,to,attack=2)=>({delay,length,amp,from,to,attack})
const dust=(...args)=>({...tone(...args),noise:true})
const rifle=(base,cutoff,tail,weight=1)=>[
  tone(0,tail*.44,.48*weight,base,46),dust(0,tail*.5,.77*weight,cutoff,440,1),
  dust(29,tail,.31*weight,2300,270,6),dust(84,tail,.13*weight,1050,360,10)
]
const layers={
  AR:rifle(185,9200,350),heavy:rifle(145,8400,395),
  DMR:rifle(167,8700,471),SR:rifle(127,9400,628,1.1),
  HG:rifle(236,10400,251,.85),SMG:rifle(255,7740,192,.79),
  LMG:[...rifle(151,7450,298),dust(44,53,.38,5100,940)],
  SG:[...rifle(109,6130,498,1.07),dust(6,167,.61,4670,900)],
  suppressed:rifle(227,1770,216,.59),enemy:rifle(135,2890,440,.69),
  SPECIAL:[tone(0,140,.27,393,147),dust(11,300,.48,4700,663)],
  TOOL:[dust(0,174,.55,1100,260),tone(0,234,.41,174,49)],
  stun:[tone(0,113,.22,760,145),dust(0,203,.46,8340,1800),dust(35,72,.41,3600,550)],
  reload:[dust(0,64,.28,5300,450),tone(5,66,.11,540,170),dust(62,240,.32,1610,270,30)],
  ready:[dust(0,64,.43,3500,900),tone(2,85,.22,425,126),dust(82,45,.39,7100,2700)],
  shell:[dust(0,105,.25,3600,860),dust(101,118,.37,5830,940),tone(109,65,.15,920,510)],
  body:[dust(0,108,.26,3400,870),tone(0,99,.21,935,570)],
  head:[tone(0,139,.23,1650,1390),tone(3,71,.11,2670,2360),dust(0,51,.18,4370,870)],
  down:[dust(9,124,.31,4100,660),tone(15,251,.33,287,74),tone(42,201,.22,1130,462)],
  metal:[tone(0,267,.16,1720,1580),tone(0,98,.1,2690,2020),dust(4,145,.32,6000,550)],
  stone:[dust(0,106,.55,6270,1390),dust(32,205,.29,4120,550),dust(86,221,.16,5900,710)],
  dirt:[dust(0,220,.49,2090,240),dust(49,209,.24,5810,680,13)],
  boot:[tone(0,143,.38,147,57),dust(6,119,.44,1350,390),dust(29,162,.35,5260,710,9),dust(104,92,.2,2630,410)],
  slope:[tone(0,173,.36,130,61),dust(0,138,.43,2170,460),dust(34,245,.42,6100,680,15),dust(95,160,.29,3220,540)],
  deck:[tone(0,172,.44,164,69),tone(0,128,.19,501,260),dust(2,94,.45,5300,880),dust(62,71,.23,3110,570)],
  crawl:[dust(0,312,.46,1330,500,60),dust(24,266,.34,4810,740,61),dust(143,196,.21,3190,350,44)]
}
function clip(id){
  if(buffers.has(id))return buffers.get(id)
  const layersForSound=layers[id]
  const n=Math.max(...layersForSound.map(p=>p.delay+p.length))
  const buffer=ctx.createBuffer(1,Math.ceil(n*rate/1000),rate)
  const data=buffer.getChannelData(0)
  for(const p of layersForSound){
    const offset=Math.floor(p.delay*rate/1000),length=Math.floor(p.length*rate/1000)
    const attack=p.attack*rate/1000,fall=Math.log(.0005)/(length-attack)
    const sweep=(p.to/p.from)**(1/length)
    let phase=0,filtered=0,hz=p.from
    for(let i=0;i<length;i++){
      const env=i<attack?i/attack:Math.exp((i-attack)*fall)
      if(p.noise)filtered+=(Math.random()*2-1-filtered)*(1-Math.exp(-2*Math.PI*hz/rate))
      else phase+=2*Math.PI*hz/rate
      data[offset+i]+=p.amp*env*(p.noise?filtered:Math.sin(phase))
      hz*=sweep
    }
  }
  buffers.set(id,buffer)
  return buffer
}
function play(id,volume=1,pitch=1,out=master,pan=0,delay=0){
  const source=ctx.createBufferSource()
  source.buffer=clip(id)
  source.playbackRate.value=pitch
  let tail=source
  if(volume!==1){
    const g=ctx.createGain();g.gain.value=volume
    tail=tail.connect(g)
  }
  if(pan){
    const stereo=ctx.createStereoPanner();stereo.pan.value=pan
    tail=tail.connect(stereo)
  }
  tail.connect(out)
  source.start(ctx.currentTime+delay)
}
export function sound(event,w,r){
  if(!master?.gain.value)return
  if(event==='fire'){
    const kind=w.slug==='vss'?'suppressed':w.slug==='stun-gun'?'stun':
      (!w.type||w.type==='AR')&&w.ammo==='7.62'?'heavy':w.type||'AR'
    play(kind,1,.982+Math.random()*.036)
  }else if(event==='impact'){
    if(r.beyond||r.material==='air')return
    const material={wall:'stone',cover:'metal',ground:'dirt'}[r.material]
    if(material)play(material,.75)
    else if(r.zone&&!r.blocked)play(r.down?'down':r.zone==='head'?'head':'body')
  }else if(event==='reload'||event==='ready'){
    const pitch=w.type==='HG'?1.26:w.type==='LMG'?.72:w.type==='SR'?.82:1
    play(w.type==='SG'&&event==='reload'?'shell':event,.86,pitch)
  }
}
export function enemyShot(pan){
  if(master?.gain.value)play('enemy',1,1,master,pan)
}

// 优先复用角色步态相位。没有角色模型时按累计位移触发，暂停或重置不补播。
let gait=0,phase=0,lastT=0
export function updateFootsteps(s,actorPhase){
  if(s.gait<gait||s.t<lastT){gait=0;phase=0}
  const prev=phase
  const stride=s.prone?.93:s.crouch?1.43:2.27+Math.max(0,s.speed-4.25)*.29
  phase=actorPhase??phase+(s.gait-gait)*Math.PI*2/stride
  const moving=s.speed>.05&&s.gait>gait
  gait=s.gait;lastT=s.t
  if(!moving||!master?.gain.value)return
  const step=Math.floor(phase/Math.PI+.5)
  if(step<=Math.floor(prev/Math.PI+.5))return
  const deck=Math.abs(s.floor-3.4)<.001||s.floor>=4.399
  const surface=deck?'deck':s.floor>.001?'slope':'boot'
  const level=s.prone?.28:s.crouch?.27:s.sprint&&s.speed>4.25?.66:.44
  const side=step%2?1:-1
  if(s.prone)play('crawl',level,.95+.05*side,master,.075*side)
  play(surface,s.prone?.09:level,(s.prone?.65:s.crouch?.81:1)+.029*side,master,.1*side)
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
  filter.connect(pan).connect(out).connect(output)
  // 单独调节试听音量，不改靶场音量和静音状态。
  const setVolume=v=>out.gain.value=level*v*.01
  setVolume(volume)
  if(steps){
    for(const t of [0,.31,.64,.95])play('boot',1,t===0||t===.64?1:.92,filter,0,t)
  }else play('AR',1,1,filter)
  return {setVolume,stop:()=>out.disconnect()}
}
