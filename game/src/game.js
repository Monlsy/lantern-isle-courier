// Lantern Isle Courier — an open-world delivery adventure.
// Cross one hand-painted island on foot, by bicycle, delivery cart and boat.
// Take parcel quests between the harbour, market, lighthouse, pinewood, farm
// and station; follow the route arrow and the map; collect the golden stamps.

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const VW = 1280, VH = 720;
const worldCanvas = paintWorld();
const R = mulberry32(4242);

// Fit the canvas to the window while keeping the 1280x720 stage.
function fit() {
  const s = Math.min(window.innerWidth / VW, window.innerHeight / VH);
  canvas.style.width = Math.floor(VW * s) + 'px';
  canvas.style.height = Math.floor(VH * s) + 'px';
}
window.addEventListener('resize', fit); fit();

// ---------------------------------------------------------------- quests ----
// Eight parcel deliveries that criss-cross the island and teach every vehicle.
const QUESTS = [
  { from: 'Mabel', fromAt: [1490, 1180], to: 'Old Tomas', toAt: [560, 1900], item: 'a crate of plum jam',
    give: 'Plum jam for Old Tomas at the harbour, love. Mind the gulls!',
    done: 'Mabel\'s jam! You\'ve saved my breakfast, courier.', coins: 18 },
  { from: 'Old Tomas', fromAt: [560, 1900], to: 'Keeper Wren', toAt: [610, 500], item: 'a box of lamp oil',
    give: 'Lamp oil for Keeper Wren, up at Gullwing Lighthouse. Long climb!',
    done: 'Just in time — tonight the light burns bright for you.', coins: 26 },
  { from: 'Keeper Wren', fromAt: [610, 500], to: 'Ranger Bram', toAt: [2660, 700], item: 'a brass telescope',
    give: 'Bram in Pinewood Hollow lent me his telescope. Take it home to him.',
    done: 'My telescope! Now I can count the eagles again.', coins: 34 },
  { from: 'Ranger Bram', fromAt: [2660, 700], to: 'Farmer June', toAt: [2780, 2020], item: 'a sack of pine seeds',
    give: 'Pine seeds for Farmer June at Sunrow Farm, across the river.',
    done: 'Seeds! Next spring the lane will smell of pine.', coins: 30 },
  { from: 'Farmer June', fromAt: [2780, 2020], to: 'Stationmaster Pell', toAt: [2980, 1210], item: 'a basket of eggs',
    give: 'Eggs for Stationmaster Pell — and not one cracked, mind!',
    done: 'Twelve eggs, twelve whole. You ride like the wind.', coins: 24 },
  { from: 'Stationmaster Pell', fromAt: [2980, 1210], to: 'Miller Ana', toAt: [820, 1120], item: 'a parcel of millstones\' chalk',
    give: 'Chalk for Miller Ana at Windmill Hill, clear across the island.',
    done: 'Chalk at last! The millstones sing again.', coins: 36 },
  { from: 'Miller Ana', fromAt: [820, 1120], to: 'Captain Rook', toAt: [420, 2020], item: 'two sacks of flour',
    give: 'Flour for Captain Rook\'s ship at Harborlight Port.',
    done: 'Flour for the voyage! The crew sends its thanks.', coins: 28 },
  { from: 'Captain Rook', fromAt: [420, 2020], to: 'Mayor Liss', toAt: [1700, 1180], item: 'the Lantern Festival star',
    give: 'The festival star, courier. Mayor Liss waits in Market Square.',
    done: 'The star! Tonight Lantern Isle glows because of you.', coins: 60 },
];

const NPC_STYLE = {
  'Mabel': ['#c94f6d', '#7a3b4f'], 'Old Tomas': ['#3e6e8e', '#2c4f66'],
  'Keeper Wren': ['#c9403d', '#7a2b2b'], 'Ranger Bram': ['#2f7a4d', '#1f5535'],
  'Farmer June': ['#e0a32e', '#9c6f1a'], 'Stationmaster Pell': ['#5b5ea6', '#3d3f73'],
  'Miller Ana': ['#f0e6d2', '#8a6d3b'], 'Captain Rook': ['#274b63', '#162e3f'],
  'Mayor Liss': ['#8a4b6e', '#5d3149'],
};
const SKIN = ['#f2c49b', '#e0a878', '#c98a5e', '#a96f47', '#8a5636'];

// Wanderers who stroll the roads and chat.
const WANDERER_LINES = [
  'Lovely day for a crossing!', 'The cart is fastest on the road, you know.',
  'Seen the golden stamps? Twelve, they say.', 'Mind the bridge — gulls nest there.',
  'Dusk at the lighthouse is worth the climb.', 'The boat by the dock is yours to borrow.',
  'Rain makes the farm lanes shine.', 'Market Bridge at noon, that\'s the spot.',
];
const wanderers = [];
for (let i = 0; i < 16; i++) {
  const road = ROADS[i % ROADS.length];
  const seg = Math.floor(R() * (road.length - 1));
  const t = R();
  wanderers.push({
    x: lerp(road[seg][0], road[seg + 1][0], t) + (R() - 0.5) * 30,
    y: lerp(road[seg][1], road[seg + 1][1], t) + (R() - 0.5) * 30,
    road, seg, t, dir: R() < 0.5 ? 1 : -1, speed: 42 + R() * 30,
    coat: ['#7a9e43', '#b5523c', '#44648c', '#c98d2e', '#8a4b6e', '#3e8e7a'][i % 6],
    skin: SKIN[i % SKIN.length], phase: R() * 6.28, line: WANDERER_LINES[i % WANDERER_LINES.length],
    bubble: 0,
  });
}

// Golden stamps: twelve collectibles, some needing the boat or a long climb.
const STAMPS = [
  [1620, 1080], [540, 330], [2900, 380], [3050, 1010], [2720, 2230], [1450, 2300],
  [360, 1660], [760, 1030], [2050, 500], [2180, 1620], [980, 760], [3150, 1560],
].map(([x, y], i) => ({ x, y, got: false, phase: i * 0.7 }));

// Vehicles wait where their owners left them; ride one, leave it anywhere.
const vehicles = [
  { kind: 'bike', name: 'Bicycle', x: 1760, y: 1420, angle: -0.6, speed: 0 },
  { kind: 'cart', name: 'Delivery cart', x: 1900, y: 1240, angle: 0.1, speed: 0 },
  { kind: 'boat', name: 'Rowboat', x: 390, y: 2005, angle: 3.0, speed: 0 },
];

// ----------------------------------------------------------------- state ----
const S = {
  mode: 'title',           // title | play | pause | map | journal | done
  time: 9.6,               // hour of day, flows while playing
  day: 1,
  coins: 12, stamps: 0, deliveries: 0,
  quest: 0, carrying: false, questDone: false,
  stamina: 1, toast: '', toastT: 0, dialog: null,
  visited: new Set(['market']), achievements: [],
  weather: 'clear', weatherT: 90, rainDrops: [],
  cam: { x: 1620, y: 1320, zoom: 1 },
  waypoint: null, shake: 0, playT: 0, bellRung: false,
};
const player = {
  x: 1620, y: 1410, vx: 0, vy: 0, angle: -Math.PI / 2, walkPhase: 0,
  moving: false, vehicle: null, coat: '#d94f30', skin: '#f2c49b',
};
const ACHIEVEMENTS = [
  ['first', 'First Delivery', 'Complete your first parcel run'],
  ['crosser', 'Island Crosser', 'Visit 6 districts'],
  ['stamps6', 'Stamp Hunter', 'Collect 6 golden stamps'],
  ['stamps12', 'Philatelist of Lantern Isle', 'Collect all 12 golden stamps'],
  ['sailor', 'Harbour Sailor', 'Take the rowboat out to sea'],
  ['dusk', 'Dusk Watcher', 'See the lamps lit at dusk'],
  ['rich', 'Well Paid', 'Hold 150 coins'],
  ['all', 'Lantern Isle Courier', 'Finish all 8 deliveries'],
];
function achieve(id) {
  if (S.achievements.includes(id)) return;
  S.achievements.push(id);
  const a = ACHIEVEMENTS.find(x => x[0] === id);
  toast('★ Achievement: ' + a[1]);
  sfx('achieve');
}
function toast(msg, dur = 3.6) { S.toast = msg; S.toastT = dur; }

// ----------------------------------------------------------------- input ----
const keys = {};
let mouse = { x: VW / 2, y: VH / 2, down: false };
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (!e.repeat) onKey(k);
  keys[k] = true;
});
window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
canvas.addEventListener('mousemove', (e) => {
  const r = canvas.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) * VW / r.width;
  mouse.y = (e.clientY - r.top) * VH / r.height;
});
canvas.addEventListener('mousedown', (e) => {
  audioStart();
  mouse.down = true;
  if (S.mode === 'title') { startGame(); return; }
  if (S.mode === 'done') { S.mode = 'play'; return; }
  if (S.mode === 'play') {
    // click sets a waypoint on the world
    const wx = S.cam.x + (mouse.x - VW / 2) / S.cam.zoom;
    const wy = S.cam.y + (mouse.y - VH / 2) / S.cam.zoom;
    S.waypoint = { x: clamp(wx, 40, WORLD_W - 40), y: clamp(wy, 40, WORLD_H - 40) };
    sfx('click');
  }
});
window.addEventListener('mouseup', () => { mouse.down = false; });
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  S.cam.zoom = clamp(S.cam.zoom * (e.deltaY < 0 ? 1.1 : 0.9), 0.55, 1.7);
}, { passive: false });

function startGame() {
  S.mode = 'play';
  audioStart();
  toast('Find Mabel by the bakery — she has a parcel for you. Follow the gold arrow!', 5);
  sfx('bell');
}

function onKey(k) {
  audioStart();
  if (S.mode === 'title' && (k === 'enter' || k === ' ')) { startGame(); return; }
  if (k === '0') { toast(audioToggleMute() ? 'Sound off' : 'Sound on'); return; }
  if (S.mode === 'play') {
    if (k === 'm' || k === 'tab') S.mode = 'map';
    else if (k === 'j') S.mode = 'journal';
    else if (k === 'p' || k === 'escape') S.mode = 'pause';
    else if (k === 'e' || k === ' ') interact();
    else if (k === 'n') { S.time = S.time < 17 ? 18.4 : 9.6; toast(S.time > 17 ? 'Dusk settles over Lantern Isle…' : 'Morning again on Lantern Isle.'); }
  } else if (S.mode === 'map' && (k === 'm' || k === 'tab' || k === 'escape')) S.mode = 'play';
  else if (S.mode === 'journal' && (k === 'j' || k === 'escape')) S.mode = 'play';
  else if (S.mode === 'pause' && (k === 'p' || k === 'escape' || k === 'enter')) S.mode = 'play';
  else if (S.mode === 'done' && (k === 'enter' || k === ' ')) S.mode = 'play';
}

// ------------------------------------------------------------- interaction --
function questTarget() {
  if (S.quest >= QUESTS.length) return null;
  const q = QUESTS[S.quest];
  return S.carrying ? { x: q.toAt[0], y: q.toAt[1], name: q.to } : { x: q.fromAt[0], y: q.fromAt[1], name: q.from };
}

function interact() {
  // talk / pick up / deliver first
  const q = QUESTS[S.quest];
  if (q && !player.vehicle) {
    const spot = S.carrying ? q.toAt : q.fromAt;
    if (dist(player.x, player.y, spot[0], spot[1]) < 95) {
      if (!S.carrying) {
        S.carrying = true;
        S.dialog = { who: q.from, text: q.give, t: 5 };
        toast('Parcel collected: ' + q.item + ' → ' + q.to, 4.2);
        sfx('pickup');
      } else {
        S.carrying = false;
        S.deliveries++;
        S.coins += q.coins;
        S.dialog = { who: q.to, text: q.done, t: 5 };
        toast('Delivered! +' + q.coins + ' coins  (' + S.deliveries + '/8 deliveries)', 4.2);
        sfx('deliver'); setTimeout(() => sfx('coin'), 320);
        burst(player.x, player.y - 30, '#f2c14e', 26);
        if (S.deliveries === 1) achieve('first');
        if (S.coins >= 150) achieve('rich');
        S.quest++;
        if (S.quest >= QUESTS.length) {
          achieve('all');
          setTimeout(() => { if (S.mode === 'play') S.mode = 'done'; }, 2600);
        }
      }
      return;
    }
  }
  // mount / dismount
  if (player.vehicle) {
    const v = player.vehicle;
    if (v.kind === 'boat') {
      // step ashore only where land (or a dock) is close
      let shore = null;
      for (let a = 0; a < Math.PI * 2; a += 0.35) {
        const x = v.x + Math.cos(a) * 78, y = v.y + Math.sin(a) * 78;
        if (isLand(x, y) && !inRiver(x, y) && !collide(x, y, 14)) { shore = { x, y }; break; }
      }
      if (!shore) { toast('Too far from shore to step off the boat.'); return; }
      player.x = shore.x; player.y = shore.y;
      sfx('splash');
    } else {
      player.x = v.x + Math.cos(v.angle + Math.PI / 2) * 40;
      player.y = v.y + Math.sin(v.angle + Math.PI / 2) * 40;
      if (isWater(player.x, player.y) || collide(player.x, player.y, 14)) {
        player.x = v.x - Math.cos(v.angle + Math.PI / 2) * 40;
        player.y = v.y - Math.sin(v.angle + Math.PI / 2) * 40;
      }
      sfx('dismount');
    }
    v.speed = 0;
    player.vehicle = null;
    return;
  }
  const near = [...vehicles].sort((a, b) =>
    dist(player.x, player.y, a.x, a.y) - dist(player.x, player.y, b.x, b.y))[0];
  for (const v of [near]) {
    if (dist(player.x, player.y, v.x, v.y) < 85) {
      player.vehicle = v;
      player.x = v.x; player.y = v.y;
      toast('Riding: ' + v.name + ' — WASD to drive, E to get off' +
        (v.kind === 'cart' ? '. Carts fly on roads!' : v.kind === 'boat' ? '. Sail the sea and river!' : '.'));
      sfx(v.kind === 'boat' ? 'splash' : 'mount');
      if (v.kind === 'boat') setTimeout(() => { if (player.vehicle === v) achieve('sailor'); }, 4000);
      return;
    }
  }
  // chat with a wanderer
  for (const w of wanderers) {
    if (dist(player.x, player.y, w.x, w.y) < 80) {
      w.bubble = 3.4;
      S.dialog = { who: 'Islander', text: w.line, t: 3.6 };
      sfx('talk');
      return;
    }
  }
}

// --------------------------------------------------------------- particles --
const particles = [];
function burst(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, sp = 40 + R() * 150;
    particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 70, life: 0.9 + R() * 0.5, color, r: 2.5 + R() * 3.5 });
  }
}
const birds = [];
for (let i = 0; i < 9; i++) birds.push({ x: R() * WORLD_W, y: R() * WORLD_H, a: R() * 6.28, sp: 55 + R() * 45, phase: R() * 6.28 });

// ------------------------------------------------------------------ update --
function tryMove(nx, ny, r, canSwim) {
  const ok = (x, y) => {
    if (x < 30 || y < 30 || x > WORLD_W - 30 || y > WORLD_H - 30) return false;
    if (canSwim) { if (!isWater(x, y) && !onBridge(x, y)) return false; }
    else if (isWater(x, y)) return false;
    return !collide(x, y, r);
  };
  if (ok(nx, ny)) { player.x = nx; player.y = ny; return true; }
  if (ok(nx, player.y)) { player.x = nx; return true; }
  if (ok(player.x, ny)) { player.y = ny; return true; }
  return false;
}

let stepT = 0;
function update(dt) {
  S.playT += dt;
  if (S.toastT > 0) S.toastT -= dt;
  if (S.dialog && (S.dialog.t -= dt) <= 0) S.dialog = null;

  // clock: one game hour every 50 seconds; dusk lights the lamps
  S.time += dt / 50;
  if (S.time >= 24) { S.time -= 24; S.day++; }
  if (S.time > 17.6 && S.time < 21) achieve('dusk');

  // weather drifts in and out
  S.weatherT -= dt;
  if (S.weatherT <= 0) {
    S.weather = S.weather === 'clear' ? 'rain' : 'clear';
    S.weatherT = S.weather === 'rain' ? 55 : 130;
    if (S.weather === 'rain') toast('A soft rain crosses the island…');
  }

  // ---- movement
  let ix = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0);
  let iy = (keys['s'] || keys['arrowdown'] ? 1 : 0) - (keys['w'] || keys['arrowup'] ? 1 : 0);
  const v = player.vehicle;
  player.moving = false;
  if (v) {
    // vehicles steer like vehicles: turn, then roll
    const turn = 2.4 * dt * (v.kind === 'boat' ? 0.7 : 1);
    if (ix) v.angle += ix * turn * (v.speed < -5 ? -1 : 1);
    const maxSpeed = v.kind === 'bike' ? 330 : v.kind === 'boat' ? 300
      : (onRoad(v.x, v.y) || onBridge(v.x, v.y)) ? 520 : 230;
    const accel = v.kind === 'cart' ? 340 : 300;
    if (iy < 0) v.speed = Math.min(maxSpeed, v.speed + accel * dt);
    else if (iy > 0) v.speed = Math.max(-maxSpeed * 0.35, v.speed - accel * 1.4 * dt);
    else v.speed *= Math.pow(0.25, dt);
    if (Math.abs(v.speed) > 4) {
      const nx = v.x + Math.cos(v.angle) * v.speed * dt;
      const ny = v.y + Math.sin(v.angle) * v.speed * dt;
      const px = player.x, py = player.y;
      player.x = v.x; player.y = v.y;
      const moved = tryMove(nx, ny, v.kind === 'cart' ? 22 : 16, v.kind === 'boat');
      if (moved) { v.x = player.x; v.y = player.y; }
      else { player.x = px; player.y = py; v.speed *= 0.25; }
      player.angle = v.angle;
      player.moving = Math.abs(v.speed) > 30;
      if (v.kind === 'boat' && Math.abs(v.speed) > 60 && R() < 0.5) {
        particles.push({ x: v.x - Math.cos(v.angle) * 34, y: v.y - Math.sin(v.angle) * 34 + 8,
          vx: -Math.cos(v.angle) * 30, vy: 14, life: 0.8, color: 'rgba(230,250,255,0.9)', r: 3.5 });
      }
      if (v.kind !== 'boat' && Math.abs(v.speed) > 240 && R() < 0.35) {
        particles.push({ x: v.x, y: v.y + 16, vx: (R() - 0.5) * 40, vy: -14, life: 0.6, color: 'rgba(220,200,160,0.8)', r: 4 });
      }
    }
    S.stamina = clamp(S.stamina + dt * 0.12, 0, 1);
  } else if (ix || iy) {
    const len = Math.hypot(ix, iy);
    ix /= len; iy /= len;
    const sprint = (keys['shift'] && S.stamina > 0.02);
    const speed = sprint ? 335 : 218;
    S.stamina = clamp(S.stamina + (sprint ? -dt * 0.30 : dt * 0.16), 0, 1);
    tryMove(player.x + ix * speed * dt, player.y + iy * speed * dt, 14, false);
    player.angle = Math.atan2(iy, ix);
    player.moving = true;
    player.walkPhase += dt * (sprint ? 13 : 9.5);
    stepT -= dt;
    if (stepT <= 0) { stepT = sprint ? 0.26 : 0.36; sfx('step'); }
  } else {
    S.stamina = clamp(S.stamina + dt * 0.2, 0, 1);
  }

  // waypoint reached?
  if (S.waypoint && dist(player.x, player.y, S.waypoint.x, S.waypoint.y) < 42) {
    S.waypoint = null; sfx('coin'); toast('Waypoint reached.');
  }
  // stamps
  for (const st of STAMPS) {
    if (!st.got && dist(player.x, player.y, st.x, st.y) < 52) {
      st.got = true; S.stamps++;
      toast('Golden stamp ' + S.stamps + '/12 collected!');
      sfx('stamp'); burst(st.x, st.y - 18, '#f2c14e', 18);
      if (S.stamps === 6) achieve('stamps6');
      if (S.stamps === 12) achieve('stamps12');
    }
  }
  // districts
  const d = districtAt(player.x, player.y);
  if (d && !S.visited.has(d.id)) {
    S.visited.add(d.id);
    toast(d.icon + '  ' + d.name + '  (' + S.visited.size + '/8 districts)');
    if (S.visited.size >= 6) achieve('crosser');
  }

  // wanderers stroll their roads
  for (const w of wanderers) {
    if (w.bubble > 0) w.bubble -= dt;
    const road = w.road;
    const [ax, ay] = road[w.seg], [bx, by] = road[w.seg + 1];
    const segLen = dist(ax, ay, bx, by);
    w.t += (w.speed * w.dir * dt) / segLen;
    if (w.t > 1) { w.t = 1; w.dir = -1; }
    if (w.t < 0) { w.t = 0; w.dir = 1; }
    if (w.t === 1 && w.seg < road.length - 2 && R() < 0.01) { w.seg++; w.t = 0; w.dir = 1; }
    if (w.t === 0 && w.seg > 0 && R() < 0.01) { w.seg--; w.t = 1; w.dir = -1; }
    w.x = lerp(ax, bx, w.t) + Math.sin(w.phase) * 18;
    w.y = lerp(ay, by, w.t) + Math.cos(w.phase) * 14;
    w.phase += dt * 7;
  }
  // birds, particles
  for (const b of birds) {
    b.x += Math.cos(b.a) * b.sp * dt; b.y += Math.sin(b.a) * b.sp * dt;
    b.phase += dt * 9;
    if (b.x < -60) b.x = WORLD_W + 60; if (b.x > WORLD_W + 60) b.x = -60;
    if (b.y < -60) b.y = WORLD_H + 60; if (b.y > WORLD_H + 60) b.y = -60;
    if (R() < 0.002) b.a += (R() - 0.5) * 1.4;
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
  // camera follows, looking a little ahead of travel
  const look = player.vehicle ? 90 : 36;
  const tx = clamp(player.x + Math.cos(player.angle) * look, VW / 2 / S.cam.zoom - 160, WORLD_W - VW / 2 / S.cam.zoom + 160);
  const ty = clamp(player.y + Math.sin(player.angle) * look, VH / 2 / S.cam.zoom - 120, WORLD_H - VH / 2 / S.cam.zoom + 120);
  S.cam.x = lerp(S.cam.x, tx, 1 - Math.pow(0.0015, dt));
  S.cam.y = lerp(S.cam.y, ty, 1 - Math.pow(0.0015, dt));
}

// ------------------------------------------------------------------ render --
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function panel(x, y, w, h, alpha = 0.86) {
  ctx.fillStyle = `rgba(24,38,48,${alpha})`;
  rr(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(242,193,78,0.55)'; ctx.lineWidth = 2; rr(x, y, w, h, 14); ctx.stroke();
}
function text(str, x, y, size, color = '#fff', align = 'left', weight = 'bold', font = 'Georgia, serif') {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillText(str, x + 1.5, y + 1.5);
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}
function wrap(str, x, y, maxW, lh, size, color) {
  ctx.font = `${size}px Georgia, serif`;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) {
      text(line.trim(), x, yy, size, color, 'left', 'normal');
      line = ''; yy += lh;
    }
    line += w + ' ';
  }
  if (line.trim()) text(line.trim(), x, yy, size, color, 'left', 'normal');
  return yy + lh;
}

// A little islander: coat, head, hat, swinging arms and legs, parcel in hand.
function drawPerson(x, y, coat, skin, angle, phase, moving, opts = {}) {
  const s = opts.scale || 1;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(30,60,40,0.30)';
  ctx.beginPath(); ctx.ellipse(3, 20, 17, 6.5, 0, 0, 7); ctx.fill();
  const bob = moving ? Math.abs(Math.sin(phase)) * 3.2 : Math.sin(performance.now() / 700 + x) * 0.8;
  const swing = moving ? Math.sin(phase) * 9 : 0;
  const flip = Math.cos(angle) < -0.25 ? -1 : 1;
  ctx.scale(flip, 1);
  // legs
  ctx.strokeStyle = '#4a3b2c'; ctx.lineWidth = 6.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, 6 - bob); ctx.lineTo(-4 + swing, 19); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(5, 6 - bob); ctx.lineTo(5 - swing, 19); ctx.stroke();
  // coat body
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-11, 10 - bob); ctx.quadraticCurveTo(-13, -14 - bob, 0, -16 - bob);
  ctx.quadraticCurveTo(13, -14 - bob, 11, 10 - bob);
  ctx.quadraticCurveTo(0, 15 - bob, -11, 10 - bob); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(-2.5, -15 - bob, 5, 24);
  // satchel strap + parcel
  ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(-9, -12 - bob); ctx.lineTo(9, 6 - bob); ctx.stroke();
  if (opts.parcel) {
    ctx.fillStyle = '#c99a5e'; rr(6, -4 - bob, 17, 14, 2); ctx.fill();
    ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 2; rr(6, -4 - bob, 17, 14, 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14.5, -4 - bob); ctx.lineTo(14.5, 10 - bob); ctx.stroke();
  }
  // arms
  ctx.strokeStyle = coat; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-9, -9 - bob); ctx.lineTo(-13 - swing * 0.7, 4 - bob); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(9, -9 - bob); ctx.lineTo(13 + swing * 0.7, 4 - bob); ctx.stroke();
  // head + hat
  ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(0, -25 - bob, 10.5, 0, 7); ctx.fill();
  ctx.fillStyle = opts.hat || '#f2c14e';
  ctx.beginPath(); ctx.ellipse(0, -31 - bob, 14.5, 4.6, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -32 - bob, 8.6, Math.PI, 0); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-8.6, -33.5 - bob, 17.2, 3);
  // eyes look toward travel
  ctx.fillStyle = '#2c2018';
  const ex = clamp(Math.cos(angle) * flip, -1, 1) * 3;
  ctx.beginPath(); ctx.arc(-3.4 + ex, -24 - bob, 1.5, 0, 7); ctx.arc(3.4 + ex, -24 - bob, 1.5, 0, 7); ctx.fill();
  ctx.restore();
}

function drawVehicle(v, t) {
  ctx.save(); ctx.translate(v.x, v.y);
  if (v.kind === 'boat') {
    const bobY = Math.sin(t * 1.7 + v.x) * 2.4;
    ctx.translate(0, bobY);
    ctx.fillStyle = 'rgba(20,60,90,0.30)';
    ctx.beginPath(); ctx.ellipse(4, 16, 46, 13, 0, 0, 7); ctx.fill();
    ctx.rotate(v.angle);
    ctx.fillStyle = '#8a5a34';
    ctx.beginPath();
    ctx.moveTo(-44, -15); ctx.quadraticCurveTo(20, -21, 50, 0); ctx.quadraticCurveTo(20, 21, -44, 15);
    ctx.quadraticCurveTo(-52, 0, -44, -15); ctx.fill();
    ctx.fillStyle = '#c99a5e';
    ctx.beginPath();
    ctx.moveTo(-36, -10); ctx.quadraticCurveTo(16, -15, 40, 0); ctx.quadraticCurveTo(16, 15, -36, 10);
    ctx.quadraticCurveTo(-42, 0, -36, -10); ctx.fill();
    ctx.fillStyle = '#8a5a34'; ctx.fillRect(-24, -11, 9, 22); ctx.fillRect(8, -11, 9, 22);
    ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(44, 0, 4.5, 0, 7); ctx.fill();
    // mast + furled sail
    ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(-2, -46); ctx.stroke();
    ctx.fillStyle = '#fdf6e3';
    ctx.beginPath(); ctx.moveTo(-2, -46); ctx.lineTo(-2, -8); ctx.lineTo(26, -8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c9403d';
    ctx.beginPath(); ctx.moveTo(-2, -46); ctx.lineTo(14, -41); ctx.lineTo(-2, -36); ctx.closePath(); ctx.fill();
  } else if (v.kind === 'bike') {
    ctx.fillStyle = 'rgba(30,60,40,0.28)';
    ctx.beginPath(); ctx.ellipse(3, 13, 34, 8, 0, 0, 7); ctx.fill();
    ctx.rotate(v.angle);
    ctx.strokeStyle = '#2c343c'; ctx.lineWidth = 4;
    for (const wx of [-24, 24]) { ctx.beginPath(); ctx.arc(wx, 8, 12.5, 0, 7); ctx.stroke(); }
    ctx.strokeStyle = '#c9403d'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-24, 8); ctx.lineTo(-6, -10); ctx.lineTo(18, -9); ctx.lineTo(24, 8);
    ctx.moveTo(-6, -10); ctx.lineTo(2, 8); ctx.lineTo(18, -9);
    ctx.stroke();
    ctx.strokeStyle = '#2c343c'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(18, -9); ctx.lineTo(21, -17); ctx.moveTo(14, -17); ctx.lineTo(27, -17); ctx.stroke();
    ctx.fillStyle = '#6e4a2a'; rr(-15, -15, 15, 5, 2.5); ctx.fill();
    ctx.fillStyle = '#c99a5e'; rr(24, -12, 15, 13, 2); ctx.fill();
    ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 2; rr(24, -12, 15, 13, 2); ctx.stroke();
  } else { // delivery cart
    ctx.fillStyle = 'rgba(30,60,40,0.30)';
    ctx.beginPath(); ctx.ellipse(5, 22, 52, 14, 0, 0, 7); ctx.fill();
    ctx.rotate(v.angle);
    ctx.fillStyle = '#2c343c';
    for (const [wx, wy] of [[-30, -20], [30, -20], [-30, 20], [30, 20]]) {
      ctx.beginPath(); ctx.arc(wx, wy, 10.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#9db8c4'; ctx.beginPath(); ctx.arc(wx, wy, 4.4, 0, 7); ctx.fill();
      ctx.fillStyle = '#2c343c';
    }
    // cargo bed with parcels
    ctx.fillStyle = '#8a5a34'; rr(-46, -21, 58, 42, 6); ctx.fill();
    ctx.fillStyle = '#a97c50'; rr(-42, -17, 50, 34, 5); ctx.fill();
    const parcels = [[-34, -12, 22, 17], [-12, -14, 19, 15], [-30, 3, 18, 14], [-9, 2, 21, 16]];
    for (const [px, py, pw, ph] of parcels) {
      ctx.fillStyle = '#c99a5e'; rr(px, py, pw, ph, 2); ctx.fill();
      ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 2; rr(px, py, pw, ph, 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px + pw / 2, py); ctx.lineTo(px + pw / 2, py + ph); ctx.stroke();
    }
    // cab
    ctx.fillStyle = '#2e7fa8'; rr(12, -19, 36, 38, 9); ctx.fill();
    ctx.fillStyle = '#bfe6f2'; rr(30, -14, 14, 28, 5); ctx.fill();
    ctx.fillStyle = '#256f96'; rr(12, -19, 12, 38, 6); ctx.fill();
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath(); ctx.arc(48, -13, 4.4, 0, 7); ctx.arc(48, 13, 4.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#fdf6e3'; rr(-44, -26, 54, 7, 3); ctx.fill();
  }
  ctx.restore();
}

// Landmarks that move: lighthouse beam, windmill sails, clock hands.
function drawLandmarks(t) {
  // Gullwing Lighthouse
  const lx = 540, ly = 400;
  ctx.fillStyle = 'rgba(40,70,40,0.28)';
  ctx.beginPath(); ctx.ellipse(lx + 12, ly + 46, 52, 15, 0, 0, 7); ctx.fill();
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#c9403d' : '#fdf6e3';
    const wTop = 26 - i * 1.6, wBot = 30 - i * 1.6, yy = ly + 44 - i * 30;
    ctx.beginPath();
    ctx.moveTo(lx - wBot, yy); ctx.lineTo(lx - wTop, yy - 30);
    ctx.lineTo(lx + wTop, yy - 30); ctx.lineTo(lx + wBot, yy);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#2c343c'; rr(lx - 24, ly - 128, 48, 12, 4); ctx.fill();
  const glow = duskAmount();
  ctx.fillStyle = glow > 0.25 ? '#ffe9a8' : '#bfe6f2';
  rr(lx - 15, ly - 152, 30, 26, 4); ctx.fill();
  ctx.strokeStyle = '#2c343c'; ctx.lineWidth = 3; rr(lx - 15, ly - 152, 30, 26, 4); ctx.stroke();
  ctx.fillStyle = '#c9403d';
  ctx.beginPath(); ctx.moveTo(lx - 20, ly - 152); ctx.lineTo(lx, ly - 176); ctx.lineTo(lx + 20, ly - 152); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6e4a2a'; rr(lx - 9, ly + 16, 18, 28, 7); ctx.fill();
  if (glow > 0.05) {
    const a = t * 0.45;
    const grad = ctx.createRadialGradient(lx, ly - 139, 6, lx, ly - 139, 460);
    grad.addColorStop(0, `rgba(255,233,168,${0.5 * glow})`);
    grad.addColorStop(1, 'rgba(255,233,168,0)');
    ctx.fillStyle = grad;
    for (const da of [0, Math.PI]) {
      ctx.beginPath(); ctx.moveTo(lx, ly - 139);
      ctx.arc(lx, ly - 139, 460, a + da - 0.13, a + da + 0.13);
      ctx.closePath(); ctx.fill();
    }
  }
  // Windmill Hill
  const wx = 760, wy = 1180;
  ctx.fillStyle = 'rgba(40,70,40,0.28)';
  ctx.beginPath(); ctx.ellipse(wx + 10, wy + 52, 46, 14, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#e8dcc0';
  ctx.beginPath(); ctx.moveTo(wx - 34, wy + 52); ctx.lineTo(wx - 19, wy - 62);
  ctx.lineTo(wx + 19, wy - 62); ctx.lineTo(wx + 34, wy + 52); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a6d3b';
  ctx.beginPath(); ctx.moveTo(wx - 25, wy - 62); ctx.lineTo(wx, wy - 94); ctx.lineTo(wx + 25, wy - 62); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6e4a2a'; rr(wx - 10, wy + 20, 20, 32, 8); ctx.fill();
  ctx.fillStyle = '#fff3cf'; rr(wx - 8, wy - 34, 16, 18, 3); ctx.fill();
  ctx.save(); ctx.translate(wx, wy - 66); ctx.rotate(t * 0.55);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -86); ctx.stroke();
    ctx.fillStyle = 'rgba(253,246,227,0.95)';
    ctx.beginPath(); ctx.moveTo(3, -84); ctx.lineTo(30, -70); ctx.lineTo(30, -34); ctx.lineTo(3, -40);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(138,109,59,0.7)'; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.fillStyle = '#c9403d'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, 7); ctx.fill();
  ctx.restore();
  // Clocktower on the green
  const cx = 1640, cy = 1000;
  ctx.fillStyle = 'rgba(40,70,40,0.28)';
  ctx.beginPath(); ctx.ellipse(cx + 9, cy + 48, 44, 13, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#d9c8a4'; rr(cx - 30, cy - 88, 60, 136, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(120,90,55,0.55)'; ctx.lineWidth = 2.5; rr(cx - 30, cy - 88, 60, 136, 6); ctx.stroke();
  ctx.fillStyle = '#3e6e8e';
  ctx.beginPath(); ctx.moveTo(cx - 38, cy - 88); ctx.lineTo(cx, cy - 138); ctx.lineTo(cx + 38, cy - 88); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(cx, cy - 142, 6, 0, 7); ctx.fill();
  ctx.fillStyle = '#fdf6e3'; ctx.beginPath(); ctx.arc(cx, cy - 56, 23, 0, 7); ctx.fill();
  ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = 3.5; ctx.stroke();
  const ha = ((S.time % 12) / 12) * Math.PI * 2 - Math.PI / 2;
  const ma = ((S.time % 1)) * Math.PI * 2 - Math.PI / 2;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, cy - 56); ctx.lineTo(cx + Math.cos(ha) * 12, cy - 56 + Math.sin(ha) * 12); ctx.stroke();
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(cx, cy - 56); ctx.lineTo(cx + Math.cos(ma) * 18, cy - 56 + Math.sin(ma) * 18); ctx.stroke();
  ctx.fillStyle = '#6e4a2a'; rr(cx - 10, cy + 16, 20, 32, 8); ctx.fill();
  ctx.fillStyle = '#fff3cf'; rr(cx - 9, cy - 18, 18, 22, 4); ctx.fill();
}

function duskAmount() {
  const h = S.time;
  if (h < 16.5) return 0;
  if (h < 18.8) return (h - 16.5) / 2.3;
  if (h < 20.4) return 1;
  if (h < 22) return 1 - (h - 20.4) / 1.6 * 0.35;
  return 0.65;
}
function nightTint() {
  const h = S.time;
  if (h >= 7 && h < 16.5) return 'rgba(255,240,200,0)';
  if (h >= 16.5 && h < 18.8) return `rgba(255,140,60,${(h - 16.5) / 2.3 * 0.20})`;
  if (h >= 18.8 && h < 20.4) return 'rgba(40,40,110,0.30)';
  return 'rgba(18,24,70,0.42)';
}

function drawScene(t) {
  ctx.fillStyle = '#256f96'; ctx.fillRect(0, 0, VW, VH);
  ctx.save();
  ctx.translate(VW / 2, VH / 2);
  ctx.scale(S.cam.zoom, S.cam.zoom);
  ctx.translate(-S.cam.x, -S.cam.y);
  ctx.drawImage(worldCanvas, 0, 0);

  // route line to the quest target, dotted gold over the world
  const target = questTarget();
  if (target && S.mode !== 'title') {
    ctx.strokeStyle = 'rgba(242,193,78,0.85)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.setLineDash([4, 17]); ctx.lineDashOffset = -t * 46;
    ctx.beginPath(); ctx.moveTo(player.x, player.y - 10); ctx.lineTo(target.x, target.y - 10); ctx.stroke();
    ctx.setLineDash([]);
    const pulse = 1 + Math.sin(t * 4) * 0.14;
    ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(target.x, target.y - 8, 40 * pulse, 0, 7); ctx.stroke();
    ctx.fillStyle = 'rgba(242,193,78,0.20)';
    ctx.beginPath(); ctx.arc(target.x, target.y - 8, 40 * pulse, 0, 7); ctx.fill();
  }
  if (S.waypoint) {
    ctx.strokeStyle = '#7ad0e8'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(S.waypoint.x, S.waypoint.y, 20 + Math.sin(t * 5) * 4, 0, 7); ctx.stroke();
    ctx.fillStyle = '#7ad0e8';
    ctx.beginPath(); ctx.moveTo(S.waypoint.x, S.waypoint.y - 44);
    ctx.lineTo(S.waypoint.x + 22, S.waypoint.y - 36); ctx.lineTo(S.waypoint.x, S.waypoint.y - 28);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#4a6a78'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(S.waypoint.x, S.waypoint.y - 44); ctx.lineTo(S.waypoint.x, S.waypoint.y); ctx.stroke();
  }

  // golden stamps, spinning and sparkling
  for (const st of STAMPS) {
    if (st.got) continue;
    const bobY = Math.sin(t * 2.4 + st.phase) * 5;
    ctx.save(); ctx.translate(st.x, st.y + bobY);
    ctx.fillStyle = 'rgba(242,193,78,0.30)';
    ctx.beginPath(); ctx.arc(0, 0, 26 + Math.sin(t * 3 + st.phase) * 4, 0, 7); ctx.fill();
    ctx.rotate(Math.sin(t * 1.8 + st.phase) * 0.22);
    ctx.fillStyle = '#f2c14e'; rr(-15, -18, 30, 36, 4); ctx.fill();
    ctx.fillStyle = '#fdf6e3'; rr(-11, -14, 22, 28, 3); ctx.fill();
    ctx.fillStyle = '#c96f2e';
    ctx.beginPath(); ctx.arc(0, -3, 7.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#2e7fa8'; ctx.fillRect(-8, 7, 16, 3.4);
    ctx.restore();
  }

  drawLandmarks(t);

  // quest NPCs stand at their posts with a marker; wanderers stroll
  const drawables = [];
  const q = QUESTS[S.quest];
  const seen = new Set();
  const questPeople = q ? [
    { name: q.from, x: q.fromAt[0], y: q.fromAt[1], marker: S.carrying ? '' : '!' },
    { name: q.to, x: q.toAt[0], y: q.toAt[1], marker: S.carrying ? '?' : '' },
  ] : [{ name: 'Mayor Liss', x: 1700, y: 1180, marker: '★' }];
  for (const p of questPeople) {
    if (seen.has(p.name)) continue; seen.add(p.name);
    drawables.push({ y: p.y, fn: () => {
      const style = NPC_STYLE[p.name] || ['#7a9e43', '#4a6a2a'];
      drawPerson(p.x, p.y, style[0], SKIN[p.name.length % SKIN.length], Math.PI / 2, 0, false, { hat: style[1] });
      // name plate
      ctx.font = 'bold 16px Georgia, serif';
      const tw = ctx.measureText(p.name).width + 18;
      ctx.fillStyle = 'rgba(24,38,48,0.82)'; rr(p.x - tw / 2, p.y - 86, tw, 25, 8); ctx.fill();
      text(p.name, p.x, p.y - 68, 16, '#ffe9bd', 'center');
      if (p.marker) {
        const by = p.y - 108 + Math.sin(t * 3.6) * 5;
        ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(p.x, by, 15, 0, 7); ctx.fill();
        ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 2.5; ctx.stroke();
        text(p.marker, p.x, by + 7, 20, '#5d3f14', 'center');
      }
    }});
  }
  for (const w of wanderers) {
    drawables.push({ y: w.y, fn: () => {
      drawPerson(w.x, w.y, w.coat, w.skin, w.dir > 0 ? 0.4 : Math.PI - 0.4, w.phase, true, { scale: 0.94, hat: '#e8dcc0' });
      if (w.bubble > 0) {
        ctx.font = '15px Georgia, serif';
        const tw = Math.min(260, ctx.measureText(w.line).width + 22);
        ctx.fillStyle = 'rgba(253,246,227,0.96)'; rr(w.x - tw / 2, w.y - 104, tw, 32, 10); ctx.fill();
        text(w.line, w.x, w.y - 83, 15, '#4a3b2c', 'center', 'normal');
      }
    }});
  }
  for (const v of vehicles) {
    if (v === player.vehicle) continue;
    drawables.push({ y: v.y + 6, fn: () => {
      drawVehicle(v, t);
      if (dist(player.x, player.y, v.x, v.y) < 150 && S.mode === 'play') {
        const label = 'E — ride the ' + v.name.toLowerCase();
        ctx.font = 'bold 16px Georgia, serif';
        const tw = ctx.measureText(label).width + 22;
        ctx.fillStyle = 'rgba(24,38,48,0.88)'; rr(v.x - tw / 2, v.y - 84, tw, 28, 9); ctx.fill();
        text(label, v.x, v.y - 64, 16, '#ffe9bd', 'center');
      }
    }});
  }
  // the player (seated on a vehicle, or walking with the parcel)
  drawables.push({ y: player.y + 8, fn: () => {
    if (player.vehicle) {
      drawVehicle(player.vehicle, t);
      const v = player.vehicle;
      const seatY = v.kind === 'boat' ? -16 : v.kind === 'bike' ? -26 : -34;
      drawPerson(v.x, v.y + seatY, player.coat, player.skin, v.angle, 0, false,
        { parcel: S.carrying, hat: '#f2c14e' });
    } else {
      drawPerson(player.x, player.y, player.coat, player.skin, player.angle,
        player.walkPhase, player.moving, { parcel: S.carrying, hat: '#f2c14e' });
    }
    // soft ring so the courier is always findable
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(player.x, player.y + 20, 24, 9, 0, 0, 7); ctx.stroke();
  }});
  drawables.sort((a, b) => a.y - b.y).forEach(d => d.fn());

  // particles
  for (const p of particles) {
    ctx.globalAlpha = clamp(p.life, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // birds
  ctx.strokeStyle = 'rgba(40,60,80,0.75)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  for (const b of birds) {
    const flap = Math.sin(b.phase) * 6;
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a);
    ctx.beginPath();
    ctx.moveTo(-11, flap); ctx.quadraticCurveTo(-4, -3, 0, 0);
    ctx.quadraticCurveTo(4, -3, 11, flap);
    ctx.stroke(); ctx.restore();
  }

  // dusk: lamp glows + fireflies
  const glow = duskAmount();
  if (glow > 0.03) {
    for (const l of lamps) {
      const grad = ctx.createRadialGradient(l.x, l.y - 40, 2, l.x, l.y - 40, 95);
      grad.addColorStop(0, `rgba(255,214,130,${0.55 * glow})`);
      grad.addColorStop(1, 'rgba(255,214,130,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(l.x, l.y - 40, 95, 0, 7); ctx.fill();
    }
    for (let i = 0; i < 46; i++) {
      const fx = 300 + ((i * 613) % 2800) + Math.sin(t * 0.9 + i * 2.1) * 46;
      const fy = 260 + ((i * 389) % 2000) + Math.cos(t * 0.7 + i * 1.7) * 36;
      if (!isLand(fx, fy)) continue;
      ctx.fillStyle = `rgba(255,240,160,${(0.35 + 0.4 * Math.sin(t * 2.6 + i * 3)) * glow})`;
      ctx.beginPath(); ctx.arc(fx, fy, 3.2, 0, 7); ctx.fill();
    }
  }
  ctx.restore();

  // time-of-day wash + rain + vignette
  ctx.fillStyle = nightTint(); ctx.fillRect(0, 0, VW, VH);
  if (S.weather === 'rain' && S.mode !== 'title') {
    ctx.strokeStyle = 'rgba(190,225,245,0.55)'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 150; i++) {
      const x = (i * 173 + t * 260) % (VW + 60) - 30;
      const y = (i * 291 + t * 880) % (VH + 40) - 20;
      ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 17);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(70,100,130,0.16)'; ctx.fillRect(0, 0, VW, VH);
  }
  const vig = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.52, VW / 2, VH / 2, VH * 0.98);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(10,25,35,0.30)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, VW, VH);
}

// --------------------------------------------------------------------- HUD --
function fmtClock() {
  const h = Math.floor(S.time), m = Math.floor((S.time % 1) * 60);
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
}

function drawMinimap() {
  const cx = VW - 118, cy = 118, r = 96;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r + 7, 0, 7);
  ctx.fillStyle = 'rgba(24,38,48,0.88)'; ctx.fill();
  ctx.strokeStyle = 'rgba(242,193,78,0.7)'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  // the whole island, shrunk into the dial
  ctx.drawImage(worldCanvas, cx - r, cy - r * (WORLD_H / WORLD_W), r * 2, r * 2 * (WORLD_H / WORLD_W));
  const px = (x) => cx - r + (x / WORLD_W) * r * 2;
  const py = (y) => cy - r * (WORLD_H / WORLD_W) + (y / WORLD_H) * r * 2 * (WORLD_H / WORLD_W);
  // district dots
  for (const d of DISTRICTS) {
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px(d.x), py(d.y), 3.4, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
  }
  // stamps still out there
  ctx.fillStyle = '#f2c14e';
  for (const st of STAMPS) if (!st.got) { ctx.beginPath(); ctx.arc(px(st.x), py(st.y), 2.6, 0, 7); ctx.fill(); }
  // route to quest target
  const target = questTarget();
  if (target) {
    ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 2.6; ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.moveTo(px(player.x), py(player.y)); ctx.lineTo(px(target.x), py(target.y)); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath(); ctx.arc(px(target.x), py(target.y), 6.5, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 2; ctx.stroke();
    text('!', px(target.x), py(target.y) + 4.5, 11, '#5d3f14', 'center');
  }
  if (S.waypoint) {
    ctx.fillStyle = '#7ad0e8';
    ctx.beginPath(); ctx.arc(px(S.waypoint.x), py(S.waypoint.y), 4.5, 0, 7); ctx.fill();
  }
  // player arrow
  ctx.save(); ctx.translate(px(player.x), py(player.y)); ctx.rotate(player.angle);
  ctx.fillStyle = '#ff5a3c';
  ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-6, -5.5); ctx.lineTo(-3, 0); ctx.lineTo(-6, 5.5);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.restore();
  ctx.restore();
  text('LANTERN ISLE', cx, cy + r + 26, 14, '#ffe9bd', 'center');
  text('M — map', cx, cy + r + 46, 13, 'rgba(255,255,255,0.75)', 'center', 'normal');
}

function drawHUD(t) {
  // quest card, top-left
  const q = QUESTS[S.quest];
  panel(18, 18, 408, q ? 118 : 92);
  text('✉  LANTERN ISLE COURIER', 36, 48, 17, '#f2c14e');
  if (q) {
    const target = questTarget();
    const d = Math.round(dist(player.x, player.y, target.x, target.y) / 9);
    if (!S.carrying) {
      text('Delivery ' + (S.quest + 1) + '/8 — collect ' + q.item, 36, 76, 16.5, '#fff');
      text('from ' + q.from + '  ·  ' + d + ' m', 36, 100, 15, 'rgba(255,255,255,0.8)', 'left', 'normal');
    } else {
      text('Deliver ' + q.item, 36, 76, 16.5, '#fff');
      text('to ' + q.to + '  ·  ' + d + ' m  ·  reward ' + q.coins + ' coins', 36, 100, 15, 'rgba(255,255,255,0.8)', 'left', 'normal');
    }
    // progress pips
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i < S.deliveries ? '#f2c14e' : 'rgba(255,255,255,0.28)';
      ctx.beginPath(); ctx.arc(42 + i * 24, 122, 6.5, 0, 7); ctx.fill();
      if (i < S.deliveries) text('✓', 42 + i * 24, 126.5, 10, '#5d3f14', 'center');
    }
  } else {
    text('All 8 deliveries complete — free roam!', 36, 78, 16.5, '#fff');
    text('Find the last golden stamps, or sail at dusk.', 36, 102, 15, 'rgba(255,255,255,0.8)', 'left', 'normal');
  }

  drawMinimap();

  // route arrow above the courier, pointing at the target
  const target = questTarget();
  if (target) {
    const sx = VW / 2 + (player.x - S.cam.x) * S.cam.zoom;
    const sy = VH / 2 + (player.y - S.cam.y) * S.cam.zoom;
    const a = Math.atan2(target.y - player.y, target.x - player.x);
    const ax = sx + Math.cos(a) * 74, ay = sy - 66 + Math.sin(a) * 30;
    ctx.save(); ctx.translate(ax, ay); ctx.rotate(a);
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath(); ctx.moveTo(17, 0); ctx.lineTo(-9, -10); ctx.lineTo(-4, 0); ctx.lineTo(-9, 10);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    const d = Math.round(dist(player.x, player.y, target.x, target.y) / 9);
    text(d + ' m', ax, ay - 20, 14.5, '#ffe9bd', 'center');
  }

  // bottom-left: coins, stamps, stamina, clock, district
  panel(18, VH - 104, 330, 86);
  text('🪙 ' + S.coins + ' coins', 36, VH - 70, 17, '#ffe9bd');
  text('✦ ' + S.stamps + '/12 stamps', 186, VH - 70, 17, '#ffe9bd');
  text('Stamina', 36, VH - 40, 13.5, 'rgba(255,255,255,0.75)', 'left', 'normal');
  ctx.fillStyle = 'rgba(255,255,255,0.22)'; rr(104, VH - 52, 150, 11, 5.5); ctx.fill();
  ctx.fillStyle = S.stamina > 0.25 ? '#7fbf5e' : '#e0574a';
  if (S.stamina > 0.01) { rr(104, VH - 52, 150 * S.stamina, 11, 5.5); ctx.fill(); }
  const here = districtAt(player.x, player.y);
  panel(18, VH - 148, 330, 36, 0.72);
  text((S.time > 17.6 || S.time < 6 ? '🌙 ' : '☀ ') + fmtClock() + '   ' +
    (here ? here.icon + ' ' + here.name : '🌿 the open island') +
    (player.vehicle ? '   ·   ' + player.vehicle.name : ''),
    36, VH - 124, 15.5, '#fff');

  // controls hint, bottom-right
  panel(VW - 408, VH - 66, 390, 48, 0.72);
  text('WASD move · Shift sprint · E talk / ride · click waypoint', VW - 390, VH - 38, 14.5, 'rgba(255,255,255,0.92)', 'left', 'normal');
  text('M map · J journal · N dusk · wheel zoom · 0 sound ' + (audioMuted() ? '(off)' : ''), VW - 390, VH - 20 + 0, 13, 'rgba(255,255,255,0.65)', 'left', 'normal');

  // interact prompt
  const prompt = interactPrompt();
  if (prompt) {
    ctx.font = 'bold 17px Georgia, serif';
    const tw = ctx.measureText(prompt).width + 36;
    panel(VW / 2 - tw / 2, VH - 150, tw, 42, 0.92);
    text(prompt, VW / 2, VH - 122, 17, '#ffe9bd', 'center');
  }
  // dialog card
  if (S.dialog) {
    panel(VW / 2 - 330, VH - 248, 660, 84, 0.94);
    text(S.dialog.who, VW / 2 - 306, VH - 218, 17, '#f2c14e');
    wrap('“' + S.dialog.text + '”', VW / 2 - 306, VH - 192, 612, 23, 16.5, '#fff');
  }
  // toast
  if (S.toastT > 0 && S.toast) {
    ctx.globalAlpha = clamp(S.toastT, 0, 1);
    ctx.font = 'bold 18px Georgia, serif';
    const tw = ctx.measureText(S.toast).width + 44;
    panel(VW / 2 - tw / 2, 26, tw, 46, 0.92);
    text(S.toast, VW / 2, 56, 18, '#ffe9bd', 'center');
    ctx.globalAlpha = 1;
  }
}

function interactPrompt() {
  const q = QUESTS[S.quest];
  if (q && !player.vehicle) {
    const spot = S.carrying ? q.toAt : q.fromAt;
    if (dist(player.x, player.y, spot[0], spot[1]) < 95) {
      return S.carrying ? 'E — deliver to ' + q.to : 'E — talk to ' + q.from;
    }
  }
  if (player.vehicle) return 'E — get off the ' + player.vehicle.name.toLowerCase();
  for (const v of vehicles) {
    if (dist(player.x, player.y, v.x, v.y) < 85) return 'E — ride the ' + v.name.toLowerCase();
  }
  return null;
}

// ------------------------------------------------------------ full screens --
function drawBigMap() {
  ctx.fillStyle = 'rgba(14,30,42,0.88)'; ctx.fillRect(0, 0, VW, VH);
  const mw = 800, mh = mw * WORLD_H / WORLD_W;
  const mx = (VW - mw) / 2, my = 40;
  panel(mx - 16, my - 16, mw + 32, mh + 92, 0.96);
  text('🗺  LANTERN ISLE — island map', VW / 2, my - 26 + 16, 24, '#f2c14e', 'center');
  ctx.save();
  rr(mx, my + 18, mw, mh, 12); ctx.clip();
  ctx.drawImage(worldCanvas, mx, my + 18, mw, mh);
  const px = (x) => mx + (x / WORLD_W) * mw;
  const py = (y) => my + 18 + (y / WORLD_H) * mh;
  // route
  const target = questTarget();
  if (target) {
    ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 4; ctx.setLineDash([9, 8]);
    ctx.beginPath(); ctx.moveTo(px(player.x), py(player.y)); ctx.lineTo(px(target.x), py(target.y)); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(px(target.x), py(target.y), 13, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 2.5; ctx.stroke();
    text('!', px(target.x), py(target.y) + 6, 17, '#5d3f14', 'center');
  }
  for (const st of STAMPS) {
    if (st.got) continue;
    ctx.fillStyle = '#f2c14e';
    ctx.save(); ctx.translate(px(st.x), py(st.y)); ctx.rotate(Math.PI / 4);
    ctx.fillRect(-5, -5, 10, 10); ctx.restore();
  }
  for (const v of vehicles) {
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px(v.x), py(v.y), 7, 0, 7); ctx.fill();
    ctx.strokeStyle = '#2c4f66'; ctx.lineWidth = 2; ctx.stroke();
    text(v.kind === 'boat' ? '⛵' : v.kind === 'cart' ? '🛒' : '🚲', px(v.x), py(v.y) + 5, 13, '#2c4f66', 'center');
  }
  ctx.restore();
  // labels (outside clip so they never crop)
  const px2 = (x) => mx + (x / WORLD_W) * mw;
  const py2 = (y) => my + 18 + (y / WORLD_H) * mh;
  for (const d of DISTRICTS) {
    const label = d.icon + ' ' + d.name;
    ctx.font = 'bold 16px Georgia, serif';
    const tw = ctx.measureText(label).width + 20;
    ctx.fillStyle = 'rgba(24,38,48,0.85)';
    rr(px2(d.x) - tw / 2, py2(d.y) - 34, tw, 27, 8); ctx.fill();
    text(label, px2(d.x), py2(d.y) - 15, 16, '#ffe9bd', 'center');
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px2(d.x), py2(d.y), 4.5, 0, 7); ctx.fill();
  }
  // you are here
  ctx.save(); ctx.translate(px2(player.x), py2(player.y)); ctx.rotate(player.angle);
  ctx.fillStyle = '#ff5a3c';
  ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(-10, -9); ctx.lineTo(-5, 0); ctx.lineTo(-10, 9);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.restore();
  text('You are here', px2(player.x), py2(player.y) + 34, 15, '#fff', 'center');
  const q = QUESTS[S.quest];
  text(q
    ? 'Route: ' + (S.carrying ? 'deliver ' + q.item + ' to ' + q.to : 'collect ' + q.item + ' from ' + q.from) +
      '   ·   ◆ golden stamps   ·   M / Esc to close'
    : 'All deliveries complete — the island is yours.   ·   M / Esc to close',
    VW / 2, my + mh + 52, 16.5, 'rgba(255,255,255,0.92)', 'center', 'normal');
}

function drawJournal() {
  ctx.fillStyle = 'rgba(14,30,42,0.82)'; ctx.fillRect(0, 0, VW, VH);
  panel(VW / 2 - 430, 70, 860, 580, 0.97);
  text('📓  Courier\'s Journal', VW / 2, 122, 28, '#f2c14e', 'center');
  text('Day ' + S.day + '  ·  ' + S.deliveries + '/8 deliveries  ·  ' + S.coins + ' coins  ·  ' +
    S.stamps + '/12 golden stamps  ·  ' + S.visited.size + '/8 districts visited',
    VW / 2, 154, 16.5, 'rgba(255,255,255,0.9)', 'center', 'normal');
  text('DELIVERIES', VW / 2 - 380, 196, 16, '#f2c14e');
  QUESTS.forEach((q, i) => {
    const y = 224 + i * 27;
    const done = i < S.deliveries, now = i === S.quest;
    text(done ? '✓' : now ? '➤' : '·', VW / 2 - 380, y, 16, done ? '#7fbf5e' : now ? '#f2c14e' : 'rgba(255,255,255,0.5)');
    text(q.from + ' → ' + q.to + '   (' + q.item + ')', VW / 2 - 352, y, 15.5,
      done ? 'rgba(255,255,255,0.55)' : '#fff', 'left', now ? 'bold' : 'normal');
    text(q.coins + ' 🪙', VW / 2 + 380, y, 15, 'rgba(255,233,189,0.85)', 'right', 'normal');
  });
  text('ACHIEVEMENTS', VW / 2 - 380, 224 + 8 * 27 + 22, 16, '#f2c14e');
  ACHIEVEMENTS.forEach((a, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = VW / 2 - 380 + col * 400, y = 224 + 8 * 27 + 52 + row * 30;
    const got = S.achievements.includes(a[0]);
    text(got ? '★' : '☆', x, y, 17, got ? '#f2c14e' : 'rgba(255,255,255,0.4)');
    text(a[1], x + 28, y, 15.5, got ? '#fff' : 'rgba(255,255,255,0.55)', 'left', got ? 'bold' : 'normal');
  });
  text('J / Esc to close', VW / 2, 622, 15, 'rgba(255,255,255,0.7)', 'center', 'normal');
}

function drawTitle(t) {
  // slow pan over the living island behind the title
  S.cam.x = 1620 + Math.sin(t * 0.05) * 520;
  S.cam.y = 1300 + Math.cos(t * 0.04) * 300;
  S.cam.zoom = 0.72;
  drawScene(t);
  const grad = ctx.createLinearGradient(0, 0, 0, VH);
  grad.addColorStop(0, 'rgba(10,28,40,0.55)');
  grad.addColorStop(0.5, 'rgba(10,28,40,0.18)');
  grad.addColorStop(1, 'rgba(10,28,40,0.66)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VW, VH);

  text('🏮', VW / 2, 128, 54, '#fff', 'center');
  text('LANTERN ISLE', VW / 2, 196, 76, '#fdf6e3', 'center');
  text('C O U R I E R', VW / 2, 248, 40, '#f2c14e', 'center');
  text('An open-world delivery adventure — one island, eight parcels, three ways to travel.',
    VW / 2, 292, 19, 'rgba(255,255,255,0.95)', 'center', 'normal');
  panel(VW / 2 - 470, 322, 940, 168, 0.82);
  const feats = [
    ['🗺  A whole island', 'Harbour, market, lighthouse, pinewood, farm & station — roads, a river, two bridges.'],
    ['✉  Parcel quests', 'Take deliveries between islanders; follow the gold route arrow and the island map.'],
    ['🚲  Foot, bike, cart & boat', 'Sprint the lanes, race the cart on roads, sail the sea and the River Liss.'],
    ['✦  Golden stamps', 'Twelve hidden stamps, dusk lamps, rain, and a journal of achievements.'],
  ];
  feats.forEach(([h, b], i) => {
    const x = VW / 2 - 440 + (i % 2) * 470, y = 360 + Math.floor(i / 2) * 72;
    text(h, x, y, 18, '#ffe9bd');
    wrap(b, x, y + 25, 430, 21, 14.5, 'rgba(255,255,255,0.88)');
  });
  const pulse = 1 + Math.sin(t * 3.2) * 0.03;
  ctx.save(); ctx.translate(VW / 2, 566); ctx.scale(pulse, pulse);
  ctx.fillStyle = '#c9403d'; rr(-190, -32, 380, 64, 32); ctx.fill();
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3; rr(-190, -32, 380, 64, 32); ctx.stroke();
  text('▶  Start delivering', 0, 9, 26, '#fff', 'center');
  ctx.restore();
  text('Enter or click to start  ·  WASD move  ·  E talk / ride  ·  M map  ·  J journal',
    VW / 2, 648, 16, 'rgba(255,255,255,0.9)', 'center', 'normal');
}

function drawPause() {
  ctx.fillStyle = 'rgba(14,30,42,0.72)'; ctx.fillRect(0, 0, VW, VH);
  panel(VW / 2 - 300, 150, 600, 420, 0.97);
  text('⏸  Paused', VW / 2, 216, 36, '#f2c14e', 'center');
  const lines = [
    ['WASD / arrows', 'Move & steer'], ['Shift', 'Sprint (stamina)'],
    ['E / Space', 'Talk, collect, deliver, ride'],
    ['Click', 'Set a waypoint'], ['Wheel', 'Zoom camera'],
    ['M', 'Island map & route'], ['J', 'Journal & achievements'],
    ['N', 'Skip to dusk / morning'], ['0', 'Sound on / off'],
  ];
  lines.forEach(([k, v], i) => {
    const y = 262 + i * 32;
    text(k, VW / 2 - 240, y, 16.5, '#ffe9bd');
    text(v, VW / 2 - 20, y, 16.5, '#fff', 'left', 'normal');
  });
  text('P / Esc / Enter to keep delivering', VW / 2, 540, 16, 'rgba(255,255,255,0.8)', 'center', 'normal');
}

function drawDone(t) {
  ctx.fillStyle = 'rgba(14,30,42,0.78)'; ctx.fillRect(0, 0, VW, VH);
  panel(VW / 2 - 420, 96, 840, 528, 0.97);
  text('🏮', VW / 2, 176, 52, '#fff', 'center');
  text('THE LANTERN FESTIVAL STAR IS LIT!', VW / 2, 232, 34, '#f2c14e', 'center');
  text('All 8 deliveries complete — Lantern Isle glows because of you, courier.',
    VW / 2, 268, 17.5, '#fff', 'center', 'normal');
  const mins = Math.floor(S.playT / 60), secs = Math.floor(S.playT % 60);
  const stats = [
    ['Deliveries', S.deliveries + ' / 8'], ['Coins earned & held', S.coins + ' 🪙'],
    ['Golden stamps', S.stamps + ' / 12'], ['Districts visited', S.visited.size + ' / 8'],
    ['Achievements', S.achievements.length + ' / ' + ACHIEVEMENTS.length],
    ['Time on the island', mins + 'm ' + String(secs).padStart(2, '0') + 's'],
  ];
  stats.forEach(([k, v], i) => {
    const x = VW / 2 - 360 + (i % 2) * 400, y = 330 + Math.floor(i / 2) * 74;
    text(k.toUpperCase(), x, y, 14, 'rgba(255,233,189,0.8)');
    text(v, x, y + 34, 28, '#fff');
  });
  if (S.stamps < 12) {
    text('Still out there: ' + (12 - S.stamps) + ' golden stamps. The map (M) marks them ◆.',
      VW / 2, 540, 16, 'rgba(255,255,255,0.9)', 'center', 'normal');
  }
  const pulse = 1 + Math.sin(t * 3.2) * 0.03;
  ctx.save(); ctx.translate(VW / 2, 580); ctx.scale(pulse, pulse);
  ctx.fillStyle = '#2f7a4d'; rr(-210, -28, 420, 56, 28); ctx.fill();
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3; rr(-210, -28, 420, 56, 28); ctx.stroke();
  text('Keep exploring the island', 0, 8, 22, '#fff', 'center');
  ctx.restore();
}

// ------------------------------------------------------------- shot states --
// ?shot=cover|map|cart|harbor stages a real, reachable moment of play so the
// entry screenshots show the game itself: character, landmarks, route, HUD.
function applyShot(name) {
  S.mode = 'play';
  if (name === 'cover') {
    S.quest = 1; S.deliveries = 1; S.carrying = true; S.coins = 30; S.stamps = 2;
    STAMPS[0].got = STAMPS[10].got = true;
    player.x = 1420; player.y = 1420; player.angle = -2.2;
    S.cam.x = 1500; S.cam.y = 1300; S.cam.zoom = 1.0; S.time = 10.2;
    S.visited = new Set(['market', 'harbor']);
    toast('Parcel collected: a box of lamp oil → Keeper Wren', 99);
  } else if (name === 'map') {
    S.quest = 3; S.deliveries = 3; S.carrying = true; S.coins = 96; S.stamps = 5;
    STAMPS.slice(0, 5).forEach(s => s.got = true);
    player.x = 2300; player.y = 1250; player.angle = 0;
    S.cam.x = 2300; S.cam.y = 1250; S.time = 11.4;
    S.mode = 'map';
  } else if (name === 'cart') {
    S.quest = 5; S.deliveries = 5; S.carrying = true; S.coins = 142; S.stamps = 7;
    STAMPS.slice(0, 7).forEach(s => s.got = true);
    const cart = vehicles[1];
    cart.x = riverCenterXSafe(1250) - 30; cart.y = 1250; cart.angle = 0; cart.speed = 420;
    player.vehicle = cart; player.x = cart.x; player.y = cart.y; player.angle = 0;
    S.cam.x = cart.x + 60; S.cam.y = 1250; S.cam.zoom = 1.0; S.time = 15.8;
    S.visited = new Set(['market', 'harbor', 'lighthouse', 'pinewood', 'farm', 'station']);
    toast('Riding: Delivery cart — carts fly on roads!', 99);
  } else if (name === 'harbor') {
    S.quest = 7; S.deliveries = 7; S.carrying = true; S.coins = 196; S.stamps = 10;
    STAMPS.slice(0, 10).forEach(s => s.got = true);
    const boat = vehicles[2];
    boat.x = 295; boat.y = 2025; boat.angle = -0.5; boat.speed = 180;
    player.vehicle = boat; player.x = boat.x; player.y = boat.y; player.angle = -0.5;
    S.cam.x = 540; S.cam.y = 1950; S.cam.zoom = 1.0; S.time = 18.85;
    S.achievements = ['first', 'crosser', 'stamps6', 'sailor', 'dusk'];
    S.visited = new Set(['market', 'harbor', 'lighthouse', 'pinewood', 'farm', 'station', 'windmill']);
    S.dialog = { who: 'Captain Rook', text: 'The festival star, courier. Mayor Liss waits in Market Square.', t: 99 };
  }
}
function riverCenterXSafe(y) { return 2180 + 130 * Math.sin(y / 520) + 60 * Math.sin(y / 210 + 2); }

// -------------------------------------------------------------------- loop --
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) applyShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  if (S.mode === 'play') { update(dt); drawScene(t); drawHUD(t); }
  else if (S.mode === 'title') drawTitle(t);
  else if (S.mode === 'map') { drawScene(t); drawBigMap(); }
  else if (S.mode === 'journal') { drawScene(t); drawJournal(); }
  else if (S.mode === 'pause') { drawScene(t); drawHUD(t); drawPause(); }
  else if (S.mode === 'done') { drawScene(t); drawDone(t); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for automated play-testing (state inspection only).
window.__game = { S, player, vehicles, QUESTS, interact, startGame, applyShot };
