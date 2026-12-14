// Integration tests use a loopback-only debug handle. No player data is read.
import { chromium, devices } from 'playwright-core'
import { serve } from '../tools/serve.mjs'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const server=await serve(),base='http://127.0.0.1:'+server.address().port+'/last-spark-codex/?test&seed=713&poll=2'
const browser=await chromium.launch({headless:true})
const errors=[]
async function session(phone=false) {
  const page=await browser.newPage({viewport:phone?{width:844,height:390}:{width:1280,height:720},hasTouch:phone,isMobile:phone})
  page.setDefaultTimeout(7500)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
  await page.addInitScript(()=>{
    window.pads=[]
    Object.defineProperty(navigator,'getGamepads',{value:()=>window.pads})
  })
  await page.goto(base)
  try{
    await page.waitForSelector('.lobby')
  }catch(error){
    console.error('Startup failed',errors,await page.evaluate(()=>({
      message:document.querySelector('#notice')?.textContent,
      state:document.readyState,visibility:document.visibilityState,
      game:window.inspectGame?.().ui.page,
      bundle:performance.getEntriesByType('resource').find(e=>e.name.includes('play.js'))?.decodedBodySize
    })))
    throw error
  }
  return page
}
const at=(p,id)=>p.locator('[data-action="'+id+'"]')
const wait=(p,expr)=>p.waitForFunction('(()=>{const {g,seats,ui,live}=window.inspectGame();return '+expr+'})()')
const raf=page=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
try{
  const p=await session()
  // Audit actual canvas draw calls. A reach upgrade may add links or shaft
  // length, but it must never rescale either axis of an individual fitting.
  await p.evaluate(()=>{
    const {R,W,images}=inspectGame().live
    const canvas=document.createElement('canvas')
    canvas.width=1280;canvas.height=720
    const ctx=canvas.getContext('2d'),draw=ctx.drawImage.bind(ctx)
    for(const [type,[name,dmg,delay,reach]] of Object.entries(R.weapons)){
      const g=R.create(['adventurer'],9),hero=g.players[0]
      const kind=reach?'melee':'ranged'
      Object.assign(R.current(hero,kind),{type,dmg,delay,reach})
      hero.last=kind
      const sizes=[]
      ctx.drawImage=(img,...args)=>{
        if(img===images['wpn_'+type]){
          const [sw,sh]=args.length===8?args.slice(2,4):[img.width,img.height]
          const [dw,dh]=args.slice(-2)
          if(Math.abs(dw/sw-dh/sh)>1e-6)throw Error('Distorted '+name)
          sizes.push(dh/sh)
        }
        draw(img,...args)
      }
      W.draw(ctx,g,images)
      if(!sizes.length)throw Error('Missing held '+name)
      if(!reach)continue
      const strikes=[0,.5].map(rune=>{
        const run=structuredClone(g)
        run.team.rune=rune
        R.step(run,[{ax:1,melee:true}],.12)
        sizes.length=0
        W.draw(ctx,run,images)
        if(!sizes.length)throw Error('Missing swing for '+name)
        return sizes.join()
      })
      if(strikes[0]!==strikes[1])throw Error('Resized fittings on '+name)
    }
  })
  console.log('PASS 27 held weapons and 9 melee animations at base and boosted reach')
  await p.keyboard.press('ArrowRight')
  await p.keyboard.press('j')
  await wait(p,"seats[0]?.hero==='guardian'&&seats[0]?.ready")
  await p.keyboard.press('Enter')
  await wait(p,"ui.page==='play'")
  assert.equal(await p.locator('.health .dps').innerText(),'0.0 DPS')
  // Block the stale URL. The HUD and inventory must still use the same
  // already-loaded sprite as the weapon held by the player.
  let staleRequests=0
  await p.route('**/sprites/wpn_froststaff.png',r=>{staleRequests++;return r.abort()})
  await p.evaluate(()=>{
    const {g,live:{R}}=inspectGame(),w=R.current(g.players[0],'ranged')
    window.starter=structuredClone(w)
    Object.assign(w,{type:'froststaff',name:'Frost Staff II'})
  })
  const checkStaff=async selector=>{
    const img=p.locator(selector+' img[alt="Frost Staff II"]').first()
    await img.waitFor()
    assert.ok(await img.evaluate(async node=>{
      await node.decode()
      return node.naturalWidth>0&&node.src===inspectGame().live.images.wpn_froststaff.src
    }))
  }
  await checkStaff('.held')
  await p.keyboard.press('Enter')
  await checkStaff('.inventory')
  await checkStaff('.slots')
  assert.equal(staleRequests,0)
  await p.evaluate(()=>{
    const {g,live:{R}}=inspectGame()
    Object.assign(R.current(g.players[0],'ranged'),window.starter)
  })
  await p.keyboard.press('Enter')
  await wait(p,"ui.page==='play'")
  console.log('PASS Frost Staff preview with unversioned asset blocked')
  await p.evaluate(()=>{
    const {g,live:{R}}=inspectGame(),hero=g.players[0]
    g.items.push({...R.current(hero,'melee'),uid:++g.uid,dmg:2,delay:.5,x:hero.x,y:hero.y,owner:-1})
  })
  await p.getByText('Est. DPS 4.00',{exact:true}).waitFor()
  assert.match(await p.locator('.tip').innerText(),/\+1\.34 vs active/)
  await p.keyboard.press('f')
  await wait(p,"live.R.current(g.players[0],'melee').dmg===2&&g.players[0].last==='melee'")
  assert.deepEqual(await p.evaluate(()=>{
    const hero=inspectGame().g.players[0]
    return [hero.melee[0]===hero.bag.at(-1).uid,hero.melee[1],hero.bag[0].type]
  }),[true,null,'axe'])
  // Compare identical casts with and without the lightning in the same frame.
  // The beam should be visible in the room while the hero's torso stays intact.
  const arcs=await p.evaluate(()=>{
    const {R,W,images}=inspectGame().live
    const canvas=document.createElement('canvas')
    canvas.width=1280;canvas.height=720
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    const sample=(x,y)=>ctx.getImageData(Math.round(x)-3,Math.round(y)-3,6,6).data
    return Array.from({length:8},(_,i)=>{
      const g=R.create(['adventurer'],9), hero=g.players[0]
      Object.assign(hero,{x:12,y:6,inv:0})
      Object.assign(R.current(hero,'ranged'),{type:'arc',mod:'Stunning'})
      const ax=Math.cos(i*Math.PI/4),ay=Math.sin(i*Math.PI/4)
      R.step(g,[{ranged:true,ax,ay}])
      const [x,y]=W.screen(g,hero),u=x+ax*96,v=y+ay*84
      W.draw(ctx,g,images)
      const torso=sample(x,y),beam=sample(u,v)
      g.fx=[]
      W.draw(ctx,g,images)
      const clean=sample(x,y),floor=sample(u,v)
      return torso.every((c,j)=>c===clean[j])&&beam.some((c,j)=>c!==floor[j])
    })
  })
  assert.deepEqual(arcs,Array(8).fill(true),'Stunning Arc Caster behind the hero in all eight directions')
  await p.mouse.move(1120,350)
  await p.mouse.down()
  await wait(p,'g.shots.length>0')
  await p.mouse.up()
  await p.keyboard.press('Shift')
  await wait(p,'g.players[0].cd>0')
  await p.keyboard.press('Space')
  await wait(p,'g.players[0].air>0')
  await p.keyboard.down('d')
  await wait(p,'g.players[0].x>9.1')
  await p.keyboard.up('d')
  await p.keyboard.press('f')
  await wait(p,'g.powers.length===1&&g.items.length===0')
  await p.keyboard.press('Tab')
  await wait(p,"ui.page==='map'")
  const t=await p.evaluate(()=>inspectGame().g.time)
  await raf(p)
  assert.equal(await p.evaluate(()=>inspectGame().g.time),t)
  await p.keyboard.press('Tab')
  await wait(p,"ui.page==='play'")
  await p.keyboard.down('d')
  await wait(p,'g.room===2')
  await p.keyboard.up('d')
  await p.keyboard.press('Enter')
  await p.waitForSelector('.equipment')
  assert.match(await p.locator('.inspect').innerText(),/Est\. DPS \d+\.\d\d/)
  assert.equal(await p.locator('.slots h3').filter({hasText:'Est. DPS'}).count(),2)
  await at(p,'bag:1').click()
  await at(p,'slot:4').click()
  await wait(p,'g.players[0].ri===1')
  await at(p,'tab:2').click()
  await at(p,'menu:0').click()
  await wait(p,"!!localStorage.getItem('last-spark-codex:save')")
  const saved=await p.evaluate(()=>inspectGame().g)
  await p.reload()
  await at(p,'resume').click()
  await at(p,'start').click()
  await wait(p,"ui.page==='play'&&g.room===2")
  const restored=await p.evaluate(()=>inspectGame().g)
  assert.equal(saved.players[0].hero,restored.players[0].hero)
  assert.equal(restored.players[0].ri,1)
  assert.deepEqual(saved.powers,restored.powers)
  assert.deepEqual(saved.enemies.map(e=>e.id),restored.enemies.map(e=>e.id))
  await p.keyboard.press('Enter')
  await p.waitForSelector('.equipment')
  const manifest=JSON.parse(readFileSync(new URL('../version.json',import.meta.url)))
  let version='updated'
  await p.route('**/version.json',r=>r.fulfill({json:{...manifest,id:version,rules:version,note:version}}))
  const rules=readFileSync(new URL('../rules.js',import.meta.url),'utf8')
  await p.route('**/rules.js?v=updated',r=>r.fulfill({contentType:'text/javascript',body:rules+'\nexport const updated=true'}))
  await p.route('**/rules.js?v=broken',r=>r.fulfill({contentType:'text/javascript',body:'invalid javascript'}))
  await wait(p,'live.R.updated')
  version='broken'
  await p.getByText(/Update unavailable/).waitFor()
  await wait(p,'live.R.updated&&g.room===2&&g.players[0].ri===1')
  await p.unrouteAll();await p.reload();await p.waitForSelector('.lobby')
  await at(p,'new').click();await at(p,'start').click()
  await wait(p,'g?.room===1&&g.dungeon===1&&g.powers.length===0')
  console.log('PASS keyboard, mouse, ability, jump, team pickup, map freeze, combat, inventory, save, restore, live update, bad update and fresh run')
  await p.close()
  const c=await session()
  await c.evaluate(()=>{window.pads=Array.from({length:5},(_,index)=>({id:'Test pad '+index,index,axes:[0,0,0,0],connected:true,buttons:Array.from({length:16},()=>({pressed:false}))}))})
  const tap=async(i,b)=>{
    await c.evaluate(([i,b])=>{pads[i].buttons[b].pressed=true},[i,b]);await raf(c)
    await c.evaluate(([i,b])=>{pads[i].buttons[b].pressed=false},[i,b]);await raf(c)
  }
  for(let i=0;i<5;i++)await tap(i,0)
  await wait(c,"seats.length===4&&ui.page==='lobby'&&seats.every(s=>s.ready)")
  await tap(1,9)
  await wait(c,'g?.players.length===4')
  await c.evaluate(()=>Object.assign(inspectGame().g.players[0],{x:1.5,y:2.5}))
  await tap(0,14);await tap(0,3);await tap(0,5)
  await wait(c,'g.players[0].cd>0')
  assert.equal(await c.locator('.bottom .tip').count(),0)
  assert.ok(await c.evaluate(()=>!('challenge' in inspectGame().g)&&!('choice' in inspectGame().g)))
  console.log('PASS normal gamepad controls in the northwest corner')
  await c.evaluate(()=>{
    const {g}=inspectGame()
    g.players[1].stats.recent=[[g.time,10]]
  })
  await c.locator('.dps').nth(1).filter({hasText:'2.0 DPS'}).waitFor({timeout:3000})
  assert.equal(await c.locator('.dps').count(),4)
  await c.evaluate(()=>{pads[0].axes[0]=1;pads[1].buttons[7].pressed=true;pads[2]=null})
  await wait(c,'g.players[0].x>2&&g.players[1].rangedT>0&&g.players[2].inactive')
  await tap(4,0)
  await wait(c,"!g.players[2].inactive&&seats[2].device==='pad4'")
  await c.evaluate(()=>{
    // Release the movement and attack from the simultaneous-input test.
    // A held stick otherwise keeps moving the cursor while the pointer clicks.
    pads[0].axes[0]=0;pads[1].buttons[7].pressed=false
    const {g}=inspectGame(),p=g.players[1]
    p.bag.push({kind:'part',type:'split',name:'Split Barrel',desc:'Two extra shots',uid:++g.uid})
  })
  await raf(c)
  await tap(1,9);await c.waitForSelector('.equipment')
  assert.equal(await c.locator('.slots button').count(),16)
  await tap(1,15);await tap(1,15);await tap(1,0)
  await wait(c,'ui.pick&&ui.slot===6')
  await tap(1,13);await tap(1,14)
  await wait(c,'ui.slot===15')
  await tap(1,0)
  await wait(c,'g.players[1].part[9]===g.players[1].bag[2].uid')
  await at(c,'slot:15').click()
  await at(c,'remove').click()
  await wait(c,'!g.players[1].part[9]')
  await at(c,'bag:2').click()
  await at(c,'slot:15').click()
  await wait(c,'g.players[1].part[9]===g.players[1].bag[2].uid')
  console.log('PASS tenth workbench slot via D-pad and pointer')
  await tap(1,5);await c.waitForSelector('.scores')
  assert.equal(await c.locator('.scores').getByText('Peak DPS',{exact:false}).count(),4)
  assert.equal(await c.locator('.scores').getByText('Run DPS',{exact:false}).count(),4)
  await tap(1,5);await c.waitForSelector('.menulist')
  console.log('PASS four gamepads, fifth seat limit, explicit start, simultaneous movement and ranged attacks, disconnect, drop-in and tabs')
  await c.close()
  const mobile=await session(true)
  await at(mobile,'hero:3').tap()
  await at(mobile,'start').tap()
  await mobile.locator('[data-touch="skill"]').first().tap()
  await wait(mobile,"g.players[0].hero==='cactus'&&g.players[0].cd>0")
  await at(mobile,'pause').tap();await mobile.waitForSelector('.equipment')
  console.log('PASS landscape touch selection, ability and pause')
  const pausedAt=await mobile.evaluate(()=>inspectGame().g.time)
  const full=mobile.locator('.paused header [data-action="fullscreen"]')
  await full.tap()
  await mobile.waitForFunction(()=>document.fullscreenElement===document.documentElement)
  await mobile.getByRole('button',{name:'Exit full screen',exact:true}).waitFor()
  await at(mobile,'tab:1').tap()
  await mobile.waitForSelector('.scores')
  await full.tap()
  await mobile.waitForFunction(()=>!document.fullscreenElement)
  await at(mobile,'tab:2').tap()
  await at(mobile,'menu:4').tap()
  await mobile.waitForFunction(()=>!!document.fullscreenElement)
  await at(mobile,'menu:4').filter({hasText:'Exit full screen'}).waitFor()
  await mobile.evaluate(()=>document.exitFullscreen())
  await mobile.getByTitle('Full screen',{exact:true}).waitFor()
  await wait(mobile,"ui.page==='pause'&&ui.tab===2")
  assert.equal(await mobile.evaluate(()=>inspectGame().g.time),pausedAt)
  await mobile.locator('.resume').tap()
  await mobile.waitForFunction(t=>inspectGame().g.time>t,pausedAt)
  console.log('PASS pause fullscreen across tabs, external exit and resume')
  await mobile.close()
  // Recreate the empty HTTP 200 responses seen on Pages. Cold startup must
  // work without the individual scripts, version manifest or sprite files.
  const pixel=await browser.newPage(devices['Pixel 7'])
  pixel.setDefaultTimeout(8000)
  const downloads=[]
  await pixel.route('**/*',r=>{
    const url=new URL(r.request().url())
    if(url.pathname.endsWith('/play.js')){
      downloads.push(url.search)
      // Both attempts fail. After the user taps retry, the first download
      // still fails and the automatic retry succeeds.
      if(downloads.length<=3)return r.fulfill({status:200,contentType:'text/javascript',body:''})
    }else if(/\.js$|\/sprites\/|version\.json$|style\.css$/.test(url.pathname)){
      return r.fulfill({status:200,contentType:url.pathname.endsWith('.css')?'text/css':'text/javascript',body:''})
    }
    return r.continue()
  })
  await pixel.goto(base)
  await pixel.locator('#retry').waitFor()
  await pixel.evaluate(()=>localStorage.setItem('last-spark-codex:sound','false'))
  await pixel.locator('#retry').tap()
  await pixel.waitForSelector('.lobby')
  assert.equal(new Set(downloads).size,4)
  assert.equal(await pixel.evaluate(()=>localStorage.getItem('last-spark-codex:sound')),'false')
  assert.equal(await pixel.evaluate(()=>Object.values(inspectGame().live.images).every(img=>img.naturalWidth>0)),true)
  await at(pixel,'hero:1').tap()
  await at(pixel,'start').tap()
  await pixel.waitForSelector('[data-touch="skill"]')
  assert.match(await pixel.locator('.room').innerText(),/Entry Gate/i)
  await pixel.close()
  console.log('PASS portrait Pixel startup, empty HTTP 200 recovery, saved settings and touch play')
  const gallery=await browser.newPage()
  gallery.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
  gallery.on('pageerror',e=>errors.push(e.message))
  await gallery.goto(new URL('gallery.html',base).href)
  await gallery.locator('#monsters .tile').filter({hasText:'Commander'}).waitFor()
  assert.equal(await gallery.locator('#monsters .tile').count(),41)
  const buttons=gallery.locator('#moves button')
  assert.equal(await buttons.count(),10)
  for(const b of await buttons.all()){
    await b.click()
    await gallery.evaluate(async()=>{
      for(const el of document.querySelectorAll('#roster .sprite')){
        const img=new Image()
        img.src=getComputedStyle(el).backgroundImage.slice(5,-2)
        await img.decode()
      }
    })
  }
  for(const [i,dir] of (await gallery.locator('#directions button').all()).entries()){
    await dir.click()
    const value=await gallery.locator('#roster .sprite').last().evaluate(el=>parseFloat(getComputedStyle(el).backgroundPositionY))
    assert.ok(Math.abs(value-100*i/7)<.01)
  }
  const flames=gallery.locator('#braziers .flame')
  assert.equal(await flames.count(),2)
  await gallery.emulateMedia({reducedMotion:'no-preference'})
  assert.deepEqual(await flames.first().evaluate(async el=>{
    const img=new Image()
    img.src=getComputedStyle(el).backgroundImage.slice(5,-2)
    await img.decode()
    return [img.naturalWidth,img.naturalHeight,getComputedStyle(el).backgroundSize]
  }),[12*64,2*64,'1200% 200%'])
  for(const [row,el] of (await flames.all()).entries()){
    const frames=await el.evaluate(node=>{
      const [animation]=node.getAnimations()
      animation.pause()
      return Array.from({length:12},(_,i)=>{
        animation.currentTime=1000*(i+.5)/12
        const css=getComputedStyle(node)
        return [Math.round(parseFloat(css.backgroundPositionX)*11/100),parseFloat(css.backgroundPositionY)]
      })
    })
    assert.deepEqual(frames,Array.from({length:12},(_,i)=>[i,row*100]))
  }
  await gallery.emulateMedia({reducedMotion:'reduce'})
  await gallery.setViewportSize({width:375,height:812})
  const sizes=await gallery.locator('#braziers .sprite').evaluateAll(nodes=>nodes.map(node=>{
    const {width,height,top}=node.getBoundingClientRect()
    return [width,height,top,getComputedStyle(node).animationName]
  }))
  assert.equal(sizes.length,3)
  for(const [width,height,top,animation] of sizes){
    assert.ok(width>0&&width===height&&width===sizes[0][0]&&top===sizes[0][2])
    assert.equal(animation,'none')
  }
  console.log('PASS art gallery, 10 poses, 8 directions, 12 brazier frames, both colors and reduced motion')
  const stage=gallery.locator('#swing-stage')
  await stage.scrollIntoViewIfNeeded()
  await gallery.waitForSelector('#swing-stage[data-ready="true"]',{timeout:7000})
  const weapon=gallery.locator('#swing-weapon'), boost=gallery.locator('#swing-boost')
  assert.equal(await weapon.inputValue(),'whip')
  assert.equal(await weapon.locator('option').count(),9)
  assert.equal(await boost.getAttribute('aria-pressed'),'false')
  const still=()=>stage.evaluate(canvas=>canvas.toDataURL())
  const normal=await still()
  await boost.click();await raf(gallery)
  assert.equal(await boost.getAttribute('aria-pressed'),'true')
  const long=await still()
  assert.notEqual(long,normal,'Reach preview changes the displayed strike')
  await weapon.selectOption('ring');await raf(gallery)
  assert.notEqual(await still(),long,'Gallery can switch weapons')
  const bounds=await stage.boundingBox()
  assert.ok(bounds.x>=0&&bounds.x+bounds.width<=375)
  console.log('PASS mobile swing gallery, weapon selection and reach toggle')
  assert.deepEqual(errors,[])
}finally{await browser.close();server.close()}
