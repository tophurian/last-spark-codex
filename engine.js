const prefix='last-spark-codex:'
export function get(key,fallback=null){
  try{return JSON.parse(localStorage.getItem(prefix+key))??fallback}catch{return fallback}
}
export function set(key,data){
  try{localStorage.setItem(prefix+key,JSON.stringify(data));return true}catch{return false}
}
let audio,master
export function unlock(){
  try{
    if(!audio){
      audio=new AudioContext()
      master=audio.createGain()
      master.gain.value=.105
      master.connect(audio.destination)
    }
    if(audio.state==='suspended')audio.resume().catch(()=>{})
  }catch{}
}
const notes={slash:[240,66,.09],shoot:[620,190,.07],hit:[110,48,.1],hurt:[185,50,.23],skill:[345,980,.24],jump:[193,412,.16],death:[330,48,.68],loot:[554,831,1109],revive:[440,554,659,880],warn:[220,185,.2],boom:[115,29,.38],clear:[392,494,587,784],door:[294,440,587],switch:[494,659,.06],click:[392,523,.11]}
export function blip(key){
  if(!audio||!notes[key]||audio.state!=='running')return
  const ns=notes[key]
  function tone(a,b,d,t,w){
    const osc=audio.createOscillator(),v=audio.createGain()
    osc.type=w
    osc.frequency.setValueAtTime(a,t)
    osc.frequency.exponentialRampToValueAtTime(b,t+d)
    v.gain.setValueAtTime(.001,t)
    v.gain.exponentialRampToValueAtTime(.55,t+.008)
    v.gain.exponentialRampToValueAtTime(.001,t+d)
    osc.connect(v).connect(master)
    osc.start(t);osc.stop(t+d+.01)
  }
  if(ns[2]>1)ns.forEach((n,j)=>tone(n,n,.25,audio.currentTime+j*.085,'sine'))
  else tone(...ns,audio.currentTime,['hurt','boom','hit'].includes(key)?'sawtooth':'triangle')
}
const loadSprite=async(name,hash)=>{
  const img=new Image()
  img.src='sprites/'+name+'.png?v='+hash
  await img.decode()
  return img
}
async function files(){
  const res=await fetch('version.json',{cache:'no-store'})
  if(!res.ok)throw Error('Manifest unavailable')
  return res.json()
}
async function build(info,old){
  const [R,W,U]=await Promise.all(['rules','world','menus'].map(k=>{
    const url='./'+k+'.js?v='+info[k]
    return import(url)
  }))
  const images={...old?.images}
  await Promise.all(Object.entries(info.sprites).map(async ([name,hash])=>{
    if(old?.info.sprites[name]!==hash)images[name]=await loadSprite(name,hash)
  }))
  if(typeof R.step!=='function'||typeof W.draw!=='function'||typeof U.lobby!=='function')throw Error('Incomplete build')
  return {R,W,U,images,info}
}
// Import into a candidate first. Exercise the current save and render offscreen.
// A bad download, module or drawing rule should never replace a working run.
export async function boot(getRun,notice,initial){
  const live=initial||await build(await files())
  live.U.useSprites?.(live.images)
  let previous,failed,polling=false,pending
  const poll=async()=>{
    if(polling||document.hidden)return
    polling=true
    try{
      const info=await files()
      if(info.id===live.info.id||info.id===failed)return
      const candidate=await build(info,live)
      const sample=structuredClone(getRun()||candidate.R.create(['adventurer'],1))
      candidate.R.migrate?.(sample)
      candidate.R.step(sample,[],1/60)
      const c=document.createElement('canvas');c.width=1280;c.height=720
      candidate.W.draw(c.getContext('2d'),sample,candidate.images)
      pending=candidate
    }catch(err){console.warn('Live update deferred',err);notice('Update unavailable · Current build retained')}
    finally{polling=false}
  }
  const interval=Number(new URLSearchParams(location.search).get('poll')||10)
  setInterval(poll,1000*Math.max(2,interval||10))
  live.swap=()=>{
    if(!pending)return false
    previous={R:live.R,W:live.W,U:live.U,images:live.images,info:live.info}
    Object.assign(live,pending);pending=null
    live.U.useSprites?.(live.images)
    notice('Updated · '+live.info.note)
    return true
  }
  live.rollback=()=>{
    if(!previous)return false
    failed=live.info.id;Object.assign(live,previous);previous=null
    live.U.useSprites?.(live.images)
    notice('Update reverted · Your run is safe')
    return true
  }
  return live
}
