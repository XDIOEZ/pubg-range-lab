import * as T from 'three'
import {Trainee} from './thirdperson.js'
import {box,group,quad,label,batch,canvasMap,decal} from './mesh.js'
import {enemyAt,enemyPose,cover,barricades,obstructed,battleLine} from './combat.js'
import {groundBlocks} from './grounds.js'
import {weapons,clamp} from './ballistics.js'
const point=new T.Vector3()

// 玩家回头后仍按屏幕方向提示威胁，而非场地上的固定左右。
function bearing(s,x,z){
  const angle=Math.atan2(x-s.x,s.z-z)-s.yaw
  if(Math.cos(angle)<-.65)return '身后'
  return Math.abs(Math.sin(angle))<.12?'正面':Math.sin(angle)<0?'左侧':'右侧'
}

// 角色与计分共享世界位置，瞄准时的遮挡由开枪时的枪线决定。
export class Arena {
  constructor(scene) {
    this.scene=scene
    this.hud=document.querySelector('#battle')
    this.edges=document.querySelector('#danger')
    this.stats=document.querySelector('#battleStats')
    this.status=document.querySelector('#coverState')
    this.life=document.querySelector('#hpFill')
  }
  build(){
    this.root=group(this.scene,0,0,-battleLine)
    const stripes=decal(canvasMap(320,32,c=>{
      c.fillStyle='#202224';c.fillRect(0,0,320,32)
      c.fillStyle='#f5ae39'
      for(let i=-1;i<12;i++){
        c.beginPath();c.moveTo(i*32,0);c.lineTo(i*32+16,0)
        c.lineTo(i*32,32);c.lineTo(i*32-16,32);c.fill()
      }
    }))
    this.walls=[cover,...barricades(10)].map(({x,z,w,h,depth},i)=>{
      const g=group(this.root,x,0,-z),d=depth/2
      box(g,0,h/2,0,w-.02,h-.02,depth-.04,i?0x454f50:0x566055)
      for(let j=0;j<6;j++)box(g,0,(j+.5)*h/6,d-.018,w-.08,h/6-.024,.03,i?0x5a676b:0x656b54)
      for(const sign of [-1,1]){
        box(g,sign*(w/2-.045),h/2,0,.09,h,depth,0x262c30)
        box(g,sign*w*.32,h/2,d,.052,h,.036,0x2f373a)
        box(g,0,h/2+sign*(h/2-.05),0,w,.10,depth+.02,0x252b2e)
      }
      quad(g,0,h-.19,d+.028,w-.12,.13,stripes)
      quad(g,0,h*.65,d+.026,w*.48,.21,label(i?'R  0'+i:'COVER','#0000','#ebe5d6'))
      batch(g)
      return g
    })
    // 对手移动时接地阴影跟随身体与鞋底，掩体仍共用静态光照。
    const contact=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:canvasMap(64,64,c=>{
      const alpha=c.createRadialGradient(32,32,0,32,32,32)
      alpha.addColorStop(0,'#1a120dc2');alpha.addColorStop(.6,'#26191148');alpha.addColorStop(1,'#26191100')
      c.fillStyle=alpha;c.fillRect(0,0,64,64)
    })})
    this.team=this.walls.slice(1).map((g,i)=>{
      const actor=new Trainee(this.root,true)
      actor.equip(weapons[i],{scope:0,stock:0,mag:0,grip:0,muzzle:0})
      const tag=document.createElement('span')
      tag.className='enemyHp'
      tag.innerHTML='<i></i>'
      this.hud.append(tag)
      const shade=quad(actor.root,0,.012,0,1.5,.83,contact)
      shade.rotation.x=-Math.PI/2
      return {actor,tag}
    })
  }
  update(camera,s,active) {
    const fight=s.combat
    this.hud.hidden=!fight;this.edges.hidden=!fight||!active
    if(!fight){if(this.root)this.root.visible=false;return}
    if(!this.root)this.build()
    this.root.visible=true
    camera.updateMatrixWorld()
    for(let i=1;i<4;i++)this.walls[i].position.z=-fight.blocks[i].z
    const {t}=s
    const summary=(fight.difficulty?'进阶':'普通')+' '+fight.wave+'/2　击倒 '+fight.kills+'/5　生命 '+fight.health
    if(this.stats.textContent!==summary)this.stats.textContent=summary
    this.life.style.width=fight.health+'%'
    this.life.style.background=fight.health<=30?'#ff5a40':'#88e6ab'
    let sheltered=true,warning
    for(const [i,{actor,tag}] of this.team.entries()){
      const o=fight.foes[i]
      actor.root.visible=!!o?.health
      tag.hidden=!o?.health
      if(!o?.health)continue
      const x=enemyAt(o,t)
      const pose=enemyPose(o,t)
      actor.root.position.set(x,0,-s.d)
      actor.root.rotation.y=Math.PI+Math.atan2(s.x-x,s.d+s.z+battleLine)
      actor.applyPose(pose,false)
      actor.flash.visible=t-o.last<.075
      const impending=active&&o.next-t<o.warning
      if(!fight.hidden(s,o)){
        sheltered=false
        if(impending&&(!warning||o.next<warning.next))warning=o
      }
      const head=pose.head.y
      point.set(x,head+.38,-o.d).project(camera)
      const eye=camera.position
      tag.hidden=Math.abs(point.z)>1||Math.abs(point.x)>.94||Math.abs(point.y)>.95||
        obstructed(fight.blocks,s.d,eye.x,eye.y,x,head,eye.z+battleLine)||
        groundBlocks(eye.x,eye.z,x-eye.x,-o.d-eye.z,k=>eye.y+(head-eye.y)*k)
      if(tag.hidden)continue
      tag.style.left=(point.x*.5+.5)*100+'%'
      tag.style.top=(.5-point.y*.5)*100+'%'
      tag.style.width=clamp(510/Math.hypot(s.x-x,s.z+o.d)*(1+s.aim*s.kit.scope),25,72)+'px'
      tag.firstChild.style.width=o.health+'%'
      tag.classList.toggle('warning',impending)
      if(impending)tag.style.setProperty('--remaining',clamp((o.next-t)/o.warning,0,1))
    }
    const last=fight.recent,elapsed=t-(last?.at??-10)
    const recent=elapsed<.64
    const message=fight.nextWave?'第 2 波 · '+(fight.nextWave-t).toFixed(1)+' 秒':
      warning&&(!recent||warning.next-t<.34)?bearing(s,enemyAt(warning,t),-warning.d)+'预警 · '+(warning.next-t).toFixed(1)+' 秒':
      recent?last.blocked?'掩体挡下射击':last.evaded?'移动闪避成功':bearing(s,last.x,last.z)+'受击  −'+last.damage:
      sheltered?'暂无直射威胁':!active?(fight.difficulty?'预警后移动或找掩体':'C 蹲下隐蔽'):'处于对手视野内'
    if(this.status.textContent!==message)this.status.textContent=message
    this.status.dataset.tone=message.includes('预警')?'warn':recent&&!last.evaded?'hit':sheltered||recent?'safe':''
    this.edges.style.opacity=last&&!last.evaded?clamp(1-elapsed*2.4,0,1):0
    if(last&&recent){
      const direction=Math.atan2(last.x-s.x,s.z-last.z)-s.yaw
      this.edges.style.setProperty('--edge-x',(50+50*Math.sin(direction))+'%')
      this.edges.style.setProperty('--edge-y',(50-50*Math.cos(direction))+'%')
    }
  }
}
