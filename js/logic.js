// ===================== SKYSCRAPER DEFENSE — GAME RULES =====================
// Every floor you've conquered stays active. The newest floor gets the full
// wave; floors below get smaller side attacks at the same time.

const GW = 540, GH = 1080;
const TOP_FLOOR = 15, WAVES_PER_FLOOR = 3;
const FH = 190;                         // floor height in world pixels
const ROOF_Y = 170;
const GROUND = ROOF_Y + TOP_FLOOR * FH; // street level (bottom of floor 1)
const WORLD_H = GROUND + 130;
const BX0 = 50, BX1 = 490;              // building walls
const STAIR_X1 = 95, GOAL_X = 99, ENTRY_X = 498;
const SECTIONS = [{ x0: 95, x1: 227 }, { x0: 227, x1: 359 }, { x0: 359, x1: 490 }];

function floorBase(f) { return GROUND - (f - 1) * FH; }   // bottom edge of floor f
function floorLine(f) { return floorBase(f) - 8; }        // walking surface
function ceilY(f) { return floorBase(f) - FH + 6; }       // underside of ceiling

const TOWERS = {
  guard:     { name: 'Security Guard', short: 'Guard',     cost: 50,  unlock: 1, mount: 'floor', range: 108, dmg: 10, rate: 0.5,  color: 0x4aa3ff, hitsAir: true,  desc: 'Hits walkers + flyers' },
  sprinkler: { name: 'Sprinkler',      short: 'Sprinkler', cost: 60,  unlock: 1, mount: 'ceil',  range: 54,  dmg: 4,  rate: 0.25, color: 0x5ee0ff, hitsAir: false, slow: 0.45, desc: 'Slows walkers' },
  tesla:     { name: 'Tesla Coil',     short: 'Tesla',     cost: 100, unlock: 2, mount: 'floor', range: 98,  dmg: 14, rate: 1.0,  color: 0xc58bff, hitsAir: true,  chain: 3, desc: 'Zaps 3 bots' },
  laser:     { name: 'Laser Turret',   short: 'Laser',     cost: 150, unlock: 4, mount: 'ceil',  range: 205, dmg: 46, rate: 1.4,  color: 0xff5a6e, hitsAir: true,  desc: 'Hits the toughest' },
};
const TOWER_ORDER = ['guard', 'sprinkler', 'tesla', 'laser'];
const TIER_DMG = [1, 1.7, 2.8], TIER_RANGE = [1, 1.1, 1.2];

const ENEMIES = {
  scuttler: { name: 'Scuttler', hp: 30,  speed: 29, reward: 6,   xp: 4,  dmg: 1,  air: false, r: 10, color: 0x9be15d },
  runner:   { name: 'Runner',   hp: 18,  speed: 57, reward: 5,   xp: 3,  dmg: 1,  air: false, r: 8,  color: 0xffd84a },
  drone:    { name: 'Drone',    hp: 26,  speed: 37, reward: 8,   xp: 5,  dmg: 1,  air: true,  r: 10, color: 0x5ad1ff },
  brute:    { name: 'Brute',    hp: 150, speed: 17, reward: 20,  xp: 12, dmg: 3,  air: false, r: 16, color: 0xff8a3d },
  boss:     { name: 'MEGA-BOT', hp: 900, speed: 13, reward: 120, xp: 70, dmg: 10, air: false, r: 26, color: 0xff3d6e },
};

function hpMul(floor, wave) { const f = floor - 1; return 1 + 0.4 * f + 0.085 * f * f + 0.1 * (wave - 1); }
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
  for (let f = 1; f <= TOP_FLOOR; f++) SECTIONS.forEach((s, si) => {
    const w = s.x1 - s.x0;
    [0.28, 0.72].forEach(k => slots.push({ floor: f, section: si, kind: 'floor', x: Math.round(s.x0 + w * k), tower: null }));
    slots.push({ floor: f, section: si, kind: 'ceil', x: Math.round(s.x0 + w * 0.5), tower: null });
  });
  slots.forEach((s, i) => { s.id = i; });
  return slots;
}

// ===================== STATE =====================
const G = { events: [] };   // events: queue of things the renderer/audio should react to
function emit(type, data) { G.events.push(Object.assign({ type }, data)); }

function newGame() {
  Object.assign(G, {
    state: 'title', floor: 1, wave: 1, wavesCleared: 0,
    lives: 20, credits: 130, level: 1, xp: 0,
    slots: buildSlots(), enemies: [], shots: [], bolts: [],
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
  try { localStorage.setItem('skyscraper-defense-v2', JSON.stringify(G.snapshot)); } catch (e) {}
}
function loadSave() {
  try { const s = JSON.parse(localStorage.getItem('skyscraper-defense-v2')); if (s && s.floor) return s; } catch (e) {}
  return null;
}
function clearSave() { try { localStorage.removeItem('skyscraper-defense-v2'); } catch (e) {} }

function startFrom(snap) {
  const s = JSON.parse(JSON.stringify(snap));
  Object.assign(G, { floor: s.floor, lives: s.lives, credits: s.credits, level: s.level, xp: s.xp });
  G.slots = buildSlots();
  (s.towers || []).forEach(t => { const sl = G.slots[t.id]; if (sl) sl.tower = { type: t.type, tier: t.tier, spent: t.spent, cd: 0, aim: Math.PI, flash: 0 }; });
  G.wave = 1; G.wavesCleared = 0;
  G.enemies = []; G.shots = []; G.bolts = []; G.spawnQueue = [];
  G.selected = null; G.inspect = null; G.state = 'build';
  takeSnapshot();
  emit('floorStart', { floor: G.floor });
}

function sectionsOpen(f) {
  if (f < G.floor) return SECTIONS.length;
  if (f > G.floor) return 0;
  return Math.min(SECTIONS.length, G.wavesCleared + 1);
}
function slotOpen(s) { return s.section < sectionsOpen(s.floor); }
function towerUnlocked(type) { return G.level >= TOWERS[type].unlock; }
function canPlace(type, s) {
  return s && !s.tower && slotOpen(s) && TOWERS[type].mount === s.kind && towerUnlocked(type) && G.credits >= TOWERS[type].cost;
}
function placeTower(type, s) {
  if (!canPlace(type, s)) return false;
  G.credits -= TOWERS[type].cost;
  s.tower = { type, tier: 1, cd: 0, spent: TOWERS[type].cost, aim: Math.PI, flash: 0 };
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

function towerCenter(s) { return s.kind === 'floor' ? { x: s.x, y: floorLine(s.floor) - 26 } : { x: s.x, y: ceilY(s.floor) + 22 }; }
function enemyY(e) { return e.air ? floorLine(e.floor) - 92 + Math.sin(e.wob * 0.5) * 6 : floorLine(e.floor); }
function enemyCenter(e) { const y = enemyY(e); return { x: e.x, y: e.air ? y : y - e.r }; }

let nextEnemyId = 1;
function spawnEnemy(q) {
  const d = ENEMIES[q.type];
  const e = {
    id: nextEnemyId++, type: q.type, floor: q.floor, x: ENTRY_X + Math.random() * 10,
    hp: d.hp * q.hpM, maxHp: d.hp * q.hpM, speed: d.speed * (0.92 + Math.random() * 0.16),
    reward: Math.round(d.reward * (1 + 0.06 * (G.floor - 1)) * (q.floor < G.floor ? 0.7 : 1)),
    xp: Math.round(d.xp * (1 + 0.2 * (G.floor - 1)) * (q.floor < G.floor ? 0.7 : 1)),
    dmg: d.dmg, air: d.air, r: d.r, color: d.color, slow: 0, wob: Math.random() * 6, hit: 0,
  };
  G.enemies.push(e);
}

function damage(e, amt) {
  if (e.hp <= 0) return;
  e.hp -= amt; e.hit = 0.08;
  if (e.hp <= 0) {
    G.credits += e.reward;
    emit('kill', { e, c: enemyCenter(e) });
    gainXp(e.xp);
  }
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
  const bc = 30 + 10 * G.floor, bx = 15 + 5 * G.floor;
  G.credits += bc; gainXp(bx);
  G.wavesCleared++;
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

  const byFloor = {};
  G.enemies.forEach(e => { e.slow = 0; e.hit = Math.max(0, e.hit - dt); (byFloor[e.floor] = byFloor[e.floor] || []).push(e); });
  const dm = dmgMul(G.level), rm = rangeMul(G.level);

  G.slots.forEach(s => {
    const t = s.tower; if (!t) return;
    t.cd -= dt; t.flash = Math.max(0, t.flash - dt);
    const list = byFloor[s.floor]; if (!list) return;
    const def = TOWERS[t.type], c = towerCenter(s);
    const range = def.range * rm * TIER_RANGE[t.tier - 1];
    const tdm = dm * TIER_DMG[t.tier - 1];

    if (t.type === 'sprinkler') {
      const inR = list.filter(e => !e.air && e.hp > 0 && Math.abs(e.x - s.x) < range);
      t.spraying = inR.length > 0;
      inR.forEach(e => { e.slow = Math.max(e.slow, def.slow); });
      if (t.cd <= 0 && inR.length) { t.cd = def.rate; inR.forEach(e => damage(e, def.dmg * tdm)); }
      return;
    }
    const targets = list.filter(e => e.hp > 0 && (def.hitsAir || !e.air) && dist(c, enemyCenter(e)) <= range);
    if (!targets.length) return;
    const target = t.type === 'laser' ? targets.reduce((a, b) => (b.hp > a.hp ? b : a)) : targets.reduce((a, b) => (b.x < a.x ? b : a));
    const tc = enemyCenter(target);
    t.aim = Math.atan2(tc.y - c.y, tc.x - c.x);
    if (t.cd > 0) return;
    t.cd = def.rate; t.flash = 0.1;
    if (t.type === 'guard') {
      G.shots.push({ x: c.x + Math.cos(t.aim) * 16, y: c.y + Math.sin(t.aim) * 16, target, dmg: def.dmg * tdm, speed: 420 });
      emit('shoot', { slot: s });
    } else if (t.type === 'tesla') {
      const hit = [target]; let last = target;
      for (let k = 1; k < def.chain; k++) {
        const lc = enemyCenter(last);
        const next = list.filter(e => e.hp > 0 && !hit.includes(e) && dist(lc, enemyCenter(e)) < 80)
          .sort((a, b) => dist(lc, enemyCenter(a)) - dist(lc, enemyCenter(b)))[0];
        if (!next) break; hit.push(next); last = next;
      }
      G.bolts.push({ kind: 'zap', pts: [{ x: c.x, y: c.y - 30 }].concat(hit.map(enemyCenter)), life: 0.14 });
      hit.forEach(e => damage(e, def.dmg * tdm));
      emit('zap', { slot: s, pts: hit.map(enemyCenter) });
    } else if (t.type === 'laser') {
      const o = { x: c.x + Math.cos(t.aim) * 20, y: c.y + Math.sin(t.aim) * 20 };
      G.bolts.push({ kind: 'beam', pts: [o, tc], life: 0.15 });
      damage(target, def.dmg * tdm);
      emit('laser', { slot: s, c: tc });
    }
  });

  G.shots.forEach(b => {
    if (b.target.hp <= 0) { b.dead = true; return; }
    const tc = enemyCenter(b.target);
    const dx = tc.x - b.x, dy = tc.y - b.y, d = Math.hypot(dx, dy), step = b.speed * dt;
    if (d <= step + 3) { damage(b.target, b.dmg); b.dead = true; emit('hit', { c: tc }); }
    else { b.x += dx / d * step; b.y += dy / d * step; }
  });
  G.shots = G.shots.filter(b => !b.dead);
  G.bolts.forEach(b => { b.life -= dt; });
  G.bolts = G.bolts.filter(b => b.life > 0);

  G.enemies.forEach(e => {
    if (e.hp <= 0) return;
    e.wob += dt * 8;
    e.x -= e.speed * (1 - e.slow) * dt;
    if (e.x <= GOAL_X + e.r) {
      e.hp = 0; e.escaped = true; G.lives -= e.dmg;
      emit('leak', { e, floor: e.floor });
    }
  });
  G.enemies = G.enemies.filter(e => e.hp > 0);

  if (G.lives <= 0) { G.lives = 0; G.state = 'gameover'; emit('gameover', {}); return; }
  if (!G.spawnQueue.length && !G.enemies.length) waveCleared();
}

if (typeof module !== 'undefined') module.exports = { G, newGame, startFrom, startWave, tick, placeTower, upgradeTower, upgradeCost, sellTower, climb, canPlace, TOWERS, TOWER_ORDER, sectionsOpen, slotOpen, xpNeeded };
