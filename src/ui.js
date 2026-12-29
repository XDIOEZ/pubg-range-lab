import {weapons,modes,motionNames,distances,rpm,modifiers,cm360,travel,drop,damage,plate,zoneName,degree} from './ballistics.js'
import {defaults,Session} from './session.js'
import {equipment,tuneRows} from './equipment.js'
import {opticName,zoomFov} from './arsenal.js'
import {reviewTip} from './review.js'
import {excludedWeapons} from './catalog.js'
export const $=s=>document.querySelector(s)
const paths={
 battle:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6zM8 12h8M12 8v8',
 listen:'M3 16v-4a9 9 0 0 1 18 0v4M3 13h4v8H5q-2 0-2-2zm18 0h-4v8h2q2 0 2-2z',
 camera:'M3 7h4l2-3h6l2 3h4v13H3ZM12 10a3.5 3.5 0 1 0 .01 0',
 fixed:'M12 2a10 10 0 1 0 .01 0 M12 6a6 6 0 1 0 .01 0 M12 10a2 2 0 1 0 .01 0',
 move:'M15 5a7 7 0 1 0 .01 0 M15 10a2 2 0 1 0 .01 0 M2 7h4 M1 12h4 M2 17h4',
 switch:'M13 3h8v8h-8zM3 13h8v8H3zM3 9V6h6m6 12h6v-3',
 db:'M4 6a8 3.5 0 1 0 16 0 8 3.5 0 1 0-16 0M4 6v12a8 3.5 0 0 0 16 0V6M4 12a8 3.5 0 0 0 16 0',
 volume:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14',
 mute:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6',
 settings:'M10 2h4l.6 2.5 2.3 1.3 2.5-.7 2 3.5-1.9 1.8v3l1.9 1.9-2 3.5-2.5-.7-2.3 1.4L14 22h-4l-.6-2.5-2.3-1.4-2.5.7-2-3.5 1.9-1.9v-3L2.6 8.6l2-3.5 2.5.7 2.3-1.3zM12 8.5a3.5 3.5 0 1 0 .01 0',
 full:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',exit:'M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6',
 reset:'M3 11a9 9 0 1 1 2.5 7M3 4v7h7',range:'M2 4v5m0-5h5m10 0h5v5M2 15v5h5m10 0h5v-5M2 12h20M7 10v4m5-5v6m5-5v4',
 minus:'M5 12h14',plus:'M5 12h14M12 5v14',down:'M6 9l6 6 6-6',play:'M5 3l15 9-15 9z',
 gear:'M3 6h3m4 0h11M3 12h10m4 0h4M3 18h5m4 0h9M6 4h4v4H6zM13 10h4v4h-4zM8 16h4v4H8z',
 close:'M5 5l14 14M19 5 5 19',chart:'M4 20V9h3v11H4zm7 0V4h3v16h-3zm7 0v-7h3v7h-3z',
 left:'M12 2a7.5 7.5 0 0 0-7.5 7.5v5a7.5 7.5 0 0 0 15 0v-5A7.5 7.5 0 0 0 12 2zm0 0v9H5M8 6v2',
 right:'M12 2a7.5 7.5 0 0 0-7.5 7.5v5a7.5 7.5 0 0 0 15 0v-5A7.5 7.5 0 0 0 12 2zm0 0v9h7m-3-5v2'
}
export const icon=s=>'<svg viewBox="0 0 24 24" stroke="currentColor" fill="'+(s==='play'?'currentColor':'none')+'" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true"><path d="'+paths[s]+'"/></svg>'
export function icons() {
  document.querySelectorAll('i[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon))
  $('#modes').innerHTML=modes.map((m,i)=>'<button data-mode="'+i+'">'+icon(['fixed','move','switch','battle'][i])+m+'</button>').join('')+
    '<button id="listen">'+icon('listen')+'听声辨位</button>'
}
const number=n=>Number(n.toFixed(2))
const line=items=>'<div class="line">'+items.map(([k,v])=>'<div><strong>'+v+'</strong>'+k+'</div>').join('')+'</div>'
const button=(key,i,txt,selected)=>'<button data-key="'+key+'" data-value="'+i+'" class="'+(i===selected?'on':'')+'" aria-pressed="'+(i===selected)+'">'+txt+'</button>'
const picks=(key,names,chosen,cls='')=>'<div class="group '+cls+'">'+names.map((n,i)=>button(key,i,n,chosen)).join('')+'</div>'
const row=(key,name,v,min,max,step=1)=>'<div class="row"><label for="'+key+'">'+name+'</label><input type="range" aria-label="'+name+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'" data-field="'+key+'"><input id="'+key+'" type="number" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'" data-field="'+key+'"></div>'
const link=(url,name)=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+name+'</a>'
const table=(names,rows,selected)=>'<table><tr>'+names.map(n=>'<th>'+n+'</th>').join('')+'</tr>'+rows.map((r,i)=>'<tr class="'+(i===selected?'active':'')+'">'+r.map(d=>'<td>'+d+'</td>').join('')+'</tr>').join('')+'</table>'
const titles={target:'靶位设置',input:'灵敏度与设置',data:'数据来源',gun:'枪械与配装',tune:'后坐力校准',review:'弹着点复盘'}
const directions={gun:'更换配装会开启新一轮',target:'调整靶位后开始新一轮',input:'设置自动保存在当前浏览器',data:'非官方练习工具 · 2026 年 12 月数据',review:'弹着图显示最近 42 发，统计覆盖本轮全部射击',tune:'模拟角度可调，暂无官方逐发角度表'}
export function showPanel(page,g){
  const {p,w,kit:k,d,stats:s}=g
  $('#panel').dataset.page=page
  $('#heading').textContent=titles[page];$('#foot').textContent=directions[page]
  $('#done').textContent=page==='review'&&g.finished?'再练一轮':'完成'
  const root=$('#content')
  $('#returnGun').hidden=page!=='tune'&&page!=='data'
  if(page==='gun'){
    root.innerHTML=equipment(g)
  }else if(page==='tune'){
    root.innerHTML=tuneRows(g,row)
    drawPattern(g)
  }else if(page==='target'){
    root.innerHTML='<h3>训练模式</h3>'+picks('mode',modes,p.mode)+
      (p.mode===1?'<h3>移动轨迹</h3>'+picks('motion',motionNames,p.motion)+row('speed','移速（米/秒）',p.speed,1,8,.5)+
      '<h3>单轮时长</h3>'+picks('seconds',['不限时','30 秒','60 秒'],p.duration/30):'')+
      (p.mode===3?'<p class="hint">两波共 5 名对手。橙色提示表示对方即将开火。C 蹲在掩体后隐蔽，A / D 横移，换枪会重开本轮。对手射击节奏和伤害为训练设定。</p>':'')+
      '<h3>靶距（米）</h3>'+picks('range',distances.slice(0,p.mode===3?4:undefined).map(x=>x+' m'),distances.indexOf(g.d))+
      '<h3>头盔与防弹衣</h3>'+picks('armor',['无护甲','一级','二级','三级'],p.armor)+
      '<h3>瞄具归零（准星与弹着点重合的距离）</h3>'+picks('zeroIndex',['无归零','100 米','200 米','300 米'],p.zero/100)+
      line([['飞行时间',Math.round(travel(w,d)*1000)+' ms'],['低于准星',number(drop(w,d,p.zero)*100)+' cm'],['中胸伤害',number(damage(w,d,'body',p.armor))],['头部伤害',number(damage(w,d,'head',p.armor))]])+
      '<p class="hint">负数表示落点高于准星。训练靶分头、颈、上胸、中胸、腹、腰六区，护甲不损耗。</p>'
  }else if(page==='input'){
    root.innerHTML='<h3>端游鼠标设置</h3>'+row('dpi','鼠标 DPI',p.dpi,100,16000,50)+row('fov','水平视野（°）',p.fov,80,103)+row('sens','常规灵敏度',p.sens,0,100)+row('vertical','垂直灵敏度',p.vertical,.5,2,.01)+
      '<h3>分镜灵敏度</h3>'+scopes.map((name,i)=>row('s'+i,name,p.scoped[i],0,100)).join('')+
      '<h3>实测校准</h3><p id="cm" class="hint"></p>'+
      '<div class="row"><label for="measured">常规转一圈（厘米）</label><input id="measured" type="number" min="1" max="500" step=".01" placeholder="选填"><button class="minor" style="margin:0" id="applyCm">校准</button></div>'+
      '<p class="hint">填入你在端游里不开镜转一整圈的鼠标行程。校准系数同步应用到各倍镜，留空校准可恢复估算。</p>'+
      '<h3>靶场模拟</h3>'+row('calibration','后坐力倍率',p.calibration,0,2,.05)+row('volume','音效（%）',p.volume,0,100)+
      '<p class="hint">DPI 用于估算鼠标转一圈的移动距离。垂直灵敏度只改变上下视角，后坐力倍率单独控制枪口跳动。</p><button class="minor" id="restore">恢复默认设置</button>'
    $('#restore').onclick=()=>{
      for(const key of ['dpi','fov','sens','vertical','scoped','calibration','volume','mouseScale'])p[key]=structuredClone(defaults[key])
      showPanel(page,g)
    }
    $('#applyCm').onclick=()=>{
      const field=$('#measured')
      if(!field.reportValidity())return
      p.mouseScale=field.value?cm360(p.sens,p.fov,p.dpi)/field.valueAsNumber:1
      field.value=''
      updateCm(p)
    }
    updateCm(p)
  }else if(page==='review'){
    root.innerHTML=(g.combat?'<h3>'+(g.finished?(g.combat.kills===5?'训练完成':'训练结束'):'实战进度')+' · 击倒 '+g.combat.kills+' / 5 · 剩余生命 '+g.combat.health+'</h3>':'')+
      line([['命中率',s.shots?Math.round(s.hits/s.shots*100)+'%':'—'],['命中 / 射击',s.hits+' / '+s.shots],['爆头',s.heads],['累计伤害',number(s.total)]])+
      (p.mode===1?'<p>'+motionNames[p.motion]+' · '+number(s.elapsed)+' 秒 · 跟枪覆盖率 '+(s.elapsed?Math.round(100*s.tracked/s.elapsed):0)+'%</p>':'')+
      (s.compare?'<p class="hint" id="comparison"></p>':'')+
      '<p class="tip">'+(w.utility?'本次为道具模拟，独立统计命中，不计伤害。':reviewTip(s))+'</p>'+
      '<canvas id="plot" width="960" height="480"></canvas><p class="hint">'+(s.shots?'红色为头部，黄色为其他命中，灰色为脱靶。坐标相对各靶胸心，超出画面的点显示在边缘。':'先开火，再按 Esc 查看落点。')+'</p>'+
      (s.log.length?table(['弹序','命中区域','横偏 cm','纵偏 cm','伤害'],s.log.slice(-5).reverse().map(a=>[a.number,zoneName[a.zone]||'脱靶',number(a.dx*100),number(a.dy*100),number(a.amount)])):'')+
      '<button class="minor" id="newRound">清空本轮记录</button>'
    if(s.compare)$('#comparison').textContent=s.compare
    plot(s.log)
  }else{
    const [v,h]=modifiers(w,k)
    const db='https://pubgplanet.com/wiki/weapons/'
    const ref=w.source||(p.gun<7?db+(w.planet||w.slug):'https://pubg.innerpulse.net/weapons/'+w.slug+'/')
    root.innerHTML='<h3>'+link(ref,w.name+' · 查看来源')+'</h3>'+
      line([['单颗伤害',w.damage],['发 / 分钟',w.simulatedSpeed?'—':rpm(w)],['初速 m/s',w.simulatedSpeed?'—':w.speed],['弹丸 / 发',w.pellets||1]])+
      '<p class="hint">'+(w.note||'')+' '+(w.simulatedSpeed?'':('每发间隔 '+number(w.interval)+' 毫秒。'))+
      '首批七枪以 PUBG Planet 27400265 为基准，扩展数据参考 '+link('https://pubg.innerpulse.net/weapons/','PUBG Almanac')+'。'+
      '特殊道具只模拟效果。未列入可用武器的项目包括 '+excludedWeapons.join('、')+'。</p>'+
      '<h3>'+w.name+' · 当前靶距 '+d+' 米</h3>'+
      table(['距离','飞行时间','水平发射下坠','中胸伤害'],[50,100,200,300].map(m=>[m+' m',Math.round(1000*travel(w,m))+' ms',number(drop(w,m,0)*100)+' cm',number(damage(w,m,'body',p.armor))]),[50,100,200,300].indexOf(d))+
      '<p class="hint">时间按 '+link('https://pubg.gs/weapons/','pubg.gs')+' 分段表或速度曲线插值，下坠按模拟重力和飞行时间计算。Beryl 与 Kar98k 的曲线起点和初速存在差异。实际落点另计归零和射程。</p>'+
      '<h3>后坐力与校准</h3><p class="hint">垂直 / 水平速度原始字段 '+w.kick[0]+' / '+w.kick[1]+'，'+('站姿系数 '+(w.recoil?.stand??1)+'，蹲姿系数 '+w.kick[4])+'。当前配件垂直 / 水平系数 '+number(v)+' / '+number(h)+'。'+
      '参考 '+link('https://pubg.innerpulse.net/weapons/','PUBG Almanac')+' 的配件、换弹与瞄具数据，以及官方 '+link('https://www.pubg.com/en/news/9926','41.1 握把调整')+'。</p>'+
      '<p class="hint">'+(w.horizontal?.length?'本枪使用 '+w.horizontal.length+' 个公开后坐曲线采样点，按相对变化模拟左右偏移。':'本枪没有完整横向曲线，偏移按已有字段估算。')+
      '没有可核验的完整逐发后坐力算法。上跳角度、横向随机、回正、散布、部分换弹和开镜过渡均为模拟。可在配装面板逐枪校准。</p>'+
      '<p class="hint">灵敏度按 '+link('https://www.reddit.com/r/PUBATTLEGROUNDS/comments/1jb1fb6/','玩家测算')+' 换算，浏览器输入可能有偏差。纸靶区域边界是近似划分。</p>'+
      '<h3>GitHub 实现参考</h3><p class="hint">'+[['Swaggy-nick/pubg-aim-trainer/blob/main/pc.html','快捷切镜'],['whj1677/pubg-sensitivity-lab','跟枪计时'],['Lokx-x/pubg-sensitivity-calculator','灵敏度换算'],['okanon/pubg-damage-calculator','分区伤害']].map(([repo,name])=>link('https://github.com/'+repo,name)).join(' · ')+'</p>'+
      '<p class="hint">场景使用 '+['rock_ground_02','concrete','kloofendal_48d_partly_cloudy'].map((id,i)=>link('https://polyhaven.com/a/'+id,['地表','混凝土','天空'][i])).join('、')+'（Poly Haven，CC0）。</p>'
  }
}
export function updateCm(p){
  const k=p.kits[p.gun].scope
  $('#cm').textContent='转一圈约需移动鼠标 '+number(cm360(p.sens,p.fov,p.dpi)/p.mouseScale)+' 厘米，'+opticName(weapons[p.gun],k)+'约 '+number(cm360(p.scoped[k],zoomFov(weapons[p.gun],k),p.dpi)/p.mouseScale)+' 厘米'+(p.mouseScale===1?'（社区估算）':'（已校准）。')
}
// 与实时训练共用时间步和后坐模型，固定随机样本以比较参数。
export function drawPattern(g){
  const ctx=$('#pattern').getContext('2d')
  ctx.clearRect(0,0,940,350)
  ctx.strokeStyle='#394852';ctx.lineWidth=1;ctx.beginPath()
  for(let x=20;x<940;x+=30){ctx.moveTo(x,0);ctx.lineTo(x,350)}
  for(let y=15;y<350;y+=30){ctx.moveTo(0,y);ctx.lineTo(940,y)}
  ctx.stroke();ctx.font='20px Arial'
  let seed=720
  const sim=new Session({...g.p,mode:0,range:2,zero:0},()=>{},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296))
  sim.ads=true;sim.aim=1;sim.fireMode=g.fireMode
  const pitch=sim.pitch
  const count=Math.min(g.capacity,20)
  const scale=245/(g.w.rise*count+1)
  let top=0
  ctx.fillStyle='#cedce5'
  ctx.fillRect(456,319,28,2);ctx.fillRect(469,306,2,28)
  for(let i=0;i<count;i++){
    const lift=(sim.pitch-pitch)/degree
    ctx.fillStyle='rgba(255,194,66,'+(.34+.66*(i+1)/count)+')'
    ctx.beginPath();ctx.arc(470+sim.yaw/degree*scale,320-lift*scale,5,0,Math.PI*2);ctx.fill()
    sim.fire();sim.advance(.04)
    top=Math.max(top,(sim.pitch-pitch)/degree)
    sim.advance(Math.max(0,sim.next-sim.t))
  }
  ctx.fillStyle='#f9d68c';ctx.fillText('模拟上扬 '+number(top)+'°',20,34)
}
function plot(log) {
  const ctx=$('#plot').getContext('2d')
  ctx.translate(480,240)
  ctx.strokeStyle='#52697455';ctx.lineWidth=1
  for(let x=-480;x<=480;x+=40){
    ctx.beginPath();ctx.moveTo(x,-240);ctx.lineTo(x,240);ctx.moveTo(-480,x);ctx.lineTo(480,x);ctx.stroke()
  }
  ctx.beginPath();plate.forEach(([x,y])=>ctx.lineTo(x*400,-y*400));ctx.closePath()
  ctx.fillStyle='#32414a';ctx.fill()
  ctx.strokeStyle='#f6f9fa66';ctx.lineWidth=2;ctx.stroke()
  for(const r of [40,80]){ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke()}
  for(const a of log.flatMap(b=>b.pellets||[b])){
    ctx.beginPath();ctx.arc(Math.min(471,Math.max(-471,a.dx*400)),Math.min(231,Math.max(-231,-a.dy*400)),8,0,Math.PI*2)
    ctx.fillStyle=a.zone==='head'?'#ff6649':a.zone?'#ffc242':'#b0baca';ctx.fill()
    ctx.strokeStyle='#050f17';ctx.stroke()
  }
}
