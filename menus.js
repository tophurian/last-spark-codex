import {icon,heroes,heroFor,colors,key,button as btn,itemIcon,pic,portrait,title,esc,timeText} from './art.js'
const pill=(n,lock=false)=>`<b class="pill" style="--p:${colors[n]}">P${n+1}${lock?icon('check'):''}</b>`
const cls=b=>b?' selected':''
export const tabs=['Equipment','Stats','Menu']
export const menuRows=['Save run','Controls','Remap gamepad','Touch settings','Full screen','Sound','End run']
export const groups=['melee','ranged','part']
export const names=['Adventurer','Guardian','Rift Walker','Cactus','Armadillo']
export const labels=['Both attacks / Confirm','Jump / Back','Spare','Take / Drop','Previous tab','Hero ability','Melee','Ranged','Map','Pause / Start','Left stick click','Right stick click','Previous ranged','Next ranged','Previous melee','Next melee']
export const padNames=['A / ×','B / ○','X / □','Y / △','LB / L1','RB / R1','LT / L2','RT / R2','View','Menu','LS','RS','↑','↓','←','→']
const num=(n,limit)=>Number.isInteger(n)&&n>=0&&n<limit?n:0
export function lobby({seats,ui,save,net,mode,R,legacy}){
  const focus=num(ui.focus,4), slot=seats[focus], id=heroFor(slot?.hero||(ui.resume&&(save?.players?.[0]?.hero||save?.hero)))[0], touch=mode==='touch',pad=mode==='pad'
  const [_,name,special,desc,one,two,ability,color]=heroFor(id)
  const choosing=seats.some(s=>!s.ready)
  const titleText=net.mode==='guest'?'Ready up':ui.resume?'Resume run':'Start run'
  const online=net.mode!=='offline'
  const roster=heroes.map(([h,n,,,,,,tint],i)=>{
    const owners=seats.map((s,j)=>s.hero===h?pill(j,s.ready):'').join('')
    const selected=h===id
    return btn('hero:'+i,`<span class="hero-face"><span class="rays"></span><span class="bust" style="--pos:${[0,24.7,50,75,100][i]}%"></span></span><span class="name">${n}</span><span class="flags">${owners}</span><b class="corners"></b>`, 'hero'+cls(selected), n)
      .replace('<button ',`<button style="--glow:${tint}" aria-pressed="${selected}" `)
  }).join('')
  return `<div class="lobby">
      <div class="brand">${title}<div class="subtitle"><i></i>A Guardian Dungeon<i></i></div></div>
      <div class="choose">${ui.resume?'Saved party':choosing?'Choose your hero':seats.length?'Party ready':'Choose your hero'}</div>
      <div class="lineup">${btn('prev',icon('left'),'arrow','Previous hero')}${roster}${btn('next',icon('right'),'arrow','Next hero')}</div>
      <div class="loadout" style="--tint:${color}"><div class="ability-icon">${icon(ability)}</div><div class="ability"><strong>${special}</strong> <small>${R.bonus(id)}s</small><p>${desc}</p></div>
        <div class="gear">${[one,two].map(w=>pic('wpn_'+w,R.weapons[w][0])).join('')}</div></div>
      ${save&&net.mode!=='guest'?`<div class="run-mode">${btn('new','New run',cls(!ui.resume))}${btn('resume','Resume · Dungeon '+Number(save.dungeon),cls(ui.resume))}</div>`:''}
      <div class="actions">${btn('start',icon('play')+titleText+(!touch?key(pad?'Menu':'Enter'):''),'cta primary')}${btn('online',icon(online?'people':'globe')+(online?'Room '+esc(net.code):'Play online'),'cta secondary')}</div>
      <div class="join">${icon('pad')} ${seats.length?seats.length+' / 4 joined':'1–4 players'}<i></i>${net.mode==='guest'?'The host starts the run':seats.length===4?'Party full':touch?'Tap a hero to join':'Press a controller button to join'}${legacy?'<i></i>+'+Number(legacy)+' legacy':''}</div>
      <footer>${touch?'Tap to choose':pad?key('← →')+' Choose '+key('A / ×')+' Ready '+key('B / ○')+' Back':key('← →')+' Choose '+key('J')+' Ready '+key('Esc')+' Back'} <span><a href="gallery.html">Art gallery</a> · By Topher &amp; Thoren</span></footer>
    </div>`
}
const boostLabel={boots:'Speed',coil:'Attack rate',rune:'Reach',ward:'Armor',aegis:'Immunity',focus:'Recharge',might:'Damage'}
function buffs(g){
  return Object.entries(boostLabel).filter(([k])=>g.team[k]>0).map(([k,label])=>{
    const v=Number(g.team[k])
    return `<span title="${label}">${pic('pow_'+k)}<b>${label}</b> +${k==='ward'?v.toFixed(2).replace(/\.?0+$/,''):k==='aegis'?v.toFixed(1)+'s':Math.round(v*100)+'%'}</span>`
  }).join('')
}
const dps=n=>n.toFixed(2)
function stats(g){
  const best=Math.max(...g.players.map(p=>p.stats.dealt))
  return `<div class="summary" style="margin:.3rem 0 .6rem"><div>Dungeon <b>${+g.dungeon}</b></div><div>Rooms cleared <b>${Math.max(0,+g.combat-(g.cleared?0:1))}</b></div><div>Time <b>${timeText(g.time)}</b></div><div>Bosses <b>${+(g.bossKills??g.clears)}</b></div></div>
    <div class="scores">${g.players.map((p,j)=>`<div style="--p:${colors[j]}">${portrait(heroFor(p.hero)[0])}<strong>${pill(j)} ${heroFor(p.hero)[1]}</strong><p>${p.ghost?'Downed by '+esc(p.killedBy):p.inactive?'Disconnected':+p.hp+' / '+(+p.maxHp)+' HP'}</p>
      <div>Run DPS <b style="color:var(--gold)">${dps(g.time>0?p.stats.dealt/g.time:0)}</b></div>
      <div>Peak DPS <b>${dps(+p.stats.peakDps||0)}</b></div>
      <div>Damage <b>${+p.stats.dealt}</b></div><div>Kills <b>${+p.stats.kills}</b></div><div>Taken <b>${+p.stats.taken}</b></div>${p.stats.dealt===best&&best>0?'<small>Hard hitter</small>':''}</div>`).join('')}</div>
    <p style="font-size:.92rem;color:var(--sub);margin:-.8rem 0 .6rem">Damage per second &nbsp; · &nbsp; Live uses the last 5 seconds &nbsp; · &nbsp; Peak uses your best 5 seconds &nbsp; · &nbsp; Run includes all play time</p>
    <h3>Team boosts · ${g.powers.length} collected</h3><div class="boosts">${buffs(g)||'Collect a power-up to boost the whole party.'}</div>`
}
function inspectItem(g,p,w,R,compact=false){
  if(w.kind!=='melee'&&w.kind!=='ranged')return esc(w.desc)
  const estimate=R.weaponDps(g,p,w),active=R.current(p,w.kind)
  let comparison=''
  if(active&&active.uid!==w.uid){
    const diff=Number((estimate-R.weaponDps(g,p,active)).toFixed(2))
    const tone=diff>0?'var(--mint)':diff<0?'#ff92a0':'var(--sub)'
    comparison=` <span style="color:${tone}">${diff?(diff>0?'+':'')+dps(diff)+' vs active':'Same as active'}</span>`
  }
  const metric=`<strong style="color:var(--gold)">Est. DPS ${dps(estimate)}</strong>${comparison}`
  const effect=esc(R.weapons[w.type]?.[4]||w.desc)
  if(compact)return `${metric} · ${effect}`
  return `${effect}<br>${metric}<br>Base ${+w.dmg} dmg / ${+w.delay}s`
}
// Flat IDs go over the network. The grid is shared by the painter and
// controller navigation so the two rows of parts address the same ten slots.
const rows=[
  {kind:'melee',start:0,size:3},{kind:'ranged',start:3,size:3},
  {kind:'part',start:6,size:5},{kind:'part',start:11,size:5}
]
const rowOf=slot=>rows.findIndex(r=>slot>=r.start&&slot<r.start+r.size)
const offset=kind=>rows.find(row=>row.kind===kind).start
function slotAt(p,slot){
  const {kind}=rows[rowOf(slot)]
  const pos=slot-offset(kind)
  return {kind,pos,uid:p[kind][pos]}
}
export function equipmentInput(g,p,ui,u,R,noise,notify){
  const [act,arg]=(u.action||'').split(':'),index=Number(arg)
  const dx=+!!u.right-+!!u.left,dy=+!!u.down-+!!u.up
  let ok=u.ok
  if(act==='bag'&&p.bag[index]){ui.bag=index;ui.side=0;ok=true}
  if(act==='slot'&&Number.isInteger(index)&&rowOf(index)>=0){
    ui.slot=index;ui.side=1;ok=!!ui.pick
  }
  if(!ui.side){
    ui.bag=Math.max(0,Math.min(p.bag.length-1,ui.bag+dx+dy*8))
    const w=p.bag[ui.bag]
    if(ok&&w){
      ui.side=1;ui.pick=w.uid
      const slots=p[w.kind],j=slots.indexOf(w.uid)
      ui.slot=offset(w.kind)+Math.max(0,j>=0?j:slots.indexOf(null))
    }
  }else{
    const i=rowOf(ui.slot),row=rows[i]
    const col=(ui.slot-row.start+dx+row.size)%row.size
    const next=ui.pick?(row.kind==='part'&&dy?rows[i===2?3:2]:row):rows[(i+dy+rows.length)%rows.length]
    ui.slot=next.start+Math.min(col,next.size-1)
    const {kind,pos,uid}=slotAt(p,ui.slot)
    if(ok&&ui.pick){
      if(kind!==p.bag[ui.bag]?.kind)return notify('Choose a matching slot')
      if(R.equip(p,ui.pick,pos))noise('loot')
      ui.pick=ui.side=0;return
    }
    if(ok&&uid){
      const idx=p.bag.findIndex(o=>o.uid===uid)
      if(idx>=0){ui.bag=idx;ui.side=0}
    }
  }
  if(act==='drop'||act==='remove'||u.take||u.drop){
    const selected=ui.side?slotAt(p,ui.slot):p.bag[ui.bag]
    if(!selected?.uid)return
    const {kind,uid}=selected
    const removing=act==='remove'||u.take
    if(removing&&!p[kind].includes(uid))return notify('Item is already in your backpack')
    const done=removing?R.unequip(p,kind,p[kind].indexOf(uid)):R.drop(g,p,uid)
    if(!done)notify('Keep at least one weapon equipped')
    ui.bag=Math.min(ui.bag,p.bag.length-1);ui.side=ui.pick=0
  }
}
function equipment(g,p,ui,R,benchGrid){
  const {bag,slot,pick,side}=ui
  const id=pick||(side?slotAt(p,slot).uid:p.bag[bag]?.uid)
  const item=p.bag.find(i=>i.uid===id)
  const slotInfo=kind=>{
    if(kind==='part')return p.part.filter(Boolean).length+' / '+p.part.length+' fitted'
    const w=R.current(p,kind)
    return (kind==='melee'?'← →':'↑ ↓')+(w?` · Est. DPS ${dps(R.weaponDps(g,p,w))}`:'')
  }
  return `<div class="equipment">
    <section><h3>Backpack <small>${p.bag.length} items</small></h3>
    <div class="inspect">${item?`${itemIcon(item)}<div><b>${esc(item.name)}</b><p>${inspectItem(g,p,item,R)}</p>
      ${!benchGrid&&item.kind==='part'?'<p>'+(p.part.includes(item.uid)?'Fitted · Use Unequip to free this slot.':p.part.includes(null)?'Select to fit in the first free slot.':'Workbench full · Unequip a part first.')+'</p>':''}</div>`:'Choose gear to inspect it.'}</div>
    <div class="inventory">${Array.from({length:Math.max(24,Math.ceil(p.bag.length/8)*8)},(_,i)=>{
      const w=p.bag[i]
      return !w?'<i></i>':btn('bag:'+i,itemIcon(w)+(p[w.kind]?.includes(w.uid)?'<span>◆</span>':''),'slot'+cls(pick===w.uid||(!side&&bag===i)),esc(w.name))
    }).join('')}</div></section>
    <section class="slots">${groups.map((kind,j)=>`<h3>${['Melee','Ranged','Workbench'][j]} <small>${slotInfo(kind)}</small></h3><div style="grid-template-columns:repeat(${kind==='part'?5:3},3.16rem);gap:.43rem;margin:.38rem 0 .58rem">${p[kind].map((uid,k)=>{
      const w=p.bag.find(o=>o.uid===uid), active=kind!=='part'&&w&&k===(kind==='melee'?p.mi:p.ri)
      const index=offset(kind)+k
      if(!benchGrid&&kind==='part'){
        if(!w)return '<i class="slot">+</i>'
        return btn('bag:'+p.bag.indexOf(w),itemIcon(w),'slot'+cls(item===w),esc(w.name))
      }
      return btn('slot:'+index,w?itemIcon(w)+(active?'<span>◆</span>':''):'+', 'slot'+cls(side&&slot===index)+(pick&&kind!==item?.kind?' dim':''), (kind==='part'?'Workbench '+(k+1)+' · ':'')+(w?esc(w.name):'Empty slot'))
    }).join('')}</div>`).join('')}</section>
  </div>`
}
export function paused({g,ui,mode,sound,R,net,benchGrid}){
  const pad=mode==='pad', p=g.players[num(ui.player,g.players.length)], panel=num(ui.tab,3)
  // Already-running hosts have a three-column input loop. Treat their
  // backpack selection as quick-fit and keep removal on the existing action.
  if(!benchGrid&&panel===0&&net?.mode!=='guest'&&ui.pick&&p?.bag[ui.bag]?.kind==='part'){
    const free=p.part.indexOf(null)
    if(free>=0&&!p.part.includes(ui.pick))R.equip(p,ui.pick,free)
    ui.side=ui.pick=0
  }
  const page=panel===0?equipment(g,p,ui,R,benchGrid):panel===1?stats(g):`<div class="menulist">${menuRows.map((s,i)=>btn('menu:'+i,s+(i===5?(sound?' · On':' · Off'):'')+icon('right'),cls(ui.row===i)+(i===6?' warning':''))).join('')}</div>`
  return `<div class="shade"><div class="panel paused"><header>
     <div class="tabs">${tabs.map((s,j)=>btn('tab:'+j,s,cls(j===panel))).join('')}</div>${btn('unpause',icon('close'),'square','Resume play')}</header>
     <div class="bar"><span>Paused · ${esc(g.title)}</span>${panel===0?g.players.map((q,j)=>btn('player:'+j,pill(j)+heroFor(q.hero)[1],cls(p===q))).join(''):''}</div>
     ${page}
     <div class="foot">${panel===0?`${key(pad?'A / ×':'J')} ${ui.pick?'Place':'Select'} ${key(pad?'B / ○':'Esc')} Back ${btn('remove','Unequip')}${btn('drop','Drop')}`:`${key(pad?'LB / RB':'Q / E')} Tabs`}${btn('unpause','Resume '+key(pad?'Menu':'Enter'),'resume')}</div>
   </div></div>`
}
export function recap({g}){
  return `<div class="shade"><div class="panel recap"><h2>Run complete</h2>${stats(g)}<div class="actions">${btn('again','Play again','cta primary')}${btn('home','Choose heroes','cta secondary')}</div></div></div>`
}
function altarTip(g,R,pad,mobile){
  const i=R.choiceIndex(g),k=R.challenges[i],selected=g.challenge===k
  const sprite=k==='bigger'?'splitter':k.replace(/^duo_/,'')
  const image='sheet_'+(R.bosses[sprite]?sprite:'enemy_'+sprite)
  const controls=mobile?'↔ Browse · ↕ Skip 5':pad?'← → Browse · ↑ ↓ Skip 5':'Q / E Browse'
  const status=selected?'Queued':g.challenge?'Next · '+R.challengeName(g.challenge):'Next room'
  return `<div class="tip"><span class="sprite" style="background-size:400% 400%;background-image:url('sprites/${image}.png')"></span>
    <div><b>${esc(R.challengeName(k))}</b> ${i+1} / ${R.challenges.length}<br>${controls}</div>
    <div style="border-left:1px solid #54607d;padding-left:.8rem"><b>${esc(status)}</b><br>${key(mobile?'Take':pad?'Y / △':'F')} ${selected?'Cancel':'Summon'}</div></div>`
}
function bossBar(g,R,bosses){
  const boss=bosses[0]
  const label=bosses.length===1?boss.name:bosses.length+' bosses · '+bosses.slice(0,3).map(b=>R.bosses[b.type]).join(' + ')+(bosses.length>3?' …':'')
  const hp=bosses.reduce((v,b)=>v+b.hp,0),max=bosses.reduce((v,b)=>v+b.maxHp,0)
  return `<div style="display:grid;justify-items:center"><div class="boss">${esc(label)}<meter min="0" max="${max}" value="${hp}"></meter>${Math.ceil(hp)}</div>
    ${g.toastT>0?'<small style="color:var(--gold)">'+esc(g.toast)+'</small>':''}</div>`
}
export function hud({g,ui,R,mode,net}){
  const map=ui.page==='map', party=g.players.filter(p=>!p.inactive), pad=mode==='pad', mobile=mode==='touch'
  const tips=party.map(p=>[p,R.nearItem(g,p)]).filter(([,o])=>o)
  const bosses=g.enemies.filter(e=>e.boss&&e.hp>0)
  const altar=!map&&party.some(p=>R.atAltar(g,p))
  const hint=map?'Higher tiles are brighter. Use ramps or jump to climb.':g.toastT>0?esc(g.toast):g.cleared?(g.items.some(i=>i.kind==='power')?'Choose one team boost or head east →':'Gather at the east gate →')+(party.length>1?'  '+Number(g.atExit)+'/'+party.length:''):party.some(p=>p.ghost)?'Look for a Vital Core to revive your ally.':'Defeat the Guardians'
  const bars=party.map(p=>{
    const h=heroFor(p.hero),j=num(p.id,4)
    const rate=R.recentDps(g,p)
    const meter=`<div style="display:grid;justify-items:center;flex:none;width:3.65rem;margin:-.26rem 0">${portrait(h[0])}
      <strong class="dps" title="Damage per second over the last 5 seconds" style="font-size:.78rem;line-height:1.1;white-space:nowrap;color:${rate?'var(--gold)':'var(--sub)'}">${rate.toFixed(rate<100?1:0)} DPS</strong></div>`
    return `<div class="health" style="--p:${colors[j]}">${meter}<div><div>${pill(j)} <b>${p.ghost?'Ghost':+p.hp+' / '+Number(p.maxHp)}</b></div><div class="hp"><i style="width:${100*p.hp/p.maxHp}%"></i></div><div class="recharge">${h[2]} · ${p.ball>0?Number(p.ball).toFixed(1)+'s':p.cd>0?Number(p.cd).toFixed(1)+'s':'Ready'}</div></div><div class="held">${['melee','ranged'].map(k=>`<span class="${p.last===k?'lit':''}">${itemIcon(R.current(p,k))}</span>`).join('')}</div></div>`
  }).join('')
  const tooltip=tips.map(([p,o])=>`<div class="tip">${pill(num(p.id,4))}${itemIcon(o)}<div><b>${esc(o.name)}${o.kind==='power'?' · Team':''}</b> ${inspectItem(g,p,o,R,true)}</div>${key(pad?'Y / △':mobile?'Take':'F')}</div>`).join('')
  return `<div class="top"><div class="room"><small>Dungeon ${+g.dungeon} · ${+g.room}/${+g.total}</small><strong>${map?'Relief map':esc(g.title)}</strong><small>${net.mode==='host'?'Room '+esc(net.code):net.mode==='guest'?(net.ping??'…')+' ms':timeText(g.time)}</small></div>${bars}
    <div class="gamebtns">${btn('map',icon('map'),'square'+cls(map),'Map')}${btn(map?'map':'pause',icon(map?'close':'pause'),'square',map?'Close map':'Pause')}</div></div>
    <div class="bottom ${tips.length>1?'many':''}">${altar?altarTip(g,R,pad,mobile):!map&&tooltip?tooltip:!map&&bosses.length?bossBar(g,R,bosses):`<b>${hint}</b>${map?'':`<div class="boosts">${buffs(g)}</div>`}`}</div>`
}

export function popup(kind,env) {
  const {net,ping,controls,padId,cursor,mode,code}=env
  const row=(action,text,i)=>btn(action,text,cls(i===cursor))
  const close=btn('close',icon('close'),'square','Close')
  let head='',content=''
  if(kind==='online'){
    head='Play online'
    const room=net.code
    content=`<p class="ping">Host estimate <b>${ping==null?'…':ping+' ms'}</b> · Lower is better</p>`
    if(net.mode==='offline'){
      content+=`<div class="netrow">${row('host','Host a room',0)} <span>or</span><input id="code" aria-label="Room code" inputmode="numeric" autocomplete="off" maxlength="5" placeholder="12345" value="${esc(code)}">${row('connect','Join',1)}</div>
        <p>Host on one device and share its five-digit code. Each guest controls one hero. Up to four heroes can play together.</p>`
    }else {
      content+=`<div class="roomcode">${esc(room||'·····')}</div><p>${net.connected?net.mode==='guest'?'Connected to host':'Guests connected · '+net.count:'Connecting…'}</p>
        <div class="netrow">${row('copy','Copy invite link',0)}${row('close','Back to party',1)}${row('leave','Leave room',2)}</div>`
    }
    content+='<p class="fine">Estimate measures the trip to the game site. In a room, guests see the actual host ping. Keep the host window active.</p>'
  }else if(kind==='controls'){
    head='How to play'
    const rows=[['Choose / ready','← → and J','Left stick, A / ×'],['Move / aim','WASD / mouse','Left / right stick'],['Melee / ranged','Right / left click','LT / RT · L2 / R2'],['Both attacks','Hold J','Hold A / ×'],['Jump / ability','Space / Shift','B / ○ · RB / R1'],['Take / drop','Tap / hold F','Tap / hold Y / △'],['Cycle weapons','Mouse wheel','D-pad ← → / ↑ ↓'],['Map / pause','Tab / Enter','View / Menu'],['Tabs / player','Q E / 1 2','LB RB / LT RT']]
    content=`<div class="guide"><b>Action</b><b>Keyboard</b><b>Gamepad</b>${rows.map(r=>r.map(c=>'<span>'+c+'</span>').join('')).join('')}</div>
    <p>Choose one relic for the team. A Vital Core or a boss clear revives ghosts. Gather at the east gate to advance.</p>
    <p>To pick your next opponent, visit the purple Summon altar at the top left after a clear. Browse with the D-pad or Q and E, then tap Take to confirm or cancel.</p>
    <p>On touch, drag on the left to move. Drag on the right to aim and attack. Tap a weapon to switch attack types.</p>`
  }else if(kind==='touch'){
    head='Touch settings'
    content=`<div class="menulist">${row('auto','Auto-jump · '+(controls.autoJump?'On':'Off'),0)}${row('motion','Motion taps · '+(controls.motionEnabled?'On':'Off'),1)}${row('sense','Sensitivity · '+controls.sensitivity+' / 5',2)}</div><p>With motion on, bump a top corner of the phone for a shoulder button. Hold the phone still for a moment when enabling.</p>`
  }else if(kind==='remap'){
    head='Remap gamepad'
    content=padId?`<p>${controls.remapping?'Press the new button on your controller…':'Choose an action and press its new button. The two bindings swap.'}</p>
      <div class="bindings">${controls.bindings(padId).map((b,i)=>row('bind:'+i,labels[i]+key(padNames[b]),i)).join('')}${row('reset','Restore defaults',16)}</div>`:'<p>Press a button on a connected controller first.</p>'
  }else if(kind==='end'){
    head='End this run?'
    content=`<p>Your manual save will stay available. Any progress since that save will be lost.</p><div class="netrow">${row('close','Keep playing',0)}${row('end','End run',1)}</div>`
  }else if(kind==='install'){
    head='Play full screen'
    content='<p>Open the game in Safari on iPhone or in Chrome on Android. Choose Share or the browser menu, then Add to Home Screen. Launch Last Spark from the new icon.</p>'
  }
  return `<div class="shade"><div class="panel modal"><header><h2>${head}</h2>${close}</header>${content}</div></div>`
}
export function touchBar(){
  const touch=(id,t)=>`<button data-touch="${id}" aria-label="${id}">${t}</button>`
  return `<div class="leftpad">${touch('skill',icon('spines'))}${touch('take','Take')}${touch('jump',icon('jump'))}</div><div class="rightpad">
  ${touch('dm','↔')}${touch('melee','Melee')}${touch('ranged','Fire')}${touch('dr','↕')}${touch('skill',icon('spines'))}</div>`
}
