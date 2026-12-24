// Emberfall Vale — terrain painting and prop drawing.
// The ground is pre-painted once onto an offscreen canvas (biomes, river,
// road, bridges, plazas), then blitted each frame; trees, houses and
// mountains are drawn live so the character can walk behind them.

const TERRAIN_SCALE = 0.75; // offscreen pixels per world pixel

const BIOME_PALETTES = {
  meadow: ['#7cab4e', '#86b657', '#74a348', '#93bd5f', '#a3b95e'],
  pine:   ['#46663c', '#3e5c38', '#4f7042', '#375233', '#557a47'],
  desert: ['#e2bc72', '#dcb267', '#e8c47e', '#d3a85c', '#eac987'],
  snow:   ['#e9eff5', '#dfe9f1', '#f2f5f8', '#d3e0ec', '#e4edf4'],
  ember:  ['#4c3530', '#43302c', '#553c34', '#3a2926', '#5d4238'],
};

function paintBiomeGround(ctx) {
  const cell = 22;
  for (let y = 0; y < WORLD_H; y += cell) {
    for (let x = 0; x < WORLD_W; x += cell) {
      const biome = biomeAt(x + cell / 2, y + cell / 2);
      const palette = BIOME_PALETTES[biome];
      const pick = Math.floor(smoothNoise(x / 210, y / 210) * palette.length) % palette.length;
      ctx.fillStyle = palette[pick];
      ctx.fillRect(x * TERRAIN_SCALE - 1, y * TERRAIN_SCALE - 1,
                   cell * TERRAIN_SCALE + 2, cell * TERRAIN_SCALE + 2);
    }
  }
  // Soft light patches melt the cell edges into rolling ground.
  const rng = seededRng(WORLD_SEED + 3);
  for (let i = 0; i < 1100; i++) {
    const x = rng() * WORLD_W, y = rng() * WORLD_H;
    const palette = BIOME_PALETTES[biomeAt(x, y)];
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = palette[Math.floor(rng() * palette.length)];
    ctx.beginPath();
    ctx.ellipse(x * TERRAIN_SCALE, y * TERRAIN_SCALE,
                (60 + rng() * 150) * TERRAIN_SCALE, (34 + rng() * 80) * TERRAIN_SCALE,
                rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Speckle and texture per biome so the ground reads up close, not just far.
function paintGroundTexture(ctx) {
  const rng = seededRng(WORLD_SEED + 7);
  for (let i = 0; i < 26000; i++) {
    const x = rng() * WORLD_W, y = rng() * WORLD_H;
    const biome = biomeAt(x, y);
    const sx = x * TERRAIN_SCALE, sy = y * TERRAIN_SCALE;
    if (biome === 'meadow') {
      ctx.strokeStyle = rng() < 0.5 ? 'rgba(52,92,34,0.5)' : 'rgba(178,205,110,0.55)';
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + (rng() - 0.5) * 3, sy - 3 - rng() * 3); ctx.stroke();
    } else if (biome === 'pine') {
      ctx.fillStyle = 'rgba(30,48,28,0.45)';
      ctx.fillRect(sx, sy, 2.4, 1.4);
    } else if (biome === 'desert') {
      ctx.strokeStyle = rng() < 0.5 ? 'rgba(178,132,62,0.5)' : 'rgba(246,222,160,0.6)';
      ctx.beginPath(); ctx.arc(sx, sy, 4 + rng() * 9, Math.PI * 1.05, Math.PI * 1.75); ctx.stroke();
    } else if (biome === 'snow') {
      ctx.fillStyle = rng() < 0.6 ? 'rgba(255,255,255,0.85)' : 'rgba(168,192,216,0.5)';
      ctx.fillRect(sx, sy, 1.8, 1.8);
    } else if (biome === 'ember') {
      if (rng() < 0.16) { // a glowing crack in the ash
        ctx.strokeStyle = 'rgba(255,110,40,0.75)';
        ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(sx, sy);
        ctx.lineTo(sx + (rng() - 0.5) * 16, sy + (rng() - 0.5) * 8); ctx.stroke();
        ctx.lineWidth = 1;
      } else {
        ctx.fillStyle = 'rgba(20,14,12,0.5)';
        ctx.fillRect(sx, sy, 2.6, 1.8);
      }
    }
  }
}

function paintRiver(ctx) {
  const trace = (width, style) => {
    ctx.strokeStyle = style;
    ctx.lineWidth = width * TERRAIN_SCALE;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let y = -40; y <= WORLD_H + 40; y += 40) {
      const x = riverCenterX(y) * TERRAIN_SCALE;
      if (y === -40) ctx.moveTo(x, y * TERRAIN_SCALE); else ctx.lineTo(x, y * TERRAIN_SCALE);
    }
    ctx.stroke();
  };
  trace(150, '#c9b183');            // sandy banks
  trace(118, '#3f7fa6');            // deep water
  trace(88, '#4f96bc');             // shallows
  trace(40, 'rgba(140,205,235,0.55)'); // bright heart of the current
  // Sparkles on the water.
  const rng = seededRng(WORLD_SEED + 11);
  ctx.fillStyle = 'rgba(230,248,255,0.8)';
  for (let i = 0; i < 700; i++) {
    const y = rng() * WORLD_H;
    const x = riverCenterX(y) + (rng() - 0.5) * 74;
    ctx.fillRect(x * TERRAIN_SCALE, y * TERRAIN_SCALE, 3, 1.4);
  }
  // The Sunspire oasis pond and a frozen tarn below Frostpeak.
  paintPond(ctx, 3740, 2760, 150, 92, '#4f96bc', '#8fcbe8');
  paintPond(ctx, 3260, 900, 170, 100, '#b9d4e8', '#e8f2fa');
}

function paintPond(ctx, x, y, rx, ry, deep, bright) {
  ctx.fillStyle = '#c9b183';
  ctx.beginPath(); ctx.ellipse(x * TERRAIN_SCALE, y * TERRAIN_SCALE, (rx + 22) * TERRAIN_SCALE, (ry + 18) * TERRAIN_SCALE, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = deep;
  ctx.beginPath(); ctx.ellipse(x * TERRAIN_SCALE, y * TERRAIN_SCALE, rx * TERRAIN_SCALE, ry * TERRAIN_SCALE, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = bright;
  ctx.beginPath(); ctx.ellipse((x - rx * 0.25) * TERRAIN_SCALE, (y - ry * 0.3) * TERRAIN_SCALE, rx * 0.55 * TERRAIN_SCALE, ry * 0.5 * TERRAIN_SCALE, 0, 0, Math.PI * 2); ctx.fill();
}

function paintRoads(ctx) {
  const traceRoute = (route, width, style, dash) => {
    ctx.strokeStyle = style;
    ctx.lineWidth = width * TERRAIN_SCALE;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash(dash || []);
    ctx.beginPath();
    route.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(x * TERRAIN_SCALE, y * TERRAIN_SCALE);
      else {
        const [px, py] = route[i - 1];
        const mx = (px + x) / 2 * TERRAIN_SCALE, my = (py + y) / 2 * TERRAIN_SCALE;
        ctx.quadraticCurveTo(px * TERRAIN_SCALE, py * TERRAIN_SCALE, mx, my);
        if (i === route.length - 1) ctx.lineTo(x * TERRAIN_SCALE, y * TERRAIN_SCALE);
      }
    });
    ctx.stroke();
    ctx.setLineDash([]);
  };
  for (const route of ROADS) traceRoute(route, 64, 'rgba(96,72,44,0.85)');
  for (const route of ROADS) traceRoute(route, 52, '#c8a468');
  for (const route of ROADS) traceRoute(route, 38, '#d8b87c');
  for (const route of ROADS) traceRoute(route, 5, 'rgba(255,240,200,0.75)', [16, 14]);
  // Wheel ruts and worn stones along the road.
  const rng = seededRng(WORLD_SEED + 13);
  ctx.fillStyle = 'rgba(120,90,52,0.5)';
  for (const [x, y] of ROAD_POINTS) {
    if (rng() < 0.4) ctx.fillRect((x + (rng() - 0.5) * 36) * TERRAIN_SCALE, (y + (rng() - 0.5) * 36) * TERRAIN_SCALE, 3, 2);
  }
}

function paintBridges(ctx) {
  for (const by of BRIDGE_YS) {
    const cx = riverCenterX(by);
    const x0 = (cx - 150) * TERRAIN_SCALE, w = 300 * TERRAIN_SCALE;
    const y0 = (by - 44) * TERRAIN_SCALE, h = 88 * TERRAIN_SCALE;
    ctx.fillStyle = '#6e4f30';
    ctx.fillRect(x0, y0, w, h);
    for (let i = 0; i < 15; i++) { // planks
      ctx.fillStyle = i % 2 ? '#8a653c' : '#7c5834';
      ctx.fillRect(x0 + i * (w / 15) + 1, y0 + 3, w / 15 - 2, h - 6);
    }
    ctx.fillStyle = '#54391f'; // rails
    ctx.fillRect(x0, y0, w, 5);
    ctx.fillRect(x0, y0 + h - 5, w, 5);
    for (let i = 0; i <= 10; i++) ctx.fillRect(x0 + i * (w / 10) - 2, y0 - 3, 5, 11);
    for (let i = 0; i <= 10; i++) ctx.fillRect(x0 + i * (w / 10) - 2, y0 + h - 8, 5, 11);
  }
}

function paintTownPlazas(ctx) {
  for (const lm of LANDMARKS) {
    if (lm.id === 'cinder') continue;
    ctx.fillStyle = 'rgba(196,168,120,0.9)';
    ctx.beginPath();
    ctx.ellipse(lm.x * TERRAIN_SCALE, lm.y * TERRAIN_SCALE, 150 * TERRAIN_SCALE, 118 * TERRAIN_SCALE, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(130,100,62,0.55)';
    for (let r = 36; r <= 144; r += 36) {
      ctx.beginPath();
      ctx.ellipse(lm.x * TERRAIN_SCALE, lm.y * TERRAIN_SCALE, r * TERRAIN_SCALE, r * 0.78 * TERRAIN_SCALE, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // The village well / town fountain at the heart of each plaza.
    ctx.fillStyle = '#8d8578';
    ctx.beginPath(); ctx.arc(lm.x * TERRAIN_SCALE, lm.y * TERRAIN_SCALE, 17 * TERRAIN_SCALE, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4f96bc';
    ctx.beginPath(); ctx.arc(lm.x * TERRAIN_SCALE, lm.y * TERRAIN_SCALE, 11 * TERRAIN_SCALE, 0, Math.PI * 2); ctx.fill();
  }
  // Scorched arena floor at the Cinder Throne.
  ctx.fillStyle = 'rgba(38,26,24,0.92)';
  ctx.beginPath();
  ctx.ellipse(4250 * TERRAIN_SCALE, 4200 * TERRAIN_SCALE, 270 * TERRAIN_SCALE, 215 * TERRAIN_SCALE, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,110,40,0.8)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(4250 * TERRAIN_SCALE, 4200 * TERRAIN_SCALE, 252 * TERRAIN_SCALE, 198 * TERRAIN_SCALE, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1;
}

// Paint the whole valley once; returns the offscreen canvas.
function paintTerrainCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD_W * TERRAIN_SCALE;
  canvas.height = WORLD_H * TERRAIN_SCALE;
  const ctx = canvas.getContext('2d');
  paintBiomeGround(ctx);
  paintGroundTexture(ctx);
  paintRiver(ctx);
  paintTownPlazas(ctx);
  paintRoads(ctx);
  paintBridges(ctx);
  return canvas;
}

function drawTerrain(ctx, terrain, camera, viewW, viewH) {
  ctx.drawImage(terrain,
    camera.x * TERRAIN_SCALE, camera.y * TERRAIN_SCALE, viewW * TERRAIN_SCALE, viewH * TERRAIN_SCALE,
    0, 0, viewW, viewH);
}

// ---- Live props ------------------------------------------------------------

function drawSoftShadow(ctx, x, y, rx, ry) {
  ctx.fillStyle = 'rgba(20,26,16,0.28)';
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}

function drawPineTree(ctx, x, y, s, snowy) {
  drawSoftShadow(ctx, x + 6 * s, y + 4 * s, 26 * s, 9 * s);
  ctx.fillStyle = '#5a4030';
  ctx.fillRect(x - 3 * s, y - 16 * s, 6 * s, 18 * s);
  const tiers = snowy ? ['#2e5240', '#38614c', '#43735a'] : ['#2c5a34', '#357040', '#40854c'];
  for (let i = 0; i < 3; i++) {
    const w = (40 - i * 9) * s, top = y - (34 + i * 26) * s;
    ctx.fillStyle = tiers[i];
    ctx.beginPath();
    ctx.moveTo(x - w / 2, top + 34 * s);
    ctx.lineTo(x, top);
    ctx.lineTo(x + w / 2, top + 34 * s);
    ctx.closePath(); ctx.fill();
    if (snowy) {
      ctx.fillStyle = 'rgba(240,246,252,0.9)';
      ctx.beginPath();
      ctx.moveTo(x - w * 0.22, top + 15 * s);
      ctx.lineTo(x, top);
      ctx.lineTo(x + w * 0.22, top + 15 * s);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawOakTree(ctx, x, y, s, seed) {
  drawSoftShadow(ctx, x + 8 * s, y + 5 * s, 34 * s, 11 * s);
  ctx.strokeStyle = '#5f4630';
  ctx.lineWidth = 7 * s;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.sin(seed) * 6 * s, y - 34 * s); ctx.stroke();
  ctx.lineWidth = 1;
  const blobs = [[0, -58, 30], [-24, -42, 22], [24, -44, 23], [-8, -74, 20], [14, -70, 18]];
  const greens = ['#4d8a3c', '#5b9a45', '#6cab52', '#548f40', '#65a34c'];
  blobs.forEach(([dx, dy, r], i) => {
    ctx.fillStyle = greens[i % greens.length];
    ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = 'rgba(214,120,60,0.85)'; // emberfruit in the canopy
  for (let i = 0; i < 6; i++) {
    const a = seed + i * 2.4;
    ctx.beginPath(); ctx.arc(x + Math.cos(a) * 24 * s, y - 52 * s + Math.sin(a) * 16 * s, 2.6 * s, 0, Math.PI * 2); ctx.fill();
  }
}

function drawHouse(ctx, x, y, s, roofColor, nightFactor, seed) {
  const w = 74 * s, h = 52 * s;
  drawSoftShadow(ctx, x + 8 * s, y + 6 * s, w * 0.62, 13 * s);
  ctx.fillStyle = '#e8dcc4'; // plaster walls
  ctx.fillRect(x - w / 2, y - h, w, h);
  ctx.fillStyle = 'rgba(120,90,60,0.35)';
  ctx.fillRect(x - w / 2, y - 9 * s, w, 9 * s);
  ctx.strokeStyle = '#8a6f4d'; // timber beams
  ctx.lineWidth = 3 * s;
  ctx.strokeRect(x - w / 2, y - h, w, h);
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y - h); ctx.lineTo(x + w / 2, y);
  ctx.moveTo(x + w / 2, y - h); ctx.lineTo(x - w / 2, y);
  ctx.stroke();
  ctx.lineWidth = 1;
  // Roof: a fat triangle with a ridge highlight.
  ctx.fillStyle = roofColor;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.62, y - h + 4 * s);
  ctx.lineTo(x, y - h - 40 * s);
  ctx.lineTo(x + w * 0.62, y - h + 4 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.moveTo(x, y - h - 40 * s);
  ctx.lineTo(x + w * 0.62, y - h + 4 * s);
  ctx.lineTo(x + w * 0.3, y - h + 4 * s);
  ctx.closePath(); ctx.fill();
  // Door and glowing windows.
  ctx.fillStyle = '#6b4a2c';
  ctx.fillRect(x - 8 * s, y - 28 * s, 16 * s, 28 * s);
  ctx.fillStyle = nightFactor > 0.25 ? '#ffd97a' : '#7fa8bd';
  ctx.fillRect(x - w / 2 + 9 * s, y - h + 14 * s, 13 * s, 13 * s);
  ctx.fillRect(x + w / 2 - 22 * s, y - h + 14 * s, 13 * s, 13 * s);
  if (nightFactor > 0.25) {
    const glow = ctx.createRadialGradient(x, y - h / 2, 4, x, y - h / 2, 70 * s);
    glow.addColorStop(0, 'rgba(255,205,110,' + (0.28 * nightFactor) + ')');
    glow.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y - h / 2, 70 * s, 0, Math.PI * 2); ctx.fill();
  }
  // Chimney.
  ctx.fillStyle = '#9a8d7c';
  ctx.fillRect(x + w * 0.24 + Math.sin(seed) * 3, y - h - 34 * s, 11 * s, 22 * s);
}

function drawMountain(ctx, x, y, s, seed) {
  const w = 150 * s, h = 128 * s;
  drawSoftShadow(ctx, x + 14 * s, y + 8 * s, w * 0.55, 18 * s);
  const snowy = biomeAt(x, y) === 'snow' || y < 900;
  ctx.fillStyle = snowy ? '#8fa5ba' : '#7d7468';
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y); ctx.lineTo(x - w * 0.08, y - h); ctx.lineTo(x + w / 2, y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = snowy ? '#71879e' : '#655c50'; // shaded face
  ctx.beginPath();
  ctx.moveTo(x - w * 0.08, y - h); ctx.lineTo(x + w / 2, y); ctx.lineTo(x + w * 0.06, y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.92)'; // snow cap
  ctx.beginPath();
  const capY = y - h * 0.72;
  ctx.moveTo(x - w * 0.24, capY);
  ctx.lineTo(x - w * 0.08, y - h);
  ctx.lineTo(x + w * 0.1, capY + Math.sin(seed) * 4);
  ctx.lineTo(x + w * 0.02, capY + 12 * s);
  ctx.lineTo(x - w * 0.12, capY + 8 * s);
  ctx.closePath(); ctx.fill();
}

function drawShrine(ctx, x, y, time, discovered) {
  drawSoftShadow(ctx, x + 4, y + 4, 30, 10);
  ctx.fillStyle = '#8d8578';
  ctx.fillRect(x - 26, y - 8, 52, 10); // plinth
  ctx.fillRect(x - 22, y - 58, 9, 52); // pillars
  ctx.fillRect(x + 13, y - 58, 9, 52);
  ctx.fillRect(x - 28, y - 68, 56, 11); // lintel
  const bob = Math.sin(time * 2.2 + x) * 4;
  const glow = ctx.createRadialGradient(x, y - 34 + bob, 2, x, y - 34 + bob, 44);
  glow.addColorStop(0, discovered ? 'rgba(255,170,70,0.75)' : 'rgba(160,170,190,0.4)');
  glow.addColorStop(1, 'rgba(255,140,50,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y - 34 + bob, 44, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = discovered ? '#ffb347' : '#aab4c4'; // floating ember crystal
  ctx.beginPath();
  ctx.moveTo(x, y - 50 + bob); ctx.lineTo(x + 9, y - 34 + bob);
  ctx.lineTo(x, y - 18 + bob); ctx.lineTo(x - 9, y - 34 + bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.moveTo(x, y - 50 + bob); ctx.lineTo(x + 4, y - 34 + bob); ctx.lineTo(x, y - 26 + bob);
  ctx.closePath(); ctx.fill();
}

function drawLamp(ctx, x, y, nightFactor) {
  ctx.fillStyle = '#4c4238';
  ctx.fillRect(x - 2, y - 34, 4, 34);
  ctx.fillRect(x - 7, y - 44, 14, 12);
  ctx.fillStyle = nightFactor > 0.2 ? '#ffd97a' : '#cfd8dc';
  ctx.fillRect(x - 4, y - 41, 8, 7);
  if (nightFactor > 0.2) {
    const glow = ctx.createRadialGradient(x, y - 38, 2, x, y - 38, 58);
    glow.addColorStop(0, 'rgba(255,210,120,' + (0.4 * nightFactor) + ')');
    glow.addColorStop(1, 'rgba(255,210,120,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y - 38, 58, 0, Math.PI * 2); ctx.fill();
  }
}

// Draw one prop at screen position (x, y). Kinds come from world-gen.
function drawProp(ctx, prop, screenX, screenY, time, nightFactor, discoveredShrines) {
  const s = prop.s;
  switch (prop.kind) {
    case 'pine': drawPineTree(ctx, screenX, screenY, s, false); break;
    case 'snowPine': drawPineTree(ctx, screenX, screenY, s, true); break;
    case 'oak': drawOakTree(ctx, screenX, screenY, s, prop.seed); break;
    case 'house': drawHouse(ctx, screenX, screenY, s, prop.roof, nightFactor, prop.seed); break;
    case 'mountain': drawMountain(ctx, screenX, screenY, s, prop.seed); break;
    case 'shrine': drawShrine(ctx, screenX, screenY, time, discoveredShrines.has(prop.id)); break;
    case 'lamp': drawLamp(ctx, screenX, screenY, nightFactor); break;
    case 'cactus': {
      drawSoftShadow(ctx, screenX + 4 * s, screenY + 3 * s, 16 * s, 6 * s);
      ctx.fillStyle = '#4a7d4f';
      ctx.beginPath(); ctx.ellipse(screenX, screenY - 26 * s, 10 * s, 28 * s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(screenX - 17 * s, screenY - 30 * s, 6 * s, 15 * s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(screenX + 17 * s, screenY - 38 * s, 6 * s, 17 * s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e87a9a';
      ctx.beginPath(); ctx.arc(screenX, screenY - 54 * s, 4 * s, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'rock': case 'duneRock': case 'basalt': {
      drawSoftShadow(ctx, screenX + 4 * s, screenY + 3 * s, 22 * s, 7 * s);
      ctx.fillStyle = prop.kind === 'basalt' ? '#3d3230' : prop.kind === 'duneRock' ? '#b08d57' : '#8d8578';
      ctx.beginPath();
      ctx.moveTo(screenX - 22 * s, screenY);
      ctx.lineTo(screenX - 12 * s, screenY - 22 * s);
      ctx.lineTo(screenX + 4 * s, screenY - 30 * s);
      ctx.lineTo(screenX + 22 * s, screenY - 12 * s);
      ctx.lineTo(screenX + 20 * s, screenY);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.beginPath();
      ctx.moveTo(screenX - 12 * s, screenY - 22 * s);
      ctx.lineTo(screenX + 4 * s, screenY - 30 * s);
      ctx.lineTo(screenX + 8 * s, screenY - 8 * s);
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'iceCrystal': {
      const glow = ctx.createRadialGradient(screenX, screenY - 18 * s, 2, screenX, screenY - 18 * s, 36 * s);
      glow.addColorStop(0, 'rgba(150,215,255,0.5)');
      glow.addColorStop(1, 'rgba(150,215,255,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(screenX, screenY - 18 * s, 36 * s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#a8dcf5';
      for (const [dx, h] of [[-10, 26], [0, 42], [11, 30]]) {
        ctx.beginPath();
        ctx.moveTo(screenX + (dx - 6) * s, screenY);
        ctx.lineTo(screenX + dx * s, screenY - h * s);
        ctx.lineTo(screenX + (dx + 6) * s, screenY);
        ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'lava': {
      const pulse = 0.75 + Math.sin(time * 2.4 + prop.seed) * 0.25;
      const blob = (rx, ry, wobble) => {
        ctx.beginPath();
        for (let i = 0; i <= 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          const r = 1 + Math.sin(prop.seed + i * 2.39) * wobble;
          const px = screenX + Math.cos(a) * rx * r;
          const py = screenY + Math.sin(a) * ry * r;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath(); ctx.fill();
      };
      ctx.fillStyle = '#2a1a16';
      blob(40 * s, 21 * s, 0.22);
      ctx.fillStyle = 'rgba(255,' + Math.floor(90 + 60 * pulse) + ',30,0.95)';
      blob(31 * s, 15.5 * s, 0.26);
      ctx.fillStyle = 'rgba(255,205,90,0.95)';
      blob(16 * s, 7.5 * s, 0.3);
      break;
    }
    case 'ruin': {
      drawSoftShadow(ctx, screenX + 5 * s, screenY + 4 * s, 24 * s, 8 * s);
      ctx.fillStyle = '#6b5a52';
      ctx.fillRect(screenX - 11 * s, screenY - 74 * s, 22 * s, 74 * s);
      ctx.fillStyle = '#7d6a60';
      ctx.fillRect(screenX - 15 * s, screenY - 84 * s, 30 * s, 12 * s);
      ctx.fillRect(screenX - 15 * s, screenY - 10 * s, 30 * s, 10 * s);
      ctx.strokeStyle = 'rgba(255,120,45,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(screenX - 6 * s, screenY - 66 * s);
      ctx.lineTo(screenX + 3 * s, screenY - 40 * s);
      ctx.lineTo(screenX - 4 * s, screenY - 16 * s);
      ctx.stroke();
      ctx.lineWidth = 1;
      break;
    }
    case 'flowers': {
      const colors = ['#e87a9a', '#f2c14e', '#ffffff', '#b48ce8', '#f28c5a'];
      for (let i = 0; i < 7; i++) {
        const a = prop.seed + i * 2.7;
        ctx.fillStyle = colors[i % colors.length];
        ctx.beginPath();
        ctx.arc(screenX + Math.cos(a) * 16 * s, screenY + Math.sin(a) * 8 * s, 3 * s, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'bush': {
      drawSoftShadow(ctx, screenX + 3 * s, screenY + 3 * s, 20 * s, 6 * s);
      ctx.fillStyle = '#4d7d3c';
      for (const [dx, dy, r] of [[-12, -8, 13], [2, -14, 16], [15, -7, 12]]) {
        ctx.beginPath(); ctx.arc(screenX + dx * s, screenY + dy * s, r * s, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#c94f4f';
      for (let i = 0; i < 5; i++) {
        const a = prop.seed + i * 1.9;
        ctx.beginPath(); ctx.arc(screenX + Math.cos(a) * 14 * s, screenY - 10 * s + Math.sin(a) * 6 * s, 2.4 * s, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
  }
}

// Collectibles floating in the world: shards, sun crystals, chests, vistas.
function drawShardPickup(ctx, x, y, time, seed) {
  const bob = Math.sin(time * 3 + seed) * 5;
  const glow = ctx.createRadialGradient(x, y - 16 + bob, 2, x, y - 16 + bob, 34);
  glow.addColorStop(0, 'rgba(255,170,70,0.8)');
  glow.addColorStop(1, 'rgba(255,140,50,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y - 16 + bob, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.moveTo(x, y - 32 + bob); ctx.lineTo(x + 8, y - 16 + bob);
  ctx.lineTo(x, y - 2 + bob); ctx.lineTo(x - 8, y - 16 + bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffe3ae';
  ctx.beginPath();
  ctx.moveTo(x, y - 32 + bob); ctx.lineTo(x + 3.5, y - 16 + bob); ctx.lineTo(x, y - 8 + bob);
  ctx.closePath(); ctx.fill();
}

function drawChest(ctx, x, y, opened, time) {
  drawSoftShadow(ctx, x + 3, y + 3, 24, 8);
  if (!opened) {
    const glow = ctx.createRadialGradient(x, y - 14, 2, x, y - 14, 42);
    glow.addColorStop(0, 'rgba(255,215,110,' + (0.35 + Math.sin(time * 3) * 0.12) + ')');
    glow.addColorStop(1, 'rgba(255,215,110,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y - 14, 42, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(x - 20, y - 22, 40, 22);
  ctx.fillStyle = opened ? '#5f3f24' : '#8f6238';
  ctx.beginPath();
  ctx.ellipse(x, y - 22, 20, opened ? 4 : 11, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#d9a441';
  ctx.fillRect(x - 3, y - 26, 6, 12);
  ctx.fillRect(x - 20, y - 14, 40, 4);
}

function drawVistaMarker(ctx, x, y, claimed, time) {
  ctx.strokeStyle = claimed ? 'rgba(140,220,160,0.9)' : 'rgba(255,240,190,0.95)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(x, y, 34, 17, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1;
  ctx.fillStyle = '#5a4632';
  ctx.fillRect(x - 1.5, y - 52, 3, 52);
  const wave = Math.sin(time * 4 + x) * 3;
  ctx.fillStyle = claimed ? '#5fae72' : '#e8b84b';
  ctx.beginPath();
  ctx.moveTo(x + 1, y - 52);
  ctx.lineTo(x + 26, y - 46 + wave);
  ctx.lineTo(x + 1, y - 38);
  ctx.closePath(); ctx.fill();
}

// Day-cycle tint: dawn gold, noon clear, dusk ember, night blue.
// timeOfDay runs 0..1 with 0.30 = morning, 0.50 = noon, 0.72 = dusk.
function daylightTint(timeOfDay) {
  const stops = [
    [0.00, [16, 22, 58, 0.52]],   // deep night
    [0.24, [30, 34, 72, 0.42]],   // pre-dawn
    [0.32, [255, 166, 88, 0.20]], // dawn gold
    [0.42, [255, 240, 210, 0.0]], // morning clear
    [0.58, [255, 244, 214, 0.0]], // afternoon clear
    [0.70, [255, 138, 66, 0.24]], // dusk ember
    [0.78, [72, 48, 96, 0.38]],   // twilight
    [0.88, [16, 22, 58, 0.52]],   // night
    [1.00, [16, 22, 58, 0.52]],
  ];
  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, c0] = stops[i], [t1, c1] = stops[i + 1];
    if (timeOfDay >= t0 && timeOfDay <= t1) {
      const f = (timeOfDay - t0) / (t1 - t0);
      const rgba = c0.map((v, k) => lerpValue(v, c1[k], f));
      return { css: 'rgba(' + Math.round(rgba[0]) + ',' + Math.round(rgba[1]) + ',' +
                     Math.round(rgba[2]) + ',' + rgba[3].toFixed(3) + ')',
               night: clampValue(rgba[3] / 0.52, 0, 1) };
    }
  }
  return { css: 'rgba(0,0,0,0)', night: 0 };
}

function drawDaylightOverlay(ctx, viewW, viewH, timeOfDay) {
  const tint = daylightTint(timeOfDay);
  if (tint.css !== 'rgba(0,0,0,0)') {
    ctx.fillStyle = tint.css;
    ctx.fillRect(0, 0, viewW, viewH);
  }
  // Soft vignette to frame the distance.
  const vignette = ctx.createRadialGradient(viewW / 2, viewH / 2, viewH * 0.42, viewW / 2, viewH / 2, viewH * 0.95);
  vignette.addColorStop(0, 'rgba(10,8,6,0)');
  vignette.addColorStop(1, 'rgba(10,8,6,0.34)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, viewW, viewH);
  return tint.night;
}
