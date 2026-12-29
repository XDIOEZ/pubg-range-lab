import test from 'node:test'
import assert from 'node:assert/strict'
import {extraWeapons,weaponMeta,excludedWeapons} from '../src/catalog.js'

const find=slug=>extraWeapons.find(w=>w.slug===slug)

test('枪库保留七把原有武器，额外枪械覆盖所有类别且编号唯一',()=>{
  const base=['m416','beryl-m762','aug','akm','ace32','mini14','kar98k']
  const slugs=[...base,...extraWeapons.map(w=>w.slug)]
  assert.deepEqual([...new Set(slugs)],slugs)
  assert.deepEqual(Object.keys(weaponMeta).sort(),slugs.sort())
  const groups={AR:5,DMR:1,SR:1}
  for(const w of extraWeapons){
    const key=w.type||'AR'
    groups[key]=(groups[key]??0)+1
    assert.ok(w.name&&w.ammo&&w.damage>0&&w.speed>0&&w.interval>0,w.slug)
    assert.equal(w.mag,w.magCaps[0])
    assert.equal(w.kick.length,7)
    assert.ok(w.kick.every(Number.isFinite))
    assert.ok(w.reload.every(s=>s>0))
    assert.equal(w.flight.length,4)
    assert.ok(w.flight.every((t,i)=>t>(w.flight[i-1]||0)))
    assert.ok(w.fireModes.length>0&&w.fireModes.every(m=>['single','burst','auto','fast'].includes(m)))
    assert.equal(w.fireModes.includes('burst'),w.burstCount>1)
  }
  assert.deepEqual(groups,{AR:13,DMR:8,SR:6,SMG:10,LMG:4,SG:5,HG:8,SPECIAL:2})
  assert.ok(excludedWeapons.every(x=>typeof x==='string'))
})

test('各枪配件、分区、水平曲线和伤害衰减可独立使用',()=>{
  let curves=0
  for(const [name,w] of Object.entries(weaponMeta)){
    for(const [key,count] of Object.entries({scope:6,muzzle:4,grip:5,mag:4,stock:2})){
      const ids=w.slots[key]
      assert.ok(ids.length>0&&ids.every(i=>Number.isInteger(i)&&i>=0&&i<count),name)
    }
    assert.ok(w.slots.mag.every(i=>w.magCaps[i]>0&&w.magSpeeds[i]>0))
    assert.ok(['head','torso','pelvis','leg'].every(z=>w.body[z]>0))
    assert.deepEqual(w.falloff[0],[0,1])
    for(const [i,[d,f]] of w.falloff.entries()){
      if(i)assert.ok(d>w.falloff[i-1][0]&&f<=w.falloff[i-1][1]&&f>=0,name)
    }
    if(w.horizontal){
      curves++
      assert.ok(w.horizontal.every(([x,y],i,arr)=>x>=0&&y>=0&&(!i||x>arr[i-1][0])))
    }
  }
  assert.equal(curves,50)
  assert.deepEqual(weaponMeta.m416.horizontal,[[0,.1],[.5,.15],[2.3,.35]])
  assert.equal(find('s686').pellets,9)
  assert.equal(find('o12').pellets,1)
  assert.equal(find('mk47-mutant').burstCount,2)
  assert.deepEqual(find('m249').magCaps,[75,160,150,75])
  assert.deepEqual(find('vss').slots.scope,[3])
  assert.deepEqual(find('groza').slots.muzzle,[0])
})

test('44.2 十字弩更新与 UZI Pro 额外变体',()=>{
  const stats=id=>{
    const w=find(id)
    return [w.mag,w.speed,w.damage,w.interval]
  }
  assert.deepEqual(stats('crossbow'),[1,180,105,2500])
  assert.deepEqual(stats('repeating-crossbow'),[7,160,71,750])
  assert.deepEqual(stats('uzi-pro'),[25,350,26,48])
  assert.equal(find('vector').speed,380)
})
