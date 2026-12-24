// Emberfall Vale — townsfolk with dialogue, and the wild things:
// meadow slimes, Pinewood wolves, ember wraiths, and the Cinder Warden.

const NPC_DEFS = [
  { id: 'mara', name: 'Elder Mara', role: 'Keeper of the First Ember', x: 700, y: 3790,
    cloak: '#7a4a8c', skin: '#e8b890', hat: 'bun',
    lines: ['Mara: "The road remembers every footstep, child. Make yours worth remembering."',
            'Mara: "Press R and your steed will come. Ember horses always come when called."',
            'Mara: "Shrines remember you too. Open your map with M and travel between them."'] },
  { id: 'pip', name: 'Pip', role: 'Village menace, age nine', x: 560, y: 3920,
    cloak: '#c9552e', skin: '#f0c8a0', hat: 'cap',
    lines: ['Pip: "I saw a slime eat a whole fence once. Well. Part of a fence."',
            'Pip: "Vista flags! There are twelve. I have found two and a half."',
            'Pip: "If you dash with Space, you are basically a comet. Basically."'] },
  { id: 'bram', name: 'Bram', role: 'Willowford ferryman and trader', x: 1700, y: 3040,
    cloak: '#3a6b8c', skin: '#c98d64', hat: 'brim',
    lines: ['Bram: "River is up, road is down, and business is sideways. Same as ever."',
            'Bram: "Cross at the bridges, unless you fancy swimming in armour."',
            'Bram: "East road runs to the desert. Pack water, pack courage, in that order."'] },
  { id: 'wren', name: 'Wren', role: 'Willowford fisher', x: 1880, y: 3220,
    cloak: '#4a8c6b', skin: '#f0c8a0', hat: 'cap',
    lines: ['Wren: "The fish here glow faintly at dusk. Nobody knows why. Soup still tastes fine."',
            'Wren: "Chests wash up in odd places. Check near the landmarks."'] },
  { id: 'sella', name: 'Ranger Sella', role: 'Warden of the Wolf Road', x: 1200, y: 1490,
    cloak: '#3c5a34', skin: '#a8704c', hat: 'hood',
    lines: ['Sella: "Wolves hunt in the pines. Bow for distance, blade for honesty."',
            'Sella: "Hold Shift to sprint, but watch your breath. Stamina is a promise."',
            'Sella: "The north bridge leads to Frostpeak. Dress warm, aim true."'] },
  { id: 'noor', name: 'Noor', role: 'Keeper of the Sunspire Oasis', x: 3600, y: 2590,
    cloak: '#d9a441', skin: '#8c5a38', hat: 'wrap',
    lines: ['Noor: "Drink. The desert respects those who respect it back."',
            'Noor: "Sun crystals grow in the dunes like slow lightning. Three will sing."',
            'Noor: "South is ash and the old throne. North is snow. Choose your weather."'] },
  { id: 'yuki', name: 'Yuki', role: 'Hermit of Frostpeak Gate', x: 3490, y: 590,
    cloak: '#7a93b8', skin: '#f2d4b8', hat: 'hood',
    lines: ['Yuki: "Wraiths drift where the gate breathes cold. They fear a steady hand."',
            'Yuki: "The aurora shelf east of here is the finest vista in the vale."',
            'Yuki: "When the Warden falls, the snow will melt kindly. I can feel it."'] },
  { id: 'ash', name: 'Ash', role: 'Pilgrim of the Ember Coast', x: 4020, y: 3980,
    cloak: '#5a3a34', skin: '#c98d64', hat: 'wrap',
    lines: ['Ash: "I walked here to see the throne. Now I walk in circles, mostly."',
            'Ash: "The Warden slams the ground where you stand. Do not be standing there."',
            'Ash: "Potions with Q, friend. Pride is not a healing item."'] },
];

function createNpcs() {
  return NPC_DEFS.map((def, i) => ({
    ...def, homeX: def.x, homeY: def.y,
    wanderAngle: i * 1.7, wanderTimer: 2 + i, phase: i * 2.3, facing: 1,
  }));
}

function updateNpcs(G, dt) {
  for (const npc of G.npcs) {
    npc.wanderTimer -= dt;
    if (npc.wanderTimer <= 0) {
      npc.wanderTimer = 2.4 + Math.random() * 3;
      npc.wanderAngle = Math.random() * Math.PI * 2;
    }
    const distToPlayer = distanceBetween(npc.x, npc.y, G.player.x, G.player.y);
    if (distToPlayer < 130) {
      npc.facing = G.player.x >= npc.x ? 1 : -1; // turn to greet you
      continue;
    }
    const homeDist = distanceBetween(npc.x, npc.y, npc.homeX, npc.homeY);
    const angle = homeDist > 110
      ? Math.atan2(npc.homeY - npc.y, npc.homeX - npc.x)
      : npc.wanderAngle;
    npc.x += Math.cos(angle) * 26 * dt;
    npc.y += Math.sin(angle) * 26 * dt;
    npc.facing = Math.cos(angle) >= 0 ? 1 : -1;
    npc.phase += dt * 6;
  }
}

function nearestNpc(G, range) {
  let best = null, bestD = range;
  for (const npc of G.npcs) {
    const d = distanceBetween(npc.x, npc.y, G.player.x, G.player.y);
    if (d < bestD) { bestD = d; best = npc; }
  }
  return best;
}

function drawNpc(ctx, G, npc, camera) {
  const x = npc.x - camera.x, y = npc.y - camera.y;
  const bob = Math.abs(Math.sin(npc.phase)) * 2;
  drawSoftShadow(ctx, x + 2, y + 4, 15, 5.5);
  ctx.fillStyle = npc.cloak;
  ctx.beginPath();
  ctx.moveTo(x, y - 40 - bob);
  ctx.quadraticCurveTo(x + 15, y - 26 - bob, x + 12, y - 1);
  ctx.quadraticCurveTo(x, y + 3, x - 12, y - 1);
  ctx.quadraticCurveTo(x - 15, y - 26 - bob, x, y - 40 - bob);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(x - 10, y - 18 - bob, 20, 4);
  ctx.fillStyle = npc.skin;
  ctx.beginPath(); ctx.arc(x, y - 45 - bob, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = npc.cloak; // hat styles
  if (npc.hat === 'bun') {
    ctx.beginPath(); ctx.arc(x, y - 56 - bob, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y - 49 - bob, 10.5, Math.PI, Math.PI * 2); ctx.fill();
  } else if (npc.hat === 'brim') {
    ctx.beginPath(); ctx.ellipse(x, y - 52 - bob, 15, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(x - 8, y - 62 - bob, 16, 11);
  } else if (npc.hat === 'hood') {
    ctx.beginPath(); ctx.arc(x, y - 47 - bob, 12, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
  } else if (npc.hat === 'wrap') {
    ctx.beginPath(); ctx.arc(x, y - 50 - bob, 10.5, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(x - 10.5, y - 52 - bob, 21, 5);
  } else {
    ctx.beginPath(); ctx.arc(x, y - 50 - bob, 10, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(x + npc.facing * 4, y - 52 - bob, npc.facing * 11, 3.4);
  }
  ctx.fillStyle = '#2c2118';
  ctx.beginPath(); ctx.arc(x + npc.facing * 3 - 2.6, y - 45 - bob, 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + npc.facing * 3 + 2.8, y - 45 - bob, 1.5, 0, Math.PI * 2); ctx.fill();

  // Name plate, and a golden ! when this person is your quest.
  const quest = currentQuest(G);
  const isQuestNpc = quest && quest.type === 'talk' && quest.npc === npc.id;
  const dist = distanceBetween(npc.x, npc.y, G.player.x, G.player.y);
  if (dist < 340 || isQuestNpc) {
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(24,18,12,0.72)';
    const label = npc.name;
    const w = ctx.measureText(label).width + 14;
    ctx.beginPath(); ctx.roundRect(x - w / 2, y - 88 - bob, w, 19, 8); ctx.fill();
    ctx.fillStyle = '#ffe9b8';
    ctx.fillText(label, x, y - 74.5 - bob);
  }
  if (isQuestNpc) {
    const bounce = Math.sin(G.time * 4) * 4;
    ctx.font = 'bold 26px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#3a2a12';
    ctx.fillText('!', x + 1.5, y - 92 + bounce + 1.5);
    ctx.fillStyle = '#ffd94d';
    ctx.fillText('!', x, y - 92 + bounce);
  }
}

// ---- Enemies ------------------------------------------------------------------

const ENEMY_TYPES = {
  slime:  { name: 'Meadow Slime', hp: 36, speed: 82, damage: 8, xp: 16, gold: 6, radius: 22, aggro: 320 },
  wolf:   { name: 'Pinewood Wolf', hp: 54, speed: 158, damage: 12, xp: 26, gold: 10, radius: 24, aggro: 380 },
  wraith: { name: 'Ember Wraith', hp: 80, speed: 108, damage: 15, xp: 42, gold: 18, radius: 23, aggro: 400 },
  boss:   { name: 'The Cinder Warden', hp: 640, speed: 96, damage: 24, xp: 0, gold: 0, radius: 46, aggro: 560 },
};

const ENEMY_SPAWNS = [
  // Slimes in the meadows along the first roads.
  ...[[1150, 3520], [1300, 3300], [980, 3200], [2050, 3350], [1500, 3680],
      [2350, 3050], [900, 2900], [2650, 3300], [1750, 2620], [1200, 3980]].map(([x, y]) => ['slime', x, y]),
  // Wolves in Pinewood and the snowfield edge.
  ...[[980, 1780], [1420, 1380], [760, 1180], [1620, 1920], [880, 2180],
      [3050, 980], [3980, 1080], [2620, 760], [1280, 860]].map(([x, y]) => ['wolf', x, y]),
  // Wraiths at Frostpeak, the desert fringe and the Ember Coast.
  ...[[3380, 780], [3740, 520], [3120, 620], [4080, 2280], [3320, 3120],
      [3880, 3880], [4480, 3980], [3620, 4280]].map(([x, y]) => ['wraith', x, y]),
  ['boss', 4250, 4140],
];

function spawnEnemies() {
  return ENEMY_SPAWNS.map(([type, x, y], i) => makeEnemy(type, x, y, i));
}

function makeEnemy(type, x, y, seedIndex) {
  const def = ENEMY_TYPES[type];
  return {
    type, name: def.name, x, y, homeX: x, homeY: y,
    hp: def.hp, maxHp: def.hp, speed: def.speed, damage: def.damage,
    xp: def.xp, gold: def.gold, radius: def.radius, aggro: def.aggro,
    vx: 0, vy: 0, facing: 1, phase: (seedIndex || 0) * 1.37,
    attackCooldown: 0, shootCooldown: 1 + Math.random(), flashTimer: 0,
    respawnTimer: 0, summonedAt: [0.66, 0.33], slamCooldown: 3.2,
  };
}

function hurtEnemy(G, enemy, amount, angle, knockback) {
  if (enemy.hp <= 0) return;
  enemy.hp -= amount;
  enemy.flashTimer = 0.14;
  const resist = enemy.type === 'boss' ? 0.08 : 1;
  enemy.vx += Math.cos(angle) * knockback * resist;
  enemy.vy += Math.sin(angle) * knockback * resist;
  sfxHitFlesh();
  const colors = { slime: '#8fe86b', wolf: '#c9c2b4', wraith: '#ff9a3c', boss: '#ffb347' };
  spawnParticles(G, enemy.x, enemy.y - 18, 11, colors[enemy.type], 150, 0.55, 3.6, 260);
  spawnFloatingText(G, enemy.x, enemy.y - enemy.radius - 26, Math.round(amount) + '', '#fff3cf');
  if (enemy.hp <= 0) killEnemy(G, enemy);
}

function killEnemy(G, enemy) {
  const colors = { slime: '#8fe86b', wolf: '#c9c2b4', wraith: '#ff9a3c', boss: '#ffd97a' };
  spawnParticles(G, enemy.x, enemy.y - 16, enemy.type === 'boss' ? 120 : 26,
                 colors[enemy.type], enemy.type === 'boss' ? 340 : 200, 1.1, 4.4, 200);
  if (enemy.type === 'boss') {
    G.shake = 14;
    sfxBossRoar();
    banner(G, 'THE CINDER WARDEN FALLS', 'The Ember Coast cools. The valley is yours.');
    onQuestEvent(G, 'defeat', 'boss');
    return;
  }
  G.player.gold += enemy.gold;
  spawnFloatingText(G, enemy.x, enemy.y - 52, '+' + enemy.gold + ' gold', '#ffd94d');
  gainExperience(G, enemy.xp);
  if (Math.random() < 0.16) {
    G.player.potions += 1;
    toast(G, 'The ' + enemy.name + ' dropped a potion.');
  }
  onQuestEvent(G, 'defeat', enemy.type);
  enemy.respawnTimer = 26;
}

function updateEnemies(G, dt) {
  const p = G.player;
  for (const enemy of G.enemies) {
    if (enemy.hp <= 0) {
      if (enemy.type !== 'boss') {
        enemy.respawnTimer -= dt;
        if (enemy.respawnTimer <= 0 && distanceBetween(enemy.homeX, enemy.homeY, p.x, p.y) > 620) {
          Object.assign(enemy, makeEnemy(enemy.type, enemy.homeX, enemy.homeY, enemy.phase));
        }
      }
      continue;
    }
    enemy.flashTimer = Math.max(0, enemy.flashTimer - dt);
    enemy.attackCooldown = Math.max(0, enemy.attackCooldown - dt);
    enemy.shootCooldown = Math.max(0, enemy.shootCooldown - dt);
    enemy.phase += dt * (enemy.type === 'wolf' ? 11 : 6);

    const distToPlayer = distanceBetween(enemy.x, enemy.y, p.x, p.y);
    const playerInTown = nearestLandmark(p.x, p.y).distance < 175 && enemy.type !== 'boss';
    const aggroed = distToPlayer < enemy.aggro && !playerInTown && G.mode === 'play';

    let moveX = 0, moveY = 0;
    if (aggroed) {
      const angle = Math.atan2(p.y - enemy.y, p.x - enemy.x);
      enemy.facing = Math.cos(angle) >= 0 ? 1 : -1;
      if (enemy.type === 'wraith') {
        // Wraiths hover at bolt range and strafe.
        const want = distToPlayer < 215 ? -1 : distToPlayer > 300 ? 1 : 0;
        moveX = Math.cos(angle) * want + Math.cos(angle + Math.PI / 2) * 0.45;
        moveY = Math.sin(angle) * want + Math.sin(angle + Math.PI / 2) * 0.45;
        if (enemy.shootCooldown <= 0 && distToPlayer < 430) {
          enemy.shootCooldown = 2.3;
          G.projectiles.push({
            x: enemy.x, y: enemy.y - 34,
            vx: Math.cos(angle) * 330, vy: Math.sin(angle) * 330,
            damage: enemy.damage, life: 1.7, fromPlayer: false,
          });
          spawnParticles(G, enemy.x, enemy.y - 34, 6, '#ff9a3c', 70, 0.4, 3, 0);
        }
      } else {
        moveX = Math.cos(angle);
        moveY = Math.sin(angle);
        const reach = enemy.radius + (p.mounted ? 34 : 30);
        if (distToPlayer < reach && enemy.attackCooldown <= 0) {
          enemy.attackCooldown = enemy.type === 'wolf' ? 0.95 : 1.25;
          enemy.vx += Math.cos(angle) * 260; // the lunge
          enemy.vy += Math.sin(angle) * 260;
          damagePlayer(G, enemy.damage, enemy.x, enemy.y);
        }
      }
      if (enemy.type === 'boss') updateBossAbilities(G, enemy, dt, distToPlayer);
    } else {
      // Drift around home when calm.
      const homeDist = distanceBetween(enemy.x, enemy.y, enemy.homeX, enemy.homeY);
      const angle = homeDist > 90
        ? Math.atan2(enemy.homeY - enemy.y, enemy.homeX - enemy.x)
        : enemy.phase * 0.35;
      moveX = Math.cos(angle) * 0.35;
      moveY = Math.sin(angle) * 0.35;
      enemy.facing = moveX >= 0 ? 1 : -1;
    }

    const speedScale = enemy.type === 'boss' && enemy.hp < enemy.maxHp * 0.33 ? 1.35 : 1;
    enemy.vx = lerpValue(enemy.vx, moveX * enemy.speed * speedScale, clampValue(5 * dt, 0, 1));
    enemy.vy = lerpValue(enemy.vy, moveY * enemy.speed * speedScale, clampValue(5 * dt, 0, 1));
    enemy.x = clampValue(enemy.x + enemy.vx * dt, 50, WORLD_W - 50);
    enemy.y = clampValue(enemy.y + enemy.vy * dt, 50, WORLD_H - 50);
  }
  // Gentle separation so packs do not stack into one blob.
  for (let i = 0; i < G.enemies.length; i++) {
    for (let j = i + 1; j < G.enemies.length; j++) {
      const a = G.enemies[i], b = G.enemies[j];
      if (a.hp <= 0 || b.hp <= 0) continue;
      const d = distanceBetween(a.x, a.y, b.x, b.y);
      const min = a.radius + b.radius;
      if (d > 0.01 && d < min) {
        const push = (min - d) / d * 0.32;
        a.x -= (b.x - a.x) * push; a.y -= (b.y - a.y) * push;
        b.x += (b.x - a.x) * push; b.y += (b.y - a.y) * push;
      }
    }
  }
}

// The Warden: telegraphed ground slam, wraith summons, enrage at low health.
function updateBossAbilities(G, boss, dt, distToPlayer) {
  boss.slamCooldown -= dt;
  if (boss.slamCooldown <= 0 && distToPlayer < 460) {
    boss.slamCooldown = boss.hp < boss.maxHp * 0.33 ? 2.6 : 3.6;
    G.bossSlam = { x: G.player.x, y: G.player.y, timer: 0.85 };
    sfxBossRoar();
  }
  for (const threshold of boss.summonedAt) {
    if (boss.hp < boss.maxHp * threshold) {
      boss.summonedAt = boss.summonedAt.filter((t) => t !== threshold);
      for (const dx of [-190, 190]) {
        const wraith = makeEnemy('wraith', boss.x + dx, boss.y + 60, dx);
        G.enemies.push(wraith);
        spawnParticles(G, wraith.x, wraith.y - 30, 26, '#ff9a3c', 170, 0.9, 4, -80);
      }
      banner(G, 'The Warden calls its wraiths!', '');
    }
  }
}

function updateBossSlam(G, dt) {
  if (!G.bossSlam) return;
  G.bossSlam.timer -= dt;
  if (G.bossSlam.timer > 0) return;
  const slam = G.bossSlam;
  G.bossSlam = null;
  G.shake = Math.max(G.shake, 11);
  spawnParticles(G, slam.x, slam.y, 52, '#ff8a3c', 320, 0.9, 5, 320);
  spawnParticles(G, slam.x, slam.y, 30, '#6b5a52', 220, 1.1, 5, 380);
  if (distanceBetween(G.player.x, G.player.y, slam.x, slam.y) < 118) {
    damagePlayer(G, 26, slam.x, slam.y);
  }
}

function drawBossSlamTelegraph(ctx, G, camera) {
  if (!G.bossSlam) return;
  const x = G.bossSlam.x - camera.x, y = G.bossSlam.y - camera.y;
  const urgency = 1 - G.bossSlam.timer / 0.85;
  ctx.fillStyle = 'rgba(255,70,40,' + (0.16 + urgency * 0.3) + ')';
  ctx.beginPath(); ctx.ellipse(x, y, 118, 66, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,120,60,0.95)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(x, y, 118 * urgency, 66 * urgency, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1;
}

// ---- Enemy drawing --------------------------------------------------------------

function drawEnemyHealthBar(ctx, enemy, x, y) {
  if (enemy.hp >= enemy.maxHp || enemy.type === 'boss') return;
  const w = Math.max(44, enemy.radius * 2);
  ctx.fillStyle = 'rgba(20,14,10,0.75)';
  ctx.beginPath(); ctx.roundRect(x - w / 2, y, w, 7, 3); ctx.fill();
  ctx.fillStyle = enemy.hp / enemy.maxHp > 0.35 ? '#8fe86b' : '#ff7a5a';
  ctx.beginPath(); ctx.roundRect(x - w / 2 + 1, y + 1, (w - 2) * clampValue(enemy.hp / enemy.maxHp, 0, 1), 5, 2); ctx.fill();
}

function drawSlime(ctx, enemy, x, y) {
  const squash = 1 + Math.sin(enemy.phase * 1.6) * 0.16;
  drawSoftShadow(ctx, x + 3, y + 5, 24, 8);
  ctx.fillStyle = enemy.flashTimer > 0 ? '#ffffff' : 'rgba(96,205,92,0.92)';
  ctx.beginPath();
  ctx.ellipse(x, y - 16 * squash, 25 / squash, 19 * squash, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.ellipse(x - 9, y - 27 * squash, 8, 5, -0.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1e4020';
  ctx.beginPath(); ctx.arc(x - 8, y - 18 * squash, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 8, y - 18 * squash, 3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1e4020';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y - 11 * squash, 6, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  ctx.lineWidth = 1;
  ctx.fillStyle = '#ffb347'; // an ember heart inside the jelly
  ctx.beginPath(); ctx.arc(x, y - 13 * squash, 4.4 + Math.sin(enemy.phase * 3) * 0.9, 0, Math.PI * 2); ctx.fill();
}

function drawWolf(ctx, enemy, x, y) {
  const run = Math.sin(enemy.phase);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(enemy.facing, 1);
  drawSoftShadow(ctx, 2, 6, 34, 9);
  const fur = enemy.flashTimer > 0 ? '#ffffff' : '#6e7683';
  const dark = enemy.flashTimer > 0 ? '#ffffff' : '#4c525e';
  ctx.strokeStyle = dark;
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  for (const [lx, phase] of [[-20, 0], [-12, Math.PI], [16, Math.PI], [24, 0]]) {
    ctx.beginPath();
    ctx.moveTo(lx, -8);
    ctx.lineTo(lx + Math.sin(enemy.phase + phase) * 11, 8);
    ctx.stroke();
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = dark; // tail
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-30, -22); ctx.quadraticCurveTo(-46, -26 + run * 3, -50, -12); ctx.stroke();
  ctx.lineWidth = 1;
  ctx.fillStyle = fur;
  ctx.beginPath(); ctx.ellipse(0, -20, 34, 16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = dark; // saddle marking
  ctx.beginPath(); ctx.ellipse(-3, -27, 24, 10, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = fur; // head, ears, snout
  ctx.beginPath(); ctx.ellipse(34, -30, 15, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(24, -40); ctx.lineTo(28, -54); ctx.lineTo(34, -41);
  ctx.moveTo(36, -41); ctx.lineTo(43, -53); ctx.lineTo(46, -39);
  ctx.fill();
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.ellipse(48, -25, 9, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1c1f26';
  ctx.beginPath(); ctx.arc(55, -27, 2.8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffb347'; // ember eyes
  ctx.beginPath(); ctx.arc(38, -33, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff'; // fangs
  ctx.beginPath();
  ctx.moveTo(46, -20); ctx.lineTo(49, -20); ctx.lineTo(47.5, -14);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawWraith(ctx, enemy, x, y, time) {
  const hover = Math.sin(time * 2.6 + enemy.phase) * 6;
  const bodyY = y - 14 + hover;
  drawSoftShadow(ctx, x + 2, y + 6, 20, 7);
  const glow = ctx.createRadialGradient(x, bodyY - 26, 4, x, bodyY - 26, 52);
  glow.addColorStop(0, 'rgba(255,140,55,0.5)');
  glow.addColorStop(1, 'rgba(255,140,55,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, bodyY - 26, 52, 0, Math.PI * 2); ctx.fill();
  // Tattered cloak that dissolves into embers.
  ctx.fillStyle = enemy.flashTimer > 0 ? '#ffffff' : 'rgba(46,34,44,0.94)';
  ctx.beginPath();
  ctx.moveTo(x, bodyY - 62);
  ctx.quadraticCurveTo(x + 24, bodyY - 48, x + 19, bodyY - 8);
  for (let i = 0; i < 5; i++) {
    const tx = x + 19 - i * 9.5;
    ctx.lineTo(tx - 4.5, bodyY + 4 + Math.sin(time * 5 + i * 1.8 + enemy.phase) * 5);
    ctx.lineTo(tx - 9.5, bodyY - 8);
  }
  ctx.quadraticCurveTo(x - 24, bodyY - 48, x, bodyY - 62);
  ctx.fill();
  // Hood void with two burning eyes.
  ctx.fillStyle = '#140f16';
  ctx.beginPath(); ctx.ellipse(x, bodyY - 50, 11, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath(); ctx.arc(x - 4.5, bodyY - 51, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 4.5, bodyY - 51, 2.5, 0, Math.PI * 2); ctx.fill();
  // Clawed ember hands.
  for (const side of [-1, 1]) {
    const hx = x + side * 27, hy = bodyY - 26 + Math.sin(time * 3.4 + side) * 4;
    ctx.strokeStyle = enemy.flashTimer > 0 ? '#ffffff' : '#3a2c3c';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x + side * 15, bodyY - 38); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.lineWidth = 1;
    ctx.fillStyle = '#ff9a3c';
    for (let c = -1; c <= 1; c++) {
      ctx.beginPath();
      ctx.moveTo(hx + side * 2, hy + c * 4);
      ctx.lineTo(hx + side * 11, hy + c * 7);
      ctx.lineTo(hx + side * 2, hy + c * 4 + 3);
      ctx.fill();
    }
  }
}

function drawCinderWarden(ctx, G, enemy, x, y) {
  const time = G.time;
  const breathe = Math.sin(time * 2.2) * 2.5;
  drawSoftShadow(ctx, x + 6, y + 10, 58, 16);
  const glow = ctx.createRadialGradient(x, y - 70, 8, x, y - 70, 120);
  glow.addColorStop(0, 'rgba(255,120,45,0.42)');
  glow.addColorStop(1, 'rgba(255,120,45,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y - 70, 120, 0, Math.PI * 2); ctx.fill();

  const armor = enemy.flashTimer > 0 ? '#ffffff' : '#3d3236';
  const plate = enemy.flashTimer > 0 ? '#ffffff' : '#55434a';
  // Greaves and skirt of blackened plates.
  ctx.fillStyle = armor;
  ctx.fillRect(x - 34, y - 46, 24, 46);
  ctx.fillRect(x + 12, y - 46, 24, 46);
  ctx.fillStyle = plate;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(x - 42 + i * 19, y - 74);
    ctx.lineTo(x - 24 + i * 19, y - 74);
    ctx.lineTo(x - 30 + i * 19, y - 40);
    ctx.closePath(); ctx.fill();
  }
  // Massive torso with a molten core.
  ctx.fillStyle = armor;
  ctx.beginPath();
  ctx.moveTo(x - 48, y - 74);
  ctx.quadraticCurveTo(x - 56, y - 132 + breathe, x - 30, y - 146 + breathe);
  ctx.lineTo(x + 30, y - 146 + breathe);
  ctx.quadraticCurveTo(x + 56, y - 132 + breathe, x + 48, y - 74);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,140,55,0.95)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(x - 38, y - 128 + breathe); ctx.lineTo(x - 14, y - 104 + breathe); ctx.lineTo(x - 24, y - 82);
  ctx.moveTo(x + 36, y - 124 + breathe); ctx.lineTo(x + 16, y - 100 + breathe); ctx.lineTo(x + 26, y - 80);
  ctx.stroke();
  ctx.lineWidth = 1;
  const corePulse = 13 + Math.sin(time * 4.4) * 2.4;
  const core = ctx.createRadialGradient(x, y - 108 + breathe, 2, x, y - 108 + breathe, 40);
  core.addColorStop(0, 'rgba(255,230,160,0.98)');
  core.addColorStop(0.45, 'rgba(255,140,50,0.9)');
  core.addColorStop(1, 'rgba(255,90,30,0)');
  ctx.fillStyle = core;
  ctx.beginPath(); ctx.arc(x, y - 108 + breathe, 40, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe9ae';
  ctx.beginPath(); ctx.arc(x, y - 108 + breathe, corePulse, 0, Math.PI * 2); ctx.fill();
  // Pauldrons like broken bells, arms ending in ember claws.
  for (const side of [-1, 1]) {
    ctx.fillStyle = plate;
    ctx.beginPath(); ctx.arc(x + side * 52, y - 136 + breathe, 25, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(x + side * 52 - 25, y - 138 + breathe, 50, 12);
    ctx.strokeStyle = armor;
    ctx.lineWidth = 17;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + side * 54, y - 126 + breathe);
    ctx.lineTo(x + side * 66, y - 66 + Math.sin(time * 2.2 + side) * 5);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.fillStyle = '#ff9a3c';
    for (let c = -1; c <= 1; c++) {
      ctx.beginPath();
      ctx.moveTo(x + side * 66 + c * 7, y - 60);
      ctx.lineTo(x + side * 66 + c * 11, y - 34);
      ctx.lineTo(x + side * 66 + c * 7 + 6, y - 58);
      ctx.fill();
    }
  }
  // Horned helm, eyes like coals.
  ctx.fillStyle = armor;
  ctx.beginPath(); ctx.ellipse(x, y - 162 + breathe, 24, 27, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = plate;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + side * 18, y - 178 + breathe);
    ctx.quadraticCurveTo(x + side * 52, y - 196 + breathe, x + side * 58, y - 162 + breathe);
    ctx.stroke();
  }
  ctx.lineWidth = 1;
  ctx.fillStyle = '#140f12';
  ctx.beginPath(); ctx.ellipse(x, y - 158 + breathe, 16, 18, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath(); ctx.arc(x - 7, y - 162 + breathe, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 7, y - 162 + breathe, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,140,55,0.9)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(x - 8, y - 146 + breathe); ctx.lineTo(x + 8, y - 146 + breathe); ctx.stroke();
  ctx.lineWidth = 1;
}

function drawEnemy(ctx, G, enemy, camera) {
  if (enemy.hp <= 0) return;
  const x = enemy.x - camera.x, y = enemy.y - camera.y;
  if (enemy.type === 'slime') drawSlime(ctx, enemy, x, y);
  else if (enemy.type === 'wolf') drawWolf(ctx, enemy, x, y);
  else if (enemy.type === 'wraith') drawWraith(ctx, enemy, x, y, G.time);
  else if (enemy.type === 'boss') drawCinderWarden(ctx, G, enemy, x, y);
  const barY = enemy.type === 'wraith' ? y - 96 : y - enemy.radius - 34;
  drawEnemyHealthBar(ctx, enemy, x, barY);
}
