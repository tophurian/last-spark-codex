// Full application test with isolated guest and host browser profiles.
// Only signalling is simulated. The PeerJS clients, WebRTC, inputs, screen
// transitions and game simulation are the same ones used on the Pages site.
import assert from 'node:assert/strict'
import { chromium, devices } from 'playwright-core'
import { WebSocketServer } from 'ws'
import { serve } from '../tools/serve.mjs'

const server = await serve()
const origin = '127.0.0.1:' + server.address().port
const url = 'http://' + origin + '/last-spark-codex/?test&peer=' + origin
const relay = new WebSocketServer({server})
const sockets = new Map()
const errors = []
relay.on('connection', (socket, req) => {
  const id = new URL(req.url, url).searchParams.get('id')
  assert.match(id, /^ls-codex1-/)
  if (sockets.has(id)) return socket.send(JSON.stringify({type:'ID-TAKEN'}))
  sockets.set(id, socket)
  socket.on('message', bytes => {
    const message = JSON.parse(bytes)
    if (!message.dst) return
    const recipient = sockets.get(message.dst)
    if (recipient) recipient.send(JSON.stringify({...message,src:id}))
    else socket.send(JSON.stringify({type:'EXPIRE',src:message.dst}))
  })
  socket.on('close', () => {
    sockets.delete(id)
    for (const other of sockets.values()) {
      other.send(JSON.stringify({type:'LEAVE',src:id}))
    }
  })
  socket.send(JSON.stringify({type:'OPEN'}))
})

const browser = await chromium.launch({headless:true})
async function openGame(link = url, mobile = false) {
  const page = await browser.newPage(mobile ? devices['Pixel 7'] : {viewport:{width:1200,height:675}})
  page.setDefaultTimeout(10000)
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', route =>
    route.request().url().startsWith('http://' + origin + '/') ? route.continue() : route.abort())
  // Do not contact outside STUN or TURN servers when running this test.
  await page.addInitScript(() => {
    // Both seats use the keyboard. A real gamepad can join either test window.
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    const LocalRTC = window.RTCPeerConnection
    window.RTCPeerConnection = class extends LocalRTC {
      constructor(options) { super({...options,iceServers:[]}) }
    }
  })
  await page.goto(link)
  await page.waitForFunction(() => window.inspectGame && document.body.dataset.page)
  return page
}
const click = (page, action) => page.locator('[data-action="'+action+'"]').click()
const phase = (page, name) => page.waitForFunction(pageName => inspectGame().ui.page === pageName, name)

try {
  const host = await openGame()
  // Hosts frequently share a code before choosing their own hero.
  await click(host,'online')
  await click(host,'host')
  await host.waitForFunction(() => inspectGame().net.connected)
  const code = await host.locator('.roomcode').innerText()
  assert.match(code,/^\d{5}$/)

  const guest = await openGame()
  await click(guest,'online')
  await guest.getByLabel('Room code').fill(code)
  await click(guest,'connect')
  await guest.waitForFunction(() => inspectGame().net.connected && inspectGame().seats.length === 1)
  await click(guest,'hero:1')
  await host.waitForFunction(() => inspectGame().seats.length === 2)
  await guest.waitForFunction(() => inspectGame().seats[1]?.ready)
  await click(guest,'next')
  await guest.waitForFunction(() => !inspectGame().seats[1]?.ready)
  await click(guest,'start')
  await host.waitForFunction(() => inspectGame().seats[1]?.hero==='portal' && inspectGame().seats[1]?.ready)
  await click(guest,'hero:1')
  await host.waitForFunction(() => inspectGame().seats[1]?.hero==='guardian')
  await host.getByRole('button',{name:'Back to party'}).click()
  assert.deepEqual(await host.evaluate(() => inspectGame().seats.map(s => s.hero)), ['adventurer','guardian'])
  await click(host,'start')
  await Promise.all([phase(guest,'play'),phase(host,'play')])
  const initial = await host.evaluate(() => inspectGame().g.players.map(p => p.x))
  await host.keyboard.down('d')
  await guest.keyboard.down('d')
  await host.waitForFunction(xs => inspectGame().g.players.every((p,i) => p.x > xs[i]+.4),initial)
  await guest.waitForFunction(xs => inspectGame().g.players.every((p,i) => p.x > xs[i]+.4),initial)
  await guest.keyboard.up('d')
  await host.keyboard.up('d')
  await guest.keyboard.press('Shift')
  await host.waitForFunction(() => inspectGame().g.players[1].cd > 0)
  await guest.waitForFunction(() => inspectGame().g.players[1].cd > 0)
  assert.equal(await host.evaluate(() => inspectGame().g.players[0].cd),0)
  await host.keyboard.press('Enter')
  await phase(guest,'pause')
  const pausedAt = await host.evaluate(() => inspectGame().g.time)
  await guest.keyboard.press('Enter')
  await phase(host,'play')
  await guest.waitForFunction(t => inspectGame().g.time > t,pausedAt)
  const uid=await host.evaluate(()=>{
    const {g}=inspectGame()
    g.players[1].bag.push({kind:'part',uid:++g.uid,name:'Split Barrel',type:'split',desc:'Two extra shots'})
    return g.uid
  })
  await guest.keyboard.press('Enter')
  await phase(guest,'pause')
  await click(guest,'bag:2')
  await guest.waitForFunction(id=>inspectGame().ui.pick===id,uid)
  await click(guest,'slot:15')
  await host.waitForFunction(id=>inspectGame().g.players[1].part[9]===id,uid)
  await guest.waitForFunction(id=>inspectGame().g.players[1].part[9]===id,uid)
  assert.equal(await host.evaluate(()=>inspectGame().g.players[0].part[9]),null)
  await guest.keyboard.press('Enter')
  await phase(host,'play')
  console.log('PASS guest workbench slot 10 replicated to both games')
  await guest.close()
  await host.waitForFunction(() => inspectGame().net.count === 0 && inspectGame().g.players[1].inactive)

  // A new copy using the share link can take the vacant slot without
  // restarting the run or resetting the first player's position.
  const rejoined = await openGame(url + '&join=' + code,true)
  await phase(rejoined,'play')
  await host.waitForFunction(() => !inspectGame().g.players[1].inactive)
  assert.deepEqual(await host.evaluate(() => inspectGame().g.players.map(p => p.hero)), ['adventurer','guardian'])
  await rejoined.waitForFunction(()=>inspectGame().seats[1]?.device===inspectGame().net.id)
  await rejoined.locator('[data-touch="jump"]').tap()
  await host.waitForFunction(()=>inspectGame().g.players[1].air>0)
  await rejoined.locator('[data-action="pause"]').tap()
  await phase(rejoined,'pause')
  await rejoined.locator('[data-action="tab:2"]').tap()
  await rejoined.locator('[data-action="menu:3"]').tap()
  await rejoined.locator('[data-action="auto"]').waitFor()
  assert.equal(await host.locator('#dialog').innerText(),'')
  await click(rejoined,'close')
  await rejoined.locator('.resume').tap()
  await phase(host,'play')
  await phase(rejoined,'play')
  // Reload the invite before the old connection has necessarily timed out.
  // The same tab should still be P2, with its existing equipment.
  const oldId=await rejoined.evaluate(()=>inspectGame().net.id)
  await rejoined.reload()
  await rejoined.waitForFunction(id=>{
    const game=window.inspectGame?.()
    return game?.g && game.net.id!==id && game.seats[1]?.device===game.net.id
  },oldId)
  await host.waitForFunction(id=>inspectGame().seats[1]?.device!==id,oldId)
  assert.deepEqual(await host.evaluate(()=>{
    const {net,g}=inspectGame()
    return [net.count,g.players.length,g.players[1].inactive,g.players[1].part[9]]
  }),[1,2,false,uid])
  console.log('PASS immediate return with the same hero and equipment')
  // Hold the host tick so both remote packets arrive in the same frame.
  await host.evaluate(()=>{
    const raf=window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame=fn=>setTimeout(()=>raf(fn),160)
  })
  await host.waitForTimeout(350)
  for(const button of ['melee','ranged']){
    await rejoined.evaluate(button=>{
      const {net}=inspectGame()
      net.sendInput({[button]:true})
      net.sendInput({})
    },button)
    await host.waitForFunction(button=>inspectGame().g.players[1][button+'T']>0,button)
    await host.waitForFunction(button=>inspectGame().g.players[1][button+'T']===0,button)
  }
  console.log('PASS open room selections, guest ready, mobile rejoin, touch menu and short attacks on a slow host')
  // A network interruption should leave the original code ready for retry.
  await host.evaluate(()=>inspectGame().net.leave())
  await rejoined.locator('#code').waitFor()
  assert.equal(await rejoined.locator('#code').inputValue(),code)
  await phase(rejoined,'lobby')
  assert.deepEqual(errors, [])
  console.log('PASS two full games, code and link join, movement, guest laser, pause, resume, disconnect, rejoin')
} finally {
  await browser.close()
  for (const socket of sockets.values()) socket.terminate()
  relay.close()
  server.close()
}
