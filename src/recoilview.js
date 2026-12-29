import {Session} from './session.js'
import {capacity,degree} from './ballistics.js'
import {kitFor} from './arsenal.js'

// 两条曲线复用游戏的开火时序与随机样本，排除鼠标输入和校准预览本身的影响。
function series(g,kit,pose,count,baseline){
  let seed=720
  const kits=g.p.kits.slice()
  kits[g.p.gun]=kit
  const p={...g.p,mode:0,range:2,layout:2,endless:1,posture:1,fixedSeconds:0,autoReload:0,kits}
  if(baseline){p.calibration=1;p.tuning={}}
  const sim=new Session(p,()=>{},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296))
  if(pose)sim.stance(pose)
  sim.centre();sim.ads=true;sim.aim=1;sim.fireMode=g.fireMode
  const {yaw,pitch}=sim,points=[{x:0,y:0}]
  for(let i=0;i<count;i++){
    sim.fire()
    sim.advance(Math.min(.05,sim.next-sim.t))
    points.push({x:(sim.yaw-yaw)/degree,y:(sim.pitch-pitch)/degree})
    sim.advance(sim.next-sim.t)
  }
  return points
}
export function recoilPreview(g,pose){
  const stock=kitFor(g.w)
  const count=Math.min(g.capacity,capacity(g.w,stock.mag),20)
  const base=series(g,stock,'',count,true)
  const current=series(g,g.kit,pose,count,false)
  return {base,current,count}
}
export function drawPattern(g){
  const canvas=document.getElementById('pattern'),ctx=canvas.getContext('2d')
  const {current,base,count}=recoilPreview(g,document.getElementById('previewPose').value)
  const all=[...base,...current]
  const top=Math.max(.5,...all.map(p=>p.y)),low=Math.min(0,...all.map(p=>p.y))
  const width=Math.max(1,...all.map(p=>Math.abs(p.x)))
  const scale=Math.min(270/(top-low),360/width,130)
  const xy=p=>[470+p.x*scale,320-(p.y-low)*scale]
  ctx.clearRect(0,0,940,350)
  ctx.strokeStyle='#253443';ctx.lineWidth=1;ctx.beginPath()
  const cell=[.25,.5,1,2,5,10].find(n=>n*scale>=30)||20
  const step=cell*scale
  for(let x=470%step;x<940;x+=step){ctx.moveTo(x,0);ctx.lineTo(x,350)}
  for(let y=(320+low*scale)%step;y<350;y+=step){ctx.moveTo(0,y);ctx.lineTo(940,y)}
  ctx.stroke()
  const line=(points,color,dash)=>{
    ctx.beginPath()
    for(const p of points)ctx.lineTo(...xy(p))
    ctx.lineWidth=3;ctx.strokeStyle=color;ctx.setLineDash(dash);ctx.stroke()
    ctx.fillStyle=color
    for(const [i,p] of points.entries())if(i){
      ctx.globalAlpha=.4+.6*i/count
      ctx.beginPath();ctx.arc(...xy(p),dash.length?8:5.5,0,Math.PI*2);ctx.fill()
    }
    ctx.globalAlpha=1
    return Math.max(...points.map(p=>p.y)).toFixed(2)+'°'
  }
  const normal=line(base,'#a6b9c6',[6,4]),actual=line(current,'#ffc242',[])
  const [x,y]=xy(current[0])
  ctx.fillStyle='#edf3f7';ctx.fillRect(x-12,y-1,24,2);ctx.fillRect(x-1,y-12,2,24)
  ctx.font='bold 23px Arial,sans-serif'
  ctx.fillStyle='#a6b9c6';ctx.fillText('基础站姿   '+normal,22,35)
  ctx.fillStyle='#ffc242';ctx.fillText('当前配置   '+actual,22,69)
  ctx.fillStyle='#bdc8cd';ctx.font='21px Arial,sans-serif'
  ctx.fillText(cell+'° / 格',813,325)
  canvas.setAttribute('aria-label','基础站姿最大模拟上扬 '+normal+'，当前配置 '+actual)
}
