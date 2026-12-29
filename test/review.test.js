import test from 'node:test'
import assert from 'node:assert/strict'
import {reviewTip} from '../src/review.js'

const series=(count=10)=>Array.from({length:count},(_,burst)=>({burst,dx:0,dy:0,zone:'body'}))
test('样本不足时不将掩体、射程、无效坐标误诊为跟枪或压枪偏差',()=>{
  assert.match(reviewTip({log:[]}),/不足/)
  const log=series()
  log[7].blocked=true;log[8].beyond=true;log[9].dx=Infinity
  const tip=reviewTip({log,moving:7,lead:-5})
  assert.match(tip,/排除.*不足/)
  assert.doesNotMatch(tip,/落后|超前|偏高|偏低/)
})
test('移动偏差采用横移有效样本数，并区分超前和落后',()=>{
  const log=series(30)
  assert.match(reviewTip({log,moving:10,lead:-1.9}),/落后19 厘米/)
  assert.match(reviewTip({log,moving:10,lead:1.9}),/超前19 厘米/)
  assert.doesNotMatch(reviewTip({log,moving:2,lead:1}),/落后|超前/)
})
test('分别比较每组连射，不混入点射、掩体与极端偏弹，不修改记录',()=>{
  const taps=series().map(r=>({...r,burst:0,dy:4}))
  const spray=series()
  spray.slice(5).forEach(r=>r.dy=.25)
  spray.at(-1).dy=-8
  const log=[...taps,...spray]
  const before=structuredClone(log)
  assert.match(reviewTip({log}),/偏高25 厘米/)
  assert.deepEqual(log,before)
  spray[4].blocked=true
  assert.doesNotMatch(reviewTip({log}),/偏高|偏低/)
  const side=series(8)
  side.slice(4).forEach(r=>r.dx=-.39)
  assert.match(reviewTip({log:side}),/偏左39 厘米/)
})
