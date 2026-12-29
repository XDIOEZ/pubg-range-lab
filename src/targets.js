import * as T from 'three'
import {plate,centreY,laneX} from './ballistics.js'
import {group,box,quad,canvasMap,decal,label,batch,randomSeq} from './mesh.js'
import {shade} from './valley.js'
const rust=0x454641, rail=0x252a29, yellow=0xf6b63c
const noise=randomSeq(117)
const board=decal(canvasMap(512,768,(c,w,h)=>{
  c.fillStyle='#e4e1ce';c.fillRect(0,0,w,h)
  c.fillStyle='#22282a'
  c.fillRect(11,11,w-22,h-22)
  c.strokeStyle='#ebeddd85';c.lineWidth=2
  for(let i=0;i<8;i++){
    c.strokeRect(256-i*28,384-i*35,i*56,i*70)
  }
  for(let i=0;i<12000;i++){
    c.fillStyle=noise()<.5?'#fff2':'#0003'
    c.fillRect(noise()*w,noise()*h,noise()*2+.4,noise()*2+.4)
  }
}),{transparent:false,depthWrite:true})
const face=decal(canvasMap(512,768,(c,w,h)=>{
  c.translate(w/2,h/2)
  c.beginPath()
  plate.forEach(([x,y],i)=>c[i?'lineTo':'moveTo'](x*640,-y*640))
  c.closePath()
  c.fillStyle='#fffae6';c.shadowColor='#0008';c.shadowOffsetX=-8;c.shadowOffsetY=9;c.fill()
  c.shadowColor='transparent';c.clip()
  c.strokeStyle='#818477';c.lineWidth=3
  for(let i=2;i<6;i++){
    c.beginPath();c.arc(0,0,i*38,0,7);c.stroke()
  }
  c.strokeStyle='#332c28';c.lineWidth=4;c.stroke()
  for(const y of [0,-227]){
    for(const [i,d] of (y?[44,27,20]:[77,52,43,19,13]).entries()){
      c.beginPath();c.arc(0,y,d,0,7);c.fillStyle=i%2?'#fff7de':'#d22418';c.fill()
    }
  }
}),{alphaTest:.5,transparent:false,depthWrite:true,emissive:0x25201a})
const holeMat=decal(canvasMap(64,64,c=>{
  for(const [r,color] of [[32,'#f2a329'],[21,'#fff5bc'],[16,'#161516']]){
    c.fillStyle=color;c.beginPath();c.arc(32,32,r,0,7);c.fill()
  }
}))
export class Targets{
  constructor(scene) {
    this.boards=new Map()
    for(let i=-2;i<=2;i++){
      const root=group(scene)
      const rack=group(root)
      shade(rack,0,0,2,1)
      box(rack,0,.07,0,1.35,.14,.48,rail)
      box(rack,0,.17,0,.84,.13,.28,rust)
      for(const side of [-1,1]){
        const x=side*.41
        box(rack,x,1.2,0,.065,2.3,.085,rust)
        box(rack,x,.25,0,.077,.28,.1,yellow)
        box(rack,side*.5,.11,.253,.16,.056,.018,yellow)
      }
      box(rack,0,centreY,0,.98,1.44,.092,rail)
      quad(rack,0,centreY,.05,.94,1.4,board)
      quad(rack,0,centreY,.06,.8,1.2,face)
      box(rack,0,2.26,0,.91,.285,.086,rail)
      quad(rack,0,2.27,.05,.82,.26,label('0'+(i+3),'#292e2f','#ffe8ac'))
      box(rack,0,2.42,0,.95,.046,.105,yellow)
      const active=box(rack,0,2.53,0,.84,.12,.12,new T.MeshBasicMaterial({color:0xff6600}))
      batch(rack)
      this.boards.set(i,{root,active,marks:[],flash:0,casters:[]})
      rack.traverse(o=>{if(o.castShadow)this.boards.get(i).casters.push(o)})
    }
  }
  reset(){
    for(const b of this.boards.values()){
      b.marks.forEach(h=>b.root.remove(h));b.marks.length=0
      b.flash=0
    }
  }
  mark(hit,t) {
    const o=this.boards.get(hit.index)
    if(Math.abs(hit.dx)<.47&&Math.abs(hit.dy)<.7){
      const h=o.marks.length>=30?o.marks.shift():quad(o.root,0,0,.069,.031,.031,holeMat)
      h.position.set(hit.dx,hit.dy+centreY,.07)
      o.marks.push(h)
    }
    if(hit.zone)o.flash=t+.13
  }
  update(indices,mode,d,t,speed,motion){
    for(const [i,b] of this.boards){
      b.root.visible=indices.includes(i)
      for(const o of b.casters)o.castShadow=mode!==1
      if(!b.root.visible)continue
      b.root.position.set(laneX(i,mode,d,t,speed,motion),0,-d-.06)
      b.active.visible=mode===2||t<b.flash
      b.active.material.color.setHex(t<b.flash?0x83ff75:0xff6c19)
    }
  }
}
