import * as T from 'three'
import {Session,defaults} from './session.js'
import {weapons,motionNames,distances,gain,degree,lerp,clamp,zoneName} from './ballistics.js'
import {icons,icon,$,showPanel,updateCm,drawPattern} from './ui.js'
import {ThirdPerson} from './thirdperson.js'
import {Arena} from './arena.js'
import {restore,ammoLabel,opticName,zoomFov,kitFor,slotKit,useSlot,modeNames,presetFor,presetNames} from './arsenal.js'
import {equipment} from './equipment.js'
import {openListening} from './listen.js'
import {UtilityFx} from './utilityFx.js'
import {groundHeight} from './grounds.js'
import {postureName,postures,trace} from './field.js'
import {setupOptic} from './optic.js'
import {landscape} from './valley.js'
import {Targets} from './targets.js'
import {Viewmodel} from './viewmodel.js'
import {audioOn,sound,enemyShot} from './audio.js'

const app=$('#app'),canvas=$('#scene'),panel=$('#panel')
const startVss=new URLSearchParams(location.search).get('drill')==='vss'
const storageKey='valley.range.v1'
const p=structuredClone(defaults)
try { restore(p,JSON.parse((startVss&&localStorage.getItem(storageKey+'.vss'))||localStorage.getItem(storageKey))) } catch {}
function selectVss(){
  Object.assign(p,{gun:weapons.findIndex(w=>w.slug==='vss'),range:distances.indexOf(300),mode:1,layout:0,posture:0,zero:300,duration:0})
}
let openScope=startVss
if(startVss)selectVss()
function save(){try{localStorage.setItem(startVss?storageKey+'.vss':storageKey,JSON.stringify(p))}catch{}}
// 枪模独立渲染，主相机保留远靶各图层的深度精度。
const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.14,1600)
let renderer
try{
  renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
}catch(error){
  $('#load p').textContent='请在开启硬件加速的 Chrome 或 Edge 浏览器中打开。靶场需要 WebGL 2。'
  throw error
}
renderer.autoClear=false
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate=false
renderer.shadowMap.needsUpdate=true
landscape(scene)
const targets=new Targets(scene),model=new Viewmodel(),s=new Session(p,event)
const third=new ThirdPerson(scene),arena=new Arena(scene),fx=new UtilityFx(scene)
const touch=matchMedia('(pointer:coarse)').matches
let active=false,free=false,opened='',feedbackEnd=0,last=performance.now(),dirty=true
let lastAspect=1,noticeUntil=0,killEnd=0,viewDepth=0
const keysDown=new Set(),aimPoint=new T.Vector3(),stick={x:0,y:0}
const stage=$('#altitude'),streak=$('#streak')
const pauseButton=document.createElement('button')
pauseButton.id='pause';pauseButton.textContent='暂停';pauseButton.hidden=true;pauseButton.style.display='none'
$('.actions').append(pauseButton)
if(touch){app.classList.add('touch');pauseButton.hidden=false;pauseButton.style.display='inline-flex'}
pauseButton.onclick=pause
icons()
function event(kind,r) {
  if(kind==='finish'){
    if(s.limit){
      // 仅对比训练条件相同的两轮，保留上一轮的配置与结果。
      const id=[s.limit,p.motion,s.d,p.speed,p.armor,p.zero,p.layout,p.posture].join('/')
      const a=s.stats
      const now={id,name:s.w.name+' · '+opticName(s.w,s.kit.scope),hits:a.hits,track:Math.round(100*a.tracked/s.limit)}
      const prev=p.lastRun
      if(prev?.id===id){
        const signed=n=>n>0?'+'+n:String(n)
        a.compare='对比上一轮（'+prev.name+'） · 命中数 '+signed(now.hits-prev.hits)+' · 跟枪覆盖率变化 '+signed(now.track-prev.track)+' 个百分点'
      }
      p.lastRun=now;save()
    }
    pause();openPage('review');return
  }
  if(kind==='enemy'){
    enemyShot(clamp((r.x-s.x)/5,-1,1))
    return
  }
  if(kind==='wave'){notify('第 2 波 · 新对手入场');return}
  sound(kind,s.w,r)
  if(kind==='impact'){
    if(r.beyond)notify('超过该武器模拟射程')
    else if(r.blocked&&r.index!==-1)notify('射线受到遮挡')
    else if(r.wrong)notify('瞄准黄色标记的训练员')
    else if(r.point)fx.show(s.w,r.point,s.t)
    if(r.down){
      const kills=s.combat?s.combat.kills:s.stats.kills
      streak.innerHTML='<span>'+s.w.name+' · '+Math.round(r.distance)+' 米</span><strong>'+kills+' 次击倒</strong>'
      killEnd=s.t+1.26
    }
    if(r.zone&&!s.w.utility){
      const color=r.zone==='head'?'#ff593f':'#fff'
      $('#hit').style.color=color
      $('#feedback').style.color=color
      $('#feedback').textContent=(r.zone==='head'?'爆头':zoneName[r.zone])+' '+Number(r.amount.toFixed(1))
      if(!r.down)$('#feedback').textContent+=' · '+Math.round(r.distance)+' m'
      feedbackEnd=s.t+.37
    }
  }
  hud()
}
function hud() {
  const a=s.stats
  $('#accuracy').textContent=a.shots?Math.round(100*a.hits/a.shots)+'%':'—'
  $('#shots').textContent=a.hits+' / '+a.shots
  $('#downs').textContent=s.combat?s.combat.kills:a.kills
  $('#total').textContent=Number(a.total.toFixed(1))
  $('#heads').textContent=a.heads
  $('#count').textContent=String(s.mag).padStart(2,'0')
  $('#count').style.color=s.mag<Math.min(6,s.capacity)?'#ff974d':''
  $('#fireMode').textContent=(s.prone?'卧姿 · ':s.crouch?'蹲姿 · ':'')+(s.w.fastInterval?Math.round(60000/s.interval)+' 发/分':modeNames[s.fireMode])
  $('#tc').setAttribute('aria-pressed',s.crouch)
  $('#tz').setAttribute('aria-pressed',s.prone)
  $('#tb').hidden=s.w.fireModes.length<2
  const list=$('#bullets')
  list.classList.toggle('dense',s.capacity>50)
  if(list.childElementCount!==s.capacity)list.innerHTML='<i></i>'.repeat(s.capacity)
  for(let i=0;i<s.capacity;i++)list.children[i].classList.toggle('used',i>=s.mag)
}
function overview(){
  $('#currentGun').textContent=s.w.name
  $('#caliber').textContent=ammoLabel(s.w)
  const preset=presetNames[presetFor(s.w,s.kit)]
  $('#kit').textContent=opticName(s.w,s.kit.scope)+' · '+(s.w.utility?'道具':(preset||'自定义')+'配装')
  $('#meters').textContent=s.d
  $('#less').disabled=s.d===distances[0]
  $('#more').disabled=s.d===distances[s.combat?3:distances.length-1]
  $('#camera span').textContent=p.third?'第三人称':'第一人称'
  $('#camera').setAttribute('aria-pressed',p.third)
  $('#shoulder').hidden=!p.third
  $('#shoulder').textContent=p.shoulder>0?'右肩':'左肩'
  $('#formation').hidden=!!s.combat
  $('#formation').innerHTML=icon('team')+'<span>'+(['全场','单排','单人'][p.layout])+' · '+(p.posture?postureName[postures[p.posture-1]]:'混合姿态')+'</span>'+icon('down')
  $('#track').hidden=p.mode!==1
  $('#track').textContent=motionNames[p.motion]+' · '+p.speed+' m/s · '+(p.duration?p.duration+' 秒':'自由')+'  ⚙'
  $('#clock').hidden=p.mode!==1||!active
  document.querySelectorAll('[data-mode]').forEach((b,i)=>{
    b.classList.toggle('on',i===p.mode);b.setAttribute('aria-pressed',i===p.mode)
  })
  $('#sound').innerHTML=icon(p.sound?'volume':'mute')
  $('#sound').title=p.sound?'关闭音效':'开启音效'
  $('#sound').setAttribute('aria-label',$('#sound').title)
  $('#start span').textContent=s.finished?'再练一轮':s.stats.elapsed?'继续训练':'开始训练'
  const keys=touch?[]:[['WASD','移动'],['Shift','跑步'],['left','射击'],['right','开镜'],['C','蹲起'],['Z','趴下'],['F','视角'],['R','换弹'],['V','切镜'],[active?'Esc':'Tab',active?'暂停':'配装']]
  $('#keys').innerHTML=touch?(active?'':'左侧移动，右侧滑动瞄准，按住开火键射击'):keys.map(([code,name])=>'<span class="'+(['Shift','R','V'].includes(code)?'optional':'')+'">'+(code==='left'||code==='right'?icon(code):'<kbd>'+code+'</kbd>')+name+'</span>').join('')
  hud();dirty=true
}
function equipModels(){
  setupOptic(s.w)
  model.equip(s.w,s.kit)
  third.equip(s.w,s.kit)
}
function setup(equip=false,keepPosition=equip) {
  if(p.mode===3&&s.w.utility){p.gun=0;equip=true}
  if(equip)equipModels()
  fx.clear()
  s.reset(keepPosition);feedbackEnd=0;killEnd=0;viewDepth=s.d
  renderer.shadowMap.needsUpdate=true
  $('#notice').textContent=''
  overview();save()
}
function notify(msg) {
  $('#notice').textContent=msg
  noticeUntil=performance.now()+1750
}
function resize(){
  const w=app.clientWidth,h=app.clientHeight
  lastAspect=w/h
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65,Math.sqrt(2950000/(w*h))))
  renderer.setSize(w,h,false)
  camera.aspect=lastAspect
  dirty=true
}
function currentFov(){return lerp(p.fov,zoomFov(s.w,s.kit.scope),s.aim)}
function draw() {
  const scoped=s.aim>.94&&s.kit.scope>0
  const ads=s.aim>.8
  const vh=currentFov()*degree
  camera.fov=2*Math.atan(Math.tan(vh*.5)/Math.max(1.12,lastAspect))/degree
  camera.position.set(s.x,s.y+s.floor,s.z)
  camera.rotation.set(s.pitch,-s.yaw,0,'YXZ')
  // 过肩镜头对齐瞄准方向上的人体。走到靶侧方或背后仍能正常回望。
  const depth=(active||p.third)?trace(s,s.yaw,s.pitch,true):0
  const meters=$('#meters')
  const reading=active&&depth?Math.round(depth/Math.cos(s.pitch)):s.d
  if(meters.textContent!==String(reading))meters.textContent=reading
  $('#distance').classList.toggle('measured',!!active&&!!depth)
  // 准星离开人物时延续上一次视距，避免镜头在相邻两排之间来回跳。
  if(depth)viewDepth=depth
  camera.getWorldDirection(aimPoint).multiplyScalar(viewDepth/Math.max(.12,Math.cos(s.pitch))).add(camera.position)
  const first=third.update(camera,s,p.third,p.shoulder,aimPoint)
  if(p.third&&s.aim<1){
    const pos=camera.position
    pos.x=clamp(pos.x,-23.72,23.72);pos.z=clamp(pos.z,-319.72,19.72)
    pos.y=Math.max(pos.y,groundHeight(pos.x,pos.z)+.22)
    camera.lookAt(aimPoint)
  }
  camera.updateProjectionMatrix()
  targets.update(s,camera,app.clientHeight)
  arena.update(camera,s,active)
  fx.update(s.t)
  if(p.mode===1&&active){
    const a=s.stats
    $('#clock').textContent=(s.limit?Math.ceil(s.limit-a.elapsed)+' s · ':'')+'跟枪 '+(a.elapsed?Math.round(a.tracked/a.elapsed*100):0)+'%'
  }
  stage.textContent=(s.floor<.01?'低地':s.floor>=3.39?'高台':'坡道')+' · '+s.floor.toFixed(1)+' m'
  streak.hidden=s.t>=killEnd
  $('#zeroHud').textContent=scoped?'归零 '+p.zero+' 米':''
  $('#zeroHud').hidden=!scoped
  renderer.clear()
  renderer.render(scene,camera)
  if(first)model.render(renderer,lastAspect,s.aim,s.kit.scope,s.kick,s.loading,third.sway??0,Math.max(0,1-(s.t-s.last)*30))
  app.classList.toggle('zoom',scoped)
  $('#scope').style.display=scoped?'block':'none'
  $('#sight').classList.toggle('ads',ads)
  $('#sight').style.setProperty('--gap',Math.round(6+8*s.kick+3*Math.abs(s.strafe))+'px')
  $('#hit').style.opacity=clamp((feedbackEnd-s.t-.18)*10,0,1)
  $('#feedback').style.opacity=clamp((feedbackEnd-s.t)*9,0,1)
  $('#reload').style.display=s.end>0?'block':'none'
  if(s.end>0){
    $('#reload span').textContent='换弹 '+(s.end-s.t).toFixed(1)+' s'
    $('#reload i').style.width=s.loading*100+'%'
  }else if(!s.mag&&!$('#notice').textContent)notify(touch?'点击换弹':'按 R 换弹')
}
function frame(now) {
  if(active){
    s.strafe=stick.x||Number(keysDown.has('KeyD'))-Number(keysDown.has('KeyA'))
    s.forward=stick.y||Number(keysDown.has('KeyW'))-Number(keysDown.has('KeyS'))
    s.sprint=keysDown.has('ShiftLeft')||keysDown.has('ShiftRight')||Math.hypot(stick.x,stick.y)>.94
    s.advance(clamp((now-last)/1000,0,.5))
    dirty=true
  }
  if(noticeUntil&&now>noticeUntil){$('#notice').textContent='';noticeUntil=0}
  if(dirty){draw();dirty=false}
  last=now
  requestAnimationFrame(frame)
}
function play(unlocked=false) {
  if(panel.open||active)return
  free=unlocked;active=true;$('#notice').textContent=''
  if(openScope&&s.w.slug==='vss'){s.ads=true;openScope=false}
  app.classList.add('running')
  last=performance.now()
  overview()
  if(free&&!touch)notify('当前窗口未锁定鼠标，移动瞄准 · Esc 暂停')
}
function pause() {
  active=false;keysDown.clear();free=false;stick.x=stick.y=0
  $('#stick i').style.transform=''
  app.classList.remove('running')
  s.release();s.aim=0
  if(document.pointerLockElement===canvas)document.exitPointerLock()
  $('#notice').textContent=''
  overview()
}
async function start() {
  if(active||panel.open||$('#listening'))return
  if(s.finished)setup()
  audioOn(p)
  if(touch||!canvas.requestPointerLock){play(true);return}
  try{await canvas.requestPointerLock({unadjustedMovement:true})}
  catch{
    try{await canvas.requestPointerLock()}
    catch{play(true)}
  }
}
function openPage(key){
  if(active)pause()
  opened=key
  showPanel(key,s)
  $('#content').scrollTop=0
  if(!panel.open)panel.showModal()
}
function redrawPanel(equip=false) {
  const top=$('#content').scrollTop
  setup(equip);showPanel(opened,s)
  $('#content').scrollTop=top
}
function scopeBy(delta) {
  const ids=s.w.slots.scope
  if(ids.length<2){notify('当前枪械使用固定瞄具');return}
  s.kit.scope=ids[(ids.indexOf(s.kit.scope)+delta+ids.length)%ids.length]
  equipModels()
  overview();save()
  notify(opticName(s.w,s.kit.scope))
}
function distance(delta){
  const next=clamp(distances.indexOf(s.d)+delta,0,s.combat?3:distances.length-1)
  if(distances[next]===s.d)return
  p.range=next
  setup()
  if(active)notify(s.d+' 米 · 新一轮')
}
function view(side){
  p.third=side?true:!p.third
  if(side)p.shoulder=side
  overview();save()
  if(active)notify(p.third?'第三人称 · '+(p.shoulder>0?'右肩':'左肩'):'第一人称')
}
$('#camera').onclick=()=>view()
$('#shoulder').onclick=()=>view(-p.shoulder)
$('#listen').onclick=()=>openListening(p)
$('#less').onclick=()=>distance(-1)
$('#more').onclick=()=>distance(1)
$('#reset').onclick=()=>{setup();notify('本轮已重置')}
$('#sound').onclick=()=>{p.sound=!p.sound;audioOn(p);overview();save()}
$('#full').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await app.requestFullscreen()
  }catch{notify('请在浏览器中按 F11 全屏')}
}
document.onfullscreenchange=()=>{$('#full').innerHTML=icon(document.fullscreenElement?'exit':'full');resize()}
$('#start').onclick=start
canvas.onclick=()=>{if(!active)start()}
$('#close').onclick=()=>panel.close()
$('#done').onclick=()=>{
  const again=opened==='review'&&s.finished
  panel.close()
  if(again)start()
}
panel.onclose=()=>{opened='';overview();save();document.activeElement?.blur()}
document.onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  const {open,mode,key,value,family,gun,preset,store,use}=b.dataset
  if(family){$('#content').innerHTML=equipment(s,family);return}
  if(gun!=null){p.gun=+gun;redrawPanel(true);return}
  if(preset!=null){p.kits[p.gun]=kitFor(s.w,+preset);redrawPanel(true);return}
  if(store!=null){
    p.saved[+store]=slotKit(p);save()
    $('#content').innerHTML=equipment(s)
    $('#foot').textContent='已存入配装 '+('ABC'[+store])
    return
  }
  if(use!=null){if(useSlot(p,+use))redrawPanel(true);return}
  if(b.id==='resetTune'){delete p.tuning[s.w.slug];showPanel('tune',s);return}
  if(open){openPage(open);return}
  if(b.id==='vssPractice'){
    selectVss();openScope=true;setup(true,false);panel.close();notify('VSS · 开始训练后自动开镜');return
  }
  if(b.id==='newRound'){redrawPanel();return}
  if(mode!=null&&p.mode!==+mode){p.mode=+mode;if(p.mode===2&&p.layout===2)p.layout=1;setup()}
  if(key){
    if(key==='zeroIndex'){p.zero=value*100;showPanel(opened,s);save();dirty=true;return}
    else if(key==='seconds')p.duration=+value*30
    else p[key]=+value
    if(p.mode===2&&p.layout===2)p.layout=1
    redrawPanel()
  }
}
panel.onclick=e=>{
  if(e.target===panel){
    const r=panel.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close()
  }
}
panel.onchange=e=>{
  const el=e.target,key=el.dataset.kit
  if(key){s.kit[key]=Number(el.value);redrawPanel(true)}
  if(el.dataset.field&&el.type==='number'){
    el.value=clamp(Number(el.value),+el.min,+el.max)
    el.dispatchEvent(new Event('input',{bubbles:true}))
  }
}
panel.oninput=e=>{
  const el=e.target,key=el.dataset.field
  if(!key||el.value===''||!el.validity.valid)return
  const val=+el.value
  if(opened==='tune'){
    const tune=p.tuning[s.w.slug]??={}
    tune[key==='verticalKick'?'vertical':key]=val
    drawPattern(s)
  }else if(/^s\d$/.test(key))p.scoped[+key[1]]=val
  else p[key]=val
  document.querySelectorAll('[data-field="'+key+'"]').forEach(i=>{if(i!==el)i.value=val})
  if(key==='speed')setup()
  if(opened==='input')updateCm(p)
  if(key==='volume'){p.sound=true;audioOn(p)}
  dirty=true
}
document.onpointerlockchange=()=>{
  if(document.pointerLockElement===canvas){free=false;play()}
  else if(active&&!free)pause()
}
document.onpointerlockerror=()=>{if(!active&&!panel.open)play(true)}
window.addEventListener('blur',()=>{if(active)pause()})
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onwheel=e=>{
  if(active&&s.ads){e.preventDefault();scopeBy(Math.sign(e.deltaY))}
}
canvas.onmousedown=e=>{
  if(!active||touch)return
  if(e.button===2){s.ads=!s.ads&&s.end<=s.t;return}
  if(e.button===0)s.pull()
}
window.addEventListener('mouseup',e=>{if(e.button===0)s.trigger=false})
document.addEventListener('mousemove',e=>{
  if(!active||touch||(!free&&document.pointerLockElement!==canvas))return
  const v=gain(lerp(p.sens,p.scoped[s.kit.scope],s.aim),currentFov())*degree*p.mouseScale
  s.aimBy(e.movementX*v,e.movementY*v*p.vertical)
})
document.addEventListener('keydown',e=>{
  if(panel.open||$('#listening'))return
  if(e.code==='Tab'){e.preventDefault();openPage('gun');return}
  if(!active||e.repeat)return
  if(/^Digit[1-7]$/.test(e.code)){
    const slot=Number(e.code.slice(-1))-1
    if(e.shiftKey&&slot<3){
      if(useSlot(p,slot)){setup(true);notify('配装 '+('ABC'[slot])+' · '+s.w.name)}
      else notify(p.saved[slot]?'道具枪仅用于人形靶':'先在配装面板保存方案')
      return
    }
    if(slot!==p.gun){p.gun=slot;setup(true);notify(s.w.name+' · 新一轮')}
    return
  }
  keysDown.add(e.code)
  switch(e.code){
    case 'KeyV':scopeBy(1);break
    case 'KeyR':s.reload();break
    case 'KeyC':s.stance('crouch');hud();break
    case 'KeyZ':s.stance('prone');hud();break
    case 'PageUp':case 'PageDown':
      p.zero=clamp(p.zero+(e.code==='PageUp'?100:-100),0,300)
      notify('归零 '+p.zero+' 米');save();break
    case 'KeyB':switchFire();break
    case 'KeyF':view();break
    case 'KeyQ':view(-1);break
    case 'KeyE':view(1);break
    case 'KeyT':setup();notify('已开始新一轮');break
    case 'Home':s.centre();break
    case 'Escape':pause();break
    case 'Minus':distance(-1);break
    case 'Equal':distance(1);break
  }
})
document.addEventListener('keyup',e=>keysDown.delete(e.code))
let finger=null
canvas.onpointerdown=e=>{if(touch&&active)finger=e}
canvas.onpointermove=e=>{
  if(!touch||!active||finger?.pointerId!==e.pointerId)return
  const speed=currentFov()*degree/canvas.clientWidth
  s.aimBy((e.clientX-finger.clientX)*speed,(e.clientY-finger.clientY)*speed*p.vertical)
  finger=e
}
canvas.onpointerup=canvas.onpointercancel=()=>{finger=null}
const pad=$('#stick')
function padMove(e){
  if(!pad.hasPointerCapture(e.pointerId))return
  const rect=pad.getBoundingClientRect()
  const x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2
  const r=Math.max(32,Math.hypot(x,y))
  stick.x=x/r;stick.y=-y/r
  pad.firstChild.style.transform='translate('+stick.x*30+'px,'+(-stick.y*30)+'px)'
}
pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);padMove(e)}
pad.onpointermove=padMove
pad.onlostpointercapture=()=>{stick.x=stick.y=0;pad.firstChild.style.transform=''}
function switchFire(){s.cycle();hud();notify(modeNames[s.fireMode])}
$('#tb').onclick=switchFire
$('#ta').onclick=()=>{s.ads=!s.ads&&!s.end}
$('#tr').onclick=()=>s.reload()
$('#tc').onclick=()=>{s.stance('crouch');hud()}
$('#tz').onclick=()=>{s.stance('prone');hud()}
$('#tf').onpointerdown=e=>{e.target.setPointerCapture(e.pointerId);finger=e;s.pull()}
$('#tf').onpointermove=canvas.onpointermove
$('#tf').onpointerup=$('#tf').onpointercancel=()=>{s.trigger=false;finger=null}
window.addEventListener('resize',resize)
resize()
setup(true)
T.DefaultLoadingManager.onLoad=()=>{dirty=true;$('#load').style.display='none';renderer.shadowMap.needsUpdate=true}
setTimeout(()=>{$('#load').style.display='none'},5000)
requestAnimationFrame(frame)
