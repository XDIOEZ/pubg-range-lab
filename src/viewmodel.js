import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {group,mesh,box,cylinder,quad,canvasMap,label,batch,release,randomSeq} from './mesh.js'
const {lerp}=T.MathUtils

const rnd=randomSeq(523)
const grit=canvasMap(256,256,c=>{
  c.fillStyle='#bdbdbd';c.fillRect(0,0,256,256)
  for(let i=0;i<47000;i++){
    c.fillStyle=rnd()>.55?'#ffffff5a':'#15151535'
    c.fillRect(256*rnd(),256*rnd(),1,rnd()<.007?10:1)
  }
})
const mat=(color,specular=0x474d4c,shininess=24)=>new T.MeshPhongMaterial({color,map:grit,specular,shininess})
const ink=mat(0x252a2c,0x242627),body=mat(0x454d52),rail=mat(0x363b40),edge=mat(0x646e70)
const brass=mat(0xf4ae43), olive=mat(0x847656),fabric=mat(0x504e45,0x161718), leather=mat(0x333435,0x232626)
const pale=mat(0xb8c4b6),walnut=mat(0x9c4925,0x5a3f2e)
const safety=mat(0xff5124),yellow=mat(0xffcb34),sage=mat(0x81926a)
const opticLabel=label('R • 01','#222626','#ebdcc1',105)
const round=new RoundedBoxGeometry(1,1,1,2,.11)
const sphere=new T.SphereGeometry(1,14,10)
const soft=(p,x,y,z,w,h,d,c)=>mesh(p,round,c,x,y,z,w,h,d)
const circle=new T.TorusGeometry(.059,.009,10,48)
const rim=new T.TorusGeometry(.0515,.0018,8,48)
const thin=new T.TorusGeometry(.066,.0015,8,48)
const glass=new T.MeshBasicMaterial({color:0x6cd0ce,transparent:true,opacity:.13,depthWrite:false})
const flash=new T.MeshBasicMaterial({color:0xffdb6b,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
const lens=new T.CircleGeometry(.053,48)
function optic(g,scope) {
  soft(g,0,-.079,.004,.113,.024,.14,ink)
  soft(g,0,-.0612,0,.09,.022,.096,rail)
  const heavy=scope>0
  if(heavy){
    for(const [z,r,l,c] of [[0,.042,.31,ink],[.137,.056,.081,rail],[-.155,.061,.101,rail],[.177,.053,.01,body],[-.1,.048,.02,body]])
      cylinder(g,0,0,z,r,l,c,'z')
    for(const z of [-.064,.064]){soft(g,0,-.042,z,.081,.062,.033,body);cylinder(g,0,0,z,.048,.031,body,'z')}
    cylinder(g,0,.05,0,.031,.052,rail)
    cylinder(g,-.042,.002,0,.03,.061,rail,'x')
    for(let i=0;i<26;i++){
      const a=i/26*Math.PI*2
      cylinder(g,.055*Math.cos(a),.055*Math.sin(a),.141,.0039,.047,ink,'z')
    }
    cylinder(g,0,0,.183,.044,.004,0x132d33,'z')
    mesh(g,circle,ink,0,0,.18,.84,.84,.86)
    return
  }
  for(const z of [-.022,-.011,0,.011,.022])mesh(g,circle,ink,0,0,z)
  mesh(g,circle,rail,0,0,.026)
  mesh(g,thin,edge,0,0,.031)
  mesh(g,rim,ink,0,0,.032)
  mesh(g,lens,glass,0,0,.007)
  cylinder(g,0,.067,0,.021,.02,body)
  cylinder(g,0,.078,0,.022,.012,ink)
  cylinder(g,.067,.002,0,.023,.028,ink,'x')
  cylinder(g,-.072,.001,0,.026,.031,body,'x')
  cylinder(g,-.089,.001,0,.027,.01,ink,'x')
  for(let j=0;j<20;j++){
    const a=j*Math.PI/10
    cylinder(g,.0218*Math.cos(a),.08,.0218*Math.sin(a),.002,.012,rail)
    cylinder(g,-.088,.027*Math.sin(a),.027*Math.cos(a),.0017,.012,rail,'x')
  }
  for(const s of [-1,1]){
    soft(g,.041*s,-.048,0,.026,.048,.061,body).rotation.z=-s*.44
    cylinder(g,.043*s,-.052,.033,.006,.003,edge,'z')
    cylinder(g,.043*s,-.052,.035,.003,.003,ink,'z')
    cylinder(g,.051*s,-.077,0,.012,.033,edge,'x')
    cylinder(g,.068*s,-.077,0,.009,.003,ink,'x')
    box(g,.07*s,-.077,0,.002,.002,.013,edge)
  }
  quad(g,0,-.066,.052,.048,.011,opticLabel)
}
function hand(parent,shift=0) {
  const g=group(parent,0,0,shift)
  const arm=group(g,-.083,-.231,-.246)
  arm.rotation.z=-.46;arm.rotation.x=-.63
  cylinder(arm,0,-.173,0,.092,.32,fabric)
  for(let i=0;i<7;i++){
    const cuff=soft(arm,-.004,-.055-i*.037,0,.165,.07,.179,i%3?fabric:olive)
    cuff.rotation.z=rnd()*.29
  }
  soft(arm,0,-.015,0,.139,.063,.157,leather)
  box(arm,-.058,-.003,.053,.045,.05,.053,ink)
  soft(arm,.017,.056,0,.129,.132,.146,leather)
  const glove=group(g,-.054,-.163,-.284)
  for(let i=0;i<4;i++){
    const finger=group(glove,.028,-.046,-.058+i*.035)
    finger.rotation.x=.1
    soft(finger,.032,.002,0,.11,.044,.033,leather)
    soft(finger,.09,.01,0,.043,.05,.032,ink)
    soft(finger,.098,.044,0,.035,.069,.031,fabric).rotation.z=.2
  }
  soft(glove,-.004,.028,.04,.046,.062,.12,leather).rotation.x=.32
  soft(glove,-.012,.044,-.019,.044,.047,.079,fabric).rotation.x=-.11
  for(let i=0;i<3;i++)box(glove,-.034,.048,-.008+i*.019,.006,.025,.01,ink)
}
// 手枪枪身更靠前，准星与照门沿同一条光轴。
function sidearm(g,w,kit){
  const flare=w.slug==='flare-gun',stun=w.slug==='stun-gun'
  const revolver=/r1895|r45/.test(w.slug),sawn=w.slug==='sawed-off'
  const color=flare?safety:stun?yellow:revolver||w.slug==='deagle'?edge:body
  soft(g,0,-.161,.052,.066,.186,.107,ink).rotation.x=-.22
  soft(g,0,-.092,-.043,.078,.057,.213,rail)
  if(flare){
    cylinder(g,0,-.044,-.08,.047,.238,safety,'z')
    for(const z of [.035,-.197])cylinder(g,0,-.044,z,.05,.025,ink,'z')
    cylinder(g,0,-.044,.052,.035,.018,brass,'z')
  }else if(sawn){
    soft(g,0,-.047,-.018,.11,.069,.158,walnut)
    for(const dir of [-1,1])cylinder(g,dir*.027,-.048,-.186,.026,.255,rail,'z')
  }else{
    soft(g,0,-.051,-.092,.077,.087,.311,color)
    cylinder(g,0,-.047,-.252,.022,.042,ink,'z')
    if(revolver)cylinder(g,0,-.061,-.062,.059,.115,rail,'z')
    for(let i=0;i<7;i++)box(g,0,-.036,-.035+i*.012,.08,.061,.004,ink).rotation.x=-.22
    soft(g,0,-.006,-.111,.054,.008,.089,ink)
    if(stun)box(g,0,-.002,-.116,.032,.006,.05,yellow)
    if(kit.muzzle)cylinder(g,0,-.046,-.289,.032,.079,rail,'z')
  }
  for(const dir of [-1,1]){
    soft(g,dir*.023,-.001,.052,.026,.036,.031,ink)
    cylinder(g,dir*.023,.004,.069,.004,.001,pale,'z')
    soft(g,dir*.041,-.142,.055,.059,.092,.161,leather)
    soft(g,dir*.046,-.21,.13,.083,.105,.202,fabric).rotation.x=.61
    soft(g,dir*.034,-.11,-.011,.038,.052,.111,leather)
    for(let i=0;i<3;i++)soft(g,dir*.034,-.136-i*.027,.006,.046,.027,.068,fabric)
  }
  soft(g,0,-.002,-.205,.012,.021,.024,ink)
  cylinder(g,0,.004,-.193,.003,.005,brass,'z')
  if(!w.fixedSight&&w.type==='HG'){
    mesh(g,circle,ink,0,.017,.012,.63,.63,.72)
    mesh(g,lens,glass,0,.017,.014,.63,.63,1)
    soft(g,0,-.019,.009,.098,.032,.053,rail)
  }
  return flare?-.226:sawn?-.313:kit.muzzle?-.33:-.272
}
function crossbow(g,repeater,scope){
  soft(g,0,-.161,-.166,.109,.094,.78,sage)
  soft(g,0,-.214,.012,.071,.155,.118,ink)
  cylinder(g,0,-.092,-.414,.009,.634,edge,'z')
  cylinder(g,0,-.092,-.716,.014,.047,rail,'z')
  for(const dir of [-1,1]){
    const tip=group(g,.414*dir,-.12,-.472)
    cylinder(tip,0,0,0,.071,.034,ink)
    cylinder(tip,0,.019,0,.056,.006,body)
    cylinder(tip,0,.023,0,.038,.007,ink)
    cylinder(tip,0,.03,0,.011,.012,brass)
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3
      box(tip,.029*Math.cos(a),.029,.029*Math.sin(a),.04,.005,.008,edge).rotation.y=-a
    }
    for(const j of [-1,1]){
      soft(g,.202*dir,-.124+j*.03,-.582,.477,.029,.045,ink).rotation.y=-dir*.48
      box(g,.177*dir,-.105+j*.03,-.59,.082,.007,.04,j>0?brass:sage).rotation.y=-dir*.48
      box(g,.214*dir,-.094+j*.012,-.27,.589,.003,.004,pale).rotation.y=dir*.76
    }
    soft(g,dir*.049,-.104,-.268,.018,.033,.518,rail)
    soft(g,dir*.014,-.093,-.167,.008,.021,.083,safety).rotation.y=dir*.22
    if(repeater){
      soft(g,dir*.077,-.157,-.343,.052,.158,.146,olive)
      for(let i=0;i<4;i++)cylinder(g,dir*.082,-.112-.021*i,-.34,.008,.19,brass,'z')
    }
  }
  hand(g)
  optic(g,scope)
  return -.717
}
function muzzle(g,z,slot){
  const end=z-.1
  cylinder(g,0,-.145,end,.031,slot?.123:.076,slot===3?edge:rail,'z')
  for(let i=0;i<4;i++){
    const pos=end+.033-i*.022
    if(slot===2)box(g,0,-.145,pos,.065,.019,.011,ink)
    else if(slot===1)cylinder(g,0,-.117,pos,.005,.009,ink)
    else cylinder(g,0,-.145,pos,.032,.005,ink,'z')
  }
  return end-(slot?.064:.04)
}
// 所有外观用原创几何搭建。镜心在局部原点，举镜时始终对齐屏幕中心。
function build(scene,w,kit) {
  const g=group(scene)
  if(w.type==='SPECIAL'){
    g.userData.depth=crossbow(g,w.slug==='repeating-crossbow',kit.scope)
    batch(g)
    return g
  }
  const launcher=w.slug==='m79'
  if(w.type==='HG'||w.type==='TOOL'&&!launcher){
    g.userData.depth=sidearm(group(g,0,-.016,0),w,kit)
    g.userData.pistol=true
    batch(g)
    return g
  }
  const ak=w.slug==='akm',bull=/^(aug|groza|qbz|famas|qbu|p90)$/.test(w.slug),bolt=w.type==='SR'
  const smg=w.type==='SMG',belt=w.type==='LMG',pump=w.type==='SG'
  const wood=ak||/^(kar98k|mosin-nagant|win94|sks|s686|s1897|tommy-gun|m79)$/.test(w.slug)
  const skin=wood?walnut:bull||/^(ace32|scar-l)$/.test(w.slug)?olive:bolt?sage:smg?rail:body
  const barrel=smg?-.376:launcher?-.429:pump?-.687:bolt||w.type==='DMR'||belt?-.79:-.61
  const handShift=smg?.087:0,shroud=smg?.316:.465
  soft(g,0,-.155,.012-shroud/2,.087,.086,shroud,skin)
  cylinder(g,0,-.145,barrel+.145,.021,.519,ink,'z')
  if(launcher){
    cylinder(g,0,-.134,-.278,.061,.555,rail,'z')
    for(let i=0;i<5;i++)cylinder(g,0,-.134,-.525+i*.015,.064,.008,ink,'z')
    g.userData.depth=-.558
  }else if(pump){
    const twin=w.slug==='dbs'
    for(const dir of [-1,1])cylinder(g,twin?dir*.029:0,-.127-(twin?0:dir*.031),barrel+.205,.027,.56,body,'z')
    for(let j=0;j<9;j++)soft(g,0,-.166,-.459+j*.021,.109,.079,.014,wood?walnut:rail)
    for(let j=0;j<4;j++){
      const z=.02+j*.041
      cylinder(g,-.073,-.143,z,.016,.094,safety)
      cylinder(g,-.073,-.087,z,.016,.023,brass)
    }
    g.userData.depth=barrel-.078
  }else g.userData.depth=muzzle(g,barrel,kit.muzzle)
  if(!bull&&!bolt&&!smg&&!pump&&!launcher) {
    box(g,0,-.117,-.48,.017,.057,.018,rail)
    for(const s of [-1,1])box(g,s*.009,-.087,-.48,.004,.023,.015,ink)
  }
  if(!wood&&!pump)for(let i=0;i<(smg?7:13);i++){
    for(const s of [-1,1]){
      soft(g,s*.043,-.137,-shroud+.01+i*.025,.007,.013,.019,ink)
      box(g,s*.048,-.172,-shroud+.008+i*.025,.019,.029,.009,rail)
    }
  }
  if(w.slug==='vss')cylinder(g,0,-.145,-.657,.045,.474,rail,'z')
  if(w.slug==='pp-19-bizon')cylinder(g,0,-.217,-.198,.05,.36,ink,'z')
  if(w.slug==='tommy-gun')cylinder(g,0,-.263,-.067,.143,.114,rail,'z')
  if(w.slug==='beryl-m762'||bull){
    const arch=group(g,0,-.094,-.235)
    for(const dir of [-1,1]){
      soft(arch,.042*dir,0,0,.026,.057,.272,skin)
      for(let j=-2;j<=2;j++)box(arch,.057*dir,0,j*.044,.007,.019,.031,ink)
    }
    box(arch,0,.03,0,.111,.017,.257,rail)
  }
  if(belt){
    if(w.slug==='dp-28'){
      cylinder(g,0,-.109,-.177,.194,.06,rail)
      cylinder(g,0,-.076,-.177,.171,.011,ink)
      for(let i=0;i<28;i++){
        const a=i*Math.PI/14
        box(g,Math.cos(a)*.12,-.067,-.177+.12*Math.sin(a),.079,.009,.009,body).rotation.y=-a
      }
    }else{
      soft(g,-.138,-.243,-.02,.248,.18,.17,olive)
      for(let i=0;i<8;i++){
        const x=-.064-i*.022,y=-.115-(i*.024)**2*2.5
        cylinder(g,x,y,-.024,.01,.108,brass,'z')
        cylinder(g,x,y,-.021,.011,.027,ink,'z')
        cylinder(g,x,y,-.085,.007,.018,walnut,'z')
      }
    }
    for(const s of [-1,1])cylinder(g,.051*s,-.19,-.465,.012,.245,rail,'z')
  }
  soft(g,0,-.156,.081,.108,.131,.364,skin)
  soft(g,0,-.127,.081,.107,.067,.345,bolt?rail:body)
  soft(g,0,-.218,.017,.092,.079,.235,skin)
  for(let i=0;i<2;i++){
    cylinder(g,0,-.152,.26+i*.056,.049,.069,ink,'z')
    cylinder(g,0,-.152,.267+i*.056,.052,.014,body,'z')
  }
  soft(g,0,-.163,.378,.108,.098,.177,skin)
  if(kit.stock&&w.stock)soft(g,0,-.127,.313,.126,.071,.158,olive)
  if(!wood)box(g,0,-.105,smg?-.028:-.105,.068,.014,smg?.54:.713,ink)
  for(let i=0;i<(pump&&w.fixedSight?0:wood?13:smg?24:33);i++){
    const z=.223-i*.021
    soft(g,0,-.094,z,.076,.015,.013,rail)
    box(g,0,-.0864,z,.07,.001,.002,edge)
  }
  const grip=group(g,0,-.312,bull?.173:-.07)
  grip.rotation.x=ak?.28:.14
  soft(grip,0,0,0,.071,kit.mag===1||kit.mag===2?.307:.24,smg?.071:.114,ink)
  for(let i=0;i<3;i++)box(grip,-.036,0,.028-i*.028,.005,.133,.017,body)
  if(kit.grip&&!w.noGrip){
    const fore=group(g,0,-.198,-.284+handShift)
    fore.rotation.x=[0,0,.16,-.48,.5][kit.grip]||0
    soft(fore,0,-.05,0,.061,kit.grip===2?.107:.17,.061,kit.grip===2?safety:ink)
    soft(fore,0,.005,0,.108,.038,.084,rail)
  }
  for(const s of [-1,1]){
    box(g,s*.055,-.142,.106,.009,.051,.177,ink)
    soft(g,s*.06,-.142,.115,.007,.039,.144,rail)
    box(g,s*.065,-.131,.1,.003,.004,.112,edge)
    box(g,s*.052,-.19,.069,.01,.005,.248,ink)
    for(const z of [-.059,.023,.204]){
      cylinder(g,.054*s,-.181,z,.009,.011,edge,'x')
      cylinder(g,.061*s,-.181,z,.004,.003,ink,'x')
    }
    cylinder(g,s*.05,-.121,.23,.018,.062,ink,'x')
    soft(g,s*.072,-.126,.226,.026,.029,.047,rail)
    box(g,s*.063,-.159,.185,.007,.014,.011,brass)
    box(g,s*.049,-.218,-.019,.006,.004,.034,pale)
    box(g,s*.05,-.228,-.02,.007,.003,.055,pale)
  }
  if(bolt){
    cylinder(g,.078,-.145,.125,.012,.1,rail,'x')
    mesh(g,sphere,body,.135,-.145,.125,.022,.022,.022)
  }
  hand(g,handShift)
  if(pump&&w.fixedSight){
    for(const item of g.children)item.position.y+=.051
    for(const dir of [-1,1])soft(g,dir*.015,-.023,.08,.013,.041,.029,ink)
    cylinder(g,0,-.018,-.668,.005,.029,brass)
    g.userData.iron=true
  }else optic(g,kit.scope)
  batch(g)
  return g
}
export class Viewmodel {
  constructor(){
    this.scene=new T.Scene()
    this.camera=new T.PerspectiveCamera(56,1,.012,5)
    const sun=new T.DirectionalLight(0xfff0d7,3.15)
    sun.position.set(2,4,1)
    const rimLight=new T.DirectionalLight(0xb3ddff,2.7)
    rimLight.position.set(-3,2,-4)
    this.scene.add(sun,rimLight,new T.HemisphereLight(0xc6dcff,0xffd9aa,1.85))
    this.burst=group(this.scene)
    for(let i=0;i<9;i++)mesh(this.burst,sphere,flash,0,0,0,.017,.06+rnd()*.079,.04).rotation.z=i*2.5
  }
  equip(w,kit) {
    if(this.gun)release(this.gun)
    this.gun=build(this.scene,w,kit)
    this.depth=this.gun.userData.depth
    this.noFlash=w.type==='SPECIAL'||w.slug==='stun-gun'
  }
  render(renderer,aspect,aim,scope,kick,loading,sway,flame) {
    if(aim>.94&&scope)return
    const hip=1-aim, reload=Math.sin(Math.PI*loading)
    const g=this.gun
    const size=Math.min(1,aspect/1.45)
    this.camera.aspect=aspect
    this.camera.fov=56+Math.max(0,1-aspect)*23
    this.camera.updateProjectionMatrix()
    const adsDepth=g.userData.iron?-.414:g.userData.pistol?-.336:scope?-.35:-.247
    g.position.set(.188*hip*size-reload*.072,-.139*hip-reload*.175+kick*.012+sway*hip,lerp(-.505,adsDepth,aim)+kick*.029)
    g.rotation.set(.094*hip+kick*.049-reload*.19,.166*hip*size+reload*.57,-.077*hip-reload*.85)
    this.burst.visible=!this.noFlash&&flame>0&&aim<.7
    if(this.burst.visible){
      this.burst.position.set(0,g.userData.pistol?-.061:g.userData.iron?-.094:-.145,this.depth).applyEuler(g.rotation).add(g.position)
      flash.opacity=flame*.68
      this.burst.rotation.z=rnd()*Math.PI
    }
    renderer.clearDepth()
    renderer.render(this.scene,this.camera)
  }
}
