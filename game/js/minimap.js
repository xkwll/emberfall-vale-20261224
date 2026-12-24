// Emberfall Vale — navigation: the circular minimap, the full parchment
// map with fast-travel shrines, and the compass strip along the top.

function drawMinimap(ctx, G, viewW) {
  const radius = 86;
  const cx = viewW - radius - 22, cy = radius + 22;
  const range = 1250; // world pixels shown across the minimap diameter
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.clip();
  // Real terrain, cropped around the traveller.
  ctx.drawImage(G.terrain,
    (G.player.x - range / 2) * TERRAIN_SCALE, (G.player.y - range / 2) * TERRAIN_SCALE,
    range * TERRAIN_SCALE, range * TERRAIN_SCALE,
    cx - radius, cy - radius, radius * 2, radius * 2);
  ctx.fillStyle = 'rgba(20,16,10,0.14)';
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  const toMap = (wx, wy) => [
    cx + (wx - G.player.x) / range * radius * 2,
    cy + (wy - G.player.y) / range * radius * 2,
  ];
  // Landmarks and shrines in range.
  for (const lm of LANDMARKS) {
    const [mx, my] = toMap(lm.x, lm.y);
    if (Math.hypot(mx - cx, my - cy) > radius - 8) continue;
    ctx.fillStyle = '#fff3cf';
    ctx.strokeStyle = '#5a4020';
    ctx.beginPath(); ctx.arc(mx, my, 4.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  for (const shard of G.world.shards) {
    if (shard.taken) continue;
    const [mx, my] = toMap(shard.x, shard.y);
    if (Math.hypot(mx - cx, my - cy) > radius - 6) continue;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(mx, my, 2.4, 0, Math.PI * 2); ctx.fill();
  }
  // Quest marker, pinned to the rim when far away.
  const marker = questMarkerPosition(G);
  if (marker) {
    let [mx, my] = toMap(marker.x, marker.y);
    const d = Math.hypot(mx - cx, my - cy);
    if (d > radius - 14) {
      mx = cx + (mx - cx) / d * (radius - 14);
      my = cy + (my - cy) / d * (radius - 14);
    }
    const pulse = 1 + Math.sin(G.time * 5) * 0.22;
    ctx.fillStyle = '#ffd94d';
    ctx.strokeStyle = '#7a5210';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(mx, my - 9 * pulse); ctx.lineTo(mx + 6.5 * pulse, my);
    ctx.lineTo(mx, my + 9 * pulse); ctx.lineTo(mx - 6.5 * pulse, my);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 1;
  }
  // The traveller as an arrow.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(G.player.facing + Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#27655f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -10); ctx.lineTo(6.5, 7); ctx.lineTo(0, 3.4); ctx.lineTo(-6.5, 7);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  // Brass ring and north mark.
  ctx.strokeStyle = '#c9a24d';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(cx, cy, radius + 2, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(60,42,20,0.9)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(cx, cy, radius + 5, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1;
  ctx.fillStyle = '#3a2a12';
  ctx.beginPath(); ctx.arc(cx, cy - radius - 4, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', cx, cy - radius + 0.5);
  // Biome name under the minimap.
  ctx.font = 'italic 14px Georgia, serif';
  ctx.fillStyle = 'rgba(24,18,12,0.72)';
  const biomeLabel = biomeName(biomeAt(G.player.x, G.player.y));
  const labelW = ctx.measureText(biomeLabel).width + 20;
  ctx.beginPath(); ctx.roundRect(cx - labelW / 2, cy + radius + 12, labelW, 22, 10); ctx.fill();
  ctx.fillStyle = '#ffe9b8';
  ctx.fillText(biomeLabel, cx, cy + radius + 27.5);
}

function fullMapRect(viewW, viewH) {
  const size = Math.min(viewW, viewH) - 92;
  return { x: (viewW - size) / 2, y: (viewH - size) / 2 + 8, size };
}

function drawFullMap(ctx, G, viewW, viewH) {
  ctx.fillStyle = 'rgba(14,10,8,0.78)';
  ctx.fillRect(0, 0, viewW, viewH);
  const rect = fullMapRect(viewW, viewH);
  // Parchment frame.
  ctx.fillStyle = '#e6d3a3';
  ctx.beginPath(); ctx.roundRect(rect.x - 16, rect.y - 46, rect.size + 32, rect.size + 78, 14); ctx.fill();
  ctx.strokeStyle = '#8a6a34';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(rect.x - 16, rect.y - 46, rect.size + 32, rect.size + 78, 14); ctx.stroke();
  ctx.lineWidth = 1;
  ctx.fillStyle = '#4a3418';
  ctx.font = 'bold 25px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('THE EMBERFALL VALE', viewW / 2, rect.y - 14);
  // The whole valley, painted from the same terrain the traveller walks.
  ctx.save();
  ctx.beginPath(); ctx.roundRect(rect.x, rect.y, rect.size, rect.size, 8); ctx.clip();
  ctx.drawImage(G.terrain, 0, 0, WORLD_W * TERRAIN_SCALE, WORLD_H * TERRAIN_SCALE,
                rect.x, rect.y, rect.size, rect.size);
  ctx.fillStyle = 'rgba(230,205,150,0.16)';
  ctx.fillRect(rect.x, rect.y, rect.size, rect.size);
  const toMap = (wx, wy) => [rect.x + wx / WORLD_W * rect.size, rect.y + wy / WORLD_H * rect.size];

  // Biome names lettered across their lands.
  ctx.font = 'italic bold 17px Georgia, serif';
  ctx.fillStyle = 'rgba(58,42,20,0.85)';
  const biomeLabels = [
    ['Frostpeak Snowfield', 2400, 520], ['Pinewood', 900, 2100],
    ['Emberfall Meadows', 1750, 3650], ['Sunspire Desert', 3850, 2050],
    ['Ember Coast', 3360, 4560],
  ];
  for (const [label, wx, wy] of biomeLabels) {
    const [mx, my] = toMap(wx, wy);
    ctx.fillText(label, mx, my);
  }
  // Dashed route from the traveller to the quest marker.
  const marker = questMarkerPosition(G);
  if (marker) {
    const [px, py] = toMap(G.player.x, G.player.y);
    const [mx, my] = toMap(marker.x, marker.y);
    ctx.strokeStyle = 'rgba(180,60,30,0.9)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([8, 7]);
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(mx, my); ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineWidth = 1;
    const pulse = 1 + Math.sin(G.time * 5) * 0.2;
    ctx.fillStyle = '#ffd94d';
    ctx.strokeStyle = '#7a5210';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mx, my - 13 * pulse); ctx.lineTo(mx + 9 * pulse, my);
    ctx.lineTo(mx, my + 13 * pulse); ctx.lineTo(mx - 9 * pulse, my);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 1;
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillStyle = '#7a2c10';
    ctx.fillText(marker.label, mx, my - 20);
  }
  // Landmarks: house glyph, name, and shrine state.
  for (const lm of LANDMARKS) {
    const [mx, my] = toMap(lm.x, lm.y);
    ctx.fillStyle = lm.id === 'cinder' ? '#8a2c18' : '#6b4a2c';
    ctx.beginPath();
    ctx.moveTo(mx - 10, my + 7); ctx.lineTo(mx, my - 11); ctx.lineTo(mx + 10, my + 7);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(mx - 7, my + 2, 14, 8);
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillStyle = '#33240f';
    ctx.fillText(lm.name, mx, my + 27);
    const shrine = shrineFor(lm);
    const [sx, sy] = toMap(shrine.x, shrine.y);
    const discovered = G.discoveredShrines.has(lm.id);
    ctx.fillStyle = discovered ? '#ffb347' : 'rgba(120,120,130,0.8)';
    ctx.strokeStyle = '#5a4020';
    ctx.beginPath();
    ctx.moveTo(sx, sy - 8); ctx.lineTo(sx + 5.5, sy); ctx.lineTo(sx, sy + 8); ctx.lineTo(sx - 5.5, sy);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // Claimed vistas as small green flags.
  for (const vista of G.world.vistas) {
    if (!vista.claimed) continue;
    const [mx, my] = toMap(vista.x, vista.y);
    ctx.fillStyle = '#4a8c5a';
    ctx.beginPath();
    ctx.moveTo(mx, my - 9); ctx.lineTo(mx + 10, my - 5); ctx.lineTo(mx, my - 1);
    ctx.closePath(); ctx.fill();
  }
  // The traveller.
  const [px, py] = toMap(G.player.x, G.player.y);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(G.player.facing + Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#27655f';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, -13); ctx.lineTo(8.5, 9); ctx.lineTo(0, 4.4); ctx.lineTo(-8.5, 9);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();

  // Footer: collection counts and how to travel.
  const shardsLeft = G.world.shards.filter((s) => !s.taken).length;
  const vistasDone = G.world.vistas.filter((v) => v.claimed).length;
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = '#4a3418';
  ctx.textAlign = 'center';
  ctx.fillText('Ember shards ' + G.player.shards + '/40  ·  Vistas ' + vistasDone + '/12  ·  ' +
               'Shrines ' + G.discoveredShrines.size + '/6   —   click a lit shrine to fast-travel · M or Esc to close',
               viewW / 2, rect.y + rect.size + 24);
  if (shardsLeft === 0) ctx.fillText('Every ember shard found. The valley glows.', viewW / 2, rect.y - 14);
}

// Clicking a discovered shrine on the full map fast-travels there.
function handleMapClick(G, mouseX, mouseY, viewW, viewH) {
  const rect = fullMapRect(viewW, viewH);
  for (const lm of LANDMARKS) {
    if (!G.discoveredShrines.has(lm.id)) continue;
    const shrine = shrineFor(lm);
    const sx = rect.x + shrine.x / WORLD_W * rect.size;
    const sy = rect.y + shrine.y / WORLD_H * rect.size;
    if (Math.hypot(mouseX - sx, mouseY - sy) < 30) {
      G.player.x = shrine.x + 30;
      G.player.y = shrine.y + 46;
      G.player.vx = 0; G.player.vy = 0;
      if (G.player.mounted) { G.player.steed.x = G.player.x; G.player.steed.y = G.player.y; }
      G.mode = 'play';
      sfxMountCall();
      spawnParticles(G, G.player.x, G.player.y - 20, 40, '#ffb347', 200, 1.1, 4, -110);
      banner(G, lm.name, lm.blurb);
      return true;
    }
  }
  return false;
}

// Compass strip: cardinal points slide by as you turn; the quest diamond
// and nearest landmark ride along it.
function drawCompassStrip(ctx, G, viewW) {
  const w = 430, h = 34;
  const x0 = viewW / 2 - w / 2, y0 = 14;
  ctx.fillStyle = 'rgba(24,18,12,0.72)';
  ctx.beginPath(); ctx.roundRect(x0, y0, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(201,162,77,0.8)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x0, y0, w, h, 16); ctx.stroke();
  ctx.lineWidth = 1;

  const heading = Math.atan2(Math.sin(G.player.facing), Math.cos(G.player.facing));
  const bearingOf = (angle) => { // angle -> compass bearing, north = 0
    let b = angle + Math.PI / 2;
    while (b > Math.PI) b -= Math.PI * 2;
    while (b < -Math.PI) b += Math.PI * 2;
    return b;
  };
  const headBearing = bearingOf(heading);
  const pxPerRad = w / 2.4;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x0 + 4, y0 + 2, w - 8, h - 4, 14); ctx.clip();
  const cardinals = [[0, 'N'], [Math.PI / 4, 'NE'], [Math.PI / 2, 'E'], [3 * Math.PI / 4, 'SE'],
                     [Math.PI, 'S'], [-3 * Math.PI / 4, 'SW'], [-Math.PI / 2, 'W'], [-Math.PI / 4, 'NW']];
  ctx.textAlign = 'center';
  for (const [bearing, label] of cardinals) {
    let diff = bearing - headBearing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const x = viewW / 2 + diff * pxPerRad;
    if (x < x0 + 12 || x > x0 + w - 12) continue;
    ctx.font = label.length === 1 ? 'bold 16px Georgia, serif' : 'bold 12px Georgia, serif';
    ctx.fillStyle = label === 'N' ? '#ffd94d' : '#e8dcc0';
    ctx.fillText(label, x, y0 + 22);
  }
  // Quest marker bearing as a gold diamond.
  const marker = questMarkerPosition(G);
  if (marker) {
    const angle = Math.atan2(marker.y - G.player.y, marker.x - G.player.x);
    let diff = bearingOf(angle) - headBearing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const x = clampValue(viewW / 2 + diff * pxPerRad, x0 + 16, x0 + w - 16);
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.moveTo(x, y0 + 7); ctx.lineTo(x + 6, y0 + 15); ctx.lineTo(x, y0 + 23); ctx.lineTo(x - 6, y0 + 15);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // Centre tick and the clock of the day.
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.moveTo(viewW / 2 - 6, y0 - 2); ctx.lineTo(viewW / 2 + 6, y0 - 2); ctx.lineTo(viewW / 2, y0 + 7);
  ctx.closePath(); ctx.fill();
  const phase = G.timeOfDay < 0.28 ? 'Night' : G.timeOfDay < 0.36 ? 'Dawn' :
                G.timeOfDay < 0.62 ? 'Day' : G.timeOfDay < 0.76 ? 'Dusk' : 'Night';
  ctx.font = 'italic 13px Georgia, serif';
  ctx.fillStyle = 'rgba(24,18,12,0.72)';
  const phaseW = ctx.measureText(phase).width + 18;
  ctx.beginPath(); ctx.roundRect(viewW / 2 - phaseW / 2, y0 + h + 5, phaseW, 20, 9); ctx.fill();
  ctx.fillStyle = '#ffe9b8';
  ctx.textAlign = 'center';
  ctx.fillText(phase, viewW / 2, y0 + h + 19.5);
}
