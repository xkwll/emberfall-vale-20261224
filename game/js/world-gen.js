// Emberfall Vale — world generation: biomes, landmarks, the ember road,
// the river and its bridges, props, shards, vistas and chests.
// Everything is placed from one seed, so the valley is the same every visit.

const WORLD_W = 4800;
const WORLD_H = 4800;
const WORLD_SEED = 20261224;

// The six named landmarks the road joins, in the order the story crosses them.
const LANDMARKS = [
  { id: 'emberfall', name: 'Emberfall Village', x: 650,  y: 3850, biome: 'meadow', blurb: 'Home. Smoke, bread, and the first ember.' },
  { id: 'willowford', name: 'Willowford',       x: 1750, y: 3100, biome: 'meadow', blurb: 'A river town that trades in everything wet.' },
  { id: 'pinewatch',  name: 'Pinewatch Camp',   x: 1150, y: 1550, biome: 'pine',   blurb: 'Rangers watch the wolf roads from here.' },
  { id: 'sunspire',   name: 'Sunspire Oasis',   x: 3650, y: 2650, biome: 'desert', blurb: 'One spring, one spire, a hundred thirsty stories.' },
  { id: 'frostpeak',  name: 'Frostpeak Gate',   x: 3550, y: 650,  biome: 'snow',   blurb: 'The old gate where winter keeps its keys.' },
  { id: 'cinder',     name: 'The Cinder Throne', x: 4250, y: 4200, biome: 'ember', blurb: 'Where the valley burned, and something stayed.' },
];

const BIOMES = [
  { id: 'meadow', name: 'Emberfall Meadows' },
  { id: 'pine',   name: 'Pinewood' },
  { id: 'desert', name: 'Sunspire Desert' },
  { id: 'snow',   name: 'Frostpeak Snowfield' },
  { id: 'ember',  name: 'Ember Coast' },
];

// The ember road: waypoint routes between landmarks. Crossing the whole
// valley means following (or shortcutting) these.
const ROADS = [
  [[650, 3850], [1000, 3620], [1360, 3360], [1750, 3100]],                 // Emberfall -> Willowford
  [[1750, 3100], [1520, 2620], [1310, 2060], [1150, 1550]],               // Willowford -> Pinewatch
  [[1750, 3100], [2104, 3020], [2620, 2920], [3140, 2800], [3650, 2650]], // Willowford -> Sunspire (bridge)
  [[3650, 2650], [3820, 1960], [3680, 1240], [3550, 650]],                // Sunspire -> Frostpeak
  [[3650, 2650], [3980, 3320], [4160, 3820], [4250, 4200]],               // Sunspire -> Cinder Throne
  [[1150, 1550], [1760, 1180], [2438, 1020], [3020, 820], [3550, 650]],   // Pinewatch -> Frostpeak (bridge)
];

// Bridges carry the road over the river at these heights.
const BRIDGE_YS = [3020, 1020];

// Twelve named vista viewpoints: stand on one to claim it.
const VISTAS = [
  { name: 'Village Rooftops', x: 820, y: 3680 }, { name: 'Willow Bend', x: 1980, y: 2880 },
  { name: 'Pinewood Canopy', x: 980, y: 1320 },  { name: 'Wolf Ridge', x: 1520, y: 1760 },
  { name: 'First Dune', x: 3260, y: 2520 },      { name: 'Oasis Mirror', x: 3820, y: 2820 },
  { name: 'Gate of Winter', x: 3380, y: 520 },  { name: 'Aurora Shelf', x: 3920, y: 820 },
  { name: 'Ashen Shore', x: 3520, y: 4420 },    { name: 'Throne Approach', x: 4020, y: 3980 },
  { name: 'Meadow Sea', x: 1180, y: 3420 },     { name: 'River Source', x: 2560, y: 420 },
];

function seededRng(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function clampValue(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function lerpValue(a, b, t) { return a + (b - a) * t; }
function distanceBetween(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }

// Cheap value noise for wobbly biome borders and terrain mottling.
function hashNoise(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function smoothNoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  return lerpValue(
    lerpValue(hashNoise(ix, iy), hashNoise(ix + 1, iy), ux),
    lerpValue(hashNoise(ix, iy + 1), hashNoise(ix + 1, iy + 1), ux), uy);
}

// Which of the five biomes owns a point. Borders wobble with noise so the
// valley never looks like five rectangles.
function biomeAt(x, y) {
  const wobble = (smoothNoise(x / 520, y / 520) - 0.5) * 420;
  if (y + wobble < 1080) return 'snow';
  if (x + wobble > 2680 && y - wobble > 3560) return 'ember';
  if (x + wobble > 3180 && y > 1280) return 'desert';
  if (x - wobble < 1780 && y + wobble < 2920) return 'pine';
  return 'meadow';
}
function biomeName(id) {
  const found = BIOMES.find((b) => b.id === id);
  return found ? found.name : id;
}

// The river runs north to south through the middle of the valley.
function riverCenterX(y) {
  return 2180 + Math.sin(y * 0.0016) * 180 + Math.sin(y * 0.0007) * 120;
}
function isInRiver(x, y) {
  return Math.abs(x - riverCenterX(y)) < 52 && y > 60 && y < WORLD_H - 40;
}
function isOnBridge(x, y) {
  return BRIDGE_YS.some((by) => Math.abs(y - by) < 46 && Math.abs(x - riverCenterX(by)) < 150);
}

// Sampled road points, for keeping props off the road and for map drawing.
const ROAD_POINTS = [];
for (const route of ROADS) {
  for (let i = 0; i < route.length - 1; i++) {
    const [ax, ay] = route[i], [bx, by] = route[i + 1];
    const steps = Math.ceil(distanceBetween(ax, ay, bx, by) / 26);
    for (let s = 0; s <= steps; s++) {
      ROAD_POINTS.push([lerpValue(ax, bx, s / steps), lerpValue(ay, by, s / steps)]);
    }
  }
}
function distanceToRoad(x, y) {
  let best = Infinity;
  for (const [rx, ry] of ROAD_POINTS) {
    const d = (rx - x) * (rx - x) + (ry - y) * (ry - y);
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}
function nearestLandmark(x, y) {
  let best = LANDMARKS[0], bestD = Infinity;
  for (const lm of LANDMARKS) {
    const d = distanceBetween(x, y, lm.x, lm.y);
    if (d < bestD) { bestD = d; best = lm; }
  }
  return { landmark: best, distance: bestD };
}

// One shrine per landmark: discover it, then fast-travel from the map.
function shrineFor(landmark) {
  return { id: landmark.id, name: landmark.name + ' Shrine', x: landmark.x + 120, y: landmark.y - 90 };
}
const SHRINES = LANDMARKS.map(shrineFor);

function makeHouse(rng, x, y, roofHue) {
  return { kind: 'house', x, y, s: 0.85 + rng() * 0.5, seed: rng() * 1000, roof: roofHue, solid: 34 };
}

// Build the whole valley: props to draw and collide with, plus collectibles.
function generateWorld() {
  const rng = seededRng(WORLD_SEED);
  const props = [];

  // Towns: a ring of houses, lamps and a well around each landmark.
  const roofByBiome = { meadow: '#b5542d', pine: '#5d7a4a', desert: '#d9a441', snow: '#7a93b8', ember: '#8a3324' };
  for (const lm of LANDMARKS) {
    const houses = lm.id === 'cinder' ? 0 : 7;
    for (let i = 0; i < houses; i++) {
      const angle = (i / houses) * Math.PI * 2 + rng() * 0.5;
      const radius = 150 + rng() * 130;
      const hx = lm.x + Math.cos(angle) * radius;
      const hy = lm.y + Math.sin(angle) * radius * 0.82;
      if (!isInRiver(hx, hy)) props.push(makeHouse(rng, hx, hy, roofByBiome[lm.biome]));
    }
    for (let i = 0; i < 5; i++) {
      const angle = rng() * Math.PI * 2;
      props.push({ kind: 'lamp', x: lm.x + Math.cos(angle) * (70 + rng() * 120),
                   y: lm.y + Math.sin(angle) * (60 + rng() * 100), s: 1, seed: rng() * 1000, solid: 0 });
    }
    props.push({ kind: 'shrine', x: shrineFor(lm).x, y: shrineFor(lm).y, s: 1, seed: rng() * 1000, solid: 20, id: lm.id });
  }
  // The Cinder Throne itself: ruined pillars and braziers instead of houses.
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    props.push({ kind: 'ruin', x: 4250 + Math.cos(angle) * 230, y: 4200 + Math.sin(angle) * 190,
                 s: 1.1 + rng() * 0.6, seed: rng() * 1000, solid: 22 });
  }

  // Mountain ranges: the northern wall, the western ridge, the cinder rim.
  const ranges = [
    { x0: 200, y0: 90, x1: 4600, y1: 330, count: 46 },
    { x0: 90, y0: 700, x1: 420, y1: 3300, count: 30 },
    { x0: 4480, y0: 600, x1: 4720, y1: 3400, count: 24 },
    { x0: 3700, y0: 4590, x1: 4700, y1: 4740, count: 14 },
  ];
  for (const range of ranges) {
    for (let i = 0; i < range.count; i++) {
      const x = lerpValue(range.x0, range.x1, rng());
      const y = lerpValue(range.y0, range.y1, rng());
      if (distanceToRoad(x, y) < 150 || nearestLandmark(x, y).distance < 560) continue;
      props.push({ kind: 'mountain', x, y, s: 0.95 + rng() * 1.05, seed: rng() * 1000, solid: 62 });
    }
  }

  // Scattered nature, dressed per biome.
  for (let i = 0; i < 5200; i++) {
    const x = 60 + rng() * (WORLD_W - 120);
    const y = 60 + rng() * (WORLD_H - 120);
    const biome = biomeAt(x, y);
    if (isInRiver(x, y) || distanceToRoad(x, y) < 58) continue;
    if (nearestLandmark(x, y).distance < 130) continue;
    const roll = rng();
    if (biome === 'pine' && roll < 0.82) props.push({ kind: 'pine', x, y, s: 0.8 + rng() * 0.9, seed: rng() * 1000, solid: 13 });
    else if (biome === 'meadow' && roll < 0.30) props.push({ kind: 'oak', x, y, s: 0.8 + rng() * 0.8, seed: rng() * 1000, solid: 14 });
    else if (biome === 'meadow' && roll < 0.62) props.push({ kind: 'flowers', x, y, s: 0.7 + rng(), seed: rng() * 1000, solid: 0 });
    else if (biome === 'desert' && roll < 0.34) props.push({ kind: 'cactus', x, y, s: 0.8 + rng() * 0.7, seed: rng() * 1000, solid: 12 });
    else if (biome === 'desert' && roll < 0.52) props.push({ kind: 'duneRock', x, y, s: 0.7 + rng(), seed: rng() * 1000, solid: 16 });
    else if (biome === 'snow' && roll < 0.44) props.push({ kind: 'snowPine', x, y, s: 0.8 + rng() * 0.9, seed: rng() * 1000, solid: 13 });
    else if (biome === 'snow' && roll < 0.60) props.push({ kind: 'iceCrystal', x, y, s: 0.7 + rng(), seed: rng() * 1000, solid: 10 });
    else if (biome === 'ember' && roll < 0.30) props.push({ kind: 'lava', x, y, s: 0.55 + rng() * 0.75, seed: rng() * 1000, solid: 0 });
    else if (biome === 'ember' && roll < 0.58) props.push({ kind: 'basalt', x, y, s: 0.8 + rng(), seed: rng() * 1000, solid: 16 });
    else if (roll < 0.16) props.push({ kind: 'rock', x, y, s: 0.6 + rng() * 0.9, seed: rng() * 1000, solid: 15 });
    else if (roll < 0.26) props.push({ kind: 'bush', x, y, s: 0.7 + rng() * 0.7, seed: rng() * 1000, solid: 0 });
  }

  // Forty ember shards: six near home for the first quest, the rest hidden
  // across all five biomes, off the road, rewarding detours.
  const shards = [];
  const homeSpots = [[520, 3680], [820, 3980], [430, 4050], [980, 3720], [700, 3520], [1080, 4020]];
  homeSpots.forEach(([x, y], i) => shards.push({ id: 'shard' + i, x, y, taken: false }));
  let guard = 0;
  while (shards.length < 40 && guard++ < 4000) {
    const x = 140 + rng() * (WORLD_W - 280);
    const y = 140 + rng() * (WORLD_H - 280);
    if (isInRiver(x, y) || distanceToRoad(x, y) < 90) continue;
    if (shards.some((s) => distanceBetween(x, y, s.x, s.y) < 300)) continue;
    shards.push({ id: 'shard' + shards.length, x, y, taken: false });
  }

  // Ten chests with gold and potions, tucked near landmarks and vistas.
  const chests = [];
  const chestAnchors = [...LANDMARKS.map((l) => [l.x + 260, l.y + 180]),
                        ...VISTAS.slice(0, 4).map((v) => [v.x + 60, v.y + 40])];
  chestAnchors.forEach(([x, y], i) => {
    chests.push({ id: 'chest' + i, x: clampValue(x, 90, WORLD_W - 90), y: clampValue(y, 90, WORLD_H - 90),
                  opened: false, gold: 25 + Math.floor(rng() * 55) });
  });

  // Three sun crystals for the Sunspire quest, out in the dunes.
  const crystals = [
    { id: 'crystal0', x: 3380, y: 2380, taken: false },
    { id: 'crystal1', x: 3960, y: 2420, taken: false },
    { id: 'crystal2', x: 3780, y: 3020, taken: false },
  ];

  const vistas = VISTAS.map((v, i) => ({ id: 'vista' + i, name: v.name, x: v.x, y: v.y, claimed: false }));

  props.sort((a, b) => a.y - b.y);
  return { props, shards, chests, crystals, vistas };
}
