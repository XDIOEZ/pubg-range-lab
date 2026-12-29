import test from 'node:test'
import assert from 'node:assert/strict'
import {bodyCentre,bodyZone} from '../src/hitbody.js'
import {samplePose} from '../src/pose.js'

const point=(x,y,z=0)=>({x,y,z})
const cap=(zone,a,b,r)=>({zone,a,b,r})
const ball=(zone,a,r)=>cap(zone,a,a,r)

test('躯干标记按角色 Y 轴旋转，斜向射线穿过实际三维位置',()=>{
  const chest=point(.2,1.3,-.45)
  const torso={chest,capsules:[ball('body',chest,.08)]}
  for(const yaw of [0,.4,-1.15,Math.PI/2,Math.PI]){
    const x=chest.x*Math.cos(yaw)+chest.z*Math.sin(yaw)
    const z=chest.z*Math.cos(yaw)-chest.x*Math.sin(yaw)
    assert.deepEqual(bodyCentre(torso,yaw),{x,y:chest.y})
    for(const [sx,sy] of [[0,0],[.84,-.11],[-.32,.2]]){
      assert.equal(bodyZone(torso,yaw,x+sx*z,chest.y+sy*z,sx,sy),'body')
      assert.equal(bodyZone(torso,yaw,x+sx*z,chest.y+sy*z+.13,sx,sy),'')
    }
  }
})

test('重叠部位按射线先后判定，倾斜圆柱侧面和端球均可遮挡',()=>{
  const arm=cap('arm',point(-.3,1,-.4),point(.3,1,.4),.12)
  const body=ball('body',point(0,1,.12),.07)
  for(const list of [[arm,body],[body,arm]]){
    const pose={capsules:list}
    // 斜臂在中心线的最前缘为 z=0.2。
    body.a.z=.12
    assert.equal(bodyZone(pose,0,0,1),'arm')
    body.a.z=.14
    assert.equal(bodyZone(pose,0,0,1),'body')
    assert.equal(bodyZone(pose,0,.412,1),'arm')
    assert.equal(bodyZone(pose,0,.422,1),'')
    assert.equal(bodyZone(pose,0,.4,1.1),'')
  }
})

test('射线平行胶囊长轴时正确识别头和躯干前后遮挡',()=>{
  const prone={capsules:[
    cap('upper',point(0,.23,-.38),point(0,.23,.15),.133),
    ball('head',point(0,.26,-.56),.102)
  ]}
  assert.equal(bodyZone(prone,0,0,.26),'upper')
  assert.equal(bodyZone(prone,Math.PI,0,.26),'head')
  assert.equal(bodyZone(prone,Math.PI/2,-.56,.26),'head')
  assert.equal(bodyZone(prone,Math.PI/2,-.56,.37),'')
})

test('正面站姿保留细分区和手臂遮挡，蹲姿降低头胸与腰线',()=>{
  const pose=samplePose('stand',0)
  assert.deepEqual([1.63,1.50,1.44,1.36,1.20,1.10,.96].map(y=>bodyZone(pose,Math.PI,0,y)),
    ['head','neck','upper','body','arm','abdomen','pelvis'])
  const low=samplePose('crouch',0)
  assert.equal(bodyZone(low,Math.PI,0,1.36),'')
  for(const [part,zone] of [['head','head'],['chest','body'],['hip','pelvis']]){
    assert.equal(bodyZone(low,Math.PI,-low[part].x,low[part].y),zone)
  }
})

test('跑、蹲行和爬行判定逐帧跟随骨骼，不把腿间及头顶空隙算作命中',()=>{
  for(const stance of ['stand','crouch','prone']){
    const prone=stance==='prone'
    for(const yaw of (prone?[Math.PI/2,-Math.PI/2]:[Math.PI])){
      for(let frame=0;frame<32;frame++){
        const pose=samplePose(stance,frame/32,prone?.87:3.1)
        const zone=({x,y,z})=>bodyZone(pose,yaw,x*Math.cos(yaw)+z*Math.sin(yaw),y)
        assert.equal(zone(pose.head),'head')
        assert.equal(zone({...pose.head,y:pose.head.y+.21}),'')
        if(prone)assert.equal(zone(pose.chest),'body')
        else assert.equal(bodyZone(pose,yaw,0,.25),'')
        for(const {elbow,knee} of pose.limbs){
          assert.equal(zone(elbow),'arm')
          assert.equal(zone(knee),'leg')
        }
      }
    }
  }
})
