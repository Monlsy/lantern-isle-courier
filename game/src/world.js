// Lantern Isle — the island itself: geography, districts, roads, landmarks,
// and the hand-painted static layer the whole game is drawn on top of.
// Everything here is original: one island, six districts, a river, two bridges.

const WORLD_W = 3400;
const WORLD_H = 2500;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(20261224);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
const lerp = (a, b, t) => a + (b - a) * t;

// ---- geography -------------------------------------------------------------
// The island is a superellipse with a wobbled rim; the sea is everything else.
const CX = 1700, CY = 1250, RX = 1560, RY = 1090;
function landValue(x, y) {
  const dx = (x - CX) / RX, dy = (y - CY) / RY;
  const ang = Math.atan2(dy, dx);
  const wobble = 1 + 0.035 * Math.sin(ang * 5 + 1.3) + 0.025 * Math.sin(ang * 9);
  return Math.pow(Math.abs(dx), 3.4) + Math.pow(Math.abs(dy), 3.4) - Math.pow(wobble, 3.4);
}
const isLand = (x, y) => landValue(x, y) < 0;
const isBeach = (x, y) => { const v = landValue(x, y); return v < 0 && v > -0.16; };

// The River Liss runs north to south, east of the market town.
function riverCenterX(y) {
  return 2180 + 130 * Math.sin(y / 520) + 60 * Math.sin(y / 210 + 2);
}
const RIVER_HALF = 52;
const inRiver = (x, y) => Math.abs(x - riverCenterX(y)) < RIVER_HALF && isLand(x, y);

// Two bridges carry the roads over the river.
const BRIDGES = [
  { x: riverCenterX(1250), y: 1250, w: 210, h: 76, name: 'Market Bridge' },
  { x: riverCenterX(1960), y: 1960, w: 210, h: 72, name: 'Mill Bridge' },
];
const onBridge = (x, y) => BRIDGES.some(b => Math.abs(x - b.x) < b.w / 2 && Math.abs(y - b.y) < b.h / 2);
const isWater = (x, y) => (!isLand(x, y) || inRiver(x, y)) && !onBridge(x, y);

// ---- districts & landmarks --------------------------------------------------
const DISTRICTS = [
  { id: 'harbor',   name: 'Harborlight Port', x: 470,  y: 1980, icon: '⚓', color: '#2e7fa8' },
  { id: 'market',   name: 'Market Square',    x: 1620, y: 1320, icon: '🧺', color: '#c96f2e' },
  { id: 'lighthouse', name: 'Gullwing Lighthouse', x: 540, y: 430, icon: '🗼', color: '#c9403d' },
  { id: 'pinewood', name: 'Pinewood Hollow',  x: 2760, y: 500,  icon: '🌲', color: '#2f7a4d' },
  { id: 'farm',     name: 'Sunrow Farm',      x: 2720, y: 1960, icon: '🌾', color: '#b98a1e' },
  { id: 'station',  name: 'Eastmere Station', x: 3030, y: 1240, icon: '🚂', color: '#5b5ea6' },
  { id: 'windmill', name: 'Windmill Hill',    x: 760,  y: 1180, icon: '🌻', color: '#8a6d3b' },
  { id: 'beach',    name: 'Shellstrand Beach', x: 1450, y: 2220, icon: '🐚', color: '#d9a441' },
];
const districtAt = (x, y) => {
  let best = null, bd = 1e9;
  for (const d of DISTRICTS) { const dd = dist(x, y, d.x, d.y); if (dd < bd) { bd = dd; best = d; } }
  return bd < 560 ? best : null;
};

// ---- road network ------------------------------------------------------------
const ROADS = [
  // harbor -> market -> bridge -> station (the island's spine)
  [[470, 1980], [820, 1780], [1180, 1560], [1620, 1320], [1900, 1280], [riverCenterX(1250), 1250], [2520, 1240], [3030, 1240]],
  // market -> lighthouse (coastal climb)
  [[1620, 1320], [1250, 1080], [900, 820], [650, 600], [540, 470]],
  // market -> windmill -> harbor (west loop)
  [[1620, 1320], [1180, 1240], [760, 1180], [600, 1500], [470, 1980]],
  // bridge east -> pinewood
  [[2520, 1240], [2620, 920], [2760, 560]],
  // station -> farm -> mill bridge -> beach -> market (south loop)
  [[3030, 1240], [2980, 1640], [2720, 1960], [riverCenterX(1960), 1960], [1850, 2050], [1450, 2180], [1500, 1760], [1620, 1320]],
  // market -> clocktower green -> north meadow lookout
  [[1620, 1320], [1640, 1020], [1900, 760], [2050, 560]],
];
function distToRoads(x, y) {
  let best = 1e9;
  for (const road of ROADS) {
    for (let i = 0; i < road.length - 1; i++) {
      const [ax, ay] = road[i], [bx, by] = road[i + 1];
      const dx = bx - ax, dy = by - ay;
      const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1);
      best = Math.min(best, dist(x, y, ax + dx * t, ay + dy * t));
    }
  }
  return best;
}
const onRoad = (x, y) => distToRoads(x, y) < 40;

// ---- buildings, trees, solids ------------------------------------------------
const solids = [];   // {x,y,w,h} rects and {x,y,r} circles, centre-based
const buildings = [];
const trees = [];
const lamps = [];
const stalls = [];

const ROOFS = ['#b5523c', '#c96f2e', '#8a4b6e', '#3e6e8e', '#a03d3d', '#5d7a3a', '#7a4a2b', '#44648c'];
const WALLS = ['#f3e3c2', '#eed9b8', '#f6ecd8', '#e8d3ae', '#f0dfc8', '#e5cfa8'];

function house(x, y, w, h, roof, wall, label) {
  buildings.push({ x, y, w, h, roof, wall, label: label || '' });
  solids.push({ x, y: y + 6, w: w - 8, h: h - 4 });
}
function tree(x, y, kind, s) {
  trees.push({ x, y, kind, s: s || 1, phase: rng() * 6.28 });
  solids.push({ x, y: y + 8, r: 11 * (s || 1) });
}

// Market town: a ring of shops around the square plus side streets.
(function buildTown() {
  const cx = 1620, cy = 1320;
  const shops = [
    ['Bakery', -300, -210], ['Post Office', -90, -250], ['Tea House', 150, -240], ['Bookbindery', 330, -180],
    ['Grocer', -340, 60], ['Clock Shop', 350, 40], ['Inn', -260, 250], ['Smithy', 40, 280], ['Florist', 290, 240],
  ];
  for (const [label, dx, dy] of shops) {
    house(cx + dx, cy + dy, 118 + rng() * 30, 92 + rng() * 22,
      ROOFS[Math.floor(rng() * ROOFS.length)], WALLS[Math.floor(rng() * WALLS.length)], label);
  }
  for (let i = 0; i < 14; i++) {
    const a = rng() * Math.PI * 2, r = 430 + rng() * 260;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.8;
    if (distToRoads(x, y) < 95 || inRiver(x, y)) continue;
    house(x, y, 86 + rng() * 44, 70 + rng() * 30,
      ROOFS[Math.floor(rng() * ROOFS.length)], WALLS[Math.floor(rng() * WALLS.length)]);
  }
  // market stalls around the fountain
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.4;
    const x = cx + Math.cos(a) * 165, y = cy + Math.sin(a) * 130;
    stalls.push({ x, y, hue: ['#c9403d', '#2e7fa8', '#e0a32e', '#2f7a4d'][i % 4] });
    solids.push({ x, y: y + 8, w: 64, h: 34 });
  }
  solids.push({ x: cx, y: cy, r: 44 }); // fountain
})();

// Harbor cottages + warehouse.
(function buildHarbor() {
  const spots = [[560, 1830], [700, 1900], [620, 2070], [800, 2050], [430, 1760]];
  for (const [x, y] of spots) house(x, y, 96 + rng() * 26, 76 + rng() * 18, '#3e6e8e', '#f0e6d2');
  house(880, 1860, 150, 100, '#7a4a2b', '#e8d3ae', 'Fish Market');
})();

// Pinewood cabins, farm buildings, station house, beach huts.
house(2660, 620, 100, 80, '#5d4630', '#d9c39a', 'Ranger Cabin');
house(2880, 420, 88, 72, '#5d4630', '#e2cfae');
house(2620, 1860, 150, 104, '#a03d3d', '#f3e3c2', 'Barn');
house(2860, 2060, 104, 82, '#8a4b2b', '#eed9b8', 'Farmhouse');
house(2960, 1120, 170, 92, '#5b5ea6', '#f0dfc8', 'Station');
house(760, 1060, 92, 76, '#8a6d3b', '#f6ecd8', "Miller's Cottage");
for (let i = 0; i < 5; i++) {
  house(1180 + i * 130, 2140 + (i % 2) * 26, 62, 52, ROOFS[i % ROOFS.length], '#f6ecd8');
}
// Lighthouse + windmill + clocktower are landmarks with their own drawing.
solids.push({ x: 540, y: 400, r: 40 });
solids.push({ x: 760, y: 1180, r: 34 });
solids.push({ x: 1640, y: 1000, w: 66, h: 66 });

// Forests, orchards, scattered trees — kept off roads, water and buildings.
(function plantTrees() {
  let planted = 0, guard = 0;
  while (planted < 330 && guard++ < 6000) {
    const x = 160 + rng() * (WORLD_W - 320), y = 140 + rng() * (WORLD_H - 280);
    if (!isLand(x, y) || isBeach(x, y) || inRiver(x, y)) continue;
    if (distToRoads(x, y) < 62) continue;
    if (buildings.some(b => Math.abs(b.x - x) < b.w / 2 + 46 && Math.abs(b.y - y) < b.h / 2 + 46)) continue;
    const pineBias = dist(x, y, 2760, 500) < 620 || dist(x, y, 540, 430) < 420;
    const farmBias = dist(x, y, 2720, 1960) < 520;
    if (farmBias && rng() < 0.72) continue;             // fields stay open
    if (dist(x, y, 1620, 1320) < 330 && rng() < 0.8) continue; // town stays open
    const kind = pineBias ? 'pine' : (rng() < 0.16 ? 'apple' : rng() < 0.1 ? 'blossom' : 'round');
    tree(x, y, kind, 0.8 + rng() * 0.55);
    planted++;
  }
  // orchard rows by the farm
  for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) tree(2480 + c * 62, 1760 + r * 64, 'apple', 0.9);
})();

// Lamps along the spine road and in the square — they glow at dusk.
for (const road of [ROADS[0], ROADS[2]]) {
  for (let i = 0; i < road.length - 1; i++) {
    const [ax, ay] = road[i], [bx, by] = road[i + 1];
    const len = dist(ax, ay, bx, by), steps = Math.floor(len / 300);
    for (let s = 1; s <= steps; s++) {
      const t = s / (steps + 1);
      lamps.push({ x: lerp(ax, bx, t) + 46, y: lerp(ay, by, t) - 30 });
    }
  }
}
for (let i = 0; i < 6; i++) {
  const a = (i / 6) * Math.PI * 2;
  lamps.push({ x: 1620 + Math.cos(a) * 230, y: 1320 + Math.sin(a) * 185 });
}

function collide(x, y, r) {
  // returns true if a circle of radius r at (x,y) hits a solid
  for (const s of solids) {
    if (s.r !== undefined) {
      if (dist(x, y, s.x, s.y) < s.r + r) return true;
    } else {
      const nx = clamp(x, s.x - s.w / 2, s.x + s.w / 2);
      const ny = clamp(y, s.y - s.h / 2, s.y + s.h / 2);
      if (dist(x, y, nx, ny) < r) return true;
    }
  }
  return false;
}

// ---- the painted island -------------------------------------------------------
// One offscreen canvas, painted once: sea, sand, grass, fields, forest floor,
// river, roads, bridges, plaza, docks, tracks, houses, stalls, trees, signs.
function rrPath(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function paintWorld() {
  const c = document.createElement('canvas');
  c.width = WORLD_W; c.height = WORLD_H;
  const g = c.getContext('2d');
  const R = mulberry32(777);

  // sea
  const sea = g.createLinearGradient(0, 0, 0, WORLD_H);
  sea.addColorStop(0, '#2b7ea6'); sea.addColorStop(0.55, '#2f8fb4'); sea.addColorStop(1, '#256f96');
  g.fillStyle = sea; g.fillRect(0, 0, WORLD_W, WORLD_H);
  g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 2.5; g.lineCap = 'round';
  for (let i = 0; i < 420; i++) {
    const x = R() * WORLD_W, y = R() * WORLD_H;
    if (landValue(x, y) > -0.25) continue;
    const w = 16 + R() * 30;
    g.beginPath(); g.moveTo(x - w / 2, y); g.quadraticCurveTo(x, y - 4, x + w / 2, y); g.stroke();
  }
  // shallow rim + sand + grass, traced from the land function
  const trace = (level, fill) => {
    g.fillStyle = fill; g.beginPath();
    for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.02) {
      // march outward from centre to find this level crossing
      let lo = 0, hi = 1.6;
      for (let i = 0; i < 22; i++) {
        const mid = (lo + hi) / 2;
        const x = CX + Math.cos(a) * RX * mid, y = CY + Math.sin(a) * RY * mid;
        if (landValue(x, y) < level) lo = mid; else hi = mid;
      }
      const x = CX + Math.cos(a) * RX * lo, y = CY + Math.sin(a) * RY * lo;
      if (a === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath(); g.fill();
  };
  trace(0.10, 'rgba(140,220,225,0.45)');
  trace(0.015, '#e8d29a');
  trace(-0.055, '#f0dda6');
  const grass = g.createRadialGradient(1700, 1200, 300, 1700, 1250, 1900);
  grass.addColorStop(0, '#7fbf5e'); grass.addColorStop(0.6, '#6fb354'); grass.addColorStop(1, '#5da34b');
  trace(-0.13, grass);

  // meadow patches, flower drifts, forest floor
  for (let i = 0; i < 260; i++) {
    const x = R() * WORLD_W, y = R() * WORLD_H;
    if (!isLand(x, y) || isBeach(x, y)) continue;
    g.fillStyle = R() < 0.5 ? 'rgba(255,255,190,0.10)' : 'rgba(40,110,50,0.12)';
    g.beginPath(); g.ellipse(x, y, 40 + R() * 110, 26 + R() * 60, R() * 3, 0, 7); g.fill();
  }
  const forestFloor = (x, y, r) => {
    const gr = g.createRadialGradient(x, y, 40, x, y, r);
    gr.addColorStop(0, 'rgba(38,92,52,0.55)'); gr.addColorStop(1, 'rgba(38,92,52,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  };
  forestFloor(2760, 500, 640); forestFloor(620, 560, 480); forestFloor(1050, 620, 380);

  // farm fields: striped crop rows in four colours
  const fields = [
    [2520, 1980, 330, 210, '#d9b84a', '#c4a33a'], [2900, 1820, 300, 190, '#8fbf5e', '#7cab4e'],
    [2560, 2200, 360, 170, '#c98d4b', '#b57c3e'], [2950, 2160, 280, 180, '#a8c95e', '#96b54e'],
  ];
  for (const [x, y, w, h, c1, c2] of fields) {
    g.save(); rrPath(g, x - w / 2, y - h / 2, w, h, 18); g.clip();
    g.fillStyle = c1; g.fillRect(x - w / 2, y - h / 2, w, h);
    g.fillStyle = c2;
    for (let sx = x - w / 2; sx < x + w / 2; sx += 26) g.fillRect(sx, y - h / 2, 12, h);
    g.restore();
    g.strokeStyle = 'rgba(110,80,40,0.5)'; g.lineWidth = 3; rrPath(g, x - w / 2, y - h / 2, w, h, 18); g.stroke();
  }
  // hay bales
  for (let i = 0; i < 9; i++) {
    const x = 2400 + R() * 700, y = 1860 + R() * 420;
    if (!isLand(x, y) || distToRoads(x, y) < 60) continue;
    g.fillStyle = '#e3c566'; g.beginPath(); g.arc(x, y, 17, 0, 7); g.fill();
    g.strokeStyle = '#bfa04a'; g.lineWidth = 2.5;
    g.beginPath(); g.arc(x, y, 11, 0, 7); g.stroke();
    g.beginPath(); g.arc(x, y, 5, 0, 7); g.stroke();
  }

  // river with sandy banks
  const riverPath = (width, style) => {
    g.strokeStyle = style; g.lineWidth = width; g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath();
    for (let y = 60; y <= WORLD_H - 40; y += 40) {
      const x = riverCenterX(y);
      if (y === 60) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  };
  riverPath(RIVER_HALF * 2 + 34, '#e3d09c');
  riverPath(RIVER_HALF * 2 + 10, '#4aa3c4');
  riverPath(RIVER_HALF * 2 - 26, '#5cb2d2');
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 3;
  for (let i = 0; i < 60; i++) {
    const y = 150 + R() * 2200, x = riverCenterX(y) + (R() - 0.5) * 60;
    g.beginPath(); g.moveTo(x - 14, y); g.quadraticCurveTo(x, y - 4, x + 14, y); g.stroke();
  }

  // roads: pale packed earth, darker edge, dashed centre
  const roadPath = (width, style, dash) => {
    g.strokeStyle = style; g.lineWidth = width; g.lineJoin = 'round'; g.lineCap = 'round';
    g.setLineDash(dash || []);
    for (const road of ROADS) {
      g.beginPath();
      road.forEach(([x, y], i) => i === 0 ? g.moveTo(x, y) : g.lineTo(x, y));
      g.stroke();
    }
    g.setLineDash([]);
  };
  roadPath(58, '#c9b183');
  roadPath(48, '#e0c99b');
  roadPath(44, '#e8d3a6');
  roadPath(4, 'rgba(255,250,230,0.75)', [22, 26]);

  // bridges: plank deck + rails over the river
  for (const b of BRIDGES) {
    g.fillStyle = 'rgba(30,60,80,0.25)';
    rrPath(g, b.x - b.w / 2 + 6, b.y - b.h / 2 + 12, b.w, b.h, 10); g.fill();
    g.fillStyle = '#a97c50'; rrPath(g, b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 10); g.fill();
    g.fillStyle = '#bc8c5c';
    for (let x = b.x - b.w / 2 + 8; x < b.x + b.w / 2 - 8; x += 24) g.fillRect(x, b.y - b.h / 2 + 5, 15, b.h - 10);
    g.fillStyle = '#7c5836';
    g.fillRect(b.x - b.w / 2, b.y - b.h / 2 - 3, b.w, 9);
    g.fillRect(b.x - b.w / 2, b.y + b.h / 2 - 6, b.w, 9);
    for (let x = b.x - b.w / 2 + 10; x < b.x + b.w / 2; x += 42) {
      g.fillRect(x, b.y - b.h / 2 - 9, 8, 16); g.fillRect(x, b.y + b.h / 2 - 7, 8, 16);
    }
  }

  // market plaza: cobbled disc + fountain
  g.fillStyle = '#d9c8a4'; g.beginPath(); g.ellipse(1620, 1320, 300, 240, 0, 0, 7); g.fill();
  g.strokeStyle = 'rgba(150,125,85,0.45)'; g.lineWidth = 2;
  for (let r = 60; r <= 290; r += 46) { g.beginPath(); g.ellipse(1620, 1320, r, r * 0.8, 0, 0, 7); g.stroke(); }
  for (let i = 0; i < 90; i++) {
    const a = R() * 6.28, r = 60 + R() * 225;
    g.fillStyle = 'rgba(160,135,95,0.35)';
    g.beginPath(); g.ellipse(1620 + Math.cos(a) * r, 1320 + Math.sin(a) * r * 0.8, 9, 6, a, 0, 7); g.fill();
  }
  g.fillStyle = '#9db8c4'; g.beginPath(); g.arc(1620, 1320, 52, 0, 7); g.fill();
  g.fillStyle = '#5cb2d2'; g.beginPath(); g.arc(1620, 1320, 43, 0, 7); g.fill();
  g.fillStyle = '#cfeef7'; g.beginPath(); g.arc(1620, 1320, 16, 0, 7); g.fill();
  g.fillStyle = '#8aa5b2'; g.beginPath(); g.arc(1620, 1314, 9, 0, 7); g.fill();

  // harbour docks reaching into the sea
  g.fillStyle = '#9a7350';
  g.fillRect(300, 1962, 260, 34); g.fillRect(330, 2078, 220, 30); g.fillRect(430, 1860, 30, 140);
  g.fillStyle = '#b0825a';
  for (let x = 306; x < 556; x += 26) g.fillRect(x, 1966, 16, 26);
  for (let x = 336; x < 546; x += 26) g.fillRect(x, 2082, 16, 22);
  g.fillStyle = '#6e4f33';
  for (const [x, y] of [[320, 1956], [430, 1956], [545, 1956], [350, 2072], [530, 2072]]) {
    g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill();
  }
  // crates & barrels at the port and market
  const crate = (x, y, s) => {
    g.fillStyle = '#b0825a'; g.fillRect(x - s / 2, y - s / 2, s, s);
    g.strokeStyle = '#7c5836'; g.lineWidth = 2.5; g.strokeRect(x - s / 2, y - s / 2, s, s);
    g.beginPath(); g.moveTo(x - s / 2, y - s / 2); g.lineTo(x + s / 2, y + s / 2);
    g.moveTo(x + s / 2, y - s / 2); g.lineTo(x - s / 2, y + s / 2); g.stroke();
  };
  const barrel = (x, y) => {
    g.fillStyle = '#8a6238'; g.beginPath(); g.ellipse(x, y, 13, 15, 0, 0, 7); g.fill();
    g.strokeStyle = '#5e4126'; g.lineWidth = 2.5;
    g.beginPath(); g.ellipse(x, y - 6, 12, 5, 0, 0, Math.PI); g.stroke();
    g.beginPath(); g.ellipse(x, y + 6, 12, 5, 0, 0, Math.PI); g.stroke();
  };
  [[590, 1940], [622, 1952], [606, 1912], [700, 1990], [1380, 1150], [1880, 1470], [2960, 1300]].forEach(([x, y]) => crate(x, y, 34));
  [[560, 1900], [590, 1886], [1350, 1490], [1905, 1160], [2920, 1320], [2620, 1980]].forEach(([x, y]) => barrel(x, y));

  // station: platform, tracks and a little train
  g.fillStyle = '#b9a888'; rrPath(g, 2880, 1186, 330, 128, 12); g.fill();
  g.strokeStyle = 'rgba(130,112,84,0.55)'; g.lineWidth = 2;
  for (let x = 2904; x < 3200; x += 42) { g.beginPath(); g.moveTo(x, 1192); g.lineTo(x, 1308); g.stroke(); }
  g.fillStyle = '#e8dcc0'; g.fillRect(2880, 1296, 330, 10);
  g.fillStyle = '#c9403d'; g.fillRect(2880, 1296, 330, 4);
  // benches, planters and a station sign on the platform
  for (const bx of [2930, 3060, 3160]) {
    g.fillStyle = '#8a6238'; g.fillRect(bx - 30, 1246, 60, 10); g.fillRect(bx - 30, 1262, 60, 8);
    g.fillStyle = '#6e4a2a'; g.fillRect(bx - 26, 1256, 7, 16); g.fillRect(bx + 19, 1256, 7, 16);
  }
  for (const px2 of [2896, 3196]) {
    g.fillStyle = '#a03d3d'; g.beginPath(); g.ellipse(px2, 1284, 17, 12, 0, 0, 7); g.fill();
    g.fillStyle = '#4a9c57'; g.beginPath(); g.arc(px2, 1274, 15, 0, 7); g.fill();
    g.fillStyle = '#f28bb4';
    for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(px2 - 9 + i * 5, 1268 + (i % 2) * 7, 3, 0, 7); g.fill(); }
  }
  g.fillStyle = '#2c4f66'; rrPath(g, 3006, 1196, 128, 30, 7); g.fill();
  g.font = 'bold 19px Georgia, serif'; g.textAlign = 'center';
  g.fillStyle = '#fdf6e3'; g.fillText('EASTMERE', 3070, 1218);
  g.fillStyle = '#8d8272'; g.fillRect(2860, 1330, 380, 54);
  g.strokeStyle = '#5e5648'; g.lineWidth = 5;
  g.beginPath(); g.moveTo(2860, 1346); g.lineTo(3240, 1346); g.stroke();
  g.beginPath(); g.moveTo(2860, 1370); g.lineTo(3240, 1370); g.stroke();
  g.fillStyle = '#6e5a40';
  for (let x = 2870; x < 3240; x += 30) g.fillRect(x, 1338, 12, 40);
  // train: engine + two carriages
  const carriage = (x, body, roof) => {
    g.fillStyle = 'rgba(0,0,0,0.22)'; rrPath(g, x + 4, 1342, 118, 40, 9); g.fill();
    g.fillStyle = body; rrPath(g, x, 1334, 118, 42, 9); g.fill();
    g.fillStyle = roof; rrPath(g, x + 6, 1330, 106, 16, 8); g.fill();
    g.fillStyle = '#fdf3d0';
    for (let i = 0; i < 4; i++) g.fillRect(x + 14 + i * 27, 1352, 17, 15);
  };
  carriage(3006, '#3e6e8e', '#2c4f66'); carriage(3132, '#c96f2e', '#9c5522');
  g.fillStyle = 'rgba(0,0,0,0.22)'; rrPath(g, 2884, 1340, 112, 42, 9); g.fill();
  g.fillStyle = '#a03d3d'; rrPath(g, 2880, 1332, 112, 44, 9); g.fill();
  g.fillStyle = '#333'; g.beginPath(); g.arc(2906, 1344, 11, 0, 7); g.fill();
  g.fillStyle = '#fdf3d0'; g.fillRect(2952, 1342, 28, 20);
  g.fillStyle = '#f2c14e'; g.beginPath(); g.arc(2886, 1356, 7, 0, 7); g.fill();

  // houses: shadow, walls, roof with ridge, door, lit windows, chimney
  const sorted = [...buildings].sort((a, b) => a.y - b.y);
  for (const b of sorted) {
    const { x, y, w, h } = b;
    g.fillStyle = 'rgba(40,70,40,0.28)';
    g.beginPath(); g.ellipse(x + 10, y + h / 2 + 8, w / 2 + 8, 20, 0, 0, 7); g.fill();
    g.fillStyle = b.wall; rrPath(g, x - w / 2, y - h / 2 + 14, w, h - 8, 6); g.fill();
    g.strokeStyle = 'rgba(120,90,55,0.5)'; g.lineWidth = 2; rrPath(g, x - w / 2, y - h / 2 + 14, w, h - 8, 6); g.stroke();
    // roof
    g.fillStyle = b.roof;
    g.beginPath();
    g.moveTo(x - w / 2 - 12, y - h / 2 + 26);
    g.lineTo(x, y - h / 2 - 26);
    g.lineTo(x + w / 2 + 12, y - h / 2 + 26);
    g.lineTo(x + w / 2 - 6, y - h / 2 + 38);
    g.lineTo(x - w / 2 + 6, y - h / 2 + 38);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(x, y - h / 2 - 26); g.lineTo(x, y - h / 2 + 34); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.20)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(x - w / 2 - 8, y - h / 2 + 24); g.lineTo(x - 3, y - h / 2 - 20); g.stroke();
    // chimney
    g.fillStyle = '#9a8a7a'; g.fillRect(x + w / 4, y - h / 2 - 24, 15, 26);
    g.fillStyle = '#7a6a5a'; g.fillRect(x + w / 4 - 2, y - h / 2 - 28, 19, 7);
    // door + windows
    g.fillStyle = '#6e4a2a'; rrPath(g, x - 11, y + h / 2 - 34, 22, 34, 8); g.fill();
    g.fillStyle = '#f2c14e'; g.beginPath(); g.arc(x + 6, y + h / 2 - 17, 2.6, 0, 7); g.fill();
    for (const dx of [-w / 3.4, w / 3.4]) {
      g.fillStyle = '#fff3cf'; rrPath(g, x + dx - 11, y + 2, 22, 24, 4); g.fill();
      g.strokeStyle = '#8a6a45'; g.lineWidth = 2.5; rrPath(g, x + dx - 11, y + 2, 22, 24, 4); g.stroke();
      g.beginPath(); g.moveTo(x + dx, y + 2); g.lineTo(x + dx, y + 26); g.stroke();
      g.fillStyle = '#c94f6d';
      g.beginPath(); g.arc(x + dx - 6, y + 31, 4, 0, 7); g.arc(x + dx + 6, y + 31, 4, 0, 7); g.fill();
    }
    if (b.label) {
      g.font = 'bold 17px Georgia, serif'; g.textAlign = 'center';
      const tw = g.measureText(b.label).width + 18;
      g.fillStyle = 'rgba(74,50,28,0.92)'; rrPath(g, x - tw / 2, y + h / 2 + 4, tw, 24, 7); g.fill();
      g.fillStyle = '#ffe9bd'; g.fillText(b.label, x, y + h / 2 + 21);
    }
  }

  // market stalls: striped awnings over counters of produce
  for (const s of stalls) {
    g.fillStyle = 'rgba(40,70,40,0.25)';
    g.beginPath(); g.ellipse(s.x + 6, s.y + 26, 44, 13, 0, 0, 7); g.fill();
    g.fillStyle = '#8a6238'; g.fillRect(s.x - 34, s.y + 2, 68, 24);
    const goods = ['#e0574a', '#f2a541', '#7fbf5e', '#c94f6d', '#f2d24e'];
    for (let i = 0; i < 7; i++) {
      g.fillStyle = goods[(i + Math.floor(s.x)) % goods.length];
      g.beginPath(); g.arc(s.x - 26 + i * 9, s.y + 4 - (i % 2) * 5, 6.5, 0, 7); g.fill();
    }
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 ? '#fdf6e3' : s.hue;
      g.beginPath();
      g.moveTo(s.x - 42 + i * 14, s.y - 34);
      g.lineTo(s.x - 28 + i * 14, s.y - 34);
      g.lineTo(s.x - 22 + i * 14, s.y - 6);
      g.lineTo(s.x - 36 + i * 14, s.y - 6);
      g.closePath(); g.fill();
    }
    g.strokeStyle = '#6e4a2a'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(s.x - 38, s.y - 6); g.lineTo(s.x - 38, s.y + 24);
    g.moveTo(s.x + 38, s.y - 6); g.lineTo(s.x + 38, s.y + 24); g.stroke();
  }

  // trees
  const drawTree = (t) => {
    const { x, y, s } = t;
    g.fillStyle = 'rgba(40,80,40,0.30)';
    g.beginPath(); g.ellipse(x + 9 * s, y + 14 * s, 30 * s, 11 * s, 0, 0, 7); g.fill();
    g.fillStyle = '#6e4a2a'; g.fillRect(x - 4 * s, y - 2, 8 * s, 18 * s);
    if (t.kind === 'pine') {
      const tiers = [[46, 6], [38, -26], [28, -56], [17, -82]];
      tiers.forEach(([w, dy], i) => {
        g.fillStyle = ['#256b3f', '#2c7a47', '#338a50', '#3b9a5a'][i];
        g.beginPath();
        g.moveTo(x - w * s, y + dy * s); g.lineTo(x, y + (dy - 42) * s); g.lineTo(x + w * s, y + dy * s);
        g.closePath(); g.fill();
      });
    } else {
      const greens = t.kind === 'blossom' ? ['#e8a7bf', '#f0bcd0', '#f7d3e0']
        : t.kind === 'apple' ? ['#3f8f4f', '#4da35e', '#5cb56e'] : ['#3c8a4a', '#4a9c57', '#5cae66'];
      const blobs = [[0, -34, 34], [-24, -18, 24], [24, -18, 24], [-12, -48, 24], [14, -50, 22]];
      blobs.forEach(([dx, dy, r], i) => {
        g.fillStyle = greens[i % 3];
        g.beginPath(); g.arc(x + dx * s, y + dy * s, r * s, 0, 7); g.fill();
      });
      g.fillStyle = 'rgba(255,255,255,0.20)';
      g.beginPath(); g.arc(x - 12 * s, y - 46 * s, 13 * s, 0, 7); g.fill();
      if (t.kind === 'apple') {
        g.fillStyle = '#d94f4f';
        for (let i = 0; i < 9; i++) {
          const a = R() * 6.28, r = (12 + R() * 24) * s;
          g.beginPath(); g.arc(x + Math.cos(a) * r, y - 34 * s + Math.sin(a) * r * 0.8, 4.2 * s, 0, 7); g.fill();
        }
      }
    }
  };
  [...trees].sort((a, b) => a.y - b.y).forEach(drawTree);

  // rocks, bushes, flowers, shells
  for (let i = 0; i < 130; i++) {
    const x = R() * WORLD_W, y = R() * WORLD_H;
    if (!isLand(x, y) || inRiver(x, y) || distToRoads(x, y) < 40) continue;
    if (R() < 0.45) {
      g.fillStyle = '#9aa5a0';
      g.beginPath(); g.ellipse(x, y, 10 + R() * 14, 8 + R() * 9, R() * 3, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.beginPath(); g.ellipse(x - 4, y - 4, 6, 4, 0, 0, 7); g.fill();
    } else {
      g.fillStyle = '#4a9c57';
      g.beginPath(); g.arc(x, y, 13 + R() * 9, 0, 7); g.arc(x + 13, y + 4, 10, 0, 7); g.fill();
      g.fillStyle = ['#f2d24e', '#f28bb4', '#ffffff'][i % 3];
      for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(x - 8 + R() * 20, y - 6 + R() * 12, 2.6, 0, 7); g.fill(); }
    }
  }
  for (let i = 0; i < 700; i++) {
    const x = R() * WORLD_W, y = R() * WORLD_H;
    if (!isLand(x, y) || isBeach(x, y) || distToRoads(x, y) < 34) continue;
    g.fillStyle = ['#ffffff', '#f2d24e', '#f28bb4', '#b49ae0'][i % 4];
    g.beginPath(); g.arc(x, y, 2.4, 0, 7); g.fill();
  }

  // district signposts
  for (const d of DISTRICTS) {
    const x = d.x, y = d.y + 118;
    if (d.id === 'market') continue;
    g.fillStyle = '#6e4a2a'; g.fillRect(x - 3, y - 6, 6, 34);
    g.font = 'bold 19px Georgia, serif'; g.textAlign = 'center';
    const label = d.icon + ' ' + d.name;
    const tw = g.measureText(label).width + 26;
    g.fillStyle = 'rgba(58,42,24,0.94)'; rrPath(g, x - tw / 2, y - 40, tw, 32, 9); g.fill();
    g.strokeStyle = '#d9b84a'; g.lineWidth = 2; rrPath(g, x - tw / 2, y - 40, tw, 32, 9); g.stroke();
    g.fillStyle = '#ffe9bd'; g.fillText(label, x, y - 18);
  }
  // lamp posts (glass lit dynamically at dusk)
  for (const l of lamps) {
    g.fillStyle = '#3c4650'; g.fillRect(l.x - 2.5, l.y - 34, 5, 38);
    g.fillStyle = '#2c343c'; rrPath(g, l.x - 8, l.y - 50, 16, 18, 4); g.fill();
    g.fillStyle = '#ffe6a8'; rrPath(g, l.x - 5.5, l.y - 47.5, 11, 13, 3); g.fill();
  }
  return c;
}
