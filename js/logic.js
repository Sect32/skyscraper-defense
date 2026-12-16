// ===================== SKYSCRAPER DEFENSE — GAME RULES =====================
// The robots took the tower from the roof and are coming down. You fight your way up.
// Each floor: you arrive by the stairs on one side (your base); the robots pour down
// the stairs on the far side. The stairwells switch sides every floor (switchback).
// Clearing waves unlocks the floor toward the up-stairs; the third wave opens them.
// Floors you've conquered stay active and keep getting smaller attacks.

const GW = 540, GH = 1080;
const TOP_FLOOR = 15, WAVES_PER_FLOOR = 3;
const FH = 240;                            // floor height (world px)
const ROOF_Y = 210;
const GROUND = ROOF_Y + TOP_FLOOR * FH;    // street level (bottom of floor 1)
const WORLD_H = GROUND + 210;
const BX0 = 22, BX1 = 518, INNER = BX1 - BX0;
const STAIR_W = 46, STAIR_H = 84;
const SEC_W = (INNER - 2 * STAIR_W) / 3;
const SPAWN_U = INNER - 6, GOAL_U = STAIR_W;

function floorBase(f) { return GROUND - (f - 1) * FH; }   // bottom edge of floor f
function floorLine(f) { return floorBase(f) - 10; }       // walking surface
function ceilY(f) { return floorBase(f) - FH + 8; }       // underside of the ceiling
function baseRight(f) { return f % 2 === 1; }             // odd floors: your base is on the right
function fx(f, u) { return baseRight(f) ? BX1 - u : BX0 + u; }   // u = distance from your base
function secU(k) { return STAIR_W + k * SEC_W; }
function stairOff(u) { const s = INNER - STAIR_W; return u > s ? -(u - s) / STAIR_W * STAIR_H : 0; }

// tier: 1..3. Each defense looks different at each tier (see art.js).
const TOWERS = {
  guard:     { name: 'Security Guard', tiers: ['Guard', 'SWAT Trooper', 'Power Armor'],   short: 'Guard',  cost: 50,  unlock: 1, mount: 'floor', range: 140, dmg: 10, rate: 0.5,  hitsAir: true,  desc: 'Shoots walkers + flyers' },
  sprinkler: { name: 'Sprinkler',      tiers: ['Sprinkler', 'Foam Cannon', 'Cryo Jet'],     short: 'Spray',  cost: 60,  unlock: 1, mount: 'ceil',  range: 72,  dmg: 4,  rate: 0.25, hitsAir: false, slow: [0.4, 0.5, 0.65], desc: 'Slows walkers' },
  tesla:     { name: 'Tesla Coil',     tiers: ['Tesla Coil', 'Twin Coil', 'Storm Tower'],   short: 'Tesla',  cost: 100, unlock: 2, mount: 'floor', range: 128, dmg: 14, rate: 1.0,  hitsAir: true,  chain: [3, 4, 5], desc: 'Lightning chains between bots' },
  laser:     { name: 'Laser Turret',   tiers: ['Laser', 'Twin Laser', 'Plasma Cannon'],     short: 'Laser',  cost: 150, unlock: 4, mount: 'ceil',  range: 270, dmg: 46, rate: 1.4,  hitsAir: true,  desc: 'Long range, hits the toughest' },
  rocket:    { name: 'Rocket Pod',     tiers: ['Rocket Pod', 'Twin Pod', 'Missile Battery'], short: 'Rocket', cost: 200, unlock: 6, mount: 'floor', range: 200, dmg: 36, rate: 1.8,  hitsAir: true,  splash: 52, desc: 'Homing missiles, splash damage' },
  railgun:   { name: 'Railgun',        tiers: ['Railgun', 'Heavy Rail', 'Annihilator'],     short: 'Rail',   cost: 240, unlock: 9, mount: 'ceil',  range: 300, dmg: 45, rate: 3.4,  hitsAir: true,  pierce: [3, 5, 8], desc: 'Beam pierces a line of bots' },
};
const TOWER_ORDER = ['guard', 'sprinkler', 'tesla', 'laser', 'rocket', 'railgun'];
const TIER_DMG = [1, 1.7, 2.8], TIER_RANGE = [1, 1.1, 1.2];

const ENEMIES = {
  scuttler: { name: 'Scuttler', hp: 30,  speed: 36, reward: 6,   xp: 4,  dmg: 1,  air: false, r: 17 },
  runner:   { name: 'Runner',   hp: 18,  speed: 70, reward: 5,   xp: 3,  dmg: 1,  air: false, r: 14 },
  drone:    { name: 'Drone',    hp: 26,  speed: 45, reward: 8,   xp: 5,  dmg: 1,  air: true,  r: 17 },
  brute:    { name: 'Brute',    hp: 150, speed: 21, reward: 20,  xp: 12, dmg: 3,  air: false, r: 27 },
  boss:     { name: 'MEGA-BOT', hp: 900, speed: 16, reward: 120, xp: 70, dmg: 10, air: false, r: 44 },
};

const POWERUPS = {
  overcharge: { name: 'OVERCHARGE', icon: '⚡', color: 0xffd84a, w: 25, desc: 'Defenses fire twice as fast!' },
  freeze:     { name: 'DEEP FREEZE', icon: '❄️', color: 0x7fe6ff, w: 20, desc: 'Every robot frozen solid!' },
  airstrike:  { name: 'AIRSTRIKE',  icon: '🚀', color: 0xff8a3d, w: 20, desc: 'Missiles rain on the robots!' },
  cash:       { name: 'JACKPOT',    icon: '💰', color: 0x7dff9b, w: 25, desc: '' },
  repair:     { name: 'REPAIR',     icon: '❤️', color: 0xff6b8a, w: 10, desc: '+5 lives' },
};

function hpMul(floor, wave) { const f = floor - 1; return 1 + 0.4 * f + 0.15 * f * f + 0.1 * (wave - 1); }
function rand(seed) { const x = Math.sin(seed * 12.9898) * 43758.5453; return x - Math.floor(x); }

function pickType(floor, wave, r) {
  let t = 'scuttler';
  if (wave >= 2 && r < 0.3) t = 'runner';
  if (floor >= 2 && r >= 0.3 && r < 0.5) t = 'drone';
  if (floor >= 3 && r >= 0.5 && r < 0.5 + Math.min(0.2, 0.04 * floor)) t = 'brute';
  if (floor === 1 && wave === 1) t = 'scuttler';
  return t;
}

// Main wave hits the newest floor; smaller side attacks hit every floor below.
function genWave(top, wave) {
  const q = [];
  const total = 8 + top * 2 + wave * 2;
  const gap = Math.max(0.45, 1.0 - top * 0.035);
  const m = hpMul(top, wave);
  for (let i = 0; i < total; i++)
    q.push({ type: pickType(top, wave, rand(i * 7.31 + top * 13.7 + wave * 3.3)), t: i * gap, floor: top, hpM: m });
  if ((top % 3 === 0 || top === TOP_FLOOR) && wave === WAVES_PER_FLOOR) q.push({ type: 'boss', t: total * gap + 2, floor: top, hpM: m });
  for (let f = 1; f < top; f++) {
    const n = 2 + Math.floor(top / 4) + wave;
    const sm = hpMul(top, wave) * 0.5;
    const span = total * gap;
    for (let i = 0; i < n; i++)
      q.push({ type: pickType(f + 1, 2, rand(i * 3.7 + f * 5.1 + top * 1.9 + wave)), t: 2 + (i + 0.5) * span / n + rand(f * 9 + i) * 2, floor: f, hpM: sm });
  }
  return q.sort((a, b) => a.t - b.t);
}

function xpNeeded(level) { return 40 + 40 * level; }
function dmgMul(level) { return 1 + 0.1 * (level - 1); }
function rangeMul(level) { return 1 + 0.015 * Math.min(level - 1, 20); }

function buildSlots() {
  const slots = [];
  for (let f = 1; f <= TOP_FLOOR; f++) for (let k = 0; k < 3; k++) {
    [0.27, 0.73].forEach(p => { const u = secU(k) + SEC_W * p; slots.push({ floor: f, section: k, kind: 'floor', u, x: Math.round(fx(f, u)), tower: null }); });
    const u = secU(k) + SEC_W * 0.5;
    slots.push({ floor: f, section: k, kind: 'ceil', u, x: Math.round(fx(f, u)), tower: null });
  }
  slots.forEach((s, i) => { s.id = i; });
  return slots;
}

// ===================== STATE =====================
const G = { events: [] };   // events: things the renderer/audio react to
function emit(type, data) { G.events.push(Object.assign({ type }, data)); }

function newGame() {
  Object.assign(G, {
    state: 'title', floor: 1, wave: 1, wavesCleared: 0,
    lives: 20, credits: 130, level: 1, xp: 0,
    slots: buildSlots(), enemies: [], shots: [], missiles: [], bolts: [], drops: [], strikes: [],
    buff: { overcharge: 0, freeze: 0 },
    spawnQueue: [], waveTime: 0, selected: null, inspect: null, speed: 1, time: 0, snapshot: null,
    events: [],
  });
  takeSnapshot();
}

function takeSnapshot() {
  G.snapshot = {
    floor: G.floor, lives: G.lives, credits: G.credits, level: G.level, xp: G.xp,
    towers: G.slots.filter(s => s.tower).map(s => ({ id: s.id, type: s.tower.type, tier: s.tower.tier, spent: s.tower.spent })),
  };
  try { localStorage.setItem('skyscraper-defense-v3', JSON.stringify(G.snapshot)); } catch (e) {}
}
function loadSave() {
  try { const s = JSON.parse(localStorage.getItem('skyscraper-defense-v3')); if (s && s.floor) return s; } catch (e) {}
  return null;
}
function clearSave() { try { localStorage.removeItem('skyscraper-defense-v3'); } catch (e) {} }

function startFrom(snap) {
  const s = JSON.parse(JSON.stringify(snap));
  Object.assign(G, { floor: s.floor, lives: s.lives, credits: s.credits, level: s.level, xp: s.xp });
  G.slots = buildSlots();
  (s.towers || []).forEach(t => { const sl = G.slots[t.id]; if (sl && TOWERS[t.type]) sl.tower = { type: t.type, tier: t.tier, spent: t.spent, cd: 0, aim: baseRight(sl.floor) ? Math.PI : 0, flash: 0 }; });
  G.wave = 1; G.wavesCleared = 0;
  G.enemies = []; G.shots = []; G.missiles = []; G.bolts = []; G.drops = []; G.strikes = []; G.spawnQueue = [];
  G.buff = { overcharge: 0, freeze: 0 };
  G.selected = null; G.inspect = null; G.state = 'build';
  takeSnapshot();
  emit('floorStart', { floor: G.floor });
}

function sectionsOpen(f) {
  if (f < G.floor) return 3;
  if (f > G.floor) return 0;
  return Math.min(3, G.wavesCleared + 1);
}
function slotOpen(s) { return s.section < sectionsOpen(s.floor); }
function towerUnlocked(type) { return G.level >= TOWERS[type].unlock; }
function canPlace(type, s) {
  return s && !s.tower && slotOpen(s) && TOWERS[type].mount === s.kind && towerUnlocked(type) && G.credits >= TOWERS[type].cost;
}
function placeTower(type, s) {
  if (!canPlace(type, s)) return false;
  G.credits -= TOWERS[type].cost;
  s.tower = { type, tier: 1, cd: 0, spent: TOWERS[type].cost, aim: baseRight(s.floor) ? Math.PI : 0, flash: 0 };
  emit('place', { slot: s });
  return true;
}
function upgradeCost(s) {
  const t = s && s.tower; if (!t || t.tier >= 3) return null;
  return Math.round(TOWERS[t.type].cost * (t.tier === 1 ? 0.9 : 1.6));
}
function upgradeTower(s) {
  const c = upgradeCost(s);
  if (c === null || G.credits < c) return false;
  G.credits -= c; s.tower.tier++; s.tower.spent += c;
  emit('upgrade', { slot: s });
  return true;
}
function sellValue(s) { return Math.floor(s.tower.spent * (G.state === 'wave' ? 0.6 : 0.8)); }
function sellTower(s) {
  if (!s || !s.tower) return;
  const v = sellValue(s);
  G.credits += v; emit('sell', { slot: s, value: v });
  s.tower = null; G.inspect = null;
}

function startWave() {
  if (G.state !== 'build') return;
  G.spawnQueue = genWave(G.floor, G.wave);
  G.waveTime = 0; G.state = 'wave';
  emit('waveStart', { floor: G.floor, wave: G.wave });
}

function towerCenter(s) { return s.kind === 'floor' ? { x: s.x, y: floorLine(s.floor) - 34 } : { x: s.x, y: ceilY(s.floor) + 28 }; }
function enemyY(e) { return e.air ? floorLine(e.floor) - 122 + Math.sin(e.wob * 0.5) * 7 : floorLine(e.floor) + stairOff(e.u); }
function enemyCenter(e) { const y = enemyY(e); return { x: e.x, y: e.air ? y : y - e.r * 1.05 }; }

let nextId = 1;
function spawnEnemy(q) {
  const d = ENEMIES[q.type];
  const e = {
    id: nextId++, type: q.type, floor: q.floor, u: SPAWN_U - Math.random() * 6,
    hp: d.hp * q.hpM, maxHp: d.hp * q.hpM, speed: d.speed * (0.92 + Math.random() * 0.16),
    reward: Math.round(d.reward * (1 + 0.06 * (G.floor - 1)) * (q.floor < G.floor ? 0.7 : 1)),
    xp: Math.round(d.xp * (1 + 0.2 * (G.floor - 1)) * (q.floor < G.floor ? 0.7 : 1)),
    dmg: d.dmg, air: d.air, r: d.r, slow: 0, wob: Math.random() * 6, hit: 0, age: 0,
  };
  e.x = fx(e.floor, e.u);
  G.enemies.push(e);
}

function damage(e, amt) {
  if (e.hp <= 0) return;
  e.hp -= amt; e.hit = 0.08;
  if (e.hp <= 0) {
    G.credits += e.reward;
    const c = enemyCenter(e);
    emit('kill', { e, c });
    gainXp(e.xp);
    maybeDrop(e, c);
  }
}

function maybeDrop(e, c) {
  const chance = e.type === 'boss' ? 1 : e.type === 'brute' ? 0.2 : 0.04;
  if (Math.random() > chance || G.drops.length >= 3) return;
  const keys = Object.keys(POWERUPS), tot = keys.reduce((a, k) => a + POWERUPS[k].w, 0);
  let r = Math.random() * tot, type = keys[0];
  for (const k of keys) { r -= POWERUPS[k].w; if (r <= 0) { type = k; break; } }
  if (e.type === 'boss') type = 'airstrike';
  const d = { id: nextId++, type, floor: e.floor, x: c.x, y: Math.min(c.y, floorLine(e.floor) - 40), life: 9 };
  G.drops.push(d);
  emit('drop', { d });
}

function collectDrop(id) {
  const d = G.drops.find(x => x.id === id); if (!d) return false;
  G.drops = G.drops.filter(x => x !== d);
  let extra = '';
  if (d.type === 'overcharge') G.buff.overcharge = 10;
  if (d.type === 'freeze') G.buff.freeze = 4;
  if (d.type === 'cash') { const v = 80 + 25 * G.floor; G.credits += v; extra = `+${v} credits`; }
  if (d.type === 'repair') { G.lives = Math.min(G.lives + 5, 40); }
  if (d.type === 'airstrike') {
    const fl = G.enemies.some(e => e.floor === d.floor) ? d.floor : G.floor;
    G.enemies.filter(e => e.floor === fl || e.floor === G.floor).slice(0, 14)
      .forEach((e, i) => G.strikes.push({ e, t: 0.35 + i * 0.12, floor: e.floor }));
  }
  emit('powerup', { d, extra });
  return true;
}

function gainXp(n) {
  G.xp += n;
  while (G.xp >= xpNeeded(G.level)) {
    G.xp -= xpNeeded(G.level); G.level++;
    let msg = `LEVEL ${G.level}! Defenses +10% damage`;
    TOWER_ORDER.forEach(t => { if (TOWERS[t].unlock === G.level) msg = `LEVEL ${G.level}! ${TOWERS[t].name} unlocked`; });
    emit('levelUp', { msg });
  }
}

function waveCleared() {
  // anything still lying around gets picked up automatically
  G.drops.slice().forEach(d => collectDrop(d.id));
  const bc = 30 + 10 * G.floor, bx = 15 + 5 * G.floor;
  G.credits += bc; gainXp(bx);
  G.wavesCleared++;
  G.buff = { overcharge: 0, freeze: 0 }; G.strikes = []; G.missiles = []; G.shots = [];
  if (G.wavesCleared >= WAVES_PER_FLOOR) {
    if (G.floor >= TOP_FLOOR) { G.state = 'win'; clearSave(); emit('win', {}); return; }
    G.state = 'climb';
    emit('floorCleared', { floor: G.floor });
  } else {
    G.wave++; G.state = 'build';
    emit('waveCleared', { bonus: bc, section: G.wavesCleared });
  }
}

function climb() {
  if (G.state !== 'climb') return;
  G.floor++; G.wave = 1; G.wavesCleared = 0;
  G.lives = Math.min(G.lives + 3, 40);
  const grant = 80 + 30 * G.floor;
  G.credits += grant;
  G.state = 'build'; G.inspect = null;
  takeSnapshot();
  emit('climb', { floor: G.floor, grant });
}

function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

// ===================== UPDATE =====================
function tick(dt) {
  G.time += dt;
  if (G.state !== 'wave') return;
  G.waveTime += dt;
  while (G.spawnQueue.length && G.spawnQueue[0].t <= G.waveTime) spawnEnemy(G.spawnQueue.shift());
  G.buff.overcharge = Math.max(0, G.buff.overcharge - dt);
  G.buff.freeze = Math.max(0, G.buff.freeze - dt);
  const over = G.buff.overcharge > 0;

  const byFloor = {};
  G.enemies.forEach(e => { e.slow = 0; e.hit = Math.max(0, e.hit - dt); (byFloor[e.floor] = byFloor[e.floor] || []).push(e); });
  const dm = dmgMul(G.level) * (over ? 1.5 : 1), rm = rangeMul(G.level);

  G.slots.forEach(s => {
    const t = s.tower; if (!t) return;
    t.cd -= dt * (over ? 2 : 1); t.flash = Math.max(0, t.flash - dt);
    const list = byFloor[s.floor]; if (!list) { t.spraying = false; return; }
    const def = TOWERS[t.type], c = towerCenter(s);
    const range = def.range * rm * TIER_RANGE[t.tier - 1];
    const tdm = dm * TIER_DMG[t.tier - 1];

    if (t.type === 'sprinkler') {
      const inR = list.filter(e => !e.air && e.hp > 0 && Math.abs(e.x - s.x) < range);
      t.spraying = inR.length > 0;
      inR.forEach(e => { e.slow = Math.max(e.slow, def.slow[t.tier - 1]); });
      if (t.cd <= 0 && inR.length) { t.cd = def.rate; inR.forEach(e => damage(e, def.dmg * tdm)); }
      return;
    }
    const targets = list.filter(e => e.hp > 0 && (def.hitsAir || !e.air) && dist(c, enemyCenter(e)) <= range);
    if (!targets.length) return;
    const target = (t.type === 'laser' || t.type === 'railgun') ? targets.reduce((a, b) => (b.hp > a.hp ? b : a)) : targets.reduce((a, b) => (b.u < a.u ? b : a));
    const tc = enemyCenter(target);
    t.aim = Math.atan2(tc.y - c.y, tc.x - c.x);
    if (t.cd > 0) return;
    t.cd = def.rate; t.flash = 0.1;
    if (t.type === 'guard') {
      const n = t.tier === 3 ? 2 : 1;   // power armor fires a double burst
      for (let i = 0; i < n; i++) G.shots.push({ x: c.x + Math.cos(t.aim) * 20, y: c.y + Math.sin(t.aim) * 20 - i * 4, target, dmg: def.dmg * tdm / n * (n > 1 ? 1.15 : 1), speed: 520, tier: t.tier });
      emit('shoot', { slot: s });
    } else if (t.type === 'tesla') {
      const hit = [target]; let last = target;
      for (let k = 1; k < def.chain[t.tier - 1]; k++) {
        const lc = enemyCenter(last);
        const next = list.filter(e => e.hp > 0 && !hit.includes(e) && dist(lc, enemyCenter(e)) < 100)
          .sort((a, b) => dist(lc, enemyCenter(a)) - dist(lc, enemyCenter(b)))[0];
        if (!next) break; hit.push(next); last = next;
      }
      const pts = hit.map(enemyCenter);
      G.bolts.push({ kind: 'zap', tier: t.tier, pts: [{ x: c.x, y: c.y - 42 }].concat(pts), life: 0.16 });
      hit.forEach(e => damage(e, def.dmg * tdm));
      emit('zap', { slot: s, pts });
    } else if (t.type === 'laser') {
      const o = { x: c.x + Math.cos(t.aim) * 26, y: c.y + Math.sin(t.aim) * 26 };
      G.bolts.push({ kind: 'beam', tier: t.tier, pts: [o, tc], life: 0.16 });
      damage(target, def.dmg * tdm);
      emit('laser', { slot: s, c: tc });
    } else if (t.type === 'rocket') {
      const n = t.tier;
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.5;
        G.missiles.push({ x: c.x + (i - (n - 1) / 2) * 8, y: c.y - 16, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, target, floor: s.floor,
          dmg: def.dmg * dm * (1 + 0.45 * (t.tier - 1)), splash: def.splash * (1 + 0.1 * (t.tier - 1)), life: 3 });
      }
      emit('rocket', { slot: s });
    } else if (t.type === 'railgun') {
      // the beam punches through every robot in range on this floor
      const hitList = targets.slice().sort((a, b) => dist(c, enemyCenter(a)) - dist(c, enemyCenter(b))).slice(0, def.pierce[t.tier - 1]);
      hitList.forEach(e => damage(e, def.dmg * tdm));
      const far = hitList.reduce((a, b) => (dist(c, enemyCenter(b)) > dist(c, enemyCenter(a)) ? b : a));
      const fc = enemyCenter(far), ang = Math.atan2(fc.y - c.y, fc.x - c.x);
      t.aim = ang;
      G.bolts.push({ kind: 'rail', tier: t.tier, pts: [{ x: c.x + Math.cos(ang) * 30, y: c.y + Math.sin(ang) * 30 }, { x: c.x + Math.cos(ang) * range, y: c.y + Math.sin(ang) * range }], life: 0.35 });
      emit('rail', { slot: s, pts: hitList.map(enemyCenter) });
    }
  });

  G.shots.forEach(b => {
    if (b.target.hp <= 0) { b.dead = true; return; }
    const tc = enemyCenter(b.target);
    const dx = tc.x - b.x, dy = tc.y - b.y, d = Math.hypot(dx, dy), step = b.speed * dt;
    if (d <= step + 4) { damage(b.target, b.dmg); b.dead = true; emit('hit', { c: tc }); }
    else { b.x += dx / d * step; b.y += dy / d * step; }
  });
  G.shots = G.shots.filter(b => !b.dead);

  G.missiles.forEach(m => {
    m.life -= dt;
    if (m.target.hp <= 0) {   // find a new target on the same floor
      const alt = (byFloor[m.floor] || []).filter(e => e.hp > 0);
      if (alt.length) m.target = alt.reduce((a, b) => (dist(m, enemyCenter(b)) < dist(m, enemyCenter(a)) ? b : a));
    }
    const tc = m.target.hp > 0 ? enemyCenter(m.target) : { x: m.x + m.vx, y: m.y + m.vy };
    const dx = tc.x - m.x, dy = tc.y - m.y, d = Math.hypot(dx, dy) || 1;
    const sp = Math.min(520, Math.hypot(m.vx, m.vy) + 900 * dt);
    m.vx += (dx / d * sp - m.vx) * Math.min(1, dt * 6); m.vy += (dy / d * sp - m.vy) * Math.min(1, dt * 6);
    m.x += m.vx * dt; m.y += m.vy * dt;
    if (d < 12 || m.life <= 0) {
      m.dead = true;
      (byFloor[m.floor] || []).forEach(e => { if (e.hp > 0 && dist(m, enemyCenter(e)) < m.splash) damage(e, m.dmg); });
      emit('boom', { x: m.x, y: m.y });
    }
  });
  G.missiles = G.missiles.filter(m => !m.dead);

  G.strikes.forEach(s => {
    s.t -= dt;
    if (s.t <= 0) {
      s.done = true;
      if (s.e.hp > 0) { const c = enemyCenter(s.e); emit('strike', { x: c.x, y: c.y, floor: s.floor }); damage(s.e, 60 + s.e.maxHp * 0.7); }
    }
  });
  G.strikes = G.strikes.filter(s => !s.done);

  G.bolts.forEach(b => { b.life -= dt; });
  G.bolts = G.bolts.filter(b => b.life > 0);

  G.drops.forEach(d => { d.life -= dt; if (d.life <= 0) { d.dead = true; emit('dropGone', { d }); } });
  G.drops = G.drops.filter(d => !d.dead);

  const frozen = G.buff.freeze > 0;
  G.enemies.forEach(e => {
    if (e.hp <= 0) return;
    e.age += dt;
    if (frozen) { e.frozen = true; return; }
    e.frozen = false;
    e.wob += dt * 8;
    e.u -= e.speed * (1 - e.slow) * dt;
    e.x = fx(e.floor, e.u);
    if (e.u <= GOAL_U + e.r * 0.6) {
      e.hp = 0; e.escaped = true; G.lives -= e.dmg;
      emit('leak', { e, floor: e.floor });
    }
  });
  G.enemies = G.enemies.filter(e => e.hp > 0);

  if (G.lives <= 0) { G.lives = 0; G.state = 'gameover'; emit('gameover', {}); return; }
  if (!G.spawnQueue.length && !G.enemies.length) waveCleared();
}

if (typeof module !== 'undefined') module.exports = { G, newGame, startFrom, startWave, tick, placeTower, upgradeTower, upgradeCost, sellTower, climb, canPlace, collectDrop, TOWERS, TOWER_ORDER, sectionsOpen, slotOpen, xpNeeded };
