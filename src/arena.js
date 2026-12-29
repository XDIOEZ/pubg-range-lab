import * as T from 'three'
import {Trainee} from './thirdperson.js'
import {box,group,quad,label,batch,canvasMap,decal} from './mesh.js'
import {enemyAt,cover,barricades,obstructed,battleLine} from './combat.js'
import {weapons,clamp} from './ballistics.js'
const point=new T.Vector3()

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
    this.team=this.walls.slice(1).map((g,i)=>{
      const actor=new Trainee(this.root,true)
      actor.equip(weapons[i],{scope:0,stock:0,mag:0,grip:0,muzzle:0})
      const tag=document.createElement('span')
      tag.className='enemyHp'
      tag.innerHTML='<i></i>'
      this.hud.append(tag)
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
    this.stats.textContent='第 '+fight.wave+' 波  ·  击倒 '+fight.kills+' / 5'
    this.life.style.width=fight.health+'%'
    this.life.style.background=fight.health<=30?'#ff5a40':'#88e6ab'
    const sheltered=fight.foes.every(o=>!o.health||fight.hidden(s,o))
    this.status.textContent=fight.nextWave?'下一波准备中':sheltered?'掩体遮挡':!active?'C 蹲下隐蔽':'暴露中'
    this.edges.style.opacity=clamp(1-(s.t-fight.hitTime)*2.4,0,1)
    this.edges.style.setProperty('--direction',fight.attacker>s.x?'95%':'5%')
    for(const [i,{actor,tag}] of this.team.entries()){
      const o=fight.foes[i]
      actor.root.visible=!!o?.health
      tag.hidden=!o?.health
      if(!o?.health)continue
      const x=enemyAt(o,t)
      const step=(x-enemyAt(o,t-.03))/.11
      actor.root.position.set(x,0,-s.d)
      actor.root.rotation.y=Math.PI+Math.atan2(s.x-x,s.d+s.z+battleLine)
      actor.pose({t,strafe:clamp(-step,-1,1),kick:Math.max(0,1-(t-o.last)*6)})
      point.set(x,2.05,-o.d).project(camera)
      const eye=camera.position
      tag.hidden=point.z>1||Math.abs(point.x)>.97||obstructed(fight.blocks,s.d,eye.x,eye.y,x,1.7,eye.z+battleLine)
      if(tag.hidden)continue
      tag.style.left=(point.x*.5+.5)*100+'%'
      tag.style.top=(.5-point.y*.5)*100+'%'
      tag.style.width=clamp(510/Math.hypot(s.x-x,s.z+o.d)*(1+s.aim*s.kit.scope),25,72)+'px'
      tag.firstChild.style.width=o.health+'%'
      tag.classList.toggle('warning',o.next-t<.72)
    }
  }
}
