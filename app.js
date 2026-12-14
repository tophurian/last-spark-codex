import {controls} from './input.js'
import {network,latency} from './network.js'
import {boot,get,set,unlock,blip} from './engine.js'
import {icon,heroes,heroFor,button as btn,fullscreenButton,esc} from './art.js?v=screen1'

const $=s=>document.getElementById(s), field=$('field'),ctx=field.getContext('2d')
const view=$('interface'),status=$('hud'),box=$('dialog')
const ids=heroes.map(h=>h[0])
const query=new URLSearchParams(location.search)
const saved=get('save'), runKey='save'
let g=null,seats=[],ui=initial(),save=saved?.schema===1?saved.run:null
let sound=get('sound',true), legacy=Math.min(5,Math.floor(get('wins',0)/2))
let mode=matchMedia('(pointer:coarse)').matches?'touch':'keys', device='keys'
let popup='',cursor=0,padId='',code=query.get('join')||'',ping=null,guest=false,remoteSave=null
let toastTimer,ready=false,dirty=true,dialogDirty=false,guard=0,latestFrame=0
let live,previousPage='',lastBar=''
let waitingForHost=false,nextJoin=0,roomError=''
const held=new Map(), edges=new Map(), actions=new Map()
const guestID=k=>k.startsWith('ls-codex1-g-')
const owner=k=>seats.findIndex(s=>s.device===k)
const wrap=(i,n)=>(i+n)%n
const clamp=(n,m)=>Math.min(m,Math.max(0,n))
function initial(page='lobby'){
  return {page,focus:0,resume:false,tab:0,player:0,bag:0,slot:0,side:0,pick:0,row:0}
}
function notify(t){
  $('notice').textContent=t
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>$('notice').textContent='',2550)
}
function noise(name){if(sound)blip(name)}
function offline(){
  guest=false;remoteSave=null;waitingForHost=false;nextJoin=0
  g=null;seats=[];ui=initial()
  held.clear();edges.clear();actions.clear()
  dirty=true
}
function disconnect(id){
  held.delete(id);edges.delete(id)
  const i=owner(id)
  if(i<0)return
  if(g){
    g.players[i].inactive=true
    if(!g.players.some(p=>!p.inactive))ui.page='pause'
    notify('P'+(i+1)+' disconnected · Press a button to return')
  }else{
    seats.splice(i,1);ui.focus=Math.max(0,seats.length-1)
  }
  dirty=true
}
const input=controls({
  onActivity(id){
    const next=id==='keys'?(input.touch?'touch':'keys'):'pad'
    if(mode!==next)dirty=true
    mode=next;device=id
    if(id.startsWith('pad'))padId=id
  },onDisconnect:disconnect,onRemap(t){notify(t);dialogDirty=true}
})
const net=network({
  onStatus(t){
    if(net.mode==='offline'){
      if(guest){
        offline()
        // Keep the last code available for a one-tap return after a drop.
        if(popup!=='online')modal('online')
      }
      roomError=popup==='online'?t:''
    }else roomError=''
    notify(t);dirty=dialogDirty=true
  },
  onLeave:disconnect,
  onReturn(oldId,id){
    const i=owner(oldId)
    if(i<0)return
    seats[i].device=id
    if(g)g.players[i].inactive=false
    dirty=true
  },
  onInput(id,u){
    const {x,y,ax,ay,melee,ranged,both,autoJump,...taps}=u
    // A phone can send press and release between two host frames.
    const last=held.get(id)
    for(const key of ['melee','ranged','both']){
      if(u[key]&&!last?.[key])taps[key]=true
    }
    held.set(id,{x,y,ax,ay,melee,ranged,both,autoJump,received:performance.now()})
    edges.set(id,{...edges.get(id),...taps})
  },
  onState(s){
    if(!guest||net.mode!=='guest'||!s.ui)return
    if(waitingForHost){
      waitingForHost=false
      if(popup==='online')modal('')
    }
    const next=s.g
    if(next?.sounds?.length&&g?.time!==next.time)next.sounds.forEach(noise)
    if(JSON.stringify([seats,ui,remoteSave])!==JSON.stringify([s.seats,s.ui,s.save]))dirty=true
    seats=s.seats;ui=s.ui;g=next;remoteSave=s.save
    // Joining by code or link is also the request to play. Use the existing
    // controller join message so this works with older hosts and touch users.
    if(g&&!g.over&&owner(net.id)<0&&performance.now()>=nextJoin){
      if(seats.length<4||g.players.some(p=>p.inactive)){
        net.sendInput({any:true})
        nextJoin=performance.now()+750
      }else{
        net.leave()
        roomError='Party full · All four heroes are playing'
        notify(roomError)
      }
    }
  }
})
function modal(type){
  popup=type;cursor=0;dialogDirty=true
  if(type==='online'){
    latency().then(v=>{ping=v;if(popup==='online')dialogDirty=true})
  }
  if(!type){box.innerHTML='';guard=performance.now()+110}
}
async function fullscreen(){
  if(document.fullscreenElement){
    try{await document.exitFullscreen()}catch{notify('Couldn’t exit full screen')}
    return
  }
  if(!document.documentElement.requestFullscreen)return modal('install')
  try{await document.documentElement.requestFullscreen()}catch{return modal('install')}
  try{await screen.orientation?.lock?.('landscape')}catch{}
}
document.addEventListener('fullscreenchange',()=>{dirty=true})
const localId=()=>guest?net.id:(seats.some(s=>s.device==='keys')?'keys':seats.find(s=>!guestID(s.device))?.device||'keys')
function toggle(){
  sound=!sound;set('sound',sound);noise('click');dirty=true
}
function choose(action,id){
  const [key,arg]=action.split(':')
  if(key==='close'){modal('');return}
  if(key==='controls'||key==='online'){roomError='';return modal(key)}
  // Request fullscreen directly from the local click, even for a guest.
  if(key==='fullscreen'||action==='menu:4')return fullscreen()
  if(key==='sound')return toggle()
  if(key==='host'){
    // Reserve the local player's seat even when they opened Play online first.
    if(!seats.length)lobby(id,{ok:true},false)
    net.host();dialogDirty=true;return
  }
  if(key==='connect'){
    if(!/^\d{5}$/.test(code))return notify('Enter a five-digit room code')
    if(net.mode==='host')net.leave()
    guest=true;waitingForHost=true;nextJoin=0;net.join(code);dialogDirty=true;return
  }
  if(key==='leave'){net.leave();modal('');return}
  if(key==='copy'){
    const u=new URL(location.href)
    u.searchParams.set('join',net.code)
    navigator.clipboard.writeText(u.href).then(()=>notify('Invite link copied')).catch(()=>notify('Share code '+net.code))
    return
  }
  if(key==='auto'){input.autoJump=!input.autoJump;dialogDirty=true;return}
  if(key==='sense'){input.sensitivity=input.sensitivity%5+1;dialogDirty=true;return}
  if(key==='motion'){
    input.motion().then(enabled=>{notify(enabled?'Motion taps on':'Motion taps off or unavailable');dialogDirty=true})
    return
  }
  if(key==='bind'){input.remap(padId,+arg);dialogDirty=true;return}
  if(key==='reset'){input.reset(padId);dialogDirty=true;return}
  if(key==='end'){modal('');home();return}
  if(guest&&key==='menu'&&ui.page==='pause')return guestMenu(+arg)
  if(guest&&action==='start'&&seats[owner(net.id)]?.ready)return notify('Waiting for the host to start')
  if(guest)net.sendInput({action})
  else actions.set(id,action)
}
function home(){
  seats=seats.filter((s,i)=>s?.device&&!g?.players[i]?.inactive).map(s=>({...s,ready:false}));g=null
  ui=initial();dirty=true
}
function saveRun(){
  if(!g||g.over||guest)return
  const copy=structuredClone(g)
  if(set(runKey,{schema:1,run:copy})){
    save=copy;notify('Saved · Dungeon '+g.dungeon+' / '+g.title);noise('loot')
  }else notify('Couldn’t save · Check browser storage')
}
function setResume(on){
  if(!save&&on)return
  ui.resume=on
  seats.forEach((s,i)=>{if(on&&save.players[i])s.hero=save.players[i].hero;s.ready=on})
  dirty=true
}
function start(id,again=false){
  if(again)seats=seats.filter((s,i)=>s.device&&!g.players[i]?.inactive)
  if(!seats.length)seats.push({device:id,hero:ids[0],ready:true})
  if(!again&&seats.length>1&&seats.some(s=>!s.ready)){
    const s=seats[owner(id)]
    if(s)s.ready=true
    if(seats.some(s=>!s.ready))return notify('Everyone choose a hero and press A / × to ready up')
  }
  seats.forEach(s=>s.ready=true)
  if(ui.resume&&save&&!again){
    g=structuredClone(save)
    live.R.migrate?.(g)
    const connected=seats.length
    for(let i=0;i<Math.max(connected,g.players.length);i++){
      const p=g.players[i]||live.R.addPlayer(g,seats[i].hero)
      seats[i]??={device:'',hero:p.hero,ready:false}
      seats[i].hero=p.hero;p.inactive=i>=connected
    }
    if(g.players.every(p=>p.inactive||p.ghost)){
      const j=g.players.findIndex(p=>!p.ghost)
      if(j>=0){
        seats[j].device=seats[0].device;seats[0].device=''
        g.players[j].inactive=false;g.players[0].inactive=true
      }
    }
    notify('Checkpoint restored')
  }else{
    const seed=query.has('seed')?Number(query.get('seed'))>>>0:crypto.getRandomValues(new Uint32Array(1))[0]
    g=live.R.create(seats.map(s=>s.hero),seed,legacy)
  }
  ui=initial('play');dirty=true;noise('door')
}
function lobby(id,u,remote){
  const [act,arg]=(u.action||'').split(':')
  const switchHero=u.right||act==='next'?1:u.left||act==='prev'?-1:0
  let i=owner(id)
  if(u.map&&!remote)return modal('online')
  if(!remote&&(u.lb||act==='resume'||act==='new'))return setResume(act==='new'?false:act==='resume'||!ui.resume)
  if(!remote&&(u.start||act==='start'))return start(id)
  if(remote&&(u.start||act==='start'))u.ok=true
  if(i<0&&seats.length<4&&(switchHero||u.ok||(u.any&&!u.back)||act==='hero'||u.hero)){
    i=seats.length;seats.push({device:id,hero:ui.resume&&save?.players[i]?save.players[i].hero:ids[i],ready:ui.resume})
    dirty=true
  }
  if(i<0)return
  const s=seats[i]
  if(u.back){
    if(s.ready&&!ui.resume)s.ready=false
    else seats.splice(i,1)
    ui.focus=Math.max(0,seats.length-1);dirty=true;noise('switch');return
  }
  if(!(switchHero||u.ok||u.hero||act==='hero'||u.any))return
  ui.focus=i
  if(!ui.resume||!save?.players[i]){
    if(switchHero){
      s.ready=false;s.hero=ids[wrap(ids.indexOf(s.hero)+switchHero,ids.length)]
    }
    if(act==='hero'&&ids[+arg]){s.hero=ids[+arg];s.ready=true}
    if(u.hero&&ids.includes(u.hero)){s.hero=u.hero;s.ready=true}
  }
  if(u.ok)s.ready=true
  dirty=true;noise(s.ready?'click':'switch')
}
function pause(i){
  ui=initial('pause');ui.player=Math.max(i,0);dirty=true;noise('switch')
}
function openMenu(row,remote){
  if(remote){
    if(row===0||row===6)notify('Only the host can save or end a run')
    return
  }
  ;[saveRun,()=>modal('controls'),()=>modal('remap'),()=>modal('touch'),fullscreen,toggle,()=>modal('end')][row]?.()
}
function guestMenu(row){
  if(!(row>=1&&row<=5))return notify('Only the host can save or end a run')
  openMenu(row,false)
}
function changePlayer(i){
  ui.player=wrap(i,g.players.length)
  ui.pick=ui.bag=ui.slot=ui.side=0
}
function paused(id,u,remote){
  const [act,arg]=(u.action||'').split(':')
  if(!(u.ok||u.start||u.back||u.take||u.drop||u.lb||u.rb||u.lt||u.rt||u.left||u.right||u.up||u.down||act))return
  const dy=+!!u.down-+!!u.up
  dirty=true;noise('switch')
  if(u.start||act==='unpause'||(u.back&&!ui.pick&&!ui.side)){ui.page='play';return}
  if(u.back){ui.side=ui.pick=0;return}
  if(u.lb||u.rb||act==='tab'){
    ui.tab=act==='tab'?clamp(+arg||0,2):wrap(ui.tab+(u.rb?1:-1),3)
    ui.side=ui.pick=ui.row=0;return
  }
  if(u.lt||u.rt||act==='player'){
    if(!remote)changePlayer(act==='player'?+arg||0:ui.player+(u.rt?1:-1))
    return
  }
  if(ui.tab===2){
    ui.row=wrap(ui.row+dy,live.U.menuRows.length)
    if(act==='menu'||u.ok)openMenu(act==='menu'?+arg:ui.row,remote)
    return
  }
  if(ui.tab!==0||remote&&owner(id)!==ui.player)return
  const p=g.players[ui.player]
  if(p)live.U.equipmentInput(g,p,ui,u,live.R,noise,notify)
}

function handle(id,u){
  const remote=guestID(id)
  if(remote&&u.action&&!/^(?:hero:[0-4]|prev|next|start|map|pause|unpause|bag:\d{1,4}|slot:(?:[0-9]|1[0-5])|tab:[0-2]|drop|remove)$/.test(u.action))delete u.action
  if(ui.page==='lobby')return lobby(id,u,remote)
  let i=owner(id)
  if(ui.page==='recap'){
    if(remote)return
    if(u.action==='again'||u.ok||u.start)start(id,true)
    else if(u.action==='home'||u.back)home()
    return
  }
  if(g&&(!g.players[i]||g.players[i].inactive)&&(u.any||u.ok||u.start)){
    if(i<0)i=g.players.findIndex(p=>p.inactive)
    if(i>=0){
      seats[i].device=id;g.players[i].inactive=false;g.players[i].inv=1.3
      notify('P'+(i+1)+' rejoined')
    }else if(seats.length<4){
      const hero=u.hero||ids[seats.length]
      seats.push({hero,ready:true,device:id});live.R.addPlayer(g,hero)
    }
    dirty=true;return
  }
  if(remote&&(i<0||g.players[i]?.inactive))return
  if(ui.page==='pause')return paused(id,u,remote)
  if(u.map||u.action==='map'||ui.page==='map'&&(u.back||u.start)){
    ui.page=ui.page==='map'?'play':'map';dirty=true;noise('switch')
  }else if(u.start||u.action==='pause')pause(i)
}
function popupInput(u){
  if(input.remapping)return
  if(u.back||u.start){modal('');return}
  const choices=[...box.querySelectorAll('button:not(.square)')]
  if(choices.length&&(u.down||u.right||u.up||u.left)){
    const n=popup==='remap'&&(u.up||u.down)?2:1
    cursor=wrap(cursor+(u.down||u.right?n:-n),choices.length);dialogDirty=true
  }
  if(u.ok)choose(choices[cursor]?.dataset.action||'close',device)
}
function paintDialog(){
  dialogDirty=false
  if(!popup)return
  const focused=document.activeElement?.id==='code'
  box.innerHTML=live.U.popup(popup,{net,ping,controls:input,padId,cursor,mode,code,waitingForHost,roomError})
  if(focused&&$('code'))$('code').focus()
}
function render(){
  const {W,R,U,images}=live
  const page=ui.page
  const full=!!document.fullscreenElement
  const env={ui,g,seats,save:guest?remoteSave:save,net,mode,R,legacy,sound,full,benchGrid:true}
  const switched=page!==previousPage
  if(switched||dirty){
    previousPage=page
    document.body.dataset.page=page
    document.body.dataset.mode=mode
    view.innerHTML=page==='lobby'?U.lobby(env):page==='pause'?U.paused(env):page==='recap'?U.recap(env):''
    $('utility').innerHTML=page==='lobby'?`<span class="edition"><img src="spark.svg" alt="">Codex Edition <small>${esc(live.info.id)}</small></span><div>${btn('controls',icon('help'),'square','How to play')}${btn('sound',icon(sound?'sound':'mute'),'square',sound?'Mute sound':'Enable sound')}${fullscreenButton(full)}</div>`:''
    $('mobile').innerHTML=mode==='touch'&&page==='play'?U.touchBar():''
    if(page==='pause'){
      const grid=view.querySelector('.inventory'), selected=grid?.querySelector('.selected')
      if(selected)grid.scrollTop=Math.max(0,selected.offsetTop-grid.offsetTop-grid.clientHeight+selected.offsetHeight+8)
    }
    dirty=false
  }
  if(dialogDirty)paintDialog()
  if(g){
    W.draw(ctx,g,images,page==='map')
    if(page==='play'||page==='map'){
      const html=U.hud(env)
      if(lastBar!==html){
        const oldButtons=status.querySelector('.gamebtns')
        const fragment=document.createRange().createContextualFragment(html)
        if(oldButtons&&!switched){
          const top=status.querySelector('.top')
          const buttons=fragment.querySelector('.gamebtns')
          buttons.remove()
          while(top.firstChild!==oldButtons)top.firstChild.remove()
          top.prepend(...fragment.querySelector('.top').childNodes)
          status.querySelector('.bottom').replaceWith(fragment.querySelector('.bottom'))
        }else status.replaceChildren(fragment)
        lastBar=html
      }
    }else if(lastBar){status.innerHTML='';lastBar=''}
  }else if(lastBar){status.innerHTML='';lastBar=''}
}
function inputs(now){
  const myself=g?.players[owner(guest?net.id:'keys')]
  let aim=null
  if(myself){
    const [x,y]=live.W.screen(g,myself),r=field.getBoundingClientRect()
    aim=[r.left+x*r.width/1280,r.top+y*r.height/720]
  }
  const local=input.poll(ui.page==='play'&&!popup,aim,myself?.last)
  if(popup){
    if(guest&&net.connected)net.sendInput({})
    popupInput(local[device]||local.keys)
    // Keep accepting guest picks while the host is displaying the code.
    if(net.mode==='host'&&ui.page==='lobby'){
      for(const [id,taps] of edges)handle(id,taps)
      edges.clear()
    }
    return null
  }
  if(input.remapping||now<guard)return null
  if(guest){
    const u=local[device]||local.keys
    if(ui.page==='pause'&&ui.tab===2&&u.ok){
      guestMenu(ui.row)
      return null
    }
    if(net.connected&&!waitingForHost)net.sendInput(u)
    return null
  }
  for(const [id,value] of held){
    local[id]={...(now-value.received<1200?value:{}),...edges.get(id)}
  }
  edges.clear()
  for(const [id,action] of actions)(local[id]??={}).action=action
  actions.clear()
  return local
}
function update(now,dt){
  const controls=inputs(now)
  if(controls){
    const before=ui.page
    for(const [id,u] of Object.entries(controls)){
      handle(id,u)
      if(ui.page!==before||popup)break
    }
    if(ui.page==='play'&&before==='play'&&g&&!popup){
      const clears=g.clears
      live.R.step(g,seats.map(s=>controls[s.device]||{}),dt)
      for(const name of g.sounds)noise(name)
      if(g.clears>clears){
        const wins=get('wins',0)+1
        set('wins',wins);legacy=Math.min(5,Math.floor(wins/2))
      }
      if(g.over){ui.page='recap';dirty=true}
    }
  }
  if(net.mode==='host')net.sendState({g,ui,seats,save:save?{dungeon:save.dungeon,hero:save.players[0].hero}:null})
  render()
}
let checkpoint,grace=0,failed=false
function frame(now){
  const dt=Math.min(.08,(now-latestFrame)/1000||.016)
  latestFrame=now
  try{
    if(live.swap()){
      dirty=true;failed=false;grace=now+4000
      checkpoint=structuredClone({g,ui,seats})
      if(g)live.R.migrate?.(g)
    }
    if(now<grace)checkpoint=structuredClone({g,ui,seats})
    else checkpoint=null
    if(!failed)update(now,dt)
  }catch(e){
    console.error(e)
    if(live.rollback()){
      if(checkpoint)({g,ui,seats}=checkpoint)
      dirty=true;grace=0
    }else if(guest){
      net.leave();offline();notify('Disconnected · Invalid room data')
    }else{
      failed=true
      $('notice').innerHTML='Run paused after an error. '+btn('recover','Retry')
    }
  }
  requestAnimationFrame(frame)
}
document.addEventListener('click',e=>{
  const action=e.target.closest('[data-action]')?.dataset.action
  if(!action||!ready)return
  if(action==='recover'){failed=false;dirty=true;notify('Retrying…');return}
  if(sound)unlock()
  noise('click')
  const id=action.startsWith('hero:')||['prev','next'].includes(action)?'keys':localId()
  choose(action,id)
})
document.addEventListener('input',e=>{
  if(e.target.id==='code')code=e.target.value=e.target.value.replace(/\D/g,'').slice(0,5)
})
window.addEventListener('keydown',e=>{
  if(e.target.id==='code'){
    if(e.key==='Enter')choose('connect',device)
    if(e.key==='Escape')modal('')
  }else if(e.code==='F11'&&!e.repeat){
    e.preventDefault();fullscreen()
  }
  if(sound)unlock()
})
window.addEventListener('pointerdown',()=>{if(sound)unlock()})
window.addEventListener('pagehide',()=>{if(guest)net.leave()})
window.addEventListener('blur',()=>{if(!guest&&net.mode==='offline'&&ui.page==='play')pause(0)})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!guest&&ui.page==='play')pause(0)})
$('fireflies').innerHTML=Array.from({length:38},(_,i)=>`<i style="left:${(i*47)%99}%;bottom:${(i*23)%72}%;animation-delay:-${i*.41}s;animation-duration:${5+i%6}s"></i>`).join('')
export async function begin(initial){
  live=await boot(()=>g,notify,initial)
  $('notice').textContent=''
  ready=true
  if(/^\d{5}$/.test(code)){modal('online');choose('connect','keys')}
  requestAnimationFrame(frame)
  if(location.hostname==='127.0.0.1'&&query.has('test'))window.inspectGame=()=>({g,seats,ui,net,live,input})
}
