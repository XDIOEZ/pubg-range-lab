import * as T from 'three'

const cube=new T.BoxGeometry()
const tube=new T.CylinderGeometry(1,1,1,18)
const plane=new T.PlaneGeometry()
const paints=new Map()
export const group=(parent,x=0,y=0,z=0)=>{
  const obj=new T.Group()
  obj.position.set(x,y,z)
  parent.add(obj)
  return obj
}
export function paint(color) {
  if(color.isMaterial)return color
  if(!paints.has(color))paints.set(color,new T.MeshLambertMaterial({color}))
  return paints.get(color)
}
export function mesh(parent,geom,color,x,y,z,w=1,h=1,l=1) {
  const ob=new T.Mesh(geom,paint(color))
  ob.scale.set(w,h,l)
  ob.position.set(x,y,z)
  ob.castShadow=ob.receiveShadow=true
  parent.add(ob)
  return ob
}
export const box=(p,x,y,z,w,h,d,c)=>mesh(p,cube,c,x,y,z,w,h,d)
export function cylinder(p,x,y,z,r,h,c,axis='y') {
  const ob=mesh(p,tube,c,x,y,z,r,h,r)
  if(axis==='z')ob.rotation.x=Math.PI/2
  if(axis==='x')ob.rotation.z=Math.PI/2
  return ob
}
export function quad(p,x,y,z,w,h,m) {
  const ob=mesh(p,plane,m,x,y,z,w,h)
  ob.castShadow=false
  return ob
}
export function canvasMap(w,h,draw) {
  const c=document.createElement('canvas')
  c.width=w;c.height=h;draw(c.getContext('2d'),w,h)
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}
export function decal(map,params={}) {
  return new T.MeshLambertMaterial({map,transparent:true,depthWrite:false,...params})
}
export function label(s,bg,fg='#faf7dc',size=120) {
  return decal(canvasMap(512,160,(ctx,w,h)=>{
    ctx.fillStyle=bg;ctx.fillRect(0,0,w,h)
    ctx.fillStyle=fg;ctx.font='900 '+size+'px Arial';ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.fillText(s,w/2,h*.53,w*.94)
  }))
}
export function randomSeq(seed) {
  return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
}
// 静态几何按体素原型与材质实例化，避免每根栏杆、铆钉或草叶都独立绘制。
export function batch(root) {
  const batches=new Map()
  root.updateWorldMatrix(true,true)
  const inv=root.matrixWorld.clone().invert()
  root.traverse(o=>{
    if(!o.isMesh||o.material.transparent)return
    const key=[o.geometry.id,o.material.id,+o.castShadow,+o.receiveShadow].join('/')
    if(!batches.has(key))batches.set(key,[])
    batches.get(key).push(o)
  })
  for(const list of batches.values()){
    if(list.length<2)continue
    const a=list[0], all=new T.InstancedMesh(a.geometry,a.material,list.length)
    all.castShadow=a.castShadow;all.receiveShadow=a.receiveShadow
    list.forEach((o,i)=>{
      all.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inv,o.matrixWorld))
      o.removeFromParent()
    })
    root.add(all)
  }
}
export function release(root) {
  root.removeFromParent()
  root.traverse(o=>{if(o.isInstancedMesh)o.dispose()})
}
