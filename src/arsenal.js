import {weapons,scopes,muzzles,grips,mags,fovs} from './ballistics.js'

export const categories={AR:'突击步枪',SMG:'冲锋枪',DMR:'射手步枪',SR:'狙击步枪',LMG:'轻机枪',SG:'霰弹枪',HG:'手枪',SPECIAL:'弩',TOOL:'道具枪'}
export const modeNames={single:'单发',burst:'点射',auto:'全自动',fast:'高速连发'}
export const parts={
  scope:scopes,muzzle:muzzles.map(x=>x[0]),grip:grips.map(x=>x[0]),mag:mags,stock:['无枪托','重型枪托']
}
export const presetNames=['基础','近距','控枪','远距']
export const zoomFov=(w,scope)=>(scope===0||w.fixedSight&&w.slug!=='p90')&&w.adsFov?w.adsFov:fovs[scope]
export const opticName=(w,scope)=>w.slug==='p90'?['内置全息','内置 2 倍'][scope]:w.fixedSight||scopes[scope]
export function kitFor(w,preset=0) {
  const options=w.slots
  const far=options.scope.at(-1)
  const source=[
    [0,0,0,0,0],[0,3,2,2,0],[2,1,1,1,1],[far,1,3,2,1]
  ][preset]
  const k={}
  Object.keys(parts).forEach((key,i)=>{
    const choices=options[key]
    const want=source[i]
    k[key]=choices.includes(want)?want:want&&choices.length>1?choices[1]:choices[0]??0
  })
  return k
}
export const matches=(a,b)=>Object.keys(parts).every(key=>a[key]===b[key])
export const presetFor=(w,kit)=>presetNames.findIndex((name,i)=>matches(kitFor(w,i),kit))
export const ammoLabel=w=>/^[0-9.]+$/.test(w.ammo)?w.ammo+' mm':w.ammo
export function slotKit(p){return {gun:p.gun,kit:{...p.kits[p.gun]}}}
export function useSlot(p,index){
  const saved=p.saved[index]
  if(!saved||p.mode===3&&weapons[saved.gun].utility)return false
  p.gun=saved.gun
  p.kits[p.gun]={...saved.kit}
  return true
}
// 旧版只存 7 把枪。按原编号保留已有配装，新枪取合法默认值。
export function restore(p,old) {
  const {kits=[],...rest}=old||{}
  Object.assign(p,rest)
  p.kits=weapons.map((w,i)=>{
    if(!kits[i])return p.kits[i]
    const kit=kitFor(w)
    for(const key of Object.keys(kit))if(w.slots[key].includes(kits[i][key]))kit[key]=kits[i][key]
    return kit
  })
  return p
}
