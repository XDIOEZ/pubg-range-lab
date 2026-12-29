import assert from 'node:assert/strict'
import test from 'node:test'
import {audioOn,sound,enemyShot,updateFootsteps} from '../src/audio.js'
import {ListeningDrill} from '../src/listen.js'

test('前后专项只接受前后，重练沿用实际播放的声源，不暴露或累计上一轮答案',()=>{
  const d=new ListeningDrill('axis')
  for(let i=0;i<10;i++){
    assert.ok(d.direction===0||d.direction===4)
    d.start(100,!d.steps)
    d.answer(1,120)
    assert.equal(d.choice,-1)
    d.answer(i<3?4-d.direction:d.direction,250)
    d.next()
  }
  assert.equal(d.correct,7)
  const replay=new ListeningDrill('retry',d.mistakes)
  assert.equal(replay.count,3)
  assert.equal(replay.correct,0)
  assert.deepEqual(new Set(replay.cards),new Set(d.mistakes))
  for(const card of replay.cards){
    assert.equal(replay.played,false)
    assert.equal(replay.direction,card.direction)
    assert.equal(replay.far,card.far)
    assert.equal(replay.steps,card.steps)
    replay.start()
    replay.answer(card.direction)
    replay.next()
  }
  assert.equal(replay.done,true)
  assert.equal(replay.correct,3)
  assert.equal(replay.mistakes.length,0)
})

test('合成采样按音色复用，区分撞击和脚步，静音及未位移时不创建声音',t=>{
  const fired=[]
  const node=()=>({connect:to=>to})
  const original=globalThis.AudioContext
  t.after(()=>{globalThis.AudioContext=original})
  // 仅替代 WebAudio 输出接口，采样仍使用音效模块的真实合成结果。
  globalThis.AudioContext=class {
    currentTime=0
    createWaveShaper(){return node()}
    createGain(){return {...node(),gain:{}}}
    createStereoPanner(){return {...node(),pan:{}}}
    createBuffer(ch,n){const samples=new Float32Array(n);return {getChannelData:()=>samples}}
    createBufferSource(){return {...node(),playbackRate:{},start(){fired.push(this.buffer.getChannelData(0))}}}
  }
  const w={type:'AR'}
  audioOn({sound:true,volume:32})
  sound('fire',w);sound('fire',w)
  assert.equal(fired[0],fired[1])
  fired.pop()
  for(const type of ['HG','SG','SMG','LMG','SR','DMR','TOOL','SPECIAL'])sound('fire',{type})
  sound('fire',{slug:'vss',type:'DMR'})
  sound('reload',w);sound('ready',w)
  for(const material of ['wall','ground','cover'])sound('impact',w,{material})
  sound('impact',w,{zone:'head'})
  sound('impact',w,{zone:'body'})
  sound('impact',w,{zone:'body',down:true})
  const move={gait:1,speed:4,t:.25,floor:0}
  updateFootsteps(move,Math.PI)
  updateFootsteps({...move,gait:2,floor:2},2*Math.PI)
  updateFootsteps({...move,gait:3,floor:3.4},3*Math.PI)
  assert.equal(new Set(fired).size,21)
  assert.equal(fired.length,21)
  for(const samples of fired){
    assert.ok(samples.every(Number.isFinite))
    assert.ok(samples.some(x=>Math.abs(x)>.04))
  }
  updateFootsteps({...move,gait:3},4*Math.PI)
  sound('impact',w,{material:'air',blocked:true})
  audioOn({sound:false,volume:32})
  enemyShot(1);sound('fire',w)
  updateFootsteps({...move,gait:4},5*Math.PI)
  assert.equal(fired.length,21)
})
