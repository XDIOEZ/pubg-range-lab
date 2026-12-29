import test from 'node:test'
import assert from 'node:assert/strict'
import {soundPosition} from '../src/audio.js'
import {ListeningDrill} from '../src/listen.js'

test('听声八向以正前为起点，左右对称，后方和远处高频更弱',()=>{
  const dirs=Array.from({length:8},(_,i)=>soundPosition(i,false))
  assert.deepEqual(dirs.map(({x,z})=>[Math.sign(Math.round(2*x))||0,Math.sign(Math.round(2*z))||0]),
    [[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]])
  for(const [i,pos] of dirs.entries()){
    const far=soundPosition(i,true)
    assert.equal(pos.x,far.x)
    assert.equal(pos.z,far.z)
    assert.ok(far.lowpass<pos.lowpass&&far.level<pos.level)
  }
  assert.ok(dirs[4].lowpass<dirs[0].lowpass)
})
test('未播放不记分，重复作答不改结果，十题一轮',()=>{
  const d=new ListeningDrill()
  for(let n=0;n<10;n++){
    assert.equal(d.done,false)
    assert.equal(d.played,false)
    assert.equal(d.choice,-1)
    d.answer(d.direction)
    assert.equal(d.results.length,n)
    d.start()
    const choice=(d.direction+n%2)%8
    d.answer(choice)
    d.answer(d.direction)
    assert.equal(d.choice,choice)
    assert.equal(d.results.length,n+1)
    d.next()
  }
  assert.equal(d.done,true)
  assert.equal(d.correct,5)
})
test('跨越正前时取小夹角，重听延续首次播放计时',()=>{
  const d=new ListeningDrill()
  d.direction=7
  d.start(1300)
  d.start(2100)
  d.answer(0,2800)
  assert.equal(d.error,45)
  assert.equal(d.seconds,1.5)
  d.next()
  d.direction=2
  d.start(3000)
  d.answer(6,5500)
  assert.equal(d.totalError,225)
  assert.equal(d.totalTime,4)
})
