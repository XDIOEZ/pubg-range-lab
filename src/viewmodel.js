import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {group,mesh,box,cylinder,quad,canvasMap,label,batch,release,randomSeq} from './mesh.js'
import {lerp} from './ballistics.js'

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
  quad(g,0,-.066,.052,.048,.011,label('R • 01','#222626','#ebdcc1',105))
}
function hand(g) {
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
// 所有外观用原创几何搭建。镜心在局部原点，举镜时始终对齐屏幕中心。
function build(scene,w,kit) {
  const g=group(scene)
  const ak=w.slug==='akm',bull=w.slug==='aug',bolt=w.type==='SR'
  const wood=ak||bolt, skin=wood?walnut:bull||w.slug==='ace32'?olive:body
  const barrel=w.type?-.79:-.61
  soft(g,0,-.155,-.22,.087,.086,.465,skin)
  cylinder(g,0,-.145,barrel+.06,.021,.36,ink,'z')
  cylinder(g,0,-.145,barrel-.103,.03,.091,body,'z')
  for(let j=0;j<5;j++)cylinder(g,0,-.145,barrel-.073-j*.014,.031,.005,ink,'z')
  if(!bull&&!bolt) {
    box(g,0,-.117,-.48,.017,.057,.018,rail)
    for(const s of [-1,1])box(g,s*.009,-.087,-.48,.004,.023,.015,ink)
  }
  if(!wood)for(let i=0;i<13;i++){
    for(const s of [-1,1]){
      soft(g,s*.043,-.137,-.455+i*.025,.007,.013,.019,ink)
      box(g,s*.048,-.172,-.457+i*.025,.019,.029,.009,rail)
    }
  }
  soft(g,0,-.156,.081,.108,.131,.364,skin)
  soft(g,0,-.127,.081,.107,.067,.345,bolt?rail:body)
  soft(g,0,-.218,.017,.092,.079,.235,skin)
  for(let i=0;i<2;i++){
    cylinder(g,0,-.152,.26+i*.056,.049,.069,ink,'z')
    cylinder(g,0,-.152,.267+i*.056,.052,.014,body,'z')
  }
  soft(g,0,-.163,.378,.108,.098,.177,skin)
  if(!wood)box(g,0,-.105,-.105,.068,.014,.713,ink)
  for(let i=0;i<(wood?13:33);i++){
    const z=.223-i*.021
    soft(g,0,-.094,z,.076,.015,.013,rail)
    box(g,0,-.0864,z,.07,.001,.002,edge)
  }
  const grip=group(g,0,-.312,bull?.173:-.07)
  grip.rotation.x=ak?.28:.14
  soft(grip,0,0,0,.071,.24,.114,ink)
  for(let i=0;i<3;i++)box(grip,-.036,0,.028-i*.028,.005,.133,.017,body)
  if(kit.grip&&!w.noGrip)soft(g,0,-.263,-.284,.061,.168,.061,ink)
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
  hand(g)
  optic(g,kit.scope)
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
    this.depth=w.type?-.88:-.7
  }
  render(renderer,aspect,aim,scope,kick,loading,sway,flame) {
    if(aim>.94&&scope)return
    const hip=1-aim, reload=Math.sin(Math.PI*loading)
    const g=this.gun
    const size=Math.min(1,aspect/1.45)
    this.camera.aspect=aspect
    this.camera.fov=56+Math.max(0,1-aspect)*23
    this.camera.updateProjectionMatrix()
    g.position.set(.188*hip*size-reload*.072,-.139*hip-reload*.175+kick*.012+sway*hip,lerp(-.505,scope?-.35:-.247,aim)+kick*.029)
    g.rotation.set(.094*hip+kick*.049-reload*.19,.166*hip*size+reload*.57,-.077*hip-reload*.85)
    this.burst.visible=flame>0&&aim<.7
    if(this.burst.visible){
      this.burst.position.set(0,-.145,this.depth).applyEuler(g.rotation).add(g.position)
      flash.opacity=flame*.68
      this.burst.rotation.z=rnd()*Math.PI
    }
    renderer.clearDepth()
    renderer.render(this.scene,this.camera)
  }
}
