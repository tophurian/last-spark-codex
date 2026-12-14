// The host owns the simulation. Each remote peer supplies exactly one controller.
// The separate namespace also keeps room codes isolated from the other edition.
const PREFIX = 'ls-codex1-';
const FRAME = 50;
const MAX_BYTES = 2 * 1024 * 1024;
const now = () => performance.now();
const random = () => crypto.getRandomValues(new Uint32Array(1))[0];

// A refreshed tab gets a new Peer ID. Keep a separate, room-specific return
// ticket in this tab and never include it in public seat lists or invites.
function returnTicket(room) {
  const key = PREFIX + 'return-' + room;
  try {
    const existing = sessionStorage.getItem(key);
    if (existing) return existing;
  } catch {}
  const value = Array.from(crypto.getRandomValues(new Uint8Array(16)),
    byte => byte.toString(16).padStart(2, '0')).join('');
  try { sessionStorage.setItem(key, value); } catch {}
  return value;
}

// Pages only serves the static game. This is a host-selection hint, not a
// measurement of the route between players. The latter uses the data channel.
export async function latency() {
  const measurements = [];
  for (let i = 0; i < 3; i++) {
    const url = new URL('./index.html', import.meta.url);
    url.searchParams.set('probe', random());
    const controller = new AbortController();
    const stop = setTimeout(() => controller.abort(), 2500);
    try {
      const start = now();
      const response = await fetch(url, {
        method: 'HEAD', cache: 'no-store', signal: controller.signal
      });
      if (response.ok) measurements.push(now() - start);
    } catch {
      break;
    } finally {
      clearTimeout(stop);
    }
  }
  measurements.sort((a, b) => a - b);
  return measurements.length ? Math.max(1, Math.round(measurements[measurements.length >> 1])) : null;
}

function peerOptions() {
  const param = new URLSearchParams(location.search).get('peer');
  // The bundled PeerJS default still points at two retired TURN servers.
  // Use the public signalling service with working direct-connection discovery.
  if (!param) return {config: {iceServers: [
    {urls: 'stun:stun.l.google.com:19302'},
    {urls: 'stun:stun1.l.google.com:19302'}
  ]}};
  const match = /^([a-z0-9.-]+|\[[a-f\d:]+\]):(\d{1,5})$/i.exec(param);
  if (!match || +match[2] < 1 || +match[2] > 65535) throw new Error('Bad peer server');
  return { host: match[1], port: +match[2], secure: location.protocol === 'https:', path: '/' };
}

const held = ['melee', 'ranged', 'both', 'autoJump'];
const taps = ['skill', 'jump', 'take', 'drop', 'left', 'right', 'up', 'down',
  'ok', 'back', 'start', 'map', 'lb', 'rb', 'lt', 'rt', 'any'];
const axes = ['x', 'y', 'ax', 'ay'];

function controller(src) {
  const out = {};
  for (const key of axes) {
    const n = src[key];
    out[key] = Number.isFinite(n) ? Math.round(Math.max(-1, Math.min(1, n)) * 1000) / 1000 : 0;
  }
  for (const key of held) out[key] = !!src[key];
  for (const key of taps) if (src[key]) out[key] = true;
  for (const key of ['dm', 'dr']) if (src[key] === -1 || src[key] === 1) out[key] = src[key];
  if (['adventurer', 'guardian', 'portal', 'cactus', 'armadillo'].includes(src.hero)) out.hero = src.hero;
  if (typeof src.action === 'string' && /^[a-z0-9_:.-]{1,64}$/i.test(src.action)) out.action = src.action;
  return out;
}

async function deflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Response(stream).arrayBuffer();
}

async function readFrame(frame) {
  let data = frame[3];
  // PeerJS returns a Uint8Array when it reassembles a multi-chunk packet.
  if (!(data instanceof ArrayBuffer || data instanceof Uint8Array) ||
      data.byteLength > MAX_BYTES) throw new Error('Invalid packet');
  if (frame[2]) {
    const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
    const chunks = [];
    let size = 0;
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      size += value.length;
      if (size > MAX_BYTES) {
        await reader.cancel();
        throw new Error('Oversized snapshot');
      }
      chunks.push(value);
    }
    data = new Uint8Array(size);
    let i = 0;
    for (const value of chunks) {
      data.set(value, i);
      i += value.length;
    }
  }
  const value = JSON.parse(new TextDecoder().decode(data), (k,v) => {
    if (k === '__proto__' || k === 'prototype' || k === 'constructor' ||
        (typeof v === 'number' && !Number.isFinite(v))) throw new Error('Invalid data');
    return v;
  });
  const actor = a => a && Number.isFinite(a.x) && Number.isFinite(a.y);
  const item = a => a && typeof a.type === 'string' && /^[a-z0-9_]+$/i.test(a.type);
  if (!value || typeof value !== 'object' || !Array.isArray(value.seats) ||
      value.seats.length > 4 || value.seats.some(s => !s || typeof s !== 'object') ||
      (value.g && (!Array.isArray(value.g.players) || !Array.isArray(value.g.enemies) ||
      value.g.players.length > 4 || !value.g.enemies.every(actor) ||
      !value.g.players.every(a => actor(a) && Number.isInteger(a.id) && (!a.bag || a.bag.every(item))) ||
      (value.g.items && !value.g.items.every(item))))) throw new Error('Invalid state');
  return value;
}

// Only interpolate positions. Inventing intermediate gameplay events would
// make a hero cross rooms, or an enemy glide through a teleport.
function smooth(from, to, t) {
  if (!from?.g || !to.g || from.g.seed !== to.g.seed ||
      from.g.dungeon !== to.g.dungeon || from.g.room !== to.g.room || t >= 1) return to;
  const g = {...to.g};
  for (const group of ['players', 'enemies']) {
    const last = new Map(from.g[group].map(a => [a.id, a]));
    g[group] = g[group].map(a => {
      const b = last.get(a.id);
      if (!b || Math.hypot(a.x - b.x, a.y - b.y) > 1.5) return a;
      return {...a, x: b.x + t * (a.x - b.x), y: b.y + t * (a.y - b.y)};
    });
  }
  return {...to, g};
}

export function network({onState, onInput, onLeave, onStatus, onReturn}) {
  let peer, mode = 'offline', code = '', id = '', deadline, heartbeat, reconnect;
  let opened = false, tx = 0, rx = 0, ping = null, latest, drawHandle;
  let encoding = false, nextFrame = 0, nextInput = 0, lastInput, lastInputAt;
  const peers = new Map();
  const returns = new Map();
  const closeAll = (message) => {
    const old = peer;
    peer = null;
    const guests = mode === 'host' ? [...peers.keys()] : [];
    peers.clear();
    returns.clear();
    clearTimeout(deadline);
    clearTimeout(reconnect);
    clearInterval(heartbeat);
    if (drawHandle) cancelAnimationFrame(drawHandle);
    mode = 'offline';
    code = id = '';
    nextFrame = nextInput = tx = rx = 0;
    ping = latest = lastInput = null;
    opened = encoding = false;
    old?.destroy();
    for (const guest of guests) onLeave(guest);
    if (message) onStatus(message);
  };

  function deliver(client, data) {
    if (!client.channel.open) return;
    try { client.channel.send(data); } catch { client.drop(); }
  }

  function receiveFrame(client, packet) {
    const seq = packet[1];
    if (!Number.isSafeInteger(seq) || seq <= rx) return;
    readFrame(packet).then(state => {
      if (peers.get(client.channel.peer) !== client || seq <= rx) return;
      rx = seq;
      if (drawHandle) cancelAnimationFrame(drawHandle);
      const before = latest, start = now();
      function draw() {
        if (peers.get(client.channel.peer) !== client) return;
        const t = Math.min(1, (now() - start) / FRAME);
        latest = smooth(before, state, t);
        onState(latest);
        if (latest !== state) drawHandle = requestAnimationFrame(draw);
      }
      draw();
    }, () => client.drop());
  }

  function attach(channel, current) {
    const key = channel.peer;
    const isHost = mode === 'host';
    if (isHost && (channel.metadata?.game !== PREFIX || !key.startsWith(PREFIX + 'g-') ||
                   !/^[a-z0-9-]{1,64}$/.test(key) ||
                   peers.size >= 4 || peers.has(key))) {
      channel.on('open', () => channel.close());
      return;
    }
    const client = {channel, zip: channel.metadata?.zip === true, seen: now(), ping: null};
    peers.set(key, client);
    const active = () => current === peer && peers.get(key) === client;
    client.drop = (replaced = false) => {
      if (!active()) return;
      peers.delete(key);
      channel.close();
      if (isHost) {
        onLeave(key);
        ping = [...peers.values()].find(p => p.ping !== null)?.ping ?? null;
        if (replaced !== true) onStatus('A player disconnected');
      } else closeAll(opened ? 'Disconnected from host' : 'Could not connect directly. Try the same Wi-Fi as the host.');
    };
    channel.on('error', client.drop);
    channel.on('close', client.drop);
    channel.on('open', () => {
      if (!active()) return;
      if (!isHost) {
        clearTimeout(deadline);
        opened = true;
      } else {
        const ticket = channel.metadata?.ticket;
        if (typeof ticket === 'string' && /^[a-f0-9]{32}$/.test(ticket)) {
          const oldId = returns.get(ticket);
          if (oldId) {
            onReturn?.(oldId, key);
            peers.get(oldId)?.drop(true);
            returns.delete(ticket);
          }
          returns.set(ticket, key);
          if (returns.size > 4) returns.delete(returns.keys().next().value);
        }
      }
      client.seen = now();
      deliver(client, ['ping', now()]);
      onStatus(isHost ? 'Player connected' : 'Connected to room ' + code);
    });
    channel.on('data', packet => {
      if (!active() || !Array.isArray(packet)) return;
      client.seen = now();
      const [kind, value] = packet;
      if (kind === 'leave') return client.drop();
      if (kind === 'ping' && Number.isFinite(value)) deliver(client, ['pong', value]);
      if (kind === 'pong' && Number.isFinite(value) && value <= now()) {
        client.ping = Math.max(1, Math.round(now() - value));
        ping = Math.max(...[...peers.values()].map(p => p.ping || 0));
      }
      if (isHost && kind === 'input' && value && typeof value === 'object') onInput(key, controller(value));
      if (!isHost && kind === 'frame') receiveFrame(client, packet);
    });
  }

  function begin(hosting, requested, attempt = 0) {
    closeAll();
    if (typeof globalThis.Peer !== 'function') return onStatus('Online play needs WebRTC');
    mode = hosting ? 'host' : 'guest';
    const room = hosting ? String(10000 + random() % 90000) : requested;
    const hostId = PREFIX + room;
    id = hosting ? hostId : PREFIX + 'g-' + random().toString(36) + random().toString(36);
    if (!hosting) code = room;
    try { peer = new globalThis.Peer(id, peerOptions()); }
    catch { return closeAll('Check your room server settings'); }
    const current = peer;
    onStatus(hosting ? 'Opening room…' : 'Joining room…');
    deadline = setTimeout(() => {
      if (peer === current) closeAll(hosting ? 'Room server timed out' : 'Room did not respond. Keep the host game open and try the same Wi-Fi.');
    }, 16000);
    heartbeat = setInterval(() => {
      for (const c of peers.values()) {
        // A tab can vanish without a close event. Keep the longer limit for
        // negotiation, but release a connected ghost after four missed pings.
        if (now() - c.seen > (c.channel.open ? 7200 : 24000)) c.drop();
        else deliver(c, ['ping', now()]);
      }
    }, 1800);
    current.on('open', () => {
      if (peer !== current || opened) return;
      if (hosting) {
        clearTimeout(deadline);
        opened = true;
        code = room;
        onStatus('Room ' + room + ' is open');
      } else {
        const channel = current.connect(hostId, {
          reliable: true, serialization: 'binary',
          metadata: {game: PREFIX, zip: typeof DecompressionStream === 'function', ticket: returnTicket(room)}
        });
        if (channel) attach(channel, current);
        else closeAll('Could not reach the host');
      }
    });
    current.on('connection', c => {
      if (peer === current && hosting) attach(c, current);
      else c.on('open', () => c.close());
    });
    current.on('disconnected', () => {
      if (peer !== current || !hosting || !opened) return;
      clearTimeout(reconnect);
      reconnect = setTimeout(() => {
        if (current === peer && current.disconnected && !current.destroyed) current.reconnect();
      }, 1800);
    });
    current.on('error', err => {
      if (current !== peer) return;
      if (hosting && !opened && err.type === 'unavailable-id' && attempt < 4) {
        return begin(true, null, attempt + 1);
      }
      if (opened && !current.destroyed && ['network','webrtc','peer-unavailable'].includes(err.type)) {
        onStatus('Connection interrupted');
        return;
      }
      closeAll(err.type === 'peer-unavailable' ? 'Room not found. Check the code.' : 'Room server unavailable');
    });
  }

  async function sendState(snapshot) {
    if (mode !== 'host' || encoding || !peers.size || now() < nextFrame) return;
    const recipients = [...peers.values()].filter(c =>
      c.channel.open && !(c.channel.dataChannel?.bufferedAmount > 64000));
    if (!recipients.length) return;
    const start = now();
    nextFrame = start + FRAME - 2;
    const current = peer, seq = ++tx;
    encoding = true;
    try {
      const bytes = new TextEncoder().encode(JSON.stringify(snapshot));
      if (bytes.length > MAX_BYTES) {
        onStatus('Run too large to sync');
        return;
      }
      let compact;
      if (bytes.length > 500 && recipients.some(c => c.zip) && typeof CompressionStream === 'function') {
        compact = await deflate(bytes).catch(() => null);
      }
      if (peer !== current) return;
      for (const client of recipients) {
        const zip = !!(compact && client.zip);
        deliver(client, ['frame', seq, zip, zip ? compact : bytes.buffer]);
      }
    } finally {
      if (current === peer) encoding = false;
    }
  }

  function sendInput(raw) {
    if (mode !== 'guest' || !opened) return;
    const input = controller(raw);
    const tick = now();
    const event = input.action || input.hero || input.dr || input.dm || taps.some(key => input[key]);
    // A release must pass through immediately, even if the latest stick
    // sample was just sent. Never collapse two distinct button presses.
    if (!event && lastInput && held.every(k => input[k] === lastInput[k])) {
      const centered = !input.x && !input.y && (lastInput.x || lastInput.y);
      if (!centered && tick < nextInput) return;
      if (tick - lastInputAt < 250 && axes.every(k => input[k] === lastInput[k])) return;
    }
    lastInput = input;
    lastInputAt = tick;
    nextInput = tick + 1000 / 60 - 1;
    for (const client of peers.values()) deliver(client, ['input', input]);
  }

  function leave() {
    for (const client of peers.values()) deliver(client, ['leave']);
    closeAll('Left room');
  }

  return {
    host: () => begin(true),
    join: value => {
      const room = String(value).trim();
      if (!/^\d{5}$/.test(room)) return onStatus('Enter a five-digit room code');
      begin(false, room);
    },
    leave,
    sendState, sendInput,
    get mode() { return mode; },
    get id() { return id; },
    get code() { return code; },
    get connected() { return opened; },
    get ping() { return ping; },
    get count() { return [...peers.values()].filter(p => p.channel.open).length; },
  };
}
