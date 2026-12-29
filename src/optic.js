// 分划只作游戏内示意。取视线为坐标原点，准尖落在 (0,0)，不叠加红点和描边。
function markings(){
  let ticks=''
  for(let i=0;i<9;i++){
    const h=i%4===0?9:5
    ticks+='M'+(15+i*10)+' '+(-h)+'v'+2*h
  }
  return `
    <div class="vss-housing" aria-hidden="true"></div>
    <svg class="vss-glass" viewBox="-500 -500 1000 1000" aria-hidden="true">
      <g class="vss-fine">
        <path d="M116 0H302${ticks}"/>
        <path transform="scale(-1 1)" d="M116 0H302${ticks}"/>
        <path d="M-6 52L0 40l6 12M-6 94L0 82l6 12"/>
        <path d="M-210 42V220M-210 210H210M-70 124V220M70 157V220M210 171V220
          M-210 43q14 20 36 29M-210 97q15 16 36 22
          M-105 114l70 19M-105 146l70 12
          M35 152l70 9M35 171l70 6M175 169l35 2M175 182l35 1"/>
      </g>
      <path d="M0 0 9 15 0 6 -9 15Z"/>
      <g class="vss-values">
        <text x="-95" y="34">10</text><text x="95" y="34">10</text>
        <text x="-232" y="59">1.7</text><text x="-232" y="108">1.0</text>
        <text x="-210" y="242">1</text><text x="-70" y="242">2</text>
        <text x="70" y="242">3</text><text x="210" y="242">4</text>
      </g>
    </svg>`
}

export function setupOptic(w){
  const scope=document.getElementById('scope')
  const vss=w.slug==='vss'
  scope.classList.toggle('vss',vss)
  if(vss&&!scope.querySelector('.vss-glass'))scope.insertAdjacentHTML('beforeend',markings())
}
