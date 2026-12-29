// 点都在垂直弹道的正交坐标系中，射线朝 +Z。取胶囊的首个交点，不能按骨骼顺序判定。
function sphere(x,y,z,r2){
  const h=r2-x*x-y*y
  return h< -1e-13?Infinity:z-Math.sqrt(Math.max(0,h))
}
function depth(ax,ay,az,bx,by,bz,r){
  const x=bx-ax,y=by-ay,z=bz-az
  const len=x*x+y*y,r2=r*r
  if(len<1e-18)return sphere(ax,ay,Math.min(az,bz),r2)
  const cross=ax*y-ay*x
  const disc=r2*len-cross*cross
  if(disc< -1e-13*len)return Infinity
  // 有限圆柱侧面的近交点落在轴段外时，只测对应的端球。
  const h=Math.sqrt(Math.max(0,disc)/(len+z*z))
  const along=-(ax*x+ay*y+z*h)
  if(along<=0)return sphere(ax,ay,az,r2)
  if(along>=len)return sphere(bx,by,bz,r2)
  return az+along/len*z-h
}

export function bodyCentre(pose,yaw){
  const {x,y,z}=pose.chest
  return {x:x*Math.cos(yaw)+z*Math.sin(yaw),y}
}

export function bodyZone(pose,yaw,dx,y,slopeX=0,slopeY=0,contact){
  // 把弹道在角色根平面的交点移到原点，先旋转水平方向，再消除俯仰。
  const c=Math.cos(yaw),s=Math.sin(yaw)
  const horizontal=Math.sqrt(1+slopeX*slopeX)
  const length=Math.sqrt(horizontal*horizontal+slopeY*slopeY)
  const u=(c-slopeX*s)/horizontal,v=(s+slopeX*c)/horizontal
  const tilt=slopeY/length,flat=horizontal/length
  const offset=dx/horizontal,forward=offset*slopeX
  let nearest=Infinity,result=''
  for(const {a,b,r,zone} of pose.capsules){
    const ax=u*a.x+v*a.z-offset,bx=u*b.x+v*b.z-offset
    if(Math.min(ax,bx)>r||Math.max(ax,bx)<-r)continue
    const da=v*a.x-u*a.z-forward,db=v*b.x-u*b.z-forward
    const ay=flat*(a.y-y)-tilt*da,by=flat*(b.y-y)-tilt*db
    if(Math.min(ay,by)>r||Math.max(ay,by)<-r)continue
    const az=flat*da+tilt*(a.y-y),bz=flat*db+tilt*(b.y-y)
    if(Math.min(az,bz)-r>=nearest)continue
    const hit=depth(ax,ay,az,bx,by,bz,r)
    if(hit<nearest){nearest=hit;result=zone}
  }
  // 换回相对根平面的向前距离，供落点与掩体做同一坐标系的前后比较。
  if(contact)contact.offset=nearest/length
  return result
}
