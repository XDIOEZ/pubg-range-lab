import * as T from 'three'
import {battleLine,viewpoint} from './grounds.js'
import {focusPerson,pointOn} from './field.js'

const eye=new T.Vector3(),hit=new T.Vector3(),box=new T.Box3(),ray=new T.Ray()
const point=new T.Vector3()
export function converge(from,to,dt){
  // 镜头偏角近似与视距的倒数成正比，远近切换使用相同的响应速度。
  return 1/(1/to+(1/from-1/to)*Math.exp(-dt*13))
}
export function avoidCover(s,position){
  eye.copy(viewpoint(s))
  ray.origin.copy(eye)
  ray.direction.subVectors(position,eye).normalize()
  for(const {x,z,w,h,depth} of s.combat.blocks){
    box.min.set(x-w/2,-1,-battleLine-z-depth/2)
    box.max.set(x+w/2,h,-battleLine-z+depth/2)
    if(ray.intersectBox(box,hit)&&eye.distanceToSquared(hit)<eye.distanceToSquared(position))
      position.copy(eye).addScaledVector(ray.direction,Math.max(0,eye.distanceTo(hit)-.18))
  }
}

export function updateGuide(s,camera,active,scoped,depth,viewDepth,origin){
  const marker=document.getElementById('guide'),sight=document.getElementById('sight')
  const w=innerWidth*.5,h=innerHeight*.5
  let offset=''
  if(s.p.third&&depth&&Math.abs(viewDepth-depth)>.01&&s.aim<1){
    point.set(origin.x+depth*Math.sin(s.yaw),origin.y+depth*Math.tan(s.pitch),origin.z-depth*Math.cos(s.yaw)).project(camera)
    offset=Math.round(w*point.x)+'px '+Math.round(-h*point.y)+'px'
  }
  if(sight.style.translate!==offset)sight.style.translate=offset
  if(s.p.mode!==2||!active){marker.hidden=true;return}
  const target=pointOn(s,focusPerson(s))
  point.copy(target).applyMatrix4(camera.matrixWorldInverse)
  // 已经转到目标背面时，引导沿更短的一侧回头。
  const behind=point.z>=0
  let x=behind?(point.x<0?-w:w):point.x*camera.projectionMatrix.elements[0]*w/-point.z
  let y=behind?0:-point.y*camera.projectionMatrix.elements[5]*h/-point.z
  const edge=scoped?Math.hypot(x,y)/(Math.min(w,h)*(s.w.slug==='vss'?.58:.82)):
    Math.max(Math.abs(x)/(w*.88),Math.abs(y)/(h*.7))
  if(!behind&&edge<1){marker.hidden=true;return}
  x/=edge;y/=edge
  marker.hidden=false
  marker.style.transform='translate('+Math.round(x+w)+'px,'+Math.round(y+h)+'px) rotate('+Math.atan2(y,x)+'rad)'
}
