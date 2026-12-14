// Small, single-colour glyphs drawn on a 24-unit grid.
const paths = {
  sound:'M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6 M19 6q6 6 0 12',
  mute:'M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6',
  full:'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',
  exitFull:'M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5',
  help:'M9 9q0-3 3-3t3 3q0 2-3 3v2m0 3v.25 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  close:'M6 6l12 12M18 6 6 18', right:'M9 5l7 7-7 7',left:'M15 5l-7 7 7 7',
  globe:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M2 12h20M12 2c-6 4-6 16 0 20 6-4 6-16 0-20',
  pad:'M8 6H6q-2 0-3 4L2 16q0 5 5 0l1-1h8l1 1q5 5 5 0l-1-6q-1-4-3-4H8z M6 11h4M8 9v4m7-1h.5m2-2h.5',
  play:'M6 3v18l14-9z', check:'M4 12l5 5L20 6', pause:'M7 5h2v14H7zm8 0h2v14h-2z',
  map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6 3V6',
  jump:'M12 19V4m-7 7 7-7 7 7M4 21h16',gift:'M3 8h18v4H3zM5 12v9h14v-9M12 8v13m0-13C-1 8 8-4 12 8c13 0 4-12 0 0',
  dash:'M4 6l6 6-6 6m9-12 6 6-6 6',laser:'M4 20 18 6M9 20l12-12M4 15 16 3M4 3v6m-3-3h6',
  portal:'M20 12a8 10 0 1 1-16 0 8 10 0 0 1 16 0M9 18c-3-4-1-10 4-11m-3 5h12m-4-3 4 3-4 3',
  spines:'M12 3v5m0 8v5M3 12h5m8 0h5M6 6l3 3m6 6 3 3M6 18l3-3m6-6 3-3',
  roll:'M3 12a9 9 0 1 0 9-9Q4 3 4 11c0 9 13 9 13 1 0-5-8-5-8 0h3',
  save:'M4 4h13l3 3v13H4zm4 0v6h7V4m1 16v-6H8v6',
  people:'M4 20v-3q0-4 5-4t5 4v3M12 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0m4-2a3 3 0 0 1 0 6m1 2q4 0 4 5v2'
}
export const icon=name=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="${['play','pause'].includes(name)?'currentColor':'none'}" stroke="currentColor" stroke-linecap="square" stroke-linejoin="round" stroke-width="2.2"><path d="${paths[name]}"/></svg>`

// Title lettering. Four layers of stepped shadows under the enamel face.
const letters={L:[48,48,48,48,48,48,48,63,63],A:[30,63,51,51,51,63,63,51,51],S:[31,63,48,48,30,3,3,63,62],T:[63,63,12,12,12,12,12,12,12],P:[62,63,51,51,63,62,48,48,48],R:[62,63,51,51,62,60,54,51,51],K:[51,51,54,60,56,60,54,51,51]}
function word(str,offset,color){
  let d=''
  ;[...str].forEach((c,i)=>letters[c].forEach((v,y)=>{
    for(let x=0;x<6;x++)if(v & (32>>x))d+='M'+(i*7+x+offset)+' '+(y+3)+'h1v1h-1Z'
  }))
  return `<path d="${d}" stroke="#091127" stroke-width="1.65" transform="translate(0 1.2)"/><path d="${d}" stroke="#091127" stroke-width="1.5"/><path d="${d}" fill="${color==='gold'?'#ad4820':'#4d779e'}" transform="translate(0 1)"/><path d="${d}" fill="url(#${color})"/>`
}
export const title=`<svg class="title" viewBox="0 0 77 16" role="img" aria-label="Last Spark" shape-rendering="crispEdges">
<defs><linearGradient id="ivory" x2="0%" y2="100%"><stop stop-color="#fffdec"/><stop offset=".52" stop-color="#fffad9"/><stop offset=".52" stop-color="#d9ebeb"/><stop offset="1" stop-color="#9fcce8"/></linearGradient>
<linearGradient id="gold" x2="0%" y2="100%"><stop stop-color="#fff8b9"/><stop offset=".2" stop-color="#ffe27d"/><stop offset=".52" stop-color="#ffd056"/><stop offset=".52" stop-color="#ffb332"/><stop offset="1" stop-color="#ff8d21"/></linearGradient></defs>
${word('LAST',2,'ivory')}${word('SPARK',41,'gold')}
<path fill="#0d1734" d="M34 0h2v2h1v2h1v1h1v1h2v3h-2v1h-1v1h-1v2h-1v3h-2v-3h-1v-2h-1v-1h-1V9h-2V6h2V5h1V4h1V2h1z"/>
<path fill="#fe9722" d="M35 1l2 5 4 1.5-4 2-2 5-2-5-4-2L33 6Z"/><path fill="#fff497" d="M35 2l1 4 4 1.5-4 1-1 4-1-4-4-1L34 6Z"/><path fill="white" d="M34 6h2v3h-2z"/>
</svg>`
export const heroes=[
  ['adventurer','Adventurer','Dash','Dash through enemies and dodge incoming hits.','sword','bow','dash','#64f7d5'],
  ['guardian','Guardian','Laser','Fire a piercing beam through enemies in a line.','axe','heavybow','laser','#6fbaff'],
  ['portal','Rift Walker','Portals','Link two tiles. A third portal replaces the oldest.','daggers','wand','portal','#cc93ff'],
  ['cactus','Cactus','Spines','Knock back enemies on all eight adjacent tiles.','pike','blowgun','spines','#bef07b'],
  ['armadillo','Armadillo','Roll','Curl up and roll safely. You can’t attack in a ball.','maul','disc','roll','#ffad64']
]
export const portrait=(hero,action='idle')=>{
  const key='sheet_'+hero+'_'+action
  return `<span class="sprite" style="background-image:url('${sprites?.[key]?.src||'sprites/'+key+'.png'}')"></span>`
}
export const colors=['#66f4c0','#ffae60','#9baeff','#ff8da6']
export const heroFor=id=>heroes.find(h=>h[0]===id)||heroes[0]
// Use exactly the URL decoded for the canvas. A second, unversioned
// request can fail independently or keep a stale thumbnail after a deploy.
let sprites
export function useSprites(images){sprites=images}
export function pic(stem,label='',hash=''){
  const key=/^[a-z0-9_]+$/i.test(stem)?stem:'missing'
  const src=sprites?.[key]?.src||'sprites/'+key+'.png'+(hash?'?v='+hash:'')
  return `<img class="pix" alt="${esc(label)}" title="${esc(label)}" src="${esc(src)}">`
}
export const itemIcon=o=>o?pic((o.kind==='part'?'aug_':o.kind==='power'?'pow_':'wpn_')+o.type,o.name):''
export const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export const timeText=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
export const key=k=>`<kbd>${k}</kbd>`
export const button=(action,text,cls='',tip='')=>`<button type="button" data-action="${action}" class="${cls}" ${tip?'aria-label="'+tip+'" title="'+tip+'"':''}>${text}</button>`
export const fullscreenButton=active=>button('fullscreen',icon(active?'exitFull':'full'),'square',active?'Exit full screen':'Full screen')
