// Emberfall Vale — the traveller: movement, stamina, dash, sword and bow,
// the ember steed mount, damage, experience and level-up upgrades.
// Also the shared particle and floating-text effects combat throws around.

function createPlayer() {
  return {
    x: 650, y: 3960, vx: 0, vy: 0,
    facing: -Math.PI / 2, aimAngle: -Math.PI / 2,
    hp: 100, maxHp: 100,
    stamina: 100, maxStamina: 100,
    level: 1, xp: 0, xpNext: 60,
    gold: 20, shards: 0, potions: 2,
    speedBonus: 0, damageBonus: 0,
    mounted: false,
    steed: { x: 720, y: 3960, angle: 0, gallop: 0, summoned: false },
    swingTimer: 0, swingCooldown: 0, bowCooldown: 0,
    dashTimer: 0, dashCooldown: 0, hurtTimer: 0, lavaTimer: 0,
    walkPhase: 0, moving: false, sprinting: false,
  };
}

// ---- Particles and floating combat text -----------------------------------

function spawnParticles(G, x, y, count, color, speed, life, size, gravity) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const velocity = speed * (0.3 + Math.random() * 0.9);
    G.particles.push({
      x, y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity - speed * 0.25,
      life: life * (0.6 + Math.random() * 0.7),
      maxLife: life, color, size: size * (0.6 + Math.random() * 0.9),
      gravity: gravity || 0,
    });
  }
}

function spawnFloatingText(G, x, y, text, color) {
  G.floaters.push({ x, y, text, color: color || '#ffe9b8', life: 1.15 });
}

function updateParticlesAndFloaters(G, dt) {
  for (const p of G.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += p.gravity * dt;
    p.vx *= (1 - 2.2 * dt);
    p.vy *= (1 - 1.4 * dt);
  }
  G.particles = G.particles.filter((p) => p.life > 0);
  for (const f of G.floaters) { f.life -= dt; f.y -= 42 * dt; }
  G.floaters = G.floaters.filter((f) => f.life > 0);
}

function drawParticles(ctx, G, camera) {
  for (const p of G.particles) {
    ctx.globalAlpha = clampValue(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x - camera.x, p.y - camera.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloatingTexts(ctx, G, camera) {
  ctx.font = 'bold 16px Georgia, serif';
  ctx.textAlign = 'center';
  for (const f of G.floaters) {
    ctx.globalAlpha = clampValue(f.life, 0, 1);
    ctx.fillStyle = 'rgba(30,20,12,0.8)';
    ctx.fillText(f.text, f.x - camera.x + 1.5, f.y - camera.y + 1.5);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - camera.x, f.y - camera.y);
  }
  ctx.globalAlpha = 1;
}

// ---- Movement ---------------------------------------------------------------

function playerMoveInput(G) {
  let dx = 0, dy = 0;
  if (G.keys.has('KeyA') || G.keys.has('ArrowLeft')) dx -= 1;
  if (G.keys.has('KeyD') || G.keys.has('ArrowRight')) dx += 1;
  if (G.keys.has('KeyW') || G.keys.has('ArrowUp')) dy -= 1;
  if (G.keys.has('KeyS') || G.keys.has('ArrowDown')) dy += 1;
  if (G.demo.active) { dx = G.demo.dx; dy = G.demo.dy; }
  const length = Math.hypot(dx, dy);
  if (length > 0) { dx /= length; dy /= length; }
  return { dx, dy, moving: length > 0 };
}

// Slide along obstacles axis by axis; the river only lets you cross at bridges.
function movePlayerWithCollision(G, dt) {
  const p = G.player;
  const tryAxis = (nx, ny) => {
    nx = clampValue(nx, 46, WORLD_W - 46);
    ny = clampValue(ny, 46, WORLD_H - 46);
    if (isInRiver(nx, ny) && !isOnBridge(nx, ny)) return false;
    for (const prop of G.solidProps) {
      if (Math.abs(prop.x - nx) > 130 || Math.abs(prop.y - ny) > 130) continue;
      const radius = prop.solid * prop.s + (p.mounted ? 20 : 15);
      if (distanceBetween(nx, ny, prop.x, prop.y - 6) < radius) return false;
    }
    p.x = nx; p.y = ny;
    return true;
  };
  tryAxis(p.x + p.vx * dt, p.y);
  tryAxis(p.x, p.y + p.vy * dt);
}

function updatePlayer(G, dt) {
  const p = G.player;
  const input = playerMoveInput(G);
  p.moving = input.moving;
  const wantSprint = (G.keys.has('ShiftLeft') || G.keys.has('ShiftRight') || G.demo.sprint) && input.moving;
  p.sprinting = wantSprint && p.stamina > 1;

  let speed = p.mounted ? 515 : 238;
  if (p.sprinting) speed = p.mounted ? 655 : 362;
  speed += p.speedBonus * (p.mounted ? 0.6 : 1);
  if (p.dashTimer > 0) speed = 760;

  const accel = p.mounted ? 3.2 : 11; // the steed has weight; feet are nimble
  const targetVx = input.dx * speed, targetVy = input.dy * speed;
  p.vx = lerpValue(p.vx, targetVx, clampValue(accel * dt, 0, 1));
  p.vy = lerpValue(p.vy, targetVy, clampValue(accel * dt, 0, 1));
  movePlayerWithCollision(G, dt);

  if (input.moving) {
    p.facing = Math.atan2(input.dy, input.dx);
    p.walkPhase += dt * (p.mounted ? 13 : p.sprinting ? 13 : 9.5);
    if (p.mounted && Math.random() < 0.55) {
      spawnParticles(G, p.x - Math.cos(p.facing) * 34, p.y + 8, 1, '#ff9a3c', 26, 0.55, 3.2, -60);
    }
  }
  if (!G.demo.active) {
    p.aimAngle = Math.atan2(G.mouse.worldY - p.y, G.mouse.worldX - p.x);
  } else {
    p.aimAngle = p.facing;
  }

  // Stamina: sprinting and dashing spend it, standing still refills it fast.
  if (p.sprinting) p.stamina = Math.max(0, p.stamina - dt * (p.mounted ? 9 : 21));
  else p.stamina = Math.min(p.maxStamina, p.stamina + dt * (input.moving ? 13 : 26));

  p.swingTimer = Math.max(0, p.swingTimer - dt);
  p.swingCooldown = Math.max(0, p.swingCooldown - dt);
  p.bowCooldown = Math.max(0, p.bowCooldown - dt);
  p.dashTimer = Math.max(0, p.dashTimer - dt);
  p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  p.hurtTimer = Math.max(0, p.hurtTimer - dt);

  // Standing in lava hurts. The ember coast is not a bath.
  p.lavaTimer -= dt;
  if (p.lavaTimer <= 0) {
    const inLava = G.world.props.some((prop) => prop.kind === 'lava' &&
      distanceBetween(p.x, p.y, prop.x, prop.y) < 34 * prop.s);
    if (inLava) { damagePlayer(G, 7, p.x, p.y + 10); p.lavaTimer = 0.55; }
    else p.lavaTimer = 0.2;
  }

  // The steed follows its rider's position while mounted, waits where left.
  if (p.mounted) {
    p.steed.x = p.x; p.steed.y = p.y;
    p.steed.angle = p.facing;
    p.steed.gallop = p.walkPhase;
  }
}

function tryDash(G) {
  const p = G.player;
  if (p.dashCooldown > 0 || p.stamina < 18 || p.mounted) return;
  const input = playerMoveInput(G);
  const angle = input.moving ? Math.atan2(input.dy, input.dx) : p.aimAngle;
  p.vx = Math.cos(angle) * 760;
  p.vy = Math.sin(angle) * 760;
  p.dashTimer = 0.19;
  p.dashCooldown = 0.85;
  p.stamina -= 18;
  sfxDash();
  spawnParticles(G, p.x, p.y - 10, 10, 'rgba(255,220,170,0.9)', 90, 0.4, 3, 0);
}

// ---- Combat -----------------------------------------------------------------

function tryMeleeSwing(G) {
  const p = G.player;
  if (p.swingCooldown > 0) return;
  if (p.mounted) toggleMount(G); // sword work is done on foot
  p.swingTimer = 0.24;
  p.swingCooldown = 0.36;
  p.facing = p.aimAngle;
  sfxSwordSwing();
  const damage = 17 + p.damageBonus;
  let hitAny = false;
  for (const enemy of G.enemies) {
    if (enemy.hp <= 0) continue;
    const dist = distanceBetween(p.x, p.y, enemy.x, enemy.y);
    if (dist > 104 + enemy.radius) continue;
    let angleDiff = Math.atan2(enemy.y - p.y, enemy.x - p.x) - p.aimAngle;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
    if (Math.abs(angleDiff) > 1.25) continue;
    hurtEnemy(G, enemy, damage, p.aimAngle, 330);
    hitAny = true;
  }
  if (hitAny) G.shake = Math.max(G.shake, 3.2);
}

function tryBowShot(G) {
  const p = G.player;
  if (p.bowCooldown > 0 || p.stamina < 6) return;
  p.bowCooldown = 0.4;
  p.stamina -= 6;
  p.facing = p.aimAngle;
  sfxBowShot();
  G.projectiles.push({
    x: p.x + Math.cos(p.aimAngle) * 22,
    y: p.y - 18 + Math.sin(p.aimAngle) * 22,
    vx: Math.cos(p.aimAngle) * 760,
    vy: Math.sin(p.aimAngle) * 760,
    damage: 13 + p.damageBonus * 0.8,
    life: 0.95, fromPlayer: true,
  });
}

function updateProjectiles(G, dt) {
  for (const shot of G.projectiles) {
    shot.life -= dt;
    shot.x += shot.vx * dt;
    shot.y += shot.vy * dt;
    if (shot.fromPlayer) {
      for (const enemy of G.enemies) {
        if (enemy.hp <= 0) continue;
        if (distanceBetween(shot.x, shot.y, enemy.x, enemy.y - 14) < enemy.radius + 8) {
          hurtEnemy(G, enemy, shot.damage, Math.atan2(shot.vy, shot.vx), 190);
          shot.life = 0;
          break;
        }
      }
    } else if (distanceBetween(shot.x, shot.y, G.player.x, G.player.y - 16) < 24) {
      damagePlayer(G, shot.damage, shot.x - shot.vx * 0.05, shot.y - shot.vy * 0.05);
      shot.life = 0;
    }
  }
  G.projectiles = G.projectiles.filter((s) => s.life > 0);
}

function drawProjectiles(ctx, G, camera) {
  for (const shot of G.projectiles) {
    const x = shot.x - camera.x, y = shot.y - camera.y;
    const angle = Math.atan2(shot.vy, shot.vx);
    ctx.strokeStyle = shot.fromPlayer ? '#e8d9b0' : '#ff8a4a';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(angle) * 15, y - Math.sin(angle) * 15);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.fillStyle = shot.fromPlayer ? '#c9d4dc' : '#ffd97a';
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(angle) * 6, y + Math.sin(angle) * 6);
    ctx.lineTo(x + Math.cos(angle + 2.5) * 5, y + Math.sin(angle + 2.5) * 5);
    ctx.lineTo(x + Math.cos(angle - 2.5) * 5, y + Math.sin(angle - 2.5) * 5);
    ctx.closePath(); ctx.fill();
  }
}

function damagePlayer(G, amount, fromX, fromY) {
  const p = G.player;
  if (p.dashTimer > 0 || G.mode !== 'play') return;
  p.hp -= amount;
  p.hurtTimer = 0.32;
  G.shake = Math.max(G.shake, 5.5);
  sfxPlayerHurt();
  spawnParticles(G, p.x, p.y - 20, 9, '#e85a4a', 130, 0.5, 3.4, 220);
  spawnFloatingText(G, p.x, p.y - 58, '-' + Math.round(amount), '#ff9a8a');
  const push = Math.atan2(p.y - fromY, p.x - fromX);
  p.vx += Math.cos(push) * 210;
  p.vy += Math.sin(push) * 210;
  if (p.hp <= 0) onPlayerDeath(G);
}

function healPlayer(G, amount) {
  const p = G.player;
  p.hp = Math.min(p.maxHp, p.hp + amount);
  spawnParticles(G, p.x, p.y - 18, 14, '#8fe8a8', 70, 0.8, 3.4, -140);
  spawnFloatingText(G, p.x, p.y - 60, '+' + Math.round(amount) + ' HP', '#a8f0bc');
}

function drinkPotion(G) {
  const p = G.player;
  if (p.potions <= 0) { toast(G, 'No potions left — chests and quests restock them.'); return; }
  if (p.hp >= p.maxHp) { toast(G, 'Already at full health.'); return; }
  p.potions -= 1;
  healPlayer(G, 55);
}

// ---- The ember steed ----------------------------------------------------------

function toggleMount(G) {
  const p = G.player;
  if (p.mounted) {
    p.mounted = false;
    p.steed.x = p.x + 42;
    p.steed.y = p.y + 12;
    toast(G, 'Dismounted. Press R to ride again.');
    return;
  }
  // Summoning calls the steed to your side in a ring of embers, then mounts.
  p.steed.summoned = true;
  p.steed.x = p.x;
  p.steed.y = p.y;
  p.mounted = true;
  sfxMountCall();
  spawnParticles(G, p.x, p.y - 8, 34, '#ff9a3c', 190, 0.85, 4, -120);
  spawnParticles(G, p.x, p.y - 8, 18, '#ffd97a', 120, 1.1, 3, -90);
  toast(G, 'The ember steed answers. Shift to gallop, R to dismount.');
}

// ---- Experience and upgrades --------------------------------------------------

function gainExperience(G, amount) {
  const p = G.player;
  p.xp += amount;
  spawnFloatingText(G, p.x, p.y - 72, '+' + amount + ' XP', '#b8e6ff');
  while (p.xp >= p.xpNext) {
    p.xp -= p.xpNext;
    p.level += 1;
    p.xpNext = Math.floor(p.xpNext * 1.45) + 20;
    G.pendingLevelUps += 1;
  }
  if (G.pendingLevelUps > 0 && G.mode === 'play') {
    G.mode = 'levelup';
    sfxLevelUp();
    spawnParticles(G, p.x, p.y - 24, 42, '#ffe9a8', 210, 1.2, 4, -160);
  }
}

function applyLevelUpChoice(G, choice) {
  const p = G.player;
  if (choice === 1) { p.maxHp += 24; healPlayer(G, 24); toast(G, 'Vitality up: +24 max health.'); }
  if (choice === 2) { p.damageBonus += 5; toast(G, 'Ember edge: +5 damage on sword and bow.'); }
  if (choice === 3) { p.speedBonus += 22; p.maxStamina += 18; toast(G, 'Windstep: faster feet, deeper breath.'); }
  G.pendingLevelUps -= 1;
  if (G.pendingLevelUps <= 0 && G.mode === 'levelup') G.mode = 'play';
}

// ---- Drawing the traveller and steed ------------------------------------------

function drawEmberSteed(ctx, x, y, angle, gallop, moving) {
  const flip = Math.cos(angle) < 0 ? -1 : 1;
  const bob = moving ? Math.abs(Math.sin(gallop)) * 5 : Math.sin(gallop * 0.3) * 1.2;
  ctx.save();
  ctx.translate(x, y - bob);
  ctx.scale(flip, 1);
  drawSoftShadow(ctx, 2, 16 + bob, 46, 12);
  // Legs, galloping in pairs.
  ctx.strokeStyle = '#4a2e26';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  const legSwing = moving ? Math.sin(gallop) * 17 : 0;
  for (const [lx, phase] of [[-28, 0], [-19, Math.PI], [24, Math.PI], [33, 0]]) {
    ctx.beginPath();
    ctx.moveTo(lx, 2);
    ctx.lineTo(lx + Math.sin(gallop + phase) * (moving ? 15 : 2), 24);
    ctx.stroke();
  }
  ctx.lineWidth = 1;
  // Tail of living flame.
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = ['rgba(255,110,40,0.85)', 'rgba(255,160,60,0.85)', 'rgba(255,205,100,0.9)'][i];
    ctx.beginPath();
    ctx.ellipse(-46 - i * 7, -8 + Math.sin(gallop * 1.4 + i) * 4, 15 - i * 3, 6.5 - i, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Body: dark basalt hide with ember cracks.
  ctx.fillStyle = '#50342c';
  ctx.beginPath(); ctx.ellipse(0, -8, 42, 19, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5f4034';
  ctx.beginPath(); ctx.ellipse(-4, -13, 34, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,140,55,0.9)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-24, -16); ctx.lineTo(-10, -8); ctx.lineTo(-16, 0);
  ctx.moveTo(8, -18); ctx.lineTo(18, -9); ctx.lineTo(12, -1);
  ctx.stroke();
  ctx.lineWidth = 1;
  // Neck and head.
  ctx.fillStyle = '#50342c';
  ctx.beginPath();
  ctx.moveTo(26, -20); ctx.lineTo(48, -44); ctx.lineTo(60, -38); ctx.lineTo(42, -8);
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.ellipse(58, -42, 15, 8.5, 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3d2721'; // muzzle
  ctx.beginPath(); ctx.ellipse(69, -37, 7, 5.5, 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd97a'; // eye
  ctx.beginPath(); ctx.arc(56, -46, 2.6, 0, Math.PI * 2); ctx.fill();
  // Mane of flame along the neck.
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    ctx.fillStyle = i % 2 ? 'rgba(255,150,55,0.92)' : 'rgba(255,105,38,0.92)';
    ctx.beginPath();
    ctx.ellipse(30 + t * 20, -30 - t * 20 + Math.sin(gallop * 1.6 + i * 1.7) * 2.5,
                13 - t * 4, 6 - t * 1.6, -0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  // Saddle blanket.
  ctx.fillStyle = '#a63d2a';
  ctx.fillRect(-17, -27, 32, 15);
  ctx.fillStyle = '#d9a441';
  ctx.fillRect(-17, -14, 32, 3.4);
  ctx.restore();
}

function drawPlayer(ctx, G, camera) {
  const p = G.player;
  const x = p.x - camera.x, y = p.y - camera.y;
  const time = G.time;
  if (p.mounted) {
    drawEmberSteed(ctx, x, y, p.facing, p.walkPhase, p.moving);
  } else if (p.steed.summoned && distanceBetween(p.x, p.y, p.steed.x, p.steed.y) < 900) {
    drawEmberSteed(ctx, p.steed.x - camera.x, p.steed.y - camera.y, p.steed.angle, time * 2.2, false);
  }

  const riderLift = p.mounted ? 29 : 0;
  const bob = p.moving && !p.mounted ? Math.abs(Math.sin(p.walkPhase)) * 3.4 : Math.sin(time * 2.4) * 1.1;
  const bodyY = y - riderLift - bob;
  if (!p.mounted) drawSoftShadow(ctx, x + 3, y + 5, 17, 6);
  if (p.hurtTimer > 0.18) {
    ctx.fillStyle = 'rgba(255,90,70,0.4)';
    ctx.beginPath(); ctx.arc(x, bodyY - 22, 26, 0, Math.PI * 2); ctx.fill();
  }
  const flip = Math.cos(p.aimAngle) < 0 ? -1 : 1;

  // Boots stepping under the cloak.
  if (!p.mounted) {
    ctx.fillStyle = '#4a3626';
    const step = p.moving ? Math.sin(p.walkPhase) * 8 : 0;
    ctx.beginPath(); ctx.ellipse(x - 6 + step * 0.6, y - 1, 5.5, 3.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 6 - step * 0.6, y - 1, 5.5, 3.6, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Cloak: deep teal with an ember-orange lining edge.
  ctx.fillStyle = '#27655f';
  ctx.beginPath();
  ctx.moveTo(x, bodyY - 44);
  ctx.quadraticCurveTo(x + 17, bodyY - 30, x + 14, bodyY - 2);
  ctx.quadraticCurveTo(x, bodyY + 3, x - 14, bodyY - 2);
  ctx.quadraticCurveTo(x - 17, bodyY - 30, x, bodyY - 44);
  ctx.fill();
  ctx.strokeStyle = '#e8763a';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(x - 13, bodyY - 5);
  ctx.quadraticCurveTo(x, bodyY + 2, x + 13, bodyY - 5);
  ctx.stroke();
  ctx.lineWidth = 1;
  // Belt and satchel.
  ctx.fillStyle = '#6b4a2c';
  ctx.fillRect(x - 11, bodyY - 20, 22, 5);
  ctx.fillStyle = '#d9a441';
  ctx.fillRect(x - 3, bodyY - 20, 6, 5);
  // Head, hood and ember scarf.
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath(); ctx.arc(x, bodyY - 48, 10.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1f524d';
  ctx.beginPath(); ctx.arc(x, bodyY - 51, 12, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 12, bodyY - 50);
  ctx.quadraticCurveTo(x, bodyY - 66, x + 12, bodyY - 50);
  ctx.quadraticCurveTo(x, bodyY - 56, x - 12, bodyY - 50);
  ctx.fill();
  ctx.fillStyle = '#2c2118'; // eyes toward the aim
  ctx.beginPath(); ctx.arc(x + flip * 3.6 - 3, bodyY - 48, 1.7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + flip * 3.6 + 3.4, bodyY - 48, 1.7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8763a'; // scarf, streaming behind
  const scarfWave = Math.sin(time * 6) * 3;
  ctx.beginPath();
  ctx.moveTo(x - flip * 6, bodyY - 40);
  ctx.quadraticCurveTo(x - flip * 24, bodyY - 36 + scarfWave, x - flip * 30, bodyY - 26 + scarfWave);
  ctx.quadraticCurveTo(x - flip * 16, bodyY - 30, x - flip * 4, bodyY - 33);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(x - 9, bodyY - 42, 18, 6);

  // Sword arm: swing arc when attacking, resting blade otherwise.
  const handX = x + Math.cos(p.aimAngle) * 15;
  const handY = bodyY - 26 + Math.sin(p.aimAngle) * 9;
  if (p.swingTimer > 0) {
    const progress = 1 - p.swingTimer / 0.24;
    const arcAngle = p.aimAngle - 1.5 + progress * 3;
    ctx.strokeStyle = 'rgba(255,240,200,' + (0.75 * (1 - progress)) + ')';
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.arc(x, bodyY - 24, 62, arcAngle - 0.7, arcAngle + 0.25);
    ctx.stroke();
    ctx.lineWidth = 1;
    drawBlade(ctx, handX, handY, arcAngle);
  } else if (G.mouse.rightDown || p.bowCooldown > 0.22) {
    drawBow(ctx, handX, handY, p.aimAngle);
  } else {
    drawBlade(ctx, handX, handY, p.aimAngle + 0.85);
  }
  // Dash afterimage ring.
  if (p.dashTimer > 0) {
    ctx.strokeStyle = 'rgba(255,220,170,0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(x, y - 14, 30, 15, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1;
  }
}

function drawBlade(ctx, x, y, angle) {
  const tipX = x + Math.cos(angle) * 34, tipY = y + Math.sin(angle) * 34;
  ctx.strokeStyle = '#dfe8ee';
  ctx.lineWidth = 4.4;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tipX, tipY); ctx.stroke();
  ctx.strokeStyle = '#ffb347'; // ember runes along the blade
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x + Math.cos(angle) * 10, y + Math.sin(angle) * 10);
  ctx.lineTo(x + Math.cos(angle) * 27, y + Math.sin(angle) * 27);
  ctx.stroke();
  ctx.strokeStyle = '#6b4a2c';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(angle) * 7, y - Math.sin(angle) * 7);
  ctx.lineTo(x, y);
  ctx.stroke();
  ctx.lineWidth = 1;
}

function drawBow(ctx, x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 3.6;
  ctx.beginPath(); ctx.arc(2, 0, 21, -1.25, 1.25); ctx.stroke();
  ctx.strokeStyle = 'rgba(240,240,230,0.9)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(2 + Math.cos(-1.25) * 21, Math.sin(-1.25) * 21);
  ctx.lineTo(-4, 0);
  ctx.lineTo(2 + Math.cos(1.25) * 21, Math.sin(1.25) * 21);
  ctx.stroke();
  ctx.strokeStyle = '#e8d9b0';
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(24, 0); ctx.stroke();
  ctx.lineWidth = 1;
  ctx.restore();
}
