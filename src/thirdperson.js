import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {box,cylinder,group,mesh,randomSeq} from './mesh.js'
import {samplePose} from './pose.js'
import {groundHeight} from './grounds.js'
const {clamp}=T.MathUtils

const V=T.Vector3,up=new V(0,1,0)
const iron=0x343b40,ink=0x161c22,edge=0x727a76,strap=0x373a32,canvas=0x6d7055,
  mud=0x514e3d,glove=0x2f302b,cream=0xeee6c7,gold=0xffaf28
const sphere=new T.SphereGeometry(1,16,12), pad=new RoundedBoxGeometry(1,1,1,1,.16)
const oval=(p,x,y,z,w,h,d,c)=>mesh(p,sphere,c,x,y,z,w,h,d)
const soft=(p,x,y,z,w,h,d,c)=>mesh(p,pad,c,x,y,z,w,h,d)
const profileCache=new Map()

// 按人体截面环放样。袖口和肩部的交错鼓包形成布料褶皱。
function shape(parent,rows,color,fold=0){
  const positions=[],uv=[],faces=[],n=20
  rows.forEach(([y,w,d,z=0],i)=>{
    for(let j=0;j<=n;j++){
      const a=j*2*Math.PI/n,k=i*(n+1)+j
      const r=1+fold*(Math.sin(3*a+i*2)+.42*Math.sin(7*a-i))
      positions.push(w*Math.cos(a)*r,y+fold*.32*Math.sin(a+i*.85),z+d*Math.sin(a)*r)
      uv.push(j/n,i/(rows.length-1))
      if(i&&j)faces.push(k-n-2,k-1,k,k-n-2,k,k-n-1)
    }
  })
  const geometry=new T.BufferGeometry()
  geometry.setIndex(faces)
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.computeVertexNormals()
  mesh(parent,geometry,color,0,0,0)
}
const rnd=randomSeq(699)
const cloth=new T.DataTexture(Uint8Array.from({length:128*128*4},(_,i)=>i%4===3?255:196+59*rnd()),128,128)
cloth.magFilter=T.LinearFilter;cloth.minFilter=T.LinearMipmapLinearFilter
cloth.generateMipmaps=true;cloth.needsUpdate=true
const surface=new T.MeshPhongMaterial({vertexColors:true,map:cloth,shininess:16,specular:0x171919})

// 每个活动关节仅渲染一个网格；同装配、同阵营在全场共享几何和材质。
function part(parent,key,build){
  let model=profileCache.get(key)
  if(!model){
    const draft=new T.Group(),pieces=[]
    build(draft)
    draft.updateMatrixWorld()
    draft.traverse(o=>{
      if(!o.isMesh)return
      const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
      geo.applyMatrix4(o.matrixWorld)
      const count=geo.attributes.position.count,rgb=new Float32Array(count*3)
      for(let i=0;i<count;i++)o.material.color.toArray(rgb,i*3)
      geo.setAttribute('color',new T.BufferAttribute(rgb,3))
      pieces.push(geo)
    })
    model=new T.Mesh(mergeGeometries(pieces),surface)
    model.name=key
    profileCache.set(key,model)
  }
  const instance=model.clone()
  parent.add(instance)
  return instance
}
function helmet(g,red){
  const shell=red==='target'?0xf3d99b:red?0xad3026:0x868565,badge=red?cream:gold
  oval(g,0,-.046,0,.104,.129,.112,ink)
  soft(g,0,-.035,-.111,.213,.071,.078,ink)
  soft(g,0,-.033,-.126,.193,.052,.062,0x3d676d)
  soft(g,0,-.02,-.157,.165,.006,.005,0x9ababe)
  soft(g,0,-.016,.102,.173,.046,.022,ink)
  shape(g,[[-.018,.105,.126],[.006,.141,.159],[.09,.135,.145],[.138,.106,.112],[.165,.063,.077],[.176,0,0]],shell)
  shape(g,[[-.011,.14,.161],[.005,.144,.165],[.025,.145,.165]],ink)
  soft(g,0,.063,.155,.134,.049,.016,strap)
  soft(g,0,.063,.165,.095,.014,.005,badge)
  soft(g,0,.072,-.142,.081,.079,.029,iron)
  for(const side of [-1,1]){
    soft(g,.138*side,.048,0,.026,.048,.192,ink)
    for(let i=-3;i<=3;i++)box(g,.153*side,.048,i*.024,.012,.037,.012,iron)
    soft(g,.125*side,-.031,0,.053,.122,.099,ink)
    soft(g,.151*side,-.03,0,.032,.098,.085,mud)
    cylinder(g,.168*side,-.028,0,.024,.012,iron,'x')
    box(g,.147*side,.002,.021,.021,.087,.019,edge).rotation.x=.36
    for(const j of [-1,1])cylinder(g,.155*side,.045,.083*j,.007,.01,edge,'x')
    soft(g,.083*side,.113,.105,.028,.065,.02,strap).rotation.set(-.68,.55*side,0)
    box(g,.07*side,.167,0,.025,.01,.104,iron).rotation.z=-.45*side
  }
}
function vest(g,red){
  const dummy=red==='target',jacket=dummy?0xc39d65:red?0xb82b24:0x56665b
  const pack=dummy?0x89312f:red?0x6c3731:canvas,trim=red?cream:gold
  shape(g,[[-.746,.145,.106,.09],[-.65,.184,.137,.08],[-.59,.169,.137,.055],[-.43,.196,.149,.03],
    [-.286,.227,.141],[-.21,.219,.13],[-.17,.166,.103],[-.15,.086,.078]],jacket,.027)
  oval(g,0,-.137,0,.128,.066,.126,strap)
  oval(g,0,-.116,0,.115,.056,.119,jacket)
  soft(g,0,-.39,-.082,.356,.374,.177,dummy?0xb7372b:strap)
  soft(g,0,-.39,.12,.364,.405,.125,strap)
  soft(g,0,-.626,.075,.389,.087,.29,ink)
  soft(g,0,-.62,.221,.119,.064,.029,edge)
  const bag=group(g,0,-.365,.222)
  bag.rotation.x=-.16
  soft(bag,0,0,0,.339,.427,.174,pack)
  soft(bag,0,.105,.075,.303,.181,.093,mud)
  soft(bag,0,-.081,.083,.303,.163,.125,pack)
  soft(bag,0,.079,.123,.178,.079,.013,ink)
  // 山谷靶场的双山峰布章。
  for(const side of [-1,1]){
    for(let j=0;j<2;j++)box(bag,(j-.5)*.065+.013*side,.077,.131,.011,.042,.004,trim).rotation.z=side*.66
    soft(g,.137*side,-.263,.015,.067,.222,.298,mud)
    box(g,.137*side,-.152,.022,.042,.014,.205,strap)
    soft(bag,side*.171,-.029,.016,.052,.206,.12,strap)
    box(bag,side*.122,.012,.129,.032,.33,.014,strap)
    soft(bag,side*.122,.029,.14,.048,.053,.021,ink)
    box(bag,side*.122,.028,.153,.03,.024,.006,edge)
    for(let i=0;i<3;i++)soft(g,.127*side,-.27-i*.084,-.17,.086,.067,.034,pack)
    soft(g,.185*side,-.617,.06,.098,.122,.117,mud)
    soft(g,.132*side,-.705,.069,.137,.101,.182,ink)
    soft(g,.187*side,-.58,.051,.102,.039,.132,strap)
  }
  for(let i=0;i<3;i++){
    box(bag,0,-.039-.046*i,.149,.244,.018,.008,mud)
    for(let j=-2;j<=2;j++)box(bag,j*.041,-.039-.046*i,.154,.006,.018,.004,strap)
  }
  soft(g,-.184,-.319,.191,.059,.16,.105,ink)
  cylinder(g,-.186,-.14,.206,.006,.246,iron).rotation.z=.09
  cylinder(g,-.196,-.018,.206,.008,.023,edge)
}
function limb(g,name,red){
  const arm=name==='arm',leg=name==='leg',boot=name==='shin'
  const fabric=red==='target'?0xddbd83:red?0xb83128:0x54675e
  const color=arm?fabric:boot||leg?0x454840:0x424c44
  const r=leg?.106:boot?.084:arm?.082:.065
  shape(g,[[0,.86],[.08,1.03],[.24,1],[.45,.93],[.52,.9],[.56,.98],[.62,.88],
    [.72,.89],[.79,.77],[.89,.84],[.97,.79],[1,.63]].map(([y,w])=>[y,r*w,r*w]),color,.048)
  cylinder(g,0,.78,0,.857*r,.077,strap)
  if(arm){
    cylinder(g,0,.434,0,.993*r,.122,red?cream:gold)
    oval(g,0,.033,0,.094,.274,.099,fabric)
  }
  if(leg)cylinder(g,0,.648,0,.934*r,.084,ink)
  if(!arm&&!leg)cylinder(g,0,.93,0,r*.83,.144,ink)
}
function rifle(g,w,kit) {
  const wood=/^(akm|kar98k|mosin-nagant|win94|s686|s1897|tommy-gun|sks|sawed-off)$/.test(w.slug)
  const body=wood?0x98512b:/^(aug|ace32|scar-l|awm|m24)$/.test(w.slug)?canvas:iron
  const pistol=w.type==='HG'||w.type==='TOOL'&&w.slug!=='m79'
  if(pistol){
    const color=w.slug==='flare-gun'?0xd23b24:w.slug==='stun-gun'?gold:iron
    soft(g,0,0,-.415,.047,.069,.225,color)
    soft(g,0,-.076,-.351,.05,.135,.057,ink).rotation.x=-.26
    if(w.slug==='sawed-off'){
      for(const dir of [-1,1])cylinder(g,.018*dir,0,-.537,.018,.14,body,'z')
    }else cylinder(g,0,0,-.518,.017,.048,ink,'z')
    return
  }
  const length=weaponLength(w)
  const bow=w.type==='SPECIAL',pump=w.type==='SG',belt=w.type==='LMG'
  soft(g,0,-.02,-.037,.06,.117,.264,body)
  soft(g,0,-.02,.088,.074,.136,.036,ink)
  soft(g,0,-.005,-.246,.079,.1,.312,iron)
  soft(g,0,-.075,-.166,.054,.139,.058,ink).rotation.x=-.22
  soft(g,0,0,-.484,.07,.075,.252,body)
  if(bow){
    for(const dir of [-1,1]){
      soft(g,.188*dir,0,-.586,.409,.051,.038,iron).rotation.y=-dir*.48
      cylinder(g,.36*dir,0,-.494,.048,.023,ink)
      box(g,.18*dir,0,-.352,.452,.004,.005,cream).rotation.y=dir*.66
    }
    cylinder(g,0,.035,-.531,.008,.573,edge,'z')
  }else{
    const r=w.slug==='m79'?.053:pump?.023:.014
    cylinder(g,0,0,-(length+.57)/2,r,length-.57,ink,'z')
    cylinder(g,0,0,-length,r+.008,kit.muzzle?.103:.05,iron,'z')
  }
  if(pump)cylinder(g,0,-.054,-.55,.022,.408,mud,'z')
  if(belt){
    soft(g,-.058,-.092,-.284,.185,.158,.146,canvas)
    for(let i=0;i<7;i++)cylinder(g,-.038-.015*i,-.014,-.25,.008,.089,gold,'z')
  }
  for(let i=0;i<13;i++)box(g,0,.045,-.34-.02*i,.053,.012,.009,ink)
  soft(g,0,.049,-.257,.064,.046,.115,ink)
  if(kit.scope){
    cylinder(g,0,.083,-.247,.036,.226,iron,'z')
    for(const z of [-.348,-.147])cylinder(g,0,.083,z,.046,.048,ink,'z')
    cylinder(g,0,.083,-.122,.036,.004,0x375153,'z')
    cylinder(g,0,.124,-.247,.022,.03,ink)
  }else if(w.fixedSight!=='机瞄'){
    const ring=new T.TorusGeometry(.035,.006,7,22)
    mesh(g,ring,iron,0,.092,-.257)
  }
  if(kit.grip&&!w.noGrip)soft(g,0,-.078,-.43,.036,.128,.051,ink)
  if(w.stock&&kit.stock)soft(g,0,.024,-.006,.073,.054,.162,mud)
  for(const side of [-1,1]){
    for(let i=0;i<5;i++)box(g,side*.035,.007,-.548+i*.032,.008,.015,.020,ink)
    cylinder(g,side*.041,.009,-.242,.009,.011,edge,'x')
  }
}
function weaponLength(w){
  if(w.type==='SR'||w.type==='DMR'||w.type==='LMG')return .969
  if(w.type==='SMG'||w.slug==='m79')return .646
  if(w.type==='HG'||w.type==='TOOL')return .542
  return .791
}
function hand(g,side){
  soft(g,0,0,0,.083,.086,.103,glove)
  for(let i=0;i<4;i++)soft(g,side*.018,.027-i*.018,-.041,.063,.017,.041,ink)
  soft(g,side*-.039,.019,-.011,.029,.041,.072,glove).rotation.x=-.3
}

// 肘和膝由两端点及弯曲方向求解，枪托与支撑手跟随同一枪身。
const axis=new V(),bend=new V(),joint=new V()
function span(segment,a,b){
  axis.subVectors(b,a)
  segment.position.copy(a)
  segment.scale.y=axis.length()
  segment.quaternion.setFromUnitVectors(up,axis.normalize())
}
function poseLimbs(pair,a,b,pole,length){
  axis.subVectors(b,a)
  const reach=axis.length()*.5
  axis.normalize()
  bend.copy(pole).addScaledVector(axis,-axis.dot(pole)).normalize()
  joint.lerpVectors(a,b,.5).addScaledVector(bend,Math.sqrt(Math.max(0,length*length-reach*reach)))
  span(pair[0],a,joint);span(pair[1],joint,b)
  pair[2].position.copy(joint)
}
const shoulder=new V(),hip=new V(),handPos=new V(),contact=new V(),normal=new V(),incline=new T.Quaternion()
function slopeAt(x,z,r){
  normal.set(groundHeight(x-r,z)-groundHeight(x+r,z),2*r,groundHeight(x,z-r)-groundHeight(x,z+r))
  return incline.setFromUnitVectors(up,normal.normalize())
}
// 坡顶与坡底两侧的地面高度可不同，分别把接触点放回对应坡面。
function followGround(point,terrain){
  contact.set(point.x,0,point.z).applyMatrix4(terrain.matrix)
  const rise=groundHeight(contact.x,contact.z)-terrain.base
  point.y+=(rise-(contact.y-terrain.floor))/terrain.matrix.elements[5]
}
export class Trainee{
  constructor(parent,red=false){
    const root=this.root=group(parent), chest=this.chest=group(root)
    const team=red==='target'?'target':red?'red':'green'
    this.trunk=part(chest,'vest-'+team,g=>vest(g,red))
    this.head=part(chest,'helmet-'+team,g=>helmet(g,red))
    this.weapon=group(chest)
    this.mag=part(this.weapon,'mag',g=>soft(g,0,-.073,0,.051,.179,.086,ink))
    this.flash=part(this.weapon,'spark',g=>{
      for(let i=0;i<4;i++)oval(g,0,0,-.055,.009,.055,.095,0xffd167).rotation.z=i*.78
    })
    this.sides=[-1,1].map(dir=>{
      const link=(type)=>part(root,type+(type==='arm'?team:''),g=>limb(g,type,red))
      const guard=part(root,'elbow',g=>oval(g,0,0,0,.068,.067,.066,strap))
      const knee=part(root,'knee',g=>soft(g,0,0,-.024,.159,.167,.161,ink))
      const foot=part(root,'boot',g=>{
        soft(g,0,-.036,-.053,.139,.119,.278,strap)
        soft(g,0,-.087,-.053,.146,.039,.282,ink)
        soft(g,0,.012,0,.132,.14,.151,glove)
      })
      // 在几何中区分左右手，实例矩阵始终保持正行列式。
      const palm=part(root,'glove'+dir,g=>hand(g,dir))
      return {dir,palm,foot,arm:[link('arm'),link('sleeve'),guard],leg:[link('leg'),link('shin'),knee],
        elbow:new V(.84*dir,-1,.22),knee:new V(.24*dir,-.06,-1)}
    })
  }
  releaseGun(){
    if(!this.gun)return
    const {geometry,name}=this.gun
    this.gun.removeFromParent()
    this.gun=null
    if(--geometry.userData.users===0){geometry.dispose();profileCache.delete(name)}
  }
  equip(w,kit){
    // 枪械组合数量多，仅保留当前场上有人使用的几何。
    const key=[w.slug,!!kit.scope,!!kit.muzzle,!!kit.stock,!!kit.grip].join('-')
    if(this.gun?.name!==key){
      this.releaseGun()
      this.gun=part(this.weapon,key,g=>rifle(g,w,kit))
      const data=this.gun.geometry.userData
      data.users=(data.users||0)+1
    }
    this.pistol=w.type==='HG'||w.type==='TOOL'&&w.slug!=='m79'
    this.bow=w.type==='SPECIAL'
    this.mag.visible=!this.pistol&&(!w.type||w.type==='SMG'||w.type==='DMR')
    this.mag.scale.y=kit.mag===1||kit.mag===2?1.18:1
    this.flash.position.z=-weaponLength(w)-.055
  }
  targetPose(stance,t,speed=0,phase=0,player){
    return this.applyPose(samplePose(stance,t,speed,phase),stance==='prone',player,speed)
  }
  applyPose(pose,flat,player,speed){
    const {origin,trunk,head,weapon,gun,limbs}=pose
    const kick=player?.kick||0
    const change=player?Math.sin(Math.PI*player.loading):0
    const pitch=player?clamp(player.pitch,-.14,.55):0
    const blend=player?.blend??1
    this.chest.position.lerp(origin,blend)
    this.trunk.quaternion.slerp(trunk,blend)
    this.head.position.lerp(axis.subVectors(head,origin),blend)
    this.head.rotation.set((flat?.04:-.08)+pitch*.78-.13*change,0,-.04)
    const w=this.weapon
    w.position.lerp(axis.subVectors(weapon,origin),blend)
    w.quaternion.copy(gun)
    if(player){
      w.position.z+=kick*.038
      w.rotation.set(pitch+.085*kick+.22*change,0,-.36*change,'YXZ')
    }
    this.mag.position.set(0,-.057-.062*change,-.287)
    this.mag.rotation.x=.135
    this.flash.visible=kick>.54&&!this.bow
    for(let i=0;i<2;i++){
      const {arm,leg,palm,foot,dir}=this.sides[i]
      const b=limbs[i]
      if(player&&(dir>0||!speed)){
        b.palm.set(dir*.021,-.076,this.pistol?-.361:dir>0?-.165:-.306)
        b.palm.applyQuaternion(w.quaternion).add(w.position).add(origin)
      }
      if(player?.terrain){
        followGround(b.elbow,player.terrain)
        followGround(b.knee,player.terrain)
        followGround(b.foot,player.terrain)
        if(dir<0&&speed)followGround(b.palm,player.terrain)
      }
      if(blend<1){
        // 玩家从蹲到卧时，各个关节沿自身轨迹落地。
        const remaining=1-blend
        b.shoulder.lerp(arm[0].position,remaining)
        b.elbow.lerp(arm[2].position,remaining)
        b.palm.lerp(palm.position,remaining)
        b.hip.lerp(leg[0].position,remaining)
        b.knee.lerp(leg[2].position,remaining)
        b.foot.lerp(foot.position,remaining)
        b.boot.slerp(foot.quaternion,remaining)
      }
      palm.position.copy(b.palm);palm.quaternion.copy(w.quaternion)
      span(arm[0],b.shoulder,b.elbow);span(arm[1],b.elbow,b.palm)
      arm[2].position.copy(b.elbow)
      span(leg[0],b.hip,b.knee);span(leg[1],b.knee,b.foot)
      leg[2].position.copy(b.knee)
      foot.position.copy(b.foot);foot.quaternion.copy(b.boot)
    }
    return pose
  }
  pose({t,pitch=0,crouch=0,prone=0,lean=0,strafe=0,forward=0,kick=0,loading=0,
    speed=Math.hypot(strafe,forward)*3,phase=t*10,terrain}){
    const direction=Math.max(1,Math.hypot(strafe,forward))
    const pace=Math.min(1,speed/(3-1.5*crouch))
    const flat=prone>.001?{pitch,kick,loading,terrain,blend:prone}:null
    const crawlPhase=forward<0?-phase:phase
    if(prone>=.999){
      flat.blend=1
      return this.targetPose('prone',0,speed,crawlPhase,flat)
    }
    const stride=Math.sin(phase)*pace,change=Math.sin(Math.PI*loading)
    const upDown=(Math.cos(phase*2)*.023-.056*Math.abs(forward))*pace+.003*Math.sin(3*t)
    const body=this.chest
    // 探身以髋部为支点，肩膀与持枪手跟随，双脚仍贴住当前地面。
    body.position.set(.029*stride+.31*lean,1.63-.54*crouch+upDown-.07*lean*lean,.025*kick)
    this.trunk.rotation.set(-.07*crouch-.081*forward*pace,-.31-.2*change+.06*stride,.05*strafe*pace-.45*lean,'YXZ')
    this.head.position.set(.038,-.018-.043*change,-.074+.027*kick)
    this.head.rotation.set(pitch*.78-.17*change,-.044,-.115-.21*lean)
    const w=this.weapon
    w.position.set(.155,-.16-.055*change,-.073+.042*kick)
    w.rotation.set(pitch+.08*kick+.39*change,.15*change,-.55*change-.16*lean,'YXZ')
    this.mag.position.set(0,-.057-.182*change,-.287)
    this.mag.rotation.x=.135
    this.flash.visible=kick>.54&&!this.bow
    for(const side of this.sides){
      const {dir,palm,foot}=side,step=dir*stride
      shoulder.set(.195*dir,-.23,0).applyQuaternion(this.trunk.quaternion).add(body.position)
      handPos.set(dir*.021,-.076,this.pistol?-.361:dir>0?-.165:-.434)
      if(dir<0){
        handPos.z+=.148*change;handPos.y-=.189*change
      }
      handPos.applyQuaternion(w.quaternion).add(w.position).add(body.position)
      palm.position.copy(handPos);palm.quaternion.copy(w.quaternion)
      poseLimbs(side.arm,shoulder,handPos,side.elbow,.295)
      hip.set(.108*dir,-.704,.078).applyQuaternion(this.trunk.quaternion).add(body.position)
      const lift=Math.max(0,Math.cos(phase)*dir)*pace
      foot.position.set(dir*(.172+.062*crouch)+.13*step*strafe/direction,
        .106+(.18-.094*crouch)*lift,.11+.11*dir-(.36-.15*crouch)*step*forward/direction)
      foot.rotation.set(-.37*lift,-dir*.29,0,'YXZ')
      if(terrain){
        followGround(foot.position,terrain)
        const localSlope=slopeAt(contact.x,contact.z,.11)
        normal.copy(up).applyQuaternion(localSlope).transformDirection(terrain.inverse)
        foot.quaternion.premultiply(incline.setFromUnitVectors(up,normal))
      }
      poseLimbs(side.leg,hip,foot.position,side.knee,.437)
    }
    if(flat)this.targetPose('prone',0,speed,crawlPhase,flat)
  }
}

const ray=new V(),target=new V(),offset=new V(),identity=new T.Quaternion()
export function shoulderCamera(camera,d,aim,side,point,prone=0,floor=0){
  if(aim>=1)return
  // 先保存第一人称准星与射击平面的交点，再偏移镜头并看向该点，消除近靶视差。
  if(point)target.copy(point)
  else{
    camera.getWorldDirection(ray)
    const nearPlane=(d+camera.position.z)/-ray.z
    target.copy(camera.position).addScaledVector(ray,nearPlane>0&&nearPlane<1000?nearPlane:d)
  }
  const mix=1-aim*aim*(3-2*aim)
  offset.set((.684+.107*prone)*side,.352+.156*prone,1.77+.74*prone).applyQuaternion(camera.quaternion)
  camera.position.addScaledVector(offset,mix)
  camera.position.y=Math.max(floor+.19,camera.position.y)
  camera.lookAt(target)
}
export class ThirdPerson{
  constructor(scene){
    this.scene=scene
    this.terrain={inverse:new T.Matrix4()}
    this.sway=0;this.phase=0;this.gait=0
  }
  equip(w,kit){
    this.w=w;this.kit=kit
    this.avatar?.equip(w,kit)
  }
  update(camera,s,enabled,shoulder=1,point,lean=0){
    const prone=clamp((1.09-s.y)/.74,0,1),floor=s.floor??0
    const crouch=clamp((1.63-s.y)/.54,0,1),speed=s.speed||0
    // 由位移推进步态，第一人称枪械起伏与第三人称脚步同相。
    const gait=s.gait??0
    if(gait<this.gait)this.phase=0
    const stride=2.27-.84*crouch-.5*prone+Math.max(0,speed-4.25)*.29
    this.phase+=Math.max(0,gait-this.gait)*Math.PI*2/stride
    this.gait=gait
    this.sway=Math.sin(s.t*3)*.0016+Math.sin(this.phase*2)*Math.min(.013,speed*.0026)
    if(enabled)shoulderCamera(camera,s.d,s.aim,shoulder,point,prone,floor)
    const first=!enabled||s.aim>=.18
    if(first){
      if(this.avatar)this.avatar.root.visible=false
      return true
    }
    if(!this.avatar){
      this.avatar=new Trainee(this.scene)
      this.avatar.equip(this.w,this.kit)
    }
    const body=this.avatar.root
    body.visible=true
    body.position.set(s.x,floor,s.z??0)
    body.rotation.set(0,-s.yaw,0)
    body.scale.x=shoulder<0?-1:1
    if(prone>0){
      // 趴姿以肩胯之间的坡度为准，避免在平台折角处头部插入地面。
      const x=body.position.x+.39*Math.sin(s.yaw),z=body.position.z-.39*Math.cos(s.yaw)
      body.quaternion.premultiply(slopeAt(x,z,.39).slerp(identity,1-prone))
    }
    body.updateMatrix()
    const terrain=this.terrain
    terrain.matrix=body.matrix
    terrain.inverse.copy(body.matrix).invert()
    terrain.floor=floor
    terrain.base=groundHeight(body.position.x,body.position.z)
    const pitch=s.pitch+Math.asin(body.matrix.elements[9])
    this.avatar.pose({t:s.t,pitch,crouch,prone,lean:lean*body.scale.x,strafe:s.strafe*body.scale.x,forward:s.forward,
      kick:s.kick,loading:s.loading,speed,phase:this.phase,terrain})
    return false
  }
}
