// Full application test with isolated guest and host browser profiles.
// Only signalling is simulated. The PeerJS clients, WebRTC, inputs, screen
// transitions and game simulation are the same ones used on the Pages site.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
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
async function openGame(link = url) {
  const page = await browser.newPage({viewport:{width:1200,height:675}})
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
  await click(host,'hero:0')
  await click(host,'online')
  await click(host,'host')
  await host.waitForFunction(() => inspectGame().net.connected)
  const code = await host.locator('.roomcode').innerText()
  assert.match(code,/^\d{5}$/)
  await host.getByRole('button',{name:'Back to party'}).click()

  const guest = await openGame()
  await click(guest,'online')
  await guest.getByLabel('Room code').fill(code)
  await click(guest,'connect')
  await guest.waitForFunction(() => inspectGame().net.connected && inspectGame().seats.length === 1)
  await click(guest,'hero:1')
  await host.waitForFunction(() => inspectGame().seats.length === 2)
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
  const rejoined = await openGame(url + '&join=' + code)
  await phase(rejoined,'play')
  // Let the online dialog's input guard expire before pressing Join.
  const joinedAt = await rejoined.evaluate(() => inspectGame().g.time)
  await rejoined.waitForFunction(t => inspectGame().g.time > t + .2, joinedAt)
  await rejoined.keyboard.press('j')
  await host.waitForFunction(() => !inspectGame().g.players[1].inactive)
  assert.deepEqual(await host.evaluate(() => inspectGame().g.players.map(p => p.hero)), ['adventurer','guardian'])
  assert.deepEqual(errors, [])
  console.log('PASS two full games, code and link join, movement, guest laser, pause, resume, disconnect, rejoin')
} finally {
  await browser.close()
  for (const socket of sockets.values()) socket.terminate()
  relay.close()
  server.close()
}
