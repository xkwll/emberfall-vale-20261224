// Emberfall Vale — main loop and presentation: input, camera, HUD, menus,
// dialogue, weather, the day cycle, saving, demo ride and screenshot scenes.
// World, terrain, player, quests, creatures, maps and audio live in their
// own files; this one conducts them.

const SAVE_KEY = 'emberfall-vale-save-v1';

const G = {
  canvas: null, ctx: null, viewW: 1280, viewH: 720,
  mode: 'title', time: 0, timeOfDay: 0.4, nightFactor: 0,
  world: null, terrain: null, solidProps: [],
  player: null, npcs: [], enemies: [],
  particles: [], floaters: [], projectiles: [],
  keys: new Set(),
  mouse: { x: 640, y: 360, worldX: 0, worldY: 0, leftDown: false, rightDown: false },
  camera: { x: 0, y: 0 }, shake: 0,
  questIndex: 0, questProgress: 0, pendingLevelUps: 0, won: false,
  discoveredShrines: new Set(), discoveredLandmarks: new Set(),
  toasts: [], bannerState: null, bossSlam: null,
  dialogue: null, interact: null, buttons: [],
  weather: { kind: 'clear', timer: 30, drops: [] },
  demo: { active: false, dx: 0, dy: 0, sprint: false, waypoints: [], index: 0 },
  shotMode: null, playSeconds: 0, hasSave: false,
};

// ---- Small presentation helpers (used by every other file) -------------------

function toast(G, message) {
  G.toasts.push({ message, life: 4.2 });
  if (G.toasts.length > 4) G.toasts.shift();
  const status = document.getElementById('status');
  if (status) status.textContent = message;
}

function banner(G, title, subtitle) {
  G.bannerState = { title, subtitle: subtitle || '', life: 3.6 };
}

function roundedPanel(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill || 'rgba(24,18,12,0.78)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(201,162,77,0.75)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.stroke();
  ctx.lineWidth = 1;
}

function drawBar(ctx, x, y, w, h, fraction, colorA, colorB, label) {
  ctx.fillStyle = 'rgba(10,8,6,0.82)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
  const fillW = Math.max(0, (w - 4) * clampValue(fraction, 0, 1));
  if (fillW > 2) {
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, colorA);
    grad.addColorStop(1, colorB);
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.roundRect(x + 2, y + 2, fillW, h - 4, (h - 4) / 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath(); ctx.roundRect(x + 2, y + 2, fillW, (h - 4) / 2, (h - 4) / 2); ctx.fill();
  }
  if (label) {
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff6e0';
    ctx.fillText(label, x + w / 2, y + h / 2 + 4.5);
  }
}

// ---- Saving -------------------------------------------------------------------

function saveGame(G) {
  if (G.shotMode || G.demo.active) return;
  try {
    const p = G.player;
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      player: { x: p.x, y: p.y, hp: p.hp, maxHp: p.maxHp, maxStamina: p.maxStamina,
                level: p.level, xp: p.xp, xpNext: p.xpNext, gold: p.gold,
                shards: p.shards, potions: p.potions,
                speedBonus: p.speedBonus, damageBonus: p.damageBonus },
      questIndex: G.questIndex, questProgress: G.questProgress, won: G.won,
      timeOfDay: G.timeOfDay, playSeconds: G.playSeconds,
      takenShards: G.world.shards.filter((s) => s.taken).map((s) => s.id),
      takenCrystals: G.world.crystals.filter((s) => s.taken).map((s) => s.id),
      openedChests: G.world.chests.filter((c) => c.opened).map((c) => c.id),
      claimedVistas: G.world.vistas.filter((v) => v.claimed).map((v) => v.id),
      shrines: [...G.discoveredShrines], landmarks: [...G.discoveredLandmarks],
    }));
    G.hasSave = true;
  } catch (err) { /* storage unavailable: the valley simply forgets */ }
}

function loadGame(G) {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    Object.assign(G.player, data.player);
    G.questIndex = data.questIndex || 0;
    G.questProgress = data.questProgress || 0;
    G.won = !!data.won;
    G.timeOfDay = data.timeOfDay ?? 0.4;
    G.playSeconds = data.playSeconds || 0;
    for (const s of G.world.shards) s.taken = (data.takenShards || []).includes(s.id);
    for (const s of G.world.crystals) s.taken = (data.takenCrystals || []).includes(s.id);
    for (const c of G.world.chests) c.opened = (data.openedChests || []).includes(c.id);
    for (const v of G.world.vistas) v.claimed = (data.claimedVistas || []).includes(v.id);
    G.discoveredShrines = new Set(data.shrines || []);
    G.discoveredLandmarks = new Set(data.landmarks || []);
    return true;
  } catch (err) {
    return false;
  }
}

function resetGame(G) {
  G.world = generateWorld();
  G.solidProps = G.world.props.filter((p) => p.solid > 0);
  G.player = createPlayer();
  G.npcs = createNpcs();
  G.enemies = spawnEnemies();
  G.particles = []; G.floaters = []; G.projectiles = [];
  G.questIndex = 0; G.questProgress = 0; G.pendingLevelUps = 0; G.won = false;
  G.discoveredShrines = new Set(); G.discoveredLandmarks = new Set();
  G.timeOfDay = 0.4; G.playSeconds = 0; G.bossSlam = null;
  snapCameraToPlayer(G);
}

// ---- Camera ---------------------------------------------------------------------

function snapCameraToPlayer(G) {
  G.camera.x = clampValue(G.player.x - G.viewW / 2, 0, Math.max(0, WORLD_W - G.viewW));
  G.camera.y = clampValue(G.player.y - G.viewH / 2, 0, Math.max(0, WORLD_H - G.viewH));
}

function updateCamera(G, dt) {
  const p = G.player;
  const lead = p.mounted ? 105 : 52;
  const targetX = p.x + Math.cos(p.facing) * lead * (p.moving ? 1 : 0.35) - G.viewW / 2;
  const targetY = p.y + Math.sin(p.facing) * lead * (p.moving ? 1 : 0.35) - G.viewH / 2 - 24;
  const ease = clampValue(4.2 * dt, 0, 1);
  G.camera.x = lerpValue(G.camera.x, clampValue(targetX, 0, Math.max(0, WORLD_W - G.viewW)), ease);
  G.camera.y = lerpValue(G.camera.y, clampValue(targetY, 0, Math.max(0, WORLD_H - G.viewH)), ease);
  G.shake = Math.max(0, G.shake - dt * 26);
}

// ---- Interactions and discovery ---------------------------------------------------

function updateInteractions(G) {
  const p = G.player;
  G.interact = null;
  const npc = nearestNpc(G, 92);
  if (npc) G.interact = { kind: 'npc', target: npc, label: 'E — Talk to ' + npc.name };
  if (!G.interact) {
    for (const chest of G.world.chests) {
      if (!chest.opened && distanceBetween(p.x, p.y, chest.x, chest.y) < 76) {
        G.interact = { kind: 'chest', target: chest, label: 'E — Open the chest' };
        break;
      }
    }
  }
  // Shards and sun crystals are gathered by touch.
  const reach = p.mounted ? 58 : 46;
  for (const shard of G.world.shards) {
    if (!shard.taken && distanceBetween(p.x, p.y, shard.x, shard.y) < reach) {
      shard.taken = true;
      p.shards += 1;
      sfxPickupShard();
      spawnParticles(G, shard.x, shard.y - 16, 18, '#ffb347', 130, 0.8, 3.6, -90);
      spawnFloatingText(G, p.x, p.y - 64, 'Ember shard ' + p.shards + '/40', '#ffd97a');
      onQuestEvent(G, 'collect', 'shard');
      saveGame(G);
    }
  }
  for (const crystal of G.world.crystals) {
    if (!crystal.taken && distanceBetween(p.x, p.y, crystal.x, crystal.y) < reach) {
      crystal.taken = true;
      sfxPickupShard();
      spawnParticles(G, crystal.x, crystal.y - 16, 24, '#ffe9a8', 150, 0.9, 4, -90);
      spawnFloatingText(G, p.x, p.y - 64, 'Sun crystal!', '#ffe9a8');
      onQuestEvent(G, 'collect', 'crystal');
      saveGame(G);
    }
  }
  for (const vista of G.world.vistas) {
    if (!vista.claimed && distanceBetween(p.x, p.y, vista.x, vista.y) < 52) {
      vista.claimed = true;
      const done = G.world.vistas.filter((v) => v.claimed).length;
      sfxVistaClaimed();
      gainExperience(G, 30);
      banner(G, 'Vista claimed: ' + vista.name, done + ' of 12 viewpoints · +30 XP');
      spawnParticles(G, vista.x, vista.y - 30, 30, '#a8e8b8', 160, 1.1, 3.6, -80);
      saveGame(G);
    }
  }
  // Shrines wake when you come near; landmarks announce themselves once.
  for (const shrine of SHRINES) {
    if (!G.discoveredShrines.has(shrine.id) &&
        distanceBetween(p.x, p.y, shrine.x, shrine.y) < 110) {
      G.discoveredShrines.add(shrine.id);
      sfxVistaClaimed();
      toast(G, 'Shrine discovered: ' + shrine.name + ' — fast-travel from the map (M).');
      spawnParticles(G, shrine.x, shrine.y - 40, 30, '#ffb347', 170, 1.1, 4, -100);
      saveGame(G);
    }
  }
  const near = nearestLandmark(p.x, p.y);
  if (near.distance < 330 && !G.discoveredLandmarks.has(near.landmark.id)) {
    G.discoveredLandmarks.add(near.landmark.id);
    banner(G, near.landmark.name, near.landmark.blurb);
    saveGame(G);
  }
}

function performInteraction(G) {
  if (!G.interact) return;
  const { kind, target } = G.interact;
  if (kind === 'npc') openDialogue(G, target);
  if (kind === 'chest') {
    target.opened = true;
    G.player.gold += target.gold;
    G.player.potions += 1;
    sfxChestOpen();
    spawnParticles(G, target.x, target.y - 20, 34, '#ffd94d', 190, 1, 4, 160);
    banner(G, 'Chest opened', '+' + target.gold + ' gold · +1 potion');
    saveGame(G);
  }
}

function openDialogue(G, npc) {
  const quest = currentQuest(G);
  const isQuestTalk = quest && quest.type === 'talk' && quest.npc === npc.id;
  G.dialogue = {
    npc,
    lines: isQuestTalk ? quest.completeLines : npc.lines,
    index: 0,
    completesQuest: isQuestTalk,
  };
  G.mode = 'dialogue';
  sfxDialogueBlip();
}

function advanceDialogue(G) {
  if (!G.dialogue) return;
  G.dialogue.index += 1;
  sfxDialogueBlip();
  if (G.dialogue.index < G.dialogue.lines.length) return;
  const finished = G.dialogue;
  G.dialogue = null;
  G.mode = 'play';
  if (finished.completesQuest) onQuestEvent(G, 'talk', finished.npc.id);
  if (G.pendingLevelUps > 0) G.mode = 'levelup';
}

function onPlayerDeath(G) {
  G.mode = 'dead';
  G.player.mounted = false;
  sfxBossRoar();
  spawnParticles(G, G.player.x, G.player.y - 24, 46, '#e85a4a', 230, 1.2, 4.4, 200);
}

function respawnPlayer(G) {
  const p = G.player;
  const lost = Math.floor(p.gold * 0.1);
  p.gold -= lost;
  p.hp = p.maxHp;
  p.stamina = p.maxStamina;
  const near = nearestLandmark(p.x, p.y).landmark;
  const shrine = shrineFor(near);
  const home = G.discoveredShrines.has(near.id) ? shrine : { x: 650, y: 3960 };
  p.x = home.x + 30; p.y = home.y + 50;
  p.vx = 0; p.vy = 0;
  G.mode = 'play';
  snapCameraToPlayer(G);
  banner(G, 'The ember rekindles you', lost > 0 ? 'You dropped ' + lost + ' gold on the road.' : 'Back on your feet.');
  saveGame(G);
}

// ---- Weather ------------------------------------------------------------------------

function updateWeather(G, dt) {
  const weather = G.weather;
  weather.timer -= dt;
  if (weather.timer <= 0) {
    weather.timer = 42 + Math.random() * 40;
    const biome = biomeAt(G.player.x, G.player.y);
    const roll = Math.random();
    if (biome === 'snow') weather.kind = roll < 0.75 ? 'snow' : 'clear';
    else if (biome === 'ember') weather.kind = roll < 0.8 ? 'ash' : 'clear';
    else if (biome === 'desert') weather.kind = roll < 0.55 ? 'sand' : 'clear';
    else weather.kind = roll < 0.42 ? 'rain' : 'clear';
  }
  const wanted = weather.kind === 'clear' ? 0 : 150;
  while (weather.drops.length < wanted) {
    weather.drops.push({ x: Math.random() * G.viewW, y: Math.random() * G.viewH,
                         speed: 0.6 + Math.random() * 0.8, drift: Math.random() * Math.PI * 2 });
  }
  weather.drops.length = Math.min(weather.drops.length, Math.max(wanted, weather.drops.length - 2));
  for (const drop of weather.drops) {
    if (weather.kind === 'rain') { drop.y += 620 * drop.speed * dt; drop.x += 130 * dt; }
    else if (weather.kind === 'snow') { drop.y += 74 * drop.speed * dt; drop.x += Math.sin(G.time * 1.6 + drop.drift) * 34 * dt; }
    else if (weather.kind === 'ash') { drop.y += 46 * drop.speed * dt; drop.x += (26 + Math.sin(G.time + drop.drift) * 22) * dt; }
    else if (weather.kind === 'sand') { drop.x += 430 * drop.speed * dt; drop.y += Math.sin(G.time * 3 + drop.drift) * 26 * dt; }
    if (drop.y > G.viewH + 8) { drop.y = -8; drop.x = Math.random() * G.viewW; }
    if (drop.x > G.viewW + 8) { drop.x = -8; drop.y = Math.random() * G.viewH; }
    if (drop.x < -8) drop.x = G.viewW + 8;
  }
}

function drawWeather(ctx, G) {
  const kind = G.weather.kind;
  if (kind === 'clear') return;
  if (kind === 'rain') {
    ctx.strokeStyle = 'rgba(170,205,235,0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (const drop of G.weather.drops) {
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(drop.x - 4, drop.y + 15);
    }
    ctx.stroke();
    ctx.lineWidth = 1;
  } else {
    ctx.fillStyle = kind === 'snow' ? 'rgba(255,255,255,0.92)'
      : kind === 'ash' ? 'rgba(255,150,80,0.8)' : 'rgba(232,196,126,0.75)';
    for (const drop of G.weather.drops) {
      ctx.beginPath();
      ctx.arc(drop.x, drop.y, kind === 'snow' ? 2.6 : 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// ---- Demo ride: the steed follows the ember road on its own ---------------------------

function startDemoRide(G) {
  G.demo.active = true;
  G.demo.waypoints = [
    ...ROADS[0], ...ROADS[2].slice(1), ...ROADS[3].slice(1),
    [3550, 650], [3020, 820], [2438, 1020], [1760, 1180], ...ROADS[1].slice().reverse(),
  ];
  G.demo.index = 0;
  if (!G.player.mounted) toggleMount(G);
  toast(G, 'Demo ride: the steed follows the ember road. Press T to take the reins.');
}

function updateDemoRide(G) {
  const demo = G.demo;
  const [tx, ty] = demo.waypoints[demo.index % demo.waypoints.length];
  const dist = distanceBetween(G.player.x, G.player.y, tx, ty);
  if (dist < 90) demo.index += 1;
  demo.dx = (tx - G.player.x) / Math.max(dist, 1);
  demo.dy = (ty - G.player.y) / Math.max(dist, 1);
  demo.sprint = dist > 420;
  const foe = G.enemies.find((e) => e.hp > 0 &&
    distanceBetween(e.x, e.y, G.player.x, G.player.y) < 120);
  if (foe && G.player.bowCooldown <= 0) {
    G.player.aimAngle = Math.atan2(foe.y - G.player.y, foe.x - G.player.x);
    tryBowShot(G);
  }
}

// ---- Screenshot scenes: real gameplay states, staged for the camera -------------------

function stageShotScene(G, shot) {
  G.shotMode = shot;
  G.mode = 'play';
  const p = G.player;
  G.discoveredShrines = new Set(['emberfall', 'willowford', 'pinewatch', 'sunspire']);
  G.discoveredLandmarks = new Set(['emberfall', 'willowford', 'pinewatch', 'sunspire']);
  p.level = 5; p.maxHp = 148; p.hp = 126; p.gold = 214; p.shards = 17; p.potions = 4;
  p.xp = 120; p.xpNext = 210; p.damageBonus = 10;
  G.world.shards.slice(0, 17).forEach((s) => { s.taken = true; });
  G.world.vistas.slice(0, 5).forEach((v) => { v.claimed = true; });

  if (shot === 'cover') {
    // Golden dusk on the road into Willowford, mounted, quest in hand.
    G.questIndex = 3; G.questProgress = 0;
    p.x = 1470; p.y = 3245; p.facing = -0.62; p.aimAngle = -0.62;
    p.mounted = true; p.steed.summoned = true;
    p.steed.x = p.x; p.steed.y = p.y; p.steed.angle = p.facing;
    G.timeOfDay = 0.685;
    G.weather.kind = 'clear';
    const slime = G.enemies.find((e) => e.type === 'slime');
    slime.x = 1660; slime.y = 3380; slime.homeX = slime.x; slime.homeY = slime.y;
  } else if (shot === 'map') {
    G.questIndex = 4; G.questProgress = 1;
    p.x = 1750; p.y = 3100; p.facing = -Math.PI / 2;
    G.timeOfDay = 0.46;
    G.mode = 'map';
  } else if (shot === 'landmark') {
    // Frostpeak Gate in morning snow, wolves and a wraith ahead.
    G.questIndex = 6; G.questProgress = 0;
    G.discoveredShrines.add('frostpeak');
    G.discoveredLandmarks.add('frostpeak');
    p.x = 3310; p.y = 835; p.facing = -0.72; p.aimAngle = -0.72;
    p.mounted = true; p.steed.summoned = true;
    p.steed.x = p.x; p.steed.y = p.y; p.steed.angle = p.facing;
    G.timeOfDay = 0.4;
    G.weather.kind = 'snow';
    G.weather.timer = 999;
    const wolves = G.enemies.filter((e) => e.type === 'wolf');
    wolves[0].x = 3560; wolves[0].y = 760; wolves[0].homeX = 3560; wolves[0].homeY = 760;
    wolves[1].x = 3640; wolves[1].y = 880; wolves[1].homeX = 3640; wolves[1].homeY = 880;
    const wraith = G.enemies.find((e) => e.type === 'wraith');
    wraith.x = 3490; wraith.y = 560; wraith.homeX = 3490; wraith.homeY = 560;
  } else if (shot === 'quest') {
    // The Cinder Warden mid-slam, wraiths flanking, dusk over the ash.
    G.questIndex = 7; G.questProgress = 0;
    G.discoveredShrines.add('cinder');
    G.discoveredLandmarks.add('cinder');
    p.x = 4120; p.y = 4395; p.facing = -0.85; p.aimAngle = -0.85;
    p.hp = 104;
    G.timeOfDay = 0.73;
    G.weather.kind = 'ash';
    G.weather.timer = 999;
    const boss = G.enemies.find((e) => e.type === 'boss');
    boss.x = 4250; boss.y = 4155; boss.hp = Math.floor(boss.maxHp * 0.68);
    const wraiths = G.enemies.filter((e) => e.type === 'wraith');
    wraiths[0].x = 4040; wraiths[0].y = 4080; wraiths[0].homeX = 4040; wraiths[0].homeY = 4080;
    wraiths[1].x = 4470; wraiths[1].y = 4090; wraiths[1].homeX = 4470; wraiths[1].homeY = 4090;
    G.bossSlam = { x: 4170, y: 4300, timer: 0.42 };
  }
  snapCameraToPlayer(G);
  // Centre the staged subject a little better than the follow camera would.
  if (shot === 'cover') { G.camera.x = 1020; G.camera.y = 2880; }
  if (shot === 'landmark') { G.camera.x = 2780; G.camera.y = 370; }
  if (shot === 'quest') { G.camera.x = 3520; G.camera.y = 3860; }
}

// ---- HUD --------------------------------------------------------------------------------

function drawHud(ctx, G) {
  const p = G.player;
  // Traveller plate, top-left.
  roundedPanel(ctx, 16, 14, 308, 96);
  const portrait = ctx.createRadialGradient(52, 52, 4, 52, 52, 30);
  portrait.addColorStop(0, '#3d8a80');
  portrait.addColorStop(1, '#1f524d');
  ctx.fillStyle = portrait;
  ctx.beginPath(); ctx.arc(52, 52, 29, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c9a24d';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(52, 52, 29, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1;
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath(); ctx.arc(52, 48, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1f524d';
  ctx.beginPath(); ctx.arc(52, 44, 13, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.fillStyle = '#e8763a';
  ctx.fillRect(42, 58, 20, 6);
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText('Lv ' + p.level, 52, 96);
  drawBar(ctx, 92, 26, 216, 19, p.hp / p.maxHp, '#c93a2e', '#f0764a',
          Math.ceil(p.hp) + ' / ' + p.maxHp);
  drawBar(ctx, 92, 50, 216, 14, p.stamina / p.maxStamina, '#3f9a4e', '#8fe86b', '');
  drawBar(ctx, 92, 69, 216, 10, p.xp / p.xpNext, '#3a6bc9', '#7ab8f0', '');
  ctx.font = '12px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#cfe4ff';
  ctx.fillText('XP ' + p.xp + '/' + p.xpNext, 92, 94);

  drawCompassStrip(ctx, G, G.viewW);
  drawMinimap(ctx, G, G.viewW);

  // Quest tracker under the minimap.
  const quest = currentQuest(G);
  const panelW = 300;
  const panelX = G.viewW - panelW - 16;
  const panelY = 232;
  roundedPanel(ctx, panelX, panelY, panelW, quest ? 86 : 64);
  ctx.textAlign = 'left';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText(quest ? 'QUEST ' + (G.questIndex + 1) + ' / 8 — ' + quest.title.toUpperCase()
                     : 'THE VALE IS YOURS', panelX + 14, panelY + 24);
  ctx.font = '14.5px Georgia, serif';
  ctx.fillStyle = '#f4ead2';
  wrapText(ctx, questObjectiveText(G), panelX + 14, panelY + 46, panelW - 28, 19, 2);
  if (quest) {
    const dist = Math.round(distanceBetween(p.x, p.y, quest.marker.x, quest.marker.y) / 10);
    ctx.font = 'italic 13px Georgia, serif';
    ctx.fillStyle = '#cbb98a';
    ctx.fillText('◆ ' + quest.marker.label + ' · ' + dist + 'm', panelX + 14, panelY + 76);
  }

  // Inventory chips, bottom-left.
  const chips = [
    ['◆', p.shards + '/40 shards', '#ffb347'],
    ['●', p.gold + ' gold', '#ffd94d'],
    ['✚', p.potions + ' potions [Q]', '#8fe8a8'],
    ['⚑', G.world.vistas.filter((v) => v.claimed).length + '/12 vistas', '#a8e8b8'],
  ];
  let chipX = 16;
  ctx.font = 'bold 14px Georgia, serif';
  for (const [icon, label, color] of chips) {
    const w = ctx.measureText(label).width + 44;
    roundedPanel(ctx, chipX, G.viewH - 46, w, 32, 'rgba(24,18,12,0.72)');
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.fillText(icon, chipX + 11, G.viewH - 25);
    ctx.fillStyle = '#f4ead2';
    ctx.fillText(label, chipX + 29, G.viewH - 25);
    chipX += w + 9;
  }

  // Controls whisper, bottom-centre.
  ctx.font = '13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,244,220,0.82)';
  ctx.textAlign = 'right';
  ctx.fillText('WASD move · Shift sprint · Space dash · Click sword · Right-click bow · R steed · E talk · M map',
               G.viewW - 16, G.viewH - 16);
  ctx.textAlign = 'center';

  // Boss health, when the Warden is near.
  const boss = G.enemies.find((e) => e.type === 'boss');
  if (boss && boss.hp > 0 && distanceBetween(p.x, p.y, boss.x, boss.y) < 720) {
    const w = 520, x = G.viewW / 2 - w / 2, y = G.viewH - 104;
    ctx.font = 'bold 19px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd9a8';
    ctx.fillText('THE CINDER WARDEN', G.viewW / 2, y - 10);
    drawBar(ctx, x, y, w, 17, boss.hp / boss.maxHp, '#8a2c18', '#ff8a3c',
            Math.ceil(boss.hp) + ' / ' + boss.maxHp);
  }

  // Interact prompt.
  if (G.interact && G.mode === 'play') {
    ctx.font = 'bold 16px Georgia, serif';
    const w = ctx.measureText(G.interact.label).width + 36;
    roundedPanel(ctx, G.viewW / 2 - w / 2, G.viewH - 158, w, 36, 'rgba(24,18,12,0.85)');
    ctx.fillStyle = '#ffe9b8';
    ctx.textAlign = 'center';
    ctx.fillText(G.interact.label, G.viewW / 2, G.viewH - 135);
  }

  drawToastsAndBanner(ctx, G);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = text.split(' ');
  let line = '', lines = 0;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines += 1;
      line = word;
      if (lines >= maxLines) return;
    } else line = test;
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
}

function drawToastsAndBanner(ctx, G) {
  ctx.textAlign = 'center';
  G.toasts.forEach((toastItem, i) => {
    ctx.globalAlpha = clampValue(toastItem.life, 0, 1);
    ctx.font = '15px Georgia, serif';
    const w = Math.min(ctx.measureText(toastItem.message).width + 34, G.viewW - 80);
    const y = 128 + i * 40;
    roundedPanel(ctx, G.viewW / 2 - w / 2, y, w, 32, 'rgba(24,18,12,0.8)');
    ctx.fillStyle = '#f4ead2';
    ctx.fillText(toastItem.message, G.viewW / 2, y + 21);
  });
  ctx.globalAlpha = 1;
  if (G.bannerState) {
    const b = G.bannerState;
    const alpha = clampValue(Math.min((3.6 - b.life) / 0.4, b.life / 0.6), 0, 1);
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 40px Georgia, serif';
    ctx.fillStyle = 'rgba(20,14,8,0.75)';
    ctx.fillText(b.title, G.viewW / 2 + 2, 196 + 2);
    ctx.fillStyle = '#ffe9b8';
    ctx.fillText(b.title, G.viewW / 2, 196);
    if (b.subtitle) {
      ctx.font = 'italic 18px Georgia, serif';
      ctx.fillStyle = 'rgba(20,14,8,0.8)';
      ctx.fillText(b.subtitle, G.viewW / 2 + 1.5, 226 + 1.5);
      ctx.fillStyle = '#f4ead2';
      ctx.fillText(b.subtitle, G.viewW / 2, 226);
    }
    // Flourish rules either side of the title.
    ctx.strokeStyle = 'rgba(255,217,77,0.9)';
    ctx.lineWidth = 2;
    const tw = ctx.measureText(b.title).width;
    ctx.beginPath();
    ctx.moveTo(G.viewW / 2 - tw / 2 - 90, 184); ctx.lineTo(G.viewW / 2 - tw / 2 - 18, 184);
    ctx.moveTo(G.viewW / 2 + tw / 2 + 18, 184); ctx.lineTo(G.viewW / 2 + tw / 2 + 90, 184);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.globalAlpha = 1;
  }
}

// Quest marker beam in the world, or an edge arrow when it is off-screen.
function drawQuestMarkerInWorld(ctx, G, camera) {
  const marker = questMarkerPosition(G);
  if (!marker || G.mode === 'map') return;
  const sx = marker.x - camera.x, sy = marker.y - camera.y;
  if (sx > -60 && sx < G.viewW + 60 && sy > -60 && sy < G.viewH + 60) {
    const beam = ctx.createLinearGradient(sx, sy - 190, sx, sy);
    beam.addColorStop(0, 'rgba(255,217,77,0)');
    beam.addColorStop(1, 'rgba(255,217,77,0.4)');
    ctx.fillStyle = beam;
    ctx.fillRect(sx - 7, sy - 190, 14, 190);
    const bounce = Math.sin(G.time * 3.4) * 6;
    ctx.fillStyle = '#ffd94d';
    ctx.strokeStyle = '#7a5210';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 66 + bounce); ctx.lineTo(sx + 13, sy - 48 + bounce);
    ctx.lineTo(sx, sy - 30 + bounce); ctx.lineTo(sx - 13, sy - 48 + bounce);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 1;
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(24,18,12,0.75)';
    const w = ctx.measureText(marker.label).width + 18;
    ctx.beginPath(); ctx.roundRect(sx - w / 2, sy - 96 + bounce, w, 21, 9); ctx.fill();
    ctx.fillStyle = '#ffe9b8';
    ctx.fillText(marker.label, sx, sy - 81.5 + bounce);
  } else {
    const angle = Math.atan2(sy - G.viewH / 2, sx - G.viewW / 2);
    const ex = clampValue(sx, 54, G.viewW - 54);
    const ey = clampValue(sy, 84, G.viewH - 84);
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(angle);
    ctx.fillStyle = '#ffd94d';
    ctx.strokeStyle = '#7a5210';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(18, 0); ctx.lineTo(-8, -11); ctx.lineTo(-2, 0); ctx.lineTo(-8, 11);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.lineWidth = 1;
    const dist = Math.round(distanceBetween(G.player.x, G.player.y, marker.x, marker.y) / 10);
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9b8';
    ctx.fillText(dist + 'm', ex, ey + 30);
  }
}

// ---- World rendering ------------------------------------------------------------------------

function drawWorld(ctx, G) {
  const shakeX = G.shake > 0 ? (Math.random() - 0.5) * G.shake * 2 : 0;
  const shakeY = G.shake > 0 ? (Math.random() - 0.5) * G.shake * 2 : 0;
  const camera = { x: G.camera.x + shakeX, y: G.camera.y + shakeY };
  ctx.fillStyle = '#79a84b';
  ctx.fillRect(0, 0, G.viewW, G.viewH);
  drawTerrain(ctx, G.terrain, camera, G.viewW, G.viewH);
  drawBossSlamTelegraph(ctx, G, camera);

  // Collectibles lie on the ground, under everything tall.
  for (const shard of G.world.shards) {
    if (shard.taken) continue;
    const sx = shard.x - camera.x, sy = shard.y - camera.y;
    if (sx > -60 && sx < G.viewW + 60 && sy > -60 && sy < G.viewH + 60) {
      drawShardPickup(ctx, sx, sy, G.time, shard.x * 0.01);
    }
  }
  for (const crystal of G.world.crystals) {
    if (crystal.taken) continue;
    const sx = crystal.x - camera.x, sy = crystal.y - camera.y;
    if (sx > -60 && sx < G.viewW + 60 && sy > -60 && sy < G.viewH + 60) {
      drawShardPickup(ctx, sx, sy, G.time, crystal.y * 0.01);
    }
  }
  for (const vista of G.world.vistas) {
    const sx = vista.x - camera.x, sy = vista.y - camera.y;
    if (sx > -80 && sx < G.viewW + 80 && sy > -80 && sy < G.viewH + 80) {
      drawVistaMarker(ctx, sx, sy, vista.claimed, G.time);
    }
  }
  for (const chest of G.world.chests) {
    const sx = chest.x - camera.x, sy = chest.y - camera.y;
    if (sx > -70 && sx < G.viewW + 70 && sy > -70 && sy < G.viewH + 70) {
      drawChest(ctx, sx, sy, chest.opened, G.time);
    }
  }

  // Everything tall, sorted by foot position so the traveller can pass
  // behind a pine and in front of a house in the same breath.
  const drawables = [];
  for (const prop of G.world.props) {
    const sx = prop.x - camera.x, sy = prop.y - camera.y;
    if (sx < -260 || sx > G.viewW + 260 || sy < -320 || sy > G.viewH + 160) continue;
    drawables.push({ y: prop.y, draw: () => drawProp(ctx, prop, sx, sy, G.time, G.nightFactor, G.discoveredShrines) });
  }
  for (const npc of G.npcs) {
    drawables.push({ y: npc.y, draw: () => drawNpc(ctx, G, npc, camera) });
  }
  for (const enemy of G.enemies) {
    if (enemy.hp > 0) drawables.push({ y: enemy.y, draw: () => drawEnemy(ctx, G, enemy, camera) });
  }
  drawables.push({ y: G.player.y + 1, draw: () => drawPlayer(ctx, G, camera) });
  drawables.sort((a, b) => a.y - b.y);
  for (const item of drawables) item.draw();

  drawProjectiles(ctx, G, camera);
  drawParticles(ctx, G, camera);
  drawFloatingTexts(ctx, G, camera);

  // Landmark name signs when you are close enough to read them.
  for (const lm of LANDMARKS) {
    const dist = distanceBetween(G.player.x, G.player.y, lm.x, lm.y);
    if (dist > 640) continue;
    const markerNow = questMarkerPosition(G);
    if (markerNow && markerNow.label === lm.name) continue; // marker already labels it
    const sx = lm.x - camera.x, sy = lm.y - camera.y - 150;
    if (sx < -160 || sx > G.viewW + 160 || sy < -40 || sy > G.viewH + 40) continue;
    ctx.font = 'bold 19px Georgia, serif';
    ctx.textAlign = 'center';
    const w = ctx.measureText(lm.name).width + 30;
    ctx.globalAlpha = clampValue(1.4 - dist / 640, 0.35, 1);
    roundedPanel(ctx, sx - w / 2, sy - 24, w, 34, 'rgba(58,40,20,0.82)');
    ctx.fillStyle = '#ffe9b8';
    ctx.fillText(lm.name, sx, sy);
    ctx.globalAlpha = 1;
  }

  G.nightFactor = drawDaylightOverlay(ctx, G.viewW, G.viewH, G.timeOfDay);
  drawWeather(ctx, G);
  drawQuestMarkerInWorld(ctx, G, camera);
}

// ---- Menus and overlays ------------------------------------------------------------------------

function drawButton(ctx, G, x, y, w, h, label, action, primary) {
  const hover = G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
  ctx.fillStyle = primary ? (hover ? '#c9552e' : '#a63d2a') : (hover ? 'rgba(90,66,36,0.95)' : 'rgba(48,36,22,0.9)');
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = hover ? '#ffd94d' : 'rgba(201,162,77,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.stroke();
  ctx.lineWidth = 1;
  ctx.font = 'bold 18px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff3d8';
  ctx.fillText(label, x + w / 2, y + h / 2 + 6.5);
  G.buttons.push({ x, y, w, h, action });
}

function drawTitleScreen(ctx, G) {
  // The valley itself, at golden hour, behind the title.
  drawWorld(ctx, G);
  const shade = ctx.createLinearGradient(0, 0, 0, G.viewH);
  shade.addColorStop(0, 'rgba(18,12,8,0.42)');
  shade.addColorStop(0.55, 'rgba(18,12,8,0.18)');
  shade.addColorStop(1, 'rgba(18,12,8,0.72)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, G.viewW, G.viewH);

  ctx.textAlign = 'center';
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillStyle = '#ffd9a8';
  ctx.fillText('· an open-world crossing ·', G.viewW / 2, 92);
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillStyle = 'rgba(24,14,6,0.8)';
  ctx.fillText('EMBERFALL VALE', G.viewW / 2 + 3, 172 + 3);
  const titleGrad = ctx.createLinearGradient(0, 100, 0, 180);
  titleGrad.addColorStop(0, '#fff3cf');
  titleGrad.addColorStop(0.6, '#ffb347');
  titleGrad.addColorStop(1, '#e8763a');
  ctx.fillStyle = titleGrad;
  ctx.fillText('EMBERFALL VALE', G.viewW / 2, 172);
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillStyle = '#f4ead2';
  ctx.fillText('Cross five biomes on foot and ember-steed. Follow the road. Warm the valley.',
               G.viewW / 2, 208);

  // Honest content numbers, counted from the game itself.
  const facts = ['5 biomes', '6 landmarks', '8 quests', '40 ember shards',
                 '12 vistas', '10 chests', '4 enemy kinds', '1 Cinder Warden'];
  ctx.font = 'bold 15px Georgia, serif';
  const totalW = facts.reduce((sum, f) => sum + ctx.measureText(f).width + 40, -12);
  let chipX = G.viewW / 2 - totalW / 2;
  for (const fact of facts) {
    const w = ctx.measureText(fact).width + 28;
    roundedPanel(ctx, chipX, 232, w, 32, 'rgba(24,18,12,0.78)');
    ctx.fillStyle = '#ffe9b8';
    ctx.fillText(fact, chipX + w / 2, 253);
    chipX += w + 12;
  }

  const btnW = 300, btnX = G.viewW / 2 - btnW / 2;
  let btnY = G.viewH - 252;
  if (G.hasSave) {
    drawButton(ctx, G, btnX, btnY, btnW, 52, 'Continue the crossing', 'continue', true);
    btnY += 64;
    drawButton(ctx, G, btnX, btnY, btnW, 46, 'New journey', 'new', false);
    btnY += 58;
  } else {
    drawButton(ctx, G, btnX, btnY, btnW, 56, 'Begin the crossing', 'new', true);
    btnY += 70;
  }
  drawButton(ctx, G, btnX, btnY, btnW, 46, 'Demo ride (autoplay)', 'demo', false);

  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = 'rgba(255,244,220,0.92)';
  ctx.fillText('WASD / arrows move · Shift sprint · Space dash · Mouse aim · Click sword · Right-click bow',
               G.viewW / 2, G.viewH - 52);
  ctx.fillText('R summon ember steed · E talk / open · Q potion · M map & fast-travel · Esc pause',
               G.viewW / 2, G.viewH - 28);
}

function drawDialogueBox(ctx, G) {
  const { npc, lines, index } = G.dialogue;
  const w = Math.min(860, G.viewW - 80), h = 148;
  const x = G.viewW / 2 - w / 2, y = G.viewH - h - 34;
  roundedPanel(ctx, x, y, w, h, 'rgba(26,19,13,0.94)');
  // Speaker portrait.
  ctx.fillStyle = npc.cloak;
  ctx.beginPath(); ctx.arc(x + 58, y + 62, 34, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c9a24d';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(x + 58, y + 62, 34, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1;
  ctx.fillStyle = npc.skin;
  ctx.beginPath(); ctx.arc(x + 58, y + 56, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = npc.cloak;
  ctx.beginPath(); ctx.arc(x + 58, y + 50, 17, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.textAlign = 'left';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText(npc.name, x + 112, y + 42);
  ctx.font = 'italic 14px Georgia, serif';
  ctx.fillStyle = '#cbb98a';
  ctx.fillText(npc.role, x + 112, y + 64);
  ctx.font = '18px Georgia, serif';
  ctx.fillStyle = '#f8f0dc';
  wrapText(ctx, lines[index], x + 112, y + 96, w - 140, 24, 2);
  ctx.font = '13px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#cbb98a';
  ctx.fillText((index + 1) + '/' + lines.length + ' · E or click ▸', x + w - 18, y + h - 14);
}

function drawPauseMenu(ctx, G) {
  ctx.fillStyle = 'rgba(14,10,8,0.66)';
  ctx.fillRect(0, 0, G.viewW, G.viewH);
  const w = 460, h = 430;
  const x = G.viewW / 2 - w / 2, y = G.viewH / 2 - h / 2;
  roundedPanel(ctx, x, y, w, h, 'rgba(28,20,14,0.96)');
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillStyle = '#ffe9b8';
  ctx.fillText('Paused', G.viewW / 2, y + 56);
  ctx.font = '15.5px Georgia, serif';
  ctx.fillStyle = '#e8dcc0';
  const lines = [
    'WASD / arrows — move        Shift — sprint',
    'Space — dash        Mouse — aim',
    'Click / J — sword        Right-click / K — bow',
    'R — summon & ride the ember steed',
    'E — talk / open        Q — drink potion',
    'M — map & shrine fast-travel',
    'T — demo ride        N — mute',
  ];
  lines.forEach((line, i) => ctx.fillText(line, G.viewW / 2, y + 100 + i * 27));
  drawButton(ctx, G, G.viewW / 2 - 140, y + h - 138, 280, 48, 'Resume', 'resume', true);
  drawButton(ctx, G, G.viewW / 2 - 140, y + h - 78, 280, 44, 'Save & title screen', 'title', false);
}

function drawLevelUpChoice(ctx, G) {
  ctx.fillStyle = 'rgba(14,10,8,0.55)';
  ctx.fillRect(0, 0, G.viewW, G.viewH);
  ctx.textAlign = 'center';
  ctx.font = 'bold 42px Georgia, serif';
  ctx.fillStyle = '#ffe9b8';
  ctx.fillText('Level ' + G.player.level + '!', G.viewW / 2, G.viewH / 2 - 150);
  ctx.font = 'italic 18px Georgia, serif';
  ctx.fillStyle = '#f4ead2';
  ctx.fillText('The ember in you grows. Choose a gift:', G.viewW / 2, G.viewH / 2 - 116);
  const choices = [
    ['1', 'Vitality', '+24 max health', 'and mend 24 now'],
    ['2', 'Ember Edge', '+5 damage', 'sword and bow alike'],
    ['3', 'Windstep', '+22 speed', '+18 max stamina'],
  ];
  choices.forEach(([key, name, lineA, lineB], i) => {
    const w = 240, h = 168;
    const x = G.viewW / 2 + (i - 1) * (w + 26) - w / 2;
    const y = G.viewH / 2 - 78;
    const hover = G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
    roundedPanel(ctx, x, y, w, h, hover ? 'rgba(74,50,26,0.97)' : 'rgba(28,20,14,0.95)');
    ctx.font = 'bold 30px Georgia, serif';
    ctx.fillStyle = '#ffd94d';
    ctx.fillText(key, x + w / 2, y + 48);
    ctx.font = 'bold 23px Georgia, serif';
    ctx.fillStyle = '#ffe9b8';
    ctx.fillText(name, x + w / 2, y + 88);
    ctx.font = '16px Georgia, serif';
    ctx.fillStyle = '#e8dcc0';
    ctx.fillText(lineA, x + w / 2, y + 118);
    ctx.fillText(lineB, x + w / 2, y + 142);
    G.buttons.push({ x, y, w, h, action: 'upgrade' + key });
  });
}

function drawDeathScreen(ctx, G) {
  ctx.fillStyle = 'rgba(30,8,6,0.68)';
  ctx.fillRect(0, 0, G.viewW, G.viewH);
  ctx.textAlign = 'center';
  ctx.font = 'bold 58px Georgia, serif';
  ctx.fillStyle = '#ffb8a8';
  ctx.fillText('THE EMBER DIMS…', G.viewW / 2, G.viewH / 2 - 70);
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillStyle = '#f4ead2';
  ctx.fillText('But embers are stubborn things. Rise at the nearest shrine.',
               G.viewW / 2, G.viewH / 2 - 28);
  drawButton(ctx, G, G.viewW / 2 - 150, G.viewH / 2 + 16, 300, 54, 'Rekindle (Enter)', 'respawn', true);
}

function drawWinScreen(ctx, G) {
  ctx.fillStyle = 'rgba(20,14,6,0.62)';
  ctx.fillRect(0, 0, G.viewW, G.viewH);
  ctx.textAlign = 'center';
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillStyle = '#ffd9a8';
  ctx.fillText('· the crossing is complete ·', G.viewW / 2, G.viewH / 2 - 190);
  ctx.font = 'bold 64px Georgia, serif';
  const grad = ctx.createLinearGradient(0, G.viewH / 2 - 180, 0, G.viewH / 2 - 110);
  grad.addColorStop(0, '#fff3cf');
  grad.addColorStop(1, '#e8763a');
  ctx.fillStyle = grad;
  ctx.fillText('THE VALE IS WARM AGAIN', G.viewW / 2, G.viewH / 2 - 118);
  const minutes = Math.floor(G.playSeconds / 60);
  const seconds = Math.floor(G.playSeconds % 60);
  ctx.font = '19px Georgia, serif';
  ctx.fillStyle = '#f4ead2';
  const vistas = G.world.vistas.filter((v) => v.claimed).length;
  ctx.fillText('Level ' + G.player.level + ' · ' + G.player.shards + '/40 ember shards · ' +
               vistas + '/12 vistas · ' + G.player.gold + ' gold · ' +
               minutes + 'm ' + seconds + 's on the road', G.viewW / 2, G.viewH / 2 - 66);
  ctx.font = 'italic 17px Georgia, serif';
  ctx.fillText('Eight quests done, six landmarks crossed, one Warden unmade.',
               G.viewW / 2, G.viewH / 2 - 34);
  drawButton(ctx, G, G.viewW / 2 - 170, G.viewH / 2 + 8, 340, 54, 'Keep exploring the vale', 'freeRoam', true);
  drawButton(ctx, G, G.viewW / 2 - 170, G.viewH / 2 + 76, 340, 48, 'New journey', 'new', false);
}

// ---- Update and render ----------------------------------------------------------------------------

function updateGame(G, dt) {
  G.time += dt;
  if (G.shotMode) {
    // Staged screenshot scenes hold still: weather and embers drift, but
    // nobody wanders out of frame or eats a boss slam mid-capture.
    updateParticlesAndFloaters(G, dt);
    updateWeather(G, dt);
    return;
  }
  if (G.bannerState) {
    G.bannerState.life -= dt;
    if (G.bannerState.life <= 0) G.bannerState = null;
  }
  for (const toastItem of G.toasts) toastItem.life -= dt;
  G.toasts = G.toasts.filter((t) => t.life > 0);

  if (G.mode === 'title') {
    // A slow golden pan across Emberfall Village behind the title.
    G.timeOfDay = 0.69;
    G.camera.x = 90 + Math.sin(G.time * 0.05) * 60;
    G.camera.y = 3520 + Math.cos(G.time * 0.04) * 40;
    updateNpcs(G, dt);
    updateParticlesAndFloaters(G, dt);
    updateWeather(G, dt);
    return;
  }
  if (G.mode !== 'play' && G.mode !== 'dialogue') {
    updateParticlesAndFloaters(G, dt);
    return;
  }

  G.playSeconds += dt;
  G.timeOfDay = (G.timeOfDay + dt / 380) % 1; // a full day in about six minutes
  if (G.demo.active) updateDemoRide(G);
  if (G.mode === 'play') {
    updatePlayer(G, dt);
    if (G.mouse.rightDown) tryBowShot(G);
    updateInteractions(G);
  }
  updateNpcs(G, dt);
  updateEnemies(G, dt);
  updateBossSlam(G, dt);
  updateProjectiles(G, dt);
  updateParticlesAndFloaters(G, dt);
  updateWeather(G, dt);
  updateCamera(G, dt);
  G.mouse.worldX = G.mouse.x + G.camera.x;
  G.mouse.worldY = G.mouse.y + G.camera.y;
}

function renderGame(G) {
  const ctx = G.ctx;
  G.buttons = [];
  if (G.mode === 'title') {
    drawTitleScreen(ctx, G);
    return;
  }
  drawWorld(ctx, G);
  drawHud(ctx, G);
  if (G.mode === 'map') drawFullMap(ctx, G, G.viewW, G.viewH);
  else if (G.mode === 'dialogue') drawDialogueBox(ctx, G);
  else if (G.mode === 'pause') drawPauseMenu(ctx, G);
  else if (G.mode === 'levelup') drawLevelUpChoice(ctx, G);
  else if (G.mode === 'dead') drawDeathScreen(ctx, G);
  else if (G.mode === 'win') drawWinScreen(ctx, G);
}

// ---- Input -------------------------------------------------------------------------------------------

function handleButtonAction(G, action) {
  startValeAudio();
  if (action === 'new') {
    try { localStorage.removeItem(SAVE_KEY); } catch (err) { /* ignore */ }
    resetGame(G);
    G.mode = 'play';
    banner(G, 'Emberfall Village', 'Speak with Elder Mara — follow the gold diamond.');
    toast(G, 'WASD to move. Press R to summon your ember steed.');
  } else if (action === 'continue') {
    resetGame(G);
    loadGame(G);
    G.mode = 'play';
    snapCameraToPlayer(G);
    banner(G, 'The crossing continues', questObjectiveText(G));
  } else if (action === 'demo') {
    resetGame(G);
    G.mode = 'play';
    startDemoRide(G);
  } else if (action === 'resume') {
    G.mode = 'play';
  } else if (action === 'title') {
    saveGame(G);
    G.mode = 'title';
  } else if (action === 'respawn') {
    respawnPlayer(G);
  } else if (action === 'freeRoam') {
    G.mode = 'play';
    toast(G, 'Free-roam: ' + (40 - G.player.shards) + ' shards and ' +
             (12 - G.world.vistas.filter((v) => v.claimed).length) + ' vistas remain.');
  } else if (action.startsWith('upgrade')) {
    applyLevelUpChoice(G, Number(action.slice(-1)));
    saveGame(G);
  }
}

function onKeyDown(G, event) {
  const code = event.code;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) event.preventDefault();
  if (event.repeat) { G.keys.add(code); return; }
  G.keys.add(code);
  startValeAudio();

  if (G.mode === 'title') {
    if (code === 'Enter' || code === 'Space') handleButtonAction(G, G.hasSave ? 'continue' : 'new');
    return;
  }
  if (G.mode === 'dialogue') {
    if (code === 'KeyE' || code === 'Enter' || code === 'Space') advanceDialogue(G);
    return;
  }
  if (G.mode === 'levelup') {
    if (code === 'Digit1') handleButtonAction(G, 'upgrade1');
    if (code === 'Digit2') handleButtonAction(G, 'upgrade2');
    if (code === 'Digit3') handleButtonAction(G, 'upgrade3');
    return;
  }
  if (G.mode === 'dead') {
    if (code === 'Enter' || code === 'Space') respawnPlayer(G);
    return;
  }
  if (G.mode === 'map') {
    if (code === 'KeyM' || code === 'Escape') G.mode = 'play';
    return;
  }
  if (G.mode === 'pause') {
    if (code === 'Escape' || code === 'KeyP') G.mode = 'play';
    return;
  }
  if (G.mode !== 'play') return;

  if (code === 'Escape' || code === 'KeyP') G.mode = 'pause';
  else if (code === 'KeyM') G.mode = 'map';
  else if (code === 'Space') tryDash(G);
  else if (code === 'KeyR') toggleMount(G);
  else if (code === 'KeyQ') drinkPotion(G);
  else if (code === 'KeyE') performInteraction(G);
  else if (code === 'KeyJ') tryMeleeSwing(G);
  else if (code === 'KeyK') tryBowShot(G);
  else if (code === 'KeyN') toast(G, toggleValeMute() ? 'Sound off.' : 'Sound on.');
  else if (code === 'KeyT') {
    if (G.demo.active) { G.demo.active = false; toast(G, 'You take the reins.'); }
    else startDemoRide(G);
  }
}

function onMouseDown(G, event) {
  startValeAudio();
  const rect = G.canvas.getBoundingClientRect();
  const mx = event.clientX - rect.left, my = event.clientY - rect.top;
  G.mouse.x = mx; G.mouse.y = my;
  for (const button of G.buttons) {
    if (mx >= button.x && mx <= button.x + button.w && my >= button.y && my <= button.y + button.h) {
      handleButtonAction(G, button.action);
      return;
    }
  }
  if (G.mode === 'map') { handleMapClick(G, mx, my, G.viewW, G.viewH); return; }
  if (G.mode === 'dialogue') { advanceDialogue(G); return; }
  if (G.mode !== 'play') return;
  if (event.button === 0) { G.mouse.leftDown = true; tryMeleeSwing(G); }
  if (event.button === 2) { G.mouse.rightDown = true; tryBowShot(G); }
}

// ---- Boot -----------------------------------------------------------------------------------------------

function bootEmberfallVale() {
  G.canvas = document.getElementById('game');
  G.ctx = G.canvas.getContext('2d');
  const resize = () => {
    G.canvas.width = window.innerWidth;
    G.canvas.height = window.innerHeight;
    G.viewW = G.canvas.width;
    G.viewH = G.canvas.height;
  };
  resize();
  window.addEventListener('resize', resize);

  resetGame(G);
  G.terrain = paintTerrainCanvas();
  try { G.hasSave = !!localStorage.getItem(SAVE_KEY); } catch (err) { G.hasSave = false; }

  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot && ['cover', 'map', 'landmark', 'quest'].includes(shot)) {
    stageShotScene(G, shot);
  } else if (params.get('demo') === '1') {
    G.mode = 'play';
    startDemoRide(G);
  } else {
    G.mode = 'title';
    // The traveller waits mounted by the village road behind the title.
    G.player.x = 760; G.player.y = 3900;
    G.player.mounted = true;
    G.player.steed.summoned = true;
    G.player.steed.x = 760; G.player.steed.y = 3900;
    G.player.facing = -0.5;
  }

  window.addEventListener('keydown', (event) => onKeyDown(G, event));
  window.addEventListener('keyup', (event) => G.keys.delete(event.code));
  window.addEventListener('blur', () => { G.keys.clear(); G.mouse.leftDown = false; G.mouse.rightDown = false; });
  G.canvas.addEventListener('mousedown', (event) => onMouseDown(G, event));
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) G.mouse.leftDown = false;
    if (event.button === 2) G.mouse.rightDown = false;
  });
  G.canvas.addEventListener('mousemove', (event) => {
    const rect = G.canvas.getBoundingClientRect();
    G.mouse.x = event.clientX - rect.left;
    G.mouse.y = event.clientY - rect.top;
    G.mouse.worldX = G.mouse.x + G.camera.x;
    G.mouse.worldY = G.mouse.y + G.camera.y;
  });
  G.canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  window.addEventListener('beforeunload', () => saveGame(G));
  setInterval(() => { if (G.mode === 'play') saveGame(G); }, 20000);

  let last = performance.now();
  const frame = (now) => {
    const dt = clampValue((now - last) / 1000, 0, 0.05);
    last = now;
    updateGame(G, dt);
    renderGame(G);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

bootEmberfallVale();
