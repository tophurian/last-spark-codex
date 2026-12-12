// Run with Node 22, playwright-core, ws and a matching Chromium installation.
// No external signalling service, gameplay server or public room is involved.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {once} from 'node:events';
import {createServer} from 'node:http';
const require = createRequire(import.meta.url);
const {chromium} = require('playwright-core');
const {WebSocketServer} = require('ws');
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  const js = ['/network.js', '/peerjs.min.js'].includes(path);
  res.setHeader('Content-Type', js ? 'text/javascript' : 'text/html');
  res.end(js ? await readFile(new URL('..' + path, import.meta.url)) :
    '<!doctype html><script src="./peerjs.min.js"></script>');
});
const relay = new WebSocketServer({server});
const clients = new Map();
relay.on('connection', (socket, req) => {
  const id = new URL(req.url, 'http://localhost').searchParams.get('id');
  assert.ok(id.startsWith('ls-codex1-'));
  if (clients.has(id)) return socket.send(JSON.stringify({type:'ID-TAKEN'}));
  clients.set(id, socket);
  socket.on('close', () => clients.delete(id));
  socket.on('message', message => {
    const packet = JSON.parse(message);
    if (!packet.dst) return;
    const other = clients.get(packet.dst);
    if (other) other.send(JSON.stringify({...packet, src:id}));
    else socket.send(JSON.stringify({type:'EXPIRE', src: packet.dst}));
  });
  socket.send(JSON.stringify({type:'OPEN'}));
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = '127.0.0.1:' + server.address().port;
const errors = [];
const browser = await chromium.launch({headless:true});

async function player(zip = true) {
  const page = await browser.newPage();
  page.setDefaultTimeout(7500);
  page.on('pageerror', e => errors.push(e.message));
  if (process.env.DEBUG_NETWORK) {
    page.on('console', msg => console.log(msg.text()));
    page.on('pageerror', e => console.error(e));
  }
  await page.goto('http://' + origin + '/?peer=' + origin);
  await page.evaluate(async zip => {
    const {network,latency} = await import('./network.js');
    // Isolate this test from third-party ICE servers.
    window.Peer = class extends window.Peer {
      constructor(id, options) { super(id, {...options, config: {iceServers:[]}}); }
    };
    if (!zip) window.DecompressionStream = undefined;
    window.messages = [];
    window.frames = [];
    window.controls = [];
    window.disconnected = [];
    window.probe = await latency();
    window.net = network({
      onState: value => frames.push(value),
      onInput: (key,value) => controls.push({key,value}),
      onStatus: value => messages.push(value),
      onLeave: key => disconnected.push(key)
    });
  }, zip);
  return page;
}

try {
  const host = await player();
  assert.ok(await host.evaluate(() => probe >= 1));
  await host.evaluate(() => net.host());
  await host.waitForFunction(() => net.connected);
  const room = await host.evaluate(() => net.code);
  assert.match(room,/^\d{5}$/);
  const guest = await player();
  const second = await player(false);
  await guest.evaluate(() => net.join('999'));
  assert.equal(await guest.evaluate(() => net.mode), 'offline');
  for (const page of [guest, second]) {
    await page.evaluate(code => net.join(code),room);
    await page.waitForFunction(() => net.connected && net.ping !== null);
  }
  await host.waitForFunction(() => net.count === 2 && net.ping !== null);
  const id = await guest.evaluate(() => net.id);
  await guest.evaluate(() => {
    net.sendInput({jump:true,x:1,melee:true});
    net.sendInput({take:true,action:'equip:1',hero:'cactus'});
    net.sendInput({melee:true, x:999, action:'<bad>', secret:123});
    net.sendInput({melee:false, x:0});
  });
  await host.waitForFunction(() => controls.length === 4);
  const controls = await host.evaluate(() => controls);
  assert.ok(controls.every(c => c.key === id));
  assert.equal(controls[0].value.jump, true);
  assert.equal(controls[1].value.action, 'equip:1');
  assert.equal(controls[1].value.hero, 'cactus');
  assert.equal(controls[2].value.x, 1);
  assert.equal(controls[2].value.action, undefined);
  assert.equal(controls[2].value.secret, undefined);
  assert.equal(controls[3].value.melee, false);

  // Exercise both PeerJS chunking (raw) and compressed frames at once.
  const state = {g:{seed:3,dungeon:2,room:2,players:[{id:1,x:1,y:1}],
    enemies:[],tiles:Array(288).fill({type:'ramp',height:1,terrain:'stone',direction:'south',id:9})},
    seats:[{id}],ui:{title:'Lost vault • 遺跡'}};
  const send = async () => {
    await host.evaluate(s => net.sendState(s), state);
    for (const page of [guest,second]) {
      try {
        await page.waitForFunction(x => frames.at(-1)?.g.players[0].x === x, state.g.players[0].x);
      } catch (e) {
        for (const p of [host,guest,second]) console.log(await p.evaluate(() => [net.mode,net.count,messages,frames.length]));
        throw e;
      }
      assert.deepEqual(await page.evaluate(() => frames.at(-1)),state);
    }
  };
  await send();
  await new Promise(resolve => setTimeout(resolve, 60));
  state.g.players[0].x = 2;
  await send();
  assert.ok(await guest.evaluate(() => frames.length > 2));
  await new Promise(resolve => setTimeout(resolve, 60));
  state.g.players[0].x = 20;
  await send();
  assert.ok(await guest.evaluate(() => frames.every(s => s.g.players[0].x <= 2 || s.g.players[0].x === 20)));
  await guest.evaluate(() => net.leave());
  await host.waitForFunction(() => net.count === 1 && disconnected.length === 1);
  assert.equal(await host.evaluate(() => disconnected[0]), id);
  await host.evaluate(() => net.leave());
  await second.waitForFunction(() => net.mode === 'offline');
  await guest.evaluate(code => net.join(code),room);
  await guest.waitForFunction(() => net.mode === 'offline');
  assert.ok(await guest.evaluate(() => messages.at(-1).includes('Room not found')));
  assert.deepEqual(errors,[]);
  console.log('PASS real PeerJS / WebRTC, two guests, round trips, inputs, compressed and raw snapshots, interpolation, disconnect and invalid codes');
} finally {
  await browser.close();
  for (const client of clients.values()) client.terminate();
  relay.close();
  server.close();
}
