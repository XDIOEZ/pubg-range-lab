import * as T from 'three'
import {canvasMap,randomSeq} from './mesh.js'

const rng=randomSeq(1675)
const clamp=v=>Math.min(1,Math.max(0,v))

function texture(smoke){
  return canvasMap(128,128,c=>{
    function puff(x,y,r,color){
      const g=c.createRadialGradient(x,y,0,x,y,r)
      g.addColorStop(0,color)
      g.addColorStop(1,'#ffffff00')
      c.fillStyle=g
      c.fillRect(x-r,y-r,2*r,2*r)
    }
    puff(64,64,64,smoke?'#ffffff8a':'#ffffffce')
    if(!smoke){puff(64,64,25,'#fff');puff(64,64,10,'#fff');return}
    for(let i=0;i<94;i++){
      const a=i*2.4,d=Math.sqrt(rng())*41
      puff(64+d*Math.sin(a),64+d*Math.cos(a),8+rng()*15,'#ffffff4a')
    }
  })
}
function sprite(root,map,color,glow=true){
  const material=new T.SpriteMaterial({map,color,depthWrite:false,fog:!glow,
    blending:glow?T.AdditiveBlending:T.NormalBlending})
  const s=new T.Sprite(material)
  root.add(s)
  return s
}

function smoke(root,map){
  const clouds=Array.from({length:20},(_,i)=>({
    s:sprite(root,map,i%3===1?0xf0f1eb:0xbac2ca,false),
    delay:(i<10?0:3)+rng()*.45,dx:(rng()-.5)*4,dy:rng()*1.8,dz:rng()*.68
  }))
  return age=>{
    for(const {s,delay,dx,dy,dz} of clouds){
      const t=age-delay
      s.visible=t>=0&&t<5.5
      if(!s.visible)continue
      const f=1-Math.exp(-t*2)
      s.position.set(dx*f+t*.16,dy*f+t*.17,dz*f)
      s.scale.setScalar(.15+2*f+t*.4)
      s.material.rotation=t*dx*.16
      s.material.opacity=.81*clamp(t*5)*clamp((5.5-t)*.53)
    }
    return age<9
  }
}
function flare(root,map){
  const trail=Array.from({length:18},(_,i)=>sprite(root,map,i===0?0xfff6b5:0xff2611))
  return age=>{
    trail.forEach((s,i)=>{
      const t=age-i*.033
      s.visible=t>=0
      if(!s.visible)return
      s.position.set(.16*Math.sin(t*2.1),2.7*(1-Math.exp(-2.9*t))-.19*t,0)
      s.scale.setScalar(i===0?.34:i===1?1.65:.16)
      s.material.opacity=clamp(4.3-age)*(1-i/trail.length)
    })
    return age<4.3
  }
}
function arc(root,map){
  const glow=sprite(root,map,0x40bfff)
  const vertices=new T.BufferAttribute(new Float32Array(6*7*10),3)
  const geometry=new T.BufferGeometry().setAttribute('position',vertices)
  const streaks=new T.LineSegments(geometry,new T.LineBasicMaterial({color:0xb9fcff,transparent:true,depthWrite:false}))
  streaks.frustumCulled=false
  root.add(streaks)
  let step=-1
  return age=>{
    if(step!==Math.floor(age*24)){
      step=Math.floor(age*24)
      let k=0
      for(let i=0;i<7;i++){
        const a=i*.898+rng()*.42
        let x=0,y=0
        for(let j=1;j<=10;j++){
          vertices.setXYZ(k++,x,y,0)
          x=j*.056*Math.cos(a)+(rng()-.5)*.115
          y=j*.056*Math.sin(a)+(rng()-.5)*.115
          vertices.setXYZ(k++,x,y,0)
        }
      }
      vertices.needsUpdate=true
    }
    glow.scale.setScalar(1.42+age)
    glow.material.opacity=streaks.material.opacity=clamp((.46-age)*3.2)
    return age<.46
  }
}

// 效果只随训练时钟推进，暂停不计时。每组仅共享本组贴图，结束或重置后释放。
export class UtilityFx{
  constructor(scene){
    this.scene=scene
    this.effects=[]
  }
  show(w,point,t){
    const root=new T.Group()
    root.position.set(point.x,Math.max(.04,point.y),point.z+.08)
    const isSmoke=w.slug==='m79'
    const map=texture(isSmoke)
    const tick=(isSmoke?smoke:w.slug==='flare-gun'?flare:arc)(root,map)
    this.scene.add(root)
    tick(0)
    this.effects.push({root,map,tick,t})
  }
  clear(){while(this.effects.length)this.remove(this.effects.length-1)}
  remove(i){
    const [{root,map}]=this.effects.splice(i,1)
    root.removeFromParent()
    for(const ob of root.children){
      if(ob.isLineSegments)ob.geometry.dispose()
      ob.material.dispose()
    }
    map.dispose()
  }
  update(t){
    for(let i=this.effects.length-1;i>=0;i--){
      const fx=this.effects[i]
      if(!fx.tick(t-fx.t))this.remove(i)
    }
  }
}
