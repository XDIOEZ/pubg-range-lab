// 初速缺失的道具只用模拟速度安排特效到达时刻。换弹取 Almanac 的 tactical_s / empty_s，工具后坐为模拟。
const tool={
  type:'TOOL',utility:true,noGrip:true,damage:0,fireModes:['single'],pellets:1,
  slots:{scope:[0],muzzle:[0],grip:[0],mag:[0],stock:[0]},
  kick:[11,8,.3,0,1,8,1],mag:1
}
export const utilityWeapons=[
  {...tool,name:'M79',slug:'m79',ammo:'40mm 烟雾弹',maxRange:400,
    interval:3500,reload:[3.5,3.5],speed:100,simulatedSpeed:true,rise:.72,
    source:'https://pubg.com/en/news/1735',
    note:'40 毫米烟雾弹，无伤害。换弹取公告范围下限 3.5 秒，飞行和两段烟幕为模拟。'},
  {...tool,name:'信号枪',slug:'flare-gun',ammo:'信号弹',maxRange:300,
    interval:3500,reload:[3.5,3.5],speed:125,simulatedSpeed:true,rise:.45,
    source:'https://pubg.innerpulse.net/weapons/flare-gun/',
    note:'在靶位模拟红色信号弹，飞行时间和 300 米上限为靶场设定，不呼叫空投。'},
  {...tool,name:'电击枪',slug:'stun-gun',ammo:'电击弹',maxRange:100,
    mag:3,interval:700,reload:[1.733,2],speed:180,rise:.18,
    source:'https://pubg.gs/weapons/stun-gun/',
    note:'每把可用 3 发，靶场换弹模拟换新。电弧和飞行时间为模拟，无伤害。'}
].map(w=>({...w,flight:[50,100,200,300].map(d=>1000*d/w.speed)}))
