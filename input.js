const storage = 'last-spark-codex:input:';
const identity = () => Array.from({length:16}, (_,i) => i);
const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(storage + key)) ?? fallback; }
  catch { return fallback; }
};
const save = (key, value) => {
  try { localStorage.setItem(storage + key, JSON.stringify(value)); } catch {}
};
const now = () => performance.now();
const form = el => el?.isContentEditable || el?.matches?.('input, textarea, select');
const keyMap = {
  KeyW:'w', KeyS:'s', KeyA:'a', KeyD:'d', ArrowLeft:'left', ArrowRight:'right',
  ArrowUp:'up', ArrowDown:'down', Enter:'start', NumpadEnter:'start',
  Escape:'esc', KeyJ:'both', Space:'jump', KeyF:'take', Tab:'map', KeyM:'online',
  ShiftLeft:'skill', ShiftRight:'skill', KeyQ:'lb', KeyE:'rb', Digit1:'lt', Digit2:'rt',
};
const neutral = () => ({x:0,y:0,ax:0,ay:0,melee:false,ranged:false,both:false});
function vector(x,y,dead = 0) {
  const d = Math.hypot(x,y);
  if (d <= dead || !Number.isFinite(d)) return [0,0];
  const gain = (Math.min(d,1) - dead) / (1 - dead);
  return [x / d * gain, y / d * gain];
}

// A tap is committed on release. Holding crosses the drop threshold only once.
function pressLoot(state) { state.loot = {at:now(), dropped:false}; }
function releaseLoot(state,cancel) {
  if (!cancel && state.loot && !state.loot.dropped) {
    state[now() - state.loot.at >= 800 ? 'drop' : 'take'] = true;
  }
  state.loot = null;
}
function consumeLoot(state,out) {
  if (state.loot && !state.loot.dropped && now() - state.loot.at >= 800) {
    state.loot.dropped = state.drop = true;
  }
  if (state.drop) out.drop = true;
  else if (state.take) out.take = true;
  state.drop = state.take = false;
}
function directions(state,out,active,playing) {
  const tm = now();
  state.repeat ??= {};
  for (const key of ['left','right','up','down']) {
    const due = state.repeat[key];
    if (active[key] && (!due || (!playing && tm >= due))) {
      out[key] = true;
      state.repeat[key] = tm + (due ? 125 : 340);
    }
    if (!active[key]) delete state.repeat[key];
  }
  if (playing) {
    out.dm = Number(!!out.right) - Number(!!out.left);
    out.dr = Number(!!out.down) - Number(!!out.up);
  }
}

export function controls({onActivity, onDisconnect, onRemap}) {
  const field = document.getElementById('field');
  const pads = new Map();
  const held = new Map(), taps = new Set(), sticks = new Map();
  let keys = {}, mouse, wheel = 0, mapping, hidden = document.hidden;
  let touch = matchMedia('(pointer: coarse)').matches;
  let autoJump = read('jump', true), sensitivity = read('sensitivity', 3);
  let motionEnabled = false, previous, calibrateAt, noise, nextBump = 0;

  function cancelRemap(message = 'Mapping canceled') {
    if (!mapping) return;
    mapping = null;
    onRemap(message);
  }
  function down(source, key) {
    if (held.has(source)) return;
    if (key === 'take' && ![...held.values()].includes(key)) pressLoot(keys);
    held.set(source,key);
    taps.add(key);
  }
  function up(source,cancel = false) {
    const key = held.get(source);
    held.delete(source);
    if (key === 'take' && ![...held.values()].includes(key)) releaseLoot(keys,cancel);
  }
  function clear() {
    keys = {};
    held.clear();
    taps.clear();
    wheel = 0;
    mouse = null;
    for (const stick of sticks.values()) stick.el.style.display = 'none';
    sticks.clear();
    for (const state of pads.values()) {
      state.block = true;
      state.take = state.drop = false;
      state.loot = null;
    }
  }
  window.addEventListener('blur', clear);
  document.addEventListener('visibilitychange', () => {
    hidden = document.hidden;
    if (hidden) clear();
  });
  document.addEventListener('focusin', e => { if (form(e.target)) clear(); });
  window.addEventListener('keydown', e => {
    const key = keyMap[e.code];
    if (!key || form(e.target) || e.altKey || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    if (e.repeat) return;
    if (mapping && key === 'esc') return cancelRemap();
    touch = false;
    if (e.code.startsWith('Arrow')) mouse = null;
    down(e.code,key);
    onActivity('keys');
  });
  window.addEventListener('keyup', e => up(e.code));

  // Each finger owns a single stick or a button, even after crossing the screen.
  function moveStick(stick,e) {
    const dx = (e.clientX - stick.cx) / 48, dy = (e.clientY - stick.cy) / 48;
    [stick.x,stick.y] = vector(dx,dy,.12);
    stick.el.firstElementChild.style.transform =
      'translate(' + 32*stick.x + 'px,' + 32*stick.y + 'px)';
  }
  function startStick(e) {
    const rect = field.getBoundingClientRect();
    const left = e.clientX < rect.left + rect.width/2;
    if ([...sticks.values()].some(s => s.left === left)) return;
    const el = document.getElementById(left ? 'stickL' : 'stickR');
    const stick = {left,el,cx:e.clientX,cy:e.clientY,x:0,y:0};
    Object.assign(el.style, {display:'block',left:e.clientX+'px',top:e.clientY+'px'});
    sticks.set(e.pointerId,stick);
    moveStick(stick,e);
  }
  document.addEventListener('pointerdown', e => {
    const button = e.target.closest?.('[data-touch]');
    if (e.pointerType === 'touch') {
      touch = true;
      mouse = null;
      onActivity('keys');
    }
    if (!button && e.target !== field) return;
    e.preventDefault();
    if (e.pointerType !== 'touch') onActivity('keys');
    if (button) down(e.pointerId,button.dataset.touch);
    else if (e.pointerType === 'touch') startStick(e);
    else {
      touch = false;
      mouse = [e.clientX,e.clientY];
      if (e.button === 0) down('primary','ranged');
      if (e.button === 2) down('secondary','melee');
    }
    try { (button || field).setPointerCapture(e.pointerId); } catch {}
  });
  window.addEventListener('pointermove', e => {
    if (sticks.has(e.pointerId)) moveStick(sticks.get(e.pointerId),e);
    if (e.pointerType === 'mouse' && e.target === field && !touch) {
      mouse = [e.clientX,e.clientY];
      // Chorded mouse buttons produce move events rather than a second pointerdown.
      if (e.buttons & 1) down('primary','ranged');
      else up('primary');
      if (e.buttons & 2) down('secondary','melee');
      else up('secondary');
    }
  });
  const endPointer = e => {
    const cancel = e.type !== 'pointerup';
    up(e.pointerId,cancel);
    if (e.pointerType !== 'touch') {
      up('primary',cancel);
      up('secondary',cancel);
    }
    const stick = sticks.get(e.pointerId);
    if (stick) {
      stick.el.style.display = 'none';
      sticks.delete(e.pointerId);
    }
  };
  window.addEventListener('pointerup', endPointer);
  window.addEventListener('pointercancel', endPointer);
  window.addEventListener('lostpointercapture', endPointer);
  field.addEventListener('contextmenu', e => e.preventDefault());
  field.addEventListener('wheel', e => {
    if (e.ctrlKey || !e.deltaY) return;
    e.preventDefault();
    wheel = Math.sign(e.deltaY);
    onActivity('keys');
  },{passive:false});

  function keyboard(playing,aimCenter,lastKind) {
    const out = neutral(), active = new Set([...held.values(), ...taps]);
    const has = k => active.has(k);
    const axis = (a,b) => Number(has(a)) - Number(has(b));
    [out.x,out.y] = vector(axis('d','a'),axis('s','w'));
    [out.ax,out.ay] = vector(axis('right','left'),axis('down','up'));
    if (!out.ax && !out.ay && mouse && aimCenter) {
      const dx = mouse[0]-aimCenter[0], dy = mouse[1]-aimCenter[1];
      if (Math.hypot(dx,dy) > 3) [out.ax,out.ay] = vector(dx,dy*48/42);
    }
    for (const key of ['melee','ranged','both']) out[key] = has(key);
    for (const key of ['lb','rb','lt','rt','start','map','jump','skill','ok','back']) {
      if (taps.has(key)) out[key] = true;
    }
    if (taps.has('both')) out.ok = true;
    if (taps.has('esc')) out[playing ? 'start' : 'back'] = true;
    if (!playing && taps.has('online')) out.map = true;
    if (!playing) {
      if (taps.has('jump')) out.back = true;
      directions(keys,out,{
        left:out.x<0 || has('left'), right:out.x>0 || has('right'),
        up:out.y<0 || has('up'), down:out.y>0 || has('down')
      },false);
    } else {
      keys.repeat = {};
      if (taps.has('dm')) out.dm = 1;
      if (taps.has('dr')) out.dr = 1;
      if (wheel) out[lastKind === 'ranged' ? 'dr' : 'dm'] = wheel;
      for (const stick of sticks.values()) {
        if (stick.left) [out.x,out.y] = [stick.x,stick.y];
        else if (stick.x || stick.y) {
          [out.ax,out.ay] = [stick.x,stick.y];
          if (!out.melee && !out.ranged) out[lastKind === 'melee' ? 'melee' : 'ranged'] = true;
        }
      }
      out.autoJump = touch && autoJump;
    }
    consumeLoot(keys,out);
    taps.clear();
    wheel = 0;
    return out;
  }

  function padState(pad,id) {
    // Same-model gamepads get separate preferences, even when their browser
    // indices are not consecutive.
    const used = new Set([...pads.values()].filter(p => p.model === pad.id).map(p => p.ordinal));
    let ordinal = 0;
    while (used.has(ordinal)) ordinal++;
    const key = 'pad:' + pad.id + ':' + ordinal;
    let map = read(key, null);
    if (!Array.isArray(map) || map.length !== 16 || new Set(map).size !== 16 ||
        map.some(n => !Number.isInteger(n) || n < 0 || n >= 16)) map = identity();
    const state = {key, model:pad.id, ordinal, map, was:[], moving:false};
    pads.set(id,state);
    return state;
  }
  function gamepad(pad,id,playing,blocked) {
    const state = pads.get(id) || padState(pad,id);
    const out = neutral();
    const physical = identity().map(i => !!pad.buttons[i]?.pressed || pad.buttons[i]?.value > .5);
    if (mapping?.id === id) {
      if (!physical.some(Boolean)) mapping.ready = true;
      else if (mapping.ready) {
        const index = mapping.index, pressed = physical.indexOf(true);
        const other = state.map.indexOf(pressed);
        [state.map[other],state.map[index]] = [state.map[index],state.map[other]];
        save(state.key,state.map);
        cancelRemap('Controls updated');
      }
      state.block = true;
    }
    if (blocked || state.block) {
      state.block = blocked || physical.some(Boolean);
      state.was = [];
      state.repeat = {};
      return out;
    }
    const buttons = state.map.map(i => physical[i]);
    const edge = i => buttons[i] && !state.was[i];
    [out.x,out.y] = vector(pad.axes[0],pad.axes[1],.18);
    [out.ax,out.ay] = vector(pad.axes[2],pad.axes[3],.2);
    const moving = Math.hypot(out.x,out.y,out.ax,out.ay) > .18;
    out.any = buttons.some((_,i) => edge(i));
    if (out.any || (moving && !state.moving)) onActivity(id);
    state.moving = moving;
    if (edge(3)) pressLoot(state);
    if (!buttons[3] && state.was[3]) releaseLoot(state,false);
    consumeLoot(state,out);
    out.ok = edge(0);
    out.back = out.jump = edge(1);
    out.both = buttons[0];
    out.melee = buttons[6];
    out.ranged = buttons[7];
    out.lb = edge(4);
    out.rb = out.skill = edge(5);
    out.lt = edge(6);
    out.rt = edge(7);
    out.map = edge(8);
    out.start = edge(9);
    directions(state,out,{
      up:buttons[12] || (!playing && out.y < -.48),
      down:buttons[13] || (!playing && out.y > .48),
      left:buttons[14] || (!playing && out.x < -.48),
      right:buttons[15] || (!playing && out.x > .48)
    },playing);
    state.was = buttons;
    return out;
  }

  // Measure a quiet baseline first. Using the change in acceleration also
  // removes gravity when the browser only reports accelerationIncludingGravity.
  function bump(e) {
    const a = e.acceleration?.x != null ? e.acceleration : e.accelerationIncludingGravity;
    if (a?.x == null || a.y == null) return;
    const angle = (screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI / 180;
    const lateral = a.x*Math.cos(angle) - a.y*Math.sin(angle);
    const impulse = lateral - (previous ?? lateral);
    previous = lateral;
    if (now() < calibrateAt) {
      noise = Math.min(5,Math.max(noise,Math.abs(impulse)));
      return;
    }
    if (!touch || hidden || now() < nextBump || Math.abs(impulse) < Math.max(noise*2,15-2*sensitivity)) return;
    nextBump = now()+380;
    taps.add(impulse > 0 ? 'lb' : 'rb');
    if (impulse < 0) taps.add('skill');
    onActivity('keys');
  }
  async function motion() {
    if (motionEnabled) {
      window.removeEventListener('devicemotion',bump);
      return motionEnabled = false;
    }
    const sensor = window.DeviceMotionEvent;
    if (!sensor) return false;
    try {
      if (sensor.requestPermission && await sensor.requestPermission() !== 'granted') return false;
    } catch { return false; }
    calibrateAt = now()+600;
    noise = 0;
    previous = null;
    window.addEventListener('devicemotion',bump);
    return motionEnabled = true;
  }
  return {
    poll(playing,aimCenter,lastKind) {
      const blocked = hidden || form(document.activeElement);
      if (mapping && now() >= mapping.deadline) cancelRemap();
      const inputs = {keys:blocked ? neutral() : keyboard(playing,aimCenter,lastKind)};
      let devices;
      try { devices = navigator.getGamepads?.(); } catch {}
      for (const pad of devices || []) {
        if (!pad || pad.connected === false) continue;
        const id = 'pad'+pad.index;
        inputs[id] = gamepad(pad,id,playing,blocked);
      }
      for (const id of pads.keys()) {
        if (inputs[id]) continue;
        if (mapping?.id === id) cancelRemap();
        pads.delete(id);
        onDisconnect(id);
      }
      return inputs;
    },
    remap(id,index) {
      if (!pads.has(id)) return onRemap('Connect a gamepad first');
      if (!Number.isInteger(index) || index < 0 || index >= 16) return;
      mapping = {id,index,ready:false,deadline:now()+15000};
      pads.get(id).loot = null;
    },
    bindings(id) { return pads.get(id)?.map.slice() || identity(); },
    reset(id) {
      const state = pads.get(id);
      if (!state) return;
      state.map = identity();
      state.block = true;
      save(state.key,state.map);
      if (mapping?.id === id) cancelRemap('Default controls restored');
    },
    motion,
    get remapping() { return !!mapping; },
    get motionEnabled() { return motionEnabled; },
    get touch() { return touch; },
    get autoJump() { return autoJump; },
    set autoJump(v) { autoJump = !!v; save('jump',autoJump); },
    get sensitivity() { return sensitivity; },
    set sensitivity(v) { sensitivity = Math.min(5,Math.max(1,Number(v)||3)); save('sensitivity',sensitivity); },
  };
}
