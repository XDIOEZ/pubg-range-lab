import {samplePose} from './pose.js'
import {bodyCentre} from './hitbody.js'

const clamp=(x,min,max)=>Math.max(min,Math.min(max,x))
const cards=[['stand','站姿',286],['crouch','蹲姿',286],['prone','卧姿',388]]

// 站立取正面，蹲姿斜向展示膝盖，卧姿取侧面。各栏以胸心为原点。
function silhouette(stance){
  const yaw=stance==='prone'?Math.PI/2:stance==='crouch'?2.45:Math.PI
  const pose=samplePose(stance,0),centre=bodyCentre(pose,yaw)
  const project=p=>({
    x:p.x*Math.cos(yaw)+p.z*Math.sin(yaw)-centre.x,y:centre.y-p.y,
    localX:p.x-pose.chest.x,localZ:p.z-pose.chest.z
  })
  return pose.capsules.map(({a,b,r,zone})=>({a:project(a),b:project(b),r,zone}))
}

// 在实际朝向选最近的同类骨段，再移到统一姿态下对应的位置。复盘表保留原始偏移。
function marker(parts,x,y,zone,yaw,flip){
  const c=Math.cos(yaw),s=Math.sin(yaw)
  let best=Infinity,px=x*flip,py=y
  for(const {a,b,r,zone:name} of parts){
    if(zone!==name)continue
    const from=a.localX*c+a.localZ*s
    const u=b.localX*c+b.localZ*s-from,v=b.y-a.y
    const t=clamp(((x-from)*u+(y-a.y)*v)/(u*u+v*v||1),0,1)
    const dx=x-from-t*u,dy=y-a.y-t*v
    const d=Math.hypot(dx,dy)
    if(d>=best)continue
    best=d
    const k=d>r*.82?r*.82/d:1
    px=a.x+t*(b.x-a.x)+flip*dx*k;py=a.y+t*v+dy*k
  }
  return {x:px,y:py}
}

function drawCard(ctx,stance,title,w,shots,selected){
  const parts=silhouette(stance)
  const hits=shots.filter(s=>s.pellets?s.pellets.some(p=>p.stance===stance&&p.zone):s.zone).length
  ctx.fillStyle='#0d171e';ctx.fillRect(0,0,w,480)
  ctx.fillStyle='#182832';ctx.fillRect(0,0,w,68)
  ctx.textBaseline='middle';ctx.textAlign='left'
  ctx.font='bold 30px "Microsoft YaHei",sans-serif'
  ctx.fillStyle='#edf3f6';ctx.fillText(title,20,35)
  ctx.textAlign='right';ctx.font='600 26px "Microsoft YaHei",sans-serif'
  ctx.fillStyle=hits?'#ffc242':'#a9bac5';ctx.fillText('命中 '+hits+'/'+shots.length,w-20,35)
  const left=Math.min(...parts.map(({a,b,r})=>Math.min(a.x,b.x)-r))
  const right=Math.max(...parts.map(({a,b,r})=>Math.max(a.x,b.x)+r))
  const top=Math.min(...parts.map(({a,b,r})=>Math.min(a.y,b.y)-r))
  const bottom=Math.max(...parts.map(({a,b,r})=>Math.max(a.y,b.y)+r))
  const scale=Math.min((w-50)/(right-left),332/(bottom-top))
  const cx=(w-scale*(right+left))/2,cy=258-scale*(bottom+top)/2

  // 每格 20 厘米，在三个不同缩放比例下仍可读出误差。
  const step=.2*scale
  ctx.strokeStyle='#20313c';ctx.lineWidth=1.5;ctx.beginPath()
  for(let x=cx%step;x<w;x+=step){ctx.moveTo(x,68);ctx.lineTo(x,480)}
  for(let y=68+(cy-68)%step;y<480;y+=step){ctx.moveTo(0,y);ctx.lineTo(w,y)}
  ctx.stroke()
  ctx.strokeStyle='#3b5361';ctx.beginPath()
  ctx.moveTo(cx,68);ctx.lineTo(cx,480);ctx.moveTo(0,cy);ctx.lineTo(w,cy);ctx.stroke()
  ctx.fillStyle='#0a1117';ctx.fillRect(w-2,0,2,480)
  ctx.lineCap='round'
  for(const edge of [true,false]){
    ctx.strokeStyle=edge?'#a3b5bc':'#485f6c'
    for(const {a,b,r} of parts){
      ctx.lineWidth=2*r*scale+(edge?5:0)
      ctx.beginPath()
      ctx.moveTo(cx+a.x*scale,cy+a.y*scale)
      ctx.lineTo(cx+b.x*scale,cy+b.y*scale)
      ctx.stroke()
    }
  }
  ctx.textAlign='left';ctx.font='23px Arial,sans-serif'
  ctx.fillStyle=ctx.strokeStyle='#b7c8d1';ctx.lineWidth=2.5
  ctx.beginPath()
  ctx.moveTo(22,450);ctx.lineTo(22,462);ctx.moveTo(22,456);ctx.lineTo(22+step,456)
  ctx.moveTo(22+step,450);ctx.lineTo(22+step,462);ctx.stroke()
  ctx.fillText('20 cm',33+step,457)
  const dots=[]
  for(const shot of shots){
    for(const p of shot.pellets?.length?shot.pellets:[shot]){
      if(p.index===-1||!Number.isFinite(p.dx)||!Number.isFinite(p.dy)||(p.stance??shot.stance??'stand')!==stance)continue
      const yaw=p.yaw??shot.yaw??Math.PI
      const flip=stance==='prone'&&Math.sin(yaw)<0?-1:1
      const {x,y}=marker(parts,p.dx,-p.dy,p.zone,yaw,flip)
      dots.push({x:clamp(cx+x*scale,13,w-13),y:clamp(cy+y*scale,81,430),
        recent:shot===selected,r:shot.pellets?.length?5.7:8.5,layer:p.zone==='head'?2:p.zone?1:0})
    }
  }
  ctx.strokeStyle='#07121a'
  for(const {x,y,r,layer,recent} of dots.sort((a,b)=>Number(a.recent)-Number(b.recent)||a.layer-b.layer)){
    ctx.globalAlpha=selected&&!recent?.39:1
    ctx.fillStyle=['#b9c4cd','#ffc242','#ff5845'][layer]
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.stroke()
    if(recent){
      ctx.save();ctx.strokeStyle='#ffffff';ctx.lineWidth=3
      ctx.beginPath();ctx.arc(x,y,r+4,0,Math.PI*2);ctx.stroke()
      ctx.restore()
    }
  }
  ctx.globalAlpha=1
  return title+'命中 '+hits+' / '+shots.length
}

export function plotHumans(canvas,log,highlight=false){
  const ctx=canvas.getContext('2d')
  ctx.save()
  ctx.scale(canvas.width/960,canvas.height/480)
  const labels=cards.map(([stance,title,w])=>{
    const shots=log.filter(s=>s.pellets?s.pellets.some(p=>p.stance===stance):s.index!==-1&&(s.stance??'stand')===stance)
    const label=drawCard(ctx,stance,title,w,shots,highlight?log.at(-1):null)
    ctx.translate(w,0)
    return label
  })
  ctx.restore()
  canvas.setAttribute('aria-label',labels.join('，'))
}
