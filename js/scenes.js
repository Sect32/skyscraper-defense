// ===================== PHASER SCENES =====================
const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const VIEW_TOP = 80, VIEW_BOT = 820, VIEW_BOT_OPEN = 946;  // building view sits between the HUD and the controls; it grows when the build menu tucks away
const DRAWER_H = VIEW_BOT_OPEN - VIEW_BOT;
const MODAL = ['title', 'gameover', 'win'];
const BOT_COLOR = { scuttler: 0x6fbf3a, runner: 0xffc61a, drone: 0x4aa3e8, brute: 0xe0552a, boss: 0xc8203e };
const BLENDER_BOTS = { scuttler: 8, runner: 8, drone: 8, brute: 8, boss: 8 };   // Quaternius models rendered in Blender (assets/bots3d)
const VIEW_FLOOR = GROUND + 4;   // lowest point the normal view shows (hides the street)
const LANE_A = GROUND + 72, LANE_B = GROUND + 138, WALK_Y = GROUND + 172;

function mkText(scene, x, y, str, size, color, ox = 0, oy = 0.5, bold = true) {
  return scene.add.text(x, y, str, { fontFamily: FONT, fontSize: size + 'px', color, fontStyle: bold ? 'bold' : 'normal', align: 'center' })
    .setOrigin(ox, oy).setResolution(RES);
}
const faceSign = f => (baseRight(f) ? -1 : 1);   // defenses face away from your base, toward the robots

// ---------------------------------------------------------------- GAME (the building)
class GameScene extends Phaser.Scene {
  constructor() { super('Game'); }

  preload() {
    FX_FILES.forEach(f => this.load.image('k_' + f, `assets/fx/${f}.png`));   // Kenney particle pack (CC0)
    // robots rendered in 3D with Blender (add ?classic to the address to see the old hand-drawn ones)
    this.b3d = {};
    this.t3d = !/classic/.test(location.search);   // defenses rendered in Blender (assets/towers3d)
    if (this.t3d) {
      this.load.json('towers3d', 'assets/towers3d/towers3d.json');
      TOWER_ORDER.forEach(t => [0, 1, 2].forEach(k => {
        const parts = ['base0'].concat(t === 'guard' ? ['base1'] : []).concat(['laser', 'rocket', 'railgun'].includes(t) ? ['head'] : []);
        parts.forEach(p => this.load.image(`t3d_${t}_${k}_${p}`, `assets/towers3d/${t}_${k}_${p}.png`));
      }));
    }
    if (!/classic/.test(location.search)) ['lobby', 'office', 'server'].forEach(k => this.load.image('room_' + k, `assets/rooms/room_${k}.jpg`));   // painted room backgrounds
    if (!/classic/.test(location.search)) Object.keys(BLENDER_BOTS).forEach(type => {
      this.b3d[type] = true;
      for (let i = 0; i < BLENDER_BOTS[type]; i++) this.load.image(`b3d_${type}_${i}`, `assets/bots3d/${type}_${i}.png`);
    });
  }

  create() {
    makeAllTextures(this);
    ['lobby', 'office', 'server'].forEach(k => { if (this.textures.exists('room_' + k)) ROOMS[k] = this.textures.get('room_' + k).getSourceImage(); });
    const CH = 400;
    for (let y = 0; y < WORLD_H; y += CH) {
      const h = Math.min(CH, WORLD_H - y);
      makeTex(this, 'chunk' + y, GW, h, c => { c.translate(0, -y); drawWorld(c, y, y + h); });
      this.add.image(0, y, 'chunk' + y).setOrigin(0).setScale(1 / RES).setDepth(0);
    }
    const beacon = this.add.image(440, ROOF_Y - 192, 'k_circle_05').setTint(0xff3048).setScale(0.12).setBlendMode('ADD').setDepth(1);
    this.tweens.add({ targets: beacon, alpha: 0.1, duration: 700, yoyo: true, repeat: -1 });

    // floor plates, locked facades, section locks, up-stairs sign
    this.plates = []; this.facades = []; this.lockLabels = [];
    for (let f = 1; f <= TOP_FLOOR; f++) {
      const top = floorBase(f) - FH;
      this.plates.push(mkText(this, fx(f, STAIR_W / 2), top + 26, String(f), 14, '#c8cde0', 0.5, 0.5).setDepth(9).setBackgroundColor('#1a2140').setPadding(6, 2, 6, 2));
      this.facades.push(this.add.image(BX0, top + 2, 'facade').setOrigin(0).setScale(1 / RES).setDepth(8));
      this.lockLabels.push(mkText(this, GW / 2, top + FH / 2, `🔒  FLOOR ${f}`, 22, '#8a92b8', 0.5, 0.5).setDepth(9).setShadow(0, 2, '#000', 6, true, true));
    }
    this.secLocks = [1, 2].map(i => ({
      img: this.add.image(0, 0, 'seclock').setOrigin(0).setScale(1 / RES).setDepth(3.5),
      label: mkText(this, 0, 0, `🔒 Opens after wave ${i}`, 10, '#ffd84a', 0.5, 0.5).setDepth(3.55).setBackgroundColor('#0b0f24cc').setPadding(5, 2, 5, 2),
    }));
    this.upSign = mkText(this, 0, 0, '', 11, '#ff8a8a', 0.5, 0.5).setDepth(9).setBackgroundColor('#0b0f24').setPadding(5, 2, 5, 2);

    this.scorchLayer = []; this.shadowG = this.add.graphics().setDepth(3.4);
    this.slotG = this.add.graphics().setDepth(3.6);
    this.fxG = this.add.graphics().setDepth(7);
    this.glowG = this.add.graphics().setDepth(7.2).setBlendMode(Phaser.BlendModes.ADD);
    this.towerSprites = {}; this.enemySprites = new Map(); this.dropSprites = new Map(); this.missileSprites = new Map();
    this.emitters = {};
    const P = (key, cfg, depth) => this.add.particles(0, 0, key, Object.assign({ emitting: false }, cfg)).setDepth(depth);
    this.smoke = P('k_smoke_07', { lifespan: { min: 600, max: 1100 }, speed: { min: 8, max: 45 }, angle: { min: 200, max: 340 }, scale: { start: 0.09, end: 0.26 }, alpha: { start: 0.6, end: 0 }, rotate: { min: 0, max: 360 }, gravityY: -30, tint: 0x8a8fa8 }, 6);
    this.trail = P('k_smoke_07', { lifespan: 420, speed: { min: 0, max: 10 }, scale: { start: 0.035, end: 0.09 }, alpha: { start: 0.5, end: 0 }, tint: 0xc8cde0 }, 6);
    this.debris = P('gear', { lifespan: { min: 500, max: 900 }, speed: { min: 80, max: 220 }, angle: { min: 200, max: 340 }, gravityY: 600, rotate: { start: 0, end: 720 }, scale: { start: 0.5, end: 0.35 } }, 6.5);
    this.plates2 = P('plate', { lifespan: { min: 500, max: 900 }, speed: { min: 60, max: 200 }, angle: { min: 200, max: 340 }, gravityY: 600, rotate: { start: 0, end: -540 }, scale: 0.6 }, 6.5);
    this.water = P('drop', { lifespan: 650, speedY: { min: 150, max: 240 }, speedX: { min: -25, max: 25 }, gravityY: 300, scale: 0.5, alpha: { start: 0.9, end: 0.2 } }, 6);
    this.snow = P('snow', { lifespan: { min: 800, max: 1600 }, speedY: { min: 30, max: 80 }, speedX: { min: -20, max: 20 }, scale: { start: 0.9, end: 0.3 }, alpha: { start: 1, end: 0 } }, 6.6);
    this.flashes = [];

    // street + sky life
    this.cars = []; this.people = []; this.carTimer = 0.5; this.personTimer = 1; this.heliTimer = 6; this.heli = null;

    // camera
    const cam = this.cameras.main;
    cam.setViewport(0, VIEW_TOP * RES, GW * RES, (VIEW_BOT - VIEW_TOP) * RES);
    cam.setBounds(0, 0, GW, VIEW_FLOOR);
    cam.setZoom(RES);
    cam.setBackgroundColor('#04060f');
    cam.centerOn(GW / 2, ROOF_Y + FH * 0.9);
    try { if (cam.postFX) cam.postFX.addVignette(0.5, 0.5, 0.95, 0.32); } catch (e) {}
    this.overview = false;

    // touch: drag to scroll, tap to build / inspect / grab power-ups
    this.input.on('pointerdown', p => {
      if (p.y < VIEW_TOP * RES || p.y > (G.viewBot || VIEW_BOT) * RES) { this.drag = null; return; }
      cam.panEffect.reset();
      this.drag = { y: p.y, sy: cam.scrollY, moved: 0 };
    });
    this.input.on('pointermove', p => {
      if (!this.drag || !p.isDown) return;
      const dy = p.y - this.drag.y;
      this.drag.moved = Math.max(this.drag.moved, Math.abs(dy));
      if (this.drag.moved > 14) cam.scrollY = this.drag.sy - dy / cam.zoom;
    });
    this.input.on('pointerup', p => {
      const d = this.drag; this.drag = null;
      if (!d || d.moved > 14 || G.uiDownTime === p.downTime) return;
      this.tap(cam.getWorldPoint(p.x, p.y));
    });
    this.input.on('wheel', (p, o, dx, dy) => { cam.panEffect.reset(); cam.scrollY += dy / cam.zoom; });
    this.input.keyboard.on('keydown', ev => {
      if (MODAL.includes(G.state)) return;
      const n = parseInt(ev.key, 10);
      if (n >= 1 && n <= TOWER_ORDER.length && towerUnlocked(TOWER_ORDER[n - 1])) { G.selected = TOWER_ORDER[n - 1]; G.inspect = null; }
      if (ev.key === 'Escape') { G.selected = null; G.inspect = null; }
      if (ev.key === ' ') { if (G.state === 'build') startWave(); else if (G.state === 'climb') climb(); }
      if (ev.key === 'f' || ev.key === 'F') cycleSpeed();
      if ((ev.key === 'u' || ev.key === 'U') && G.inspect) upgradeTower(G.inspect);
    });
    this.lockKey = '';
    this.refreshLocks();
    this.scene.launch('UI');
  }

  // ---------------- camera ----------------
  focusFloor(f, dur = 600) {
    const cam = this.cameras.main;
    const y = Phaser.Math.Clamp(floorBase(f) - FH * 0.5 + FH * 0.55, 0, VIEW_FLOOR);
    if (this.overview) { this.overview = false; cam.setBounds(0, 0, GW, VIEW_FLOOR); cam.zoomTo(RES, dur, 'Sine.easeInOut', true); }
    if (dur) cam.pan(GW / 2, y, dur, 'Sine.easeInOut', true); else cam.centerOn(GW / 2, y);
  }
  toggleOverview() {
    const cam = this.cameras.main;
    if (!this.overview) {
      this.overview = true; cam.removeBounds();
      cam.zoomTo(((VIEW_BOT - VIEW_TOP) * RES) / WORLD_H, 500, 'Sine.easeInOut', true);
      cam.pan(GW / 2, WORLD_H / 2, 500, 'Sine.easeInOut', true);
    } else this.focusFloor(G.floor, 500);
  }

  // ---------------- input ----------------
  slotAt(p) {
    const want = G.selected && TOWERS[G.selected].mount;
    let best = null, bd = 40;
    G.slots.forEach(s => {
      if (!slotOpen(s)) return;
      if (want && !s.tower && s.kind !== want) return;
      const c = towerCenter(s), d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d < bd) { bd = d; best = s; }
    });
    return best;
  }
  tap(wp) {
    if (this.overview) {
      this.overview = false;
      const cam = this.cameras.main; cam.setBounds(0, 0, GW, VIEW_FLOOR);
      cam.zoomTo(RES, 400, 'Sine.easeInOut', true); cam.pan(GW / 2, wp.y, 400, 'Sine.easeInOut', true);
      return;
    }
    if (MODAL.includes(G.state)) return;
    const drop = G.drops.find(d => Math.hypot(d.x - wp.x, d.y - wp.y) < 38);
    if (drop) { collectDrop(drop.id); return; }
    const s = this.slotAt(wp);
    if (s && s.tower) { G.inspect = s; G.selected = null; Sound.play('click'); return; }
    if (s && G.selected) {
      const type = G.selected;
      if (placeTower(type, s)) { if (G.credits < TOWERS[type].cost) G.selected = null; }
      else if (G.credits < TOWERS[type].cost) this.toast(wp.x, wp.y - 16, 'Not enough credits', '#ff8a8a');
      return;
    }
    if (s && !s.tower) { this.toast(wp.x, wp.y - 16, 'Pick a defense below ↓', '#ffd84a'); G.inspect = null; return; }
    G.inspect = null;
  }

  // ---------------- effects helpers ----------------
  toast(x, y, str, color, size = 14) {
    const t = mkText(this, x, y, str, size, color, 0.5, 0.5).setDepth(10).setStroke('#0b0f24', 4);
    this.tweens.add({ targets: t, y: y - 34, alpha: 0, duration: 1100, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
  }
  burst(x, y, color, n) {
    if (!this.emitters[color]) this.emitters[color] = this.add.particles(0, 0, 'k_star_04', {
      lifespan: { min: 250, max: 700 }, speed: { min: 50, max: 220 }, angle: { min: 0, max: 360 },
      scale: { start: 0.16, end: 0 }, rotate: { min: 0, max: 360 }, gravityY: 300, tint: color, blendMode: 'ADD', emitting: false,
    }).setDepth(7.1);
    this.emitters[color].explode(n, x, y);
  }
  flash(x, y, key, tint, s0, s1, dur, add = true, depth = 7.1) {
    const im = this.add.image(x, y, key).setTint(tint).setScale(s0).setDepth(depth).setRotation(Math.random() * 6.28);
    if (add) im.setBlendMode('ADD');
    this.tweens.add({ targets: im, scale: s1, alpha: 0, duration: dur, ease: 'Cubic.easeOut', onComplete: () => im.destroy() });
    return im;
  }
  scorch(x, y, s) {
    const im = this.add.image(x, y, 'k_scorch_02').setTint(0x000000).setAlpha(0.45).setScale(s, s * 0.28).setDepth(3.3);
    this.tweens.add({ targets: im, alpha: 0, delay: 3000, duration: 2500, onComplete: () => im.destroy() });
  }
  explode(x, y, color, size, floor) {   // size: 0 small, 1 normal, 2 huge
    const k = [0.6, 1, 2.6][size];
    this.flash(x, y, 'k_circle_05', 0xffd090, 0.3 * k, 1.6 * k, 300);          // light flash on the room
    this.flash(x, y, 'k_fire_01', 0xffa040, 0.16 * k, 0.46 * k, 380);
    this.flash(x, y, 'k_light_01', 0xffffff, 0.06 * k, 0.2 * k, 160);
    this.smoke.explode(Math.round(5 * k), x, y);
    this.burst(x, y, color, Math.round(10 * k));
    if (size > 0) { this.debris.setParticleTint(color); this.debris.explode(Math.round(4 * k), x, y); this.plates2.explode(Math.round(3 * k), x, y); }
    if (size > 1) { this.flash(x, y, 'k_circle_02', 0xffffff, 0.2, 3, 800); this.cameras.main.shake(450, 0.012); }
    if (floor) this.scorch(x, floorLine(floor) + 2, 0.3 * k);
  }
  ui() { const u = this.scene.get('UI'); return u && u.bannerT ? u : { banner() {} }; }

  refreshLocks() {
    const key = `${G.floor}|${G.wavesCleared}|${G.state}`;
    if (key === this.lockKey) return;
    this.lockKey = key;
    for (let f = 1; f <= TOP_FLOOR; f++) {
      const locked = f > G.floor && G.state !== 'title';
      this.facades[f - 1].setVisible(locked);
      this.lockLabels[f - 1].setVisible(locked);
      this.plates[f - 1].setColor(f === G.floor ? '#1a1a2e' : f < G.floor ? '#c8cde0' : '#5f6684').setBackgroundColor(f === G.floor ? '#ffd84a' : '#1a2140');
    }
    const f = G.floor, top = floorBase(f) - FH, open = sectionsOpen(f);
    this.secLocks.forEach((L, k) => {
      const i = k + 1, xa = fx(f, secU(i)), xb = fx(f, secU(i + 1));
      const vis = i >= open && !MODAL.includes(G.state);
      L.img.setPosition(Math.min(xa, xb) + 2, top + 10).setVisible(vis).setAlpha(1);
      L.label.setPosition((xa + xb) / 2 + 2, top + 40).setVisible(vis).setAlpha(1);
    });
    const up = G.state === 'climb';
    this.upSign.setPosition(fx(f, INNER - STAIR_W / 2), top + 24).setVisible(G.state !== 'title' && f < TOP_FLOOR)
      .setText(up ? 'UP ▲' : 'ROBOTS').setColor(up ? '#7dff9b' : '#ff8a8a');
  }

  // ---------------- game events → sound + effects ----------------
  handleEvents() {
    const evs = G.events; G.events = [];
    evs.forEach(ev => {
      switch (ev.type) {
        case 'place': { const c = towerCenter(ev.slot); this.burst(c.x, c.y, 0xffffff, 14); this.flash(c.x, c.y, 'k_circle_02', 0x7dff9b, 0.05, 0.5, 450); Sound.play('place'); break; }
        case 'upgrade': {
          const c = towerCenter(ev.slot), t = ev.slot.tower;
          this.burst(c.x, c.y, 0xffd84a, 26); this.flash(c.x, c.y, 'k_circle_02', 0xffd84a, 0.05, 0.7, 500); this.flash(c.x, c.y, 'k_light_01', 0xffe080, 0.1, 0.5, 400);
          this.toast(c.x, c.y - 46, `${TOWERS[t.type].tiers[t.tier - 1]}!`, '#ffd84a', 15); Sound.play('power'); break;
        }
        case 'sell': { const c = towerCenter(ev.slot); this.toast(c.x, c.y - 20, `+${ev.value}`, '#ffd84a'); this.smoke.explode(4, c.x, c.y); Sound.play('coin'); break; }
        case 'shoot': Sound.play('shoot', 70); break;
        case 'zap': Sound.play('zap', 90); ev.pts.forEach(p => this.flash(p.x, p.y, 'k_spark_02', 0xc58bff, 0.14, 0.26, 220)); break;
        case 'laser': Sound.play('laser', 110); this.flash(ev.c.x, ev.c.y, 'k_light_01', ev.slot.tower.tier === 3 ? 0xc58bff : 0xff5a6e, 0.1, 0.3, 240); break;
        case 'rocket': { const c = towerCenter(ev.slot); Sound.play('rocket', 150); this.smoke.explode(3, c.x, c.y - 10); break; }
        case 'rail': Sound.play('rail', 0); this.cameras.main.shake(120, 0.004); ev.pts.forEach(p => this.flash(p.x, p.y, 'k_light_01', 0x9fe0ff, 0.1, 0.35, 300)); break;
        case 'hit': this.flash(ev.c.x, ev.c.y, 'k_star_04', 0xffe680, 0.12, 0.2, 120); break;
        case 'boom': this.explode(ev.x, ev.y, 0xff8a3d, 0); Sound.play('boom', 60); break;
        case 'strike': {
          const g = this.add.graphics().setDepth(7.3).setBlendMode('ADD');
          g.fillStyle(0xffe0a0, 0.8); g.fillRect(ev.x - 3, ev.y - 260, 6, 260); g.fillStyle(0xffffff, 1); g.fillRect(ev.x - 1, ev.y - 260, 2, 260);
          this.tweens.add({ targets: g, alpha: 0, duration: 250, onComplete: () => g.destroy() });
          this.explode(ev.x, ev.y, 0xff8a3d, 1, ev.floor); Sound.play('strike', 80); break;
        }
        case 'kill': {
          const big = ev.e.type === 'boss';
          this.explode(ev.c.x, ev.c.y, BOT_COLOR[ev.e.type], big ? 2 : ev.e.type === 'brute' ? 1 : 1, ev.e.floor);
          this.toast(ev.c.x, ev.c.y - 20, `+${ev.e.reward}`, '#ffd84a', 13);
          Sound.play(big ? 'bigboom' : 'boom', 45);
          break;
        }
        case 'leak':
          this.cameras.main.shake(180, 0.006);
          this.flashes.push({ floor: ev.floor, t: 0.45 });
          this.toast(fx(ev.floor, STAIR_W + 20), floorLine(ev.floor) - 70, `-${ev.e.dmg} ❤️`, '#ff5a6e', 17);
          Sound.play('hurt', 120);
          break;
        case 'drop': Sound.play('coin', 0); break;
        case 'dropGone': this.smoke.explode(4, ev.d.x, ev.d.y); break;
        case 'powerup': {
          const P = POWERUPS[ev.d.type];
          this.ui().banner(`${P.icon} ${P.name}! ${ev.extra || P.desc}`, '#' + P.color.toString(16).padStart(6, '0'));
          this.flash(ev.d.x, ev.d.y, 'k_circle_02', P.color, 0.1, 2.2, 600); this.burst(ev.d.x, ev.d.y, P.color, 30);
          Sound.play(ev.d.type === 'freeze' ? 'freeze' : 'pickup', 0);
          if (ev.d.type === 'cash') for (let i = 0; i < 6; i++) this.time.delayedCall(i * 60, () => this.toast(ev.d.x + (Math.random() - 0.5) * 60, ev.d.y, '🪙', '#ffd84a', 18));
          if (ev.d.type === 'repair') this.toast(ev.d.x, ev.d.y - 20, '+5 ❤️', '#ff8aa8', 20);
          break;
        }
        case 'levelUp': this.ui().banner(ev.msg, '#7dff9b'); Sound.play('level', 0); break;
        case 'waveStart':
          this.ui().banner(ev.floor > 1 ? `Wave ${ev.wave}! Floors below are under attack too` : `Wave ${ev.wave}! Robots coming down the stairs`, '#ff8a8a');
          Sound.play('click'); break;
        case 'waveCleared': {
          this.ui().banner(`Wave cleared! +${ev.bonus} credits, new area open`, '#7dff9b'); Sound.play('wave', 0);
          const L = this.secLocks[ev.section - 1];
          if (L) this.tweens.add({ targets: [L.img, L.label], alpha: 0, duration: 700 });
          break;
        }
        case 'floorCleared': this.ui().banner('FLOOR SECURED! The stairs up are open ▲', '#ffd84a'); Sound.play('floor', 0); break;
        case 'climb': {
          this.ui().banner(`FLOOR ${ev.floor}! +${ev.grant} credits`, '#ffffff'); Sound.play('power');
          const fac = this.facades[ev.floor - 1], lab = this.lockLabels[ev.floor - 1];
          this.lockKey = 'force'; this.refreshLocks();
          fac.setVisible(true).setAlpha(1); lab.setVisible(true).setAlpha(1);
          this.tweens.add({ targets: [fac, lab], alpha: 0, delay: 500, duration: 800, onComplete: () => { fac.setVisible(false).setAlpha(1); lab.setVisible(false).setAlpha(1); } });
          this.focusFloor(ev.floor, 800);
          break;
        }
        case 'floorStart': this.lockKey = 'force'; this.focusFloor(ev.floor, 0); break;
        case 'gameover': Sound.play('gameover', 0); break;
        case 'win': Sound.play('win', 0); break;
      }
    });
  }

  // ---------------- defenses ----------------
  buildTower(s) {
    const M = this.t3d && this.cache.json.get('towers3d');
    if (M && M[`${s.tower.type}_${s.tower.tier - 1}`]) return this.buildTower3d(s, M[`${s.tower.type}_${s.tower.tier - 1}`]);
    const t = s.tower, k = t.tier - 1, fl = floorLine(s.floor), cy = ceilY(s.floor), sg = faceSign(s.floor);
    const img = (x, y, key, ox, oy, d = 4) => this.add.image(x, y, key).setOrigin(ox, oy).setScale(1 / RES).setDepth(d);
    const o = { type: t.type, tier: t.tier, parts: [], rot: [], orbs: [] };
    const A = TOWER_ART;
    if (t.type === 'guard') {
      o.parts.push(img(s.x, fl, `guard_${k}`, 0.5, 1).setFlipX(sg < 0));
      const gun = img(s.x + sg * A.guard.gunX, fl + A.guard.gunY[k], `gun_${k}`, 0.12, 0.5, 4.1); o.parts.push(gun); o.rot.push(gun);
      o.muzzle = this.add.image(0, 0, 'k_muzzle_02').setOrigin(0.5, 0.85).setScale(0.14).setTint(k === 2 ? 0x9ff6ff : 0xffe080).setBlendMode('ADD').setDepth(5).setVisible(false);
      o.parts.push(o.muzzle); o.gun = gun; o.gunLen = A.guard.gun[k][0] - 2;
    }
    if (t.type === 'tesla') {
      o.parts.push(img(s.x, fl, `tesla_${k}`, 0.5, 1));
      TESLA_ORBS[k].forEach(([dx, dy]) => {
        const orb = img(s.x + dx, fl + dy, 'orb', 0.5, 0.5, 4.2).setBlendMode('ADD').setScale((k === 2 ? 1.5 : 1) / RES);
        if (k === 2) orb.setTint(0xb8e0ff);
        this.tweens.add({ targets: orb, scale: orb.scale * 1.3, duration: 420 + Math.random() * 100, yoyo: true, repeat: -1 });
        o.parts.push(orb); o.orbs.push(orb);
      });
    }
    if (t.type === 'sprinkler') o.parts.push(img(s.x, cy, `sprinkler_${k}`, 0.5, 0));
    if (t.type === 'laser') { o.parts.push(img(s.x, cy, `lmount_${k}`, 0.5, 0)); const b = img(s.x, cy + 22, `lbarrel_${k}`, 0.2, 0.5, 4.1); o.parts.push(b); o.rot.push(b); }
    if (t.type === 'rocket') { o.parts.push(img(s.x, fl, 'rbase', 0.5, 1).setFlipX(sg < 0)); const p = img(s.x, fl - 34, `rpod_${k}`, 0.35, 0.5, 4.1); o.parts.push(p); o.rot.push(p); }
    if (t.type === 'railgun') { o.parts.push(img(s.x, cy, `rmount_${k}`, 0.5, 0)); const b = img(s.x, cy + 22, `rbarrel_${k}`, 0.15, 0.5, 4.1); o.parts.push(b); o.rot.push(b); }
    o.glow = this.add.image(s.x, towerCenter(s).y, 'k_circle_05').setTint(0xffd84a).setBlendMode('ADD').setScale(0.4).setDepth(3.9).setVisible(false);
    o.parts.push(o.glow);
    return o;
  }
  // defenses rendered in Blender: a base layer, an optional swiveling head, plus muzzle/orb points from towers3d.json
  buildTower3d(s, m) {
    const t = s.tower, key = `t3d_${t.type}_${t.tier - 1}`, sg = faceSign(s.floor);
    const ax = s.x, ay = s.kind === 'floor' ? floorLine(s.floor) + 2 : ceilY(s.floor) - 2;
    const o = { type: t.type, tier: t.tier, parts: [], rot: [], orbs: [], t3d: true };
    const base = this.add.image(ax, ay, key + '_base0').setScale(1 / RES).setDepth(4)
      .setOrigin(sg < 0 ? 1 - m.base.ax : m.base.ax, m.base.ay).setFlipX(sg < 0);
    o.parts.push(base); o.base = base; o.key = key;
    if (m.head) {
      const h = this.add.image(ax + m.head.at[0] * sg, ay + m.head.at[1], key + '_head').setScale(1 / RES).setDepth(4.1).setOrigin(m.head.px, m.head.py);
      o.parts.push(h); o.rot.push(h); o.headPy = m.head.py;
    }
    (m.orbs || []).forEach(([dx, dy]) => {
      const orb = this.add.image(ax + dx * sg, ay + dy, 'orb').setBlendMode('ADD').setScale((t.tier === 3 ? 1.6 : 1.1) / RES).setDepth(4.2);
      if (t.tier === 3) orb.setTint(0xb8e0ff);
      this.tweens.add({ targets: orb, scale: orb.scale * 1.3, duration: 420 + Math.random() * 100, yoyo: true, repeat: -1 });
      o.parts.push(orb); o.orbs.push(orb);
    });
    if (t.type === 'guard' && m.muzzle) {
      o.muzzle = this.add.image(ax + m.muzzle[0] * sg, ay + m.muzzle[1], 'k_muzzle_02').setOrigin(0.5, 0.85).setScale(0.16)
        .setRotation(sg > 0 ? Math.PI / 2 : -Math.PI / 2).setTint(t.tier === 3 ? 0x9ff6ff : 0xffe080).setBlendMode('ADD').setDepth(5).setVisible(false);
      o.parts.push(o.muzzle); o.fixedMuzzle = true;
    }
    o.glow = this.add.image(s.x, towerCenter(s).y, 'k_circle_05').setTint(0xffd84a).setBlendMode('ADD').setScale(0.45).setDepth(3.9).setVisible(false);
    o.parts.push(o.glow);
    return o;
  }
  syncTowers() {
    const over = G.buff.overcharge > 0, pulse = 0.5 + Math.sin(G.time * 10) * 0.5;
    G.slots.forEach(s => {
      let ts = this.towerSprites[s.id];
      if (ts && (!s.tower || ts.type !== s.tower.type || ts.tier !== s.tower.tier)) { ts.parts.forEach(o => o.destroy()); ts = null; delete this.towerSprites[s.id]; }
      if (!s.tower) return;
      if (!ts) ts = this.towerSprites[s.id] = this.buildTower(s);
      const t = s.tower;
      ts.rot.forEach(r => { const flip = Math.cos(t.aim) < 0; r.setRotation(t.aim).setFlipY(flip); if (ts.t3d) r.setOrigin(r.originX, flip ? 1 - ts.headPy : ts.headPy); });
      if (ts.t3d && t.type === 'guard') {   // guards switch to their firing pose and flash at the gun barrel
        const fr = ts.key + (t.flash > 0.04 ? '_base1' : '_base0'); if (ts.base.texture.key !== fr) ts.base.setTexture(fr);
        ts.muzzle.setVisible(t.flash > 0.05);
      } else if (ts.muzzle) {
        const g = ts.gun;
        ts.muzzle.setVisible(t.flash > 0.05).setRotation(t.aim + Math.PI / 2).setPosition(g.x + Math.cos(t.aim) * ts.gunLen, g.y + Math.sin(t.aim) * ts.gunLen);
      }
      ts.glow.setVisible(over).setAlpha(0.35 + pulse * 0.4);
    });
  }

  // ---------------- robots ----------------
  syncEnemies(dt) {
    const alive = new Set(), sg = this.shadowG; sg.clear();
    const wv = this.cameras.main.worldView;
    G.enemies.forEach(e => {
      alive.add(e.id);
      let sp = this.enemySprites.get(e.id);
      if (!sp) { sp = this.add.image(e.x, 0, `bot_${e.type}_0`).setOrigin(0.5, e.air ? 0.5 : 1).setScale(1 / RES).setDepth(5); this.enemySprites.set(e.id, sp); }
      const fr = this.b3d[e.type] ? `b3d_${e.type}_${Math.floor(e.wob * 1.25) % BLENDER_BOTS[e.type]}` : `bot_${e.type}_${Math.floor(e.wob * 1.3) % 4}`;
      if (sp.texture.key !== fr) sp.setTexture(fr);
      const y = enemyY(e);
      sp.setPosition(e.x, y).setFlipX(!baseRight(e.floor)).setAlpha(Math.min(1, e.age * 2.5));
      sp.setRotation(e.air ? Math.sin(e.wob * 0.7) * 0.05 : 0);
      if (e.hit > 0) sp.setTintFill(0xffffff);
      else if (e.frozen) sp.setTint(0x9feaff);
      else if (e.slow > 0) sp.setTint(0xc8f2ff);
      else sp.clearTint();
      if (wv.contains(e.x, y)) {
        const gy = floorLine(e.floor) + (e.air ? 0 : stairOff(e.u)), w = e.r * (e.air ? 1.6 : 2.3);
        sg.fillStyle(0x000000, e.air ? 0.18 : 0.35); sg.fillEllipse(e.x, gy, w, w * 0.22);
        if (e.hp < e.maxHp * 0.35 && Math.random() < dt * 6) { const c = enemyCenter(e); this.smoke.explode(1, c.x, c.y - e.r * 0.4); if (Math.random() < 0.4) this.burst(c.x, c.y, 0xffd060, 2); }
      }
    });
    this.enemySprites.forEach((sp, id) => { if (!alive.has(id)) { sp.destroy(); this.enemySprites.delete(id); } });
  }

  syncDrops() {
    const alive = new Set();
    G.drops.forEach(d => {
      alive.add(d.id);
      let o = this.dropSprites.get(d.id);
      if (!o) {
        const P = POWERUPS[d.type];
        o = { ring: this.add.image(d.x, d.y, 'k_circle_02').setTint(P.color).setBlendMode('ADD').setDepth(8.6).setScale(0.32),
              orb: this.add.image(d.x, d.y, 'pu_' + d.type).setDepth(8.7).setScale(0) };
        this.tweens.add({ targets: o.orb, scale: 0.85 / RES, duration: 350, ease: 'Back.easeOut' });
        this.dropSprites.set(d.id, o);
      }
      const bob = Math.sin(G.time * 4 + d.id) * 5, blink = d.life < 2.5 && Math.floor(d.life * 8) % 2 === 0;
      o.orb.setPosition(d.x, d.y + bob).setAlpha(blink ? 0.35 : 1);
      o.ring.setPosition(d.x, d.y + bob).setRotation(G.time * 2).setScale(0.3 + Math.sin(G.time * 6) * 0.04).setAlpha(blink ? 0.2 : 0.8);
    });
    this.dropSprites.forEach((o, id) => { if (!alive.has(id)) { o.ring.destroy(); o.orb.destroy(); this.dropSprites.delete(id); } });
  }

  syncMissiles() {
    const live = new Set(G.missiles);
    G.missiles.forEach(m => {
      let sp = this.missileSprites.get(m);
      if (!sp) { sp = this.add.image(m.x, m.y, 'missile').setScale(1 / RES).setDepth(6.8); this.missileSprites.set(m, sp); }
      sp.setPosition(m.x, m.y).setRotation(Math.atan2(m.vy, m.vx));
      this.trail.emitParticleAt(m.x - m.vx * 0.02, m.y - m.vy * 0.02, 1);
    });
    this.missileSprites.forEach((sp, m) => { if (!live.has(m)) { sp.destroy(); this.missileSprites.delete(m); } });
  }

  // ---------------- per-frame drawing ----------------
  drawFx(dt) {
    const g = this.fxG, gl = this.glowG, sg = this.slotG, cam = this.cameras.main, wv = cam.worldView;
    g.clear(); gl.clear(); sg.clear();
    const visible = f => floorBase(f) > wv.y - 20 && floorBase(f) - FH < wv.bottom + 20;
    const pulse = 0.5 + Math.sin(G.time * 4) * 0.5;
    const busy = {}; G.enemies.forEach(e => { busy[e.floor] = true; });
    if (G.state !== 'title') for (let f = 1; f <= G.floor; f++) {
      if (!visible(f)) continue;
      const x = fx(f, STAIR_W), fl = floorLine(f);
      gl.fillStyle(0xff3048, 0.25 + pulse * 0.35); gl.fillRect(x - 2, fl - 120, 4, 120);   // your base line
      gl.fillStyle(0xff3048, 0.06 + pulse * 0.05); gl.fillRect(Math.min(x, x - faceSign(f) * 18), fl - 120, 18, 120);
      if (busy[f] && G.state === 'wave') {   // alarm: red strobe and a spinning beacon at the robots' stairs
        gl.fillStyle(0xff2030, 0.035 + 0.05 * (0.5 + Math.sin(G.time * 7) * 0.5)); gl.fillRect(BX0, floorBase(f) - FH, INNER, FH);
        const bx = fx(f, INNER - STAIR_W / 2), by = ceilY(f) + 12, a = G.time * 6;
        gl.fillStyle(0xff3048, 0.9); gl.fillCircle(bx, by, 4);
        gl.fillStyle(0xff3048, 0.18); gl.fillTriangle(bx, by, bx + Math.cos(a) * 90 - 20, by + Math.abs(Math.sin(a)) * 90 + 10, bx + Math.cos(a) * 90 + 20, by + Math.abs(Math.sin(a)) * 90 + 10);
      }
    }
    this.flashes.forEach(fl => { fl.t -= dt; gl.fillStyle(0xff2040, Math.max(0, fl.t) * 0.6); gl.fillRect(BX0, floorBase(fl.floor) - FH, INNER, FH); });
    this.flashes = this.flashes.filter(fl => fl.t > 0);
    if (G.buff.freeze > 0) { gl.fillStyle(0x7fe6ff, 0.07); gl.fillRect(wv.x, wv.y, wv.width, wv.height); if (Math.random() < 0.8) this.snow.emitParticleAt(wv.x + Math.random() * wv.width, wv.y, 2); }

    // slots
    if (!MODAL.includes(G.state)) G.slots.forEach(s => {
      if (s.tower || !slotOpen(s) || !visible(s.floor)) return;
      const c = towerCenter(s);
      if (G.selected) {
        if (TOWERS[G.selected].mount !== s.kind) return;
        const ok = G.credits >= TOWERS[G.selected].cost, col = ok ? 0x7dff9b : 0xff8a8a;
        sg.lineStyle(2.5, col, 0.6 + pulse * 0.4); sg.strokeCircle(c.x, c.y, 19);
        sg.fillStyle(col, 0.12 + pulse * 0.1); sg.fillCircle(c.x, c.y, 19);
      } else if (s.floor === G.floor) {
        sg.lineStyle(1.5, 0xffffff, 0.25); sg.strokeCircle(c.x, c.y, 15);
        sg.fillStyle(0xffffff, 0.35); sg.fillRect(c.x - 5, c.y - 1, 10, 2); sg.fillRect(c.x - 1, c.y - 5, 2, 10);
      }
    });

    // sprinklers / foam / cryo
    G.slots.forEach(s => {
      const t = s.tower;
      if (!t || t.type !== 'sprinkler' || !t.spraying || G.state !== 'wave' || !visible(s.floor)) return;
      const r = TOWERS.sprinkler.range * rangeMul(G.level) * TIER_RANGE[t.tier - 1], cy = ceilY(s.floor) + 34, fl = floorLine(s.floor);
      const col = [0x5ee0ff, 0xf0f6ff, 0x7fe6ff][t.tier - 1];
      gl.fillStyle(col, 0.08 + 0.03 * t.tier); gl.fillTriangle(s.x, cy, s.x - r, fl, s.x + r, fl);
      const em = t.tier === 3 ? this.snow : this.water;
      if (Math.random() < 0.8) em.emitParticleAt(s.x + (Math.random() - 0.5) * r * 0.9, cy, 1);
    });

    // inspected defense: range
    const ins = G.inspect;
    if (ins && ins.tower) {
      const c = towerCenter(ins), d = TOWERS[ins.tower.type];
      const r = d.range * rangeMul(G.level) * TIER_RANGE[ins.tower.tier - 1];
      g.lineStyle(2, 0xffd84a, 0.85); g.fillStyle(0xffd84a, 0.07);
      if (ins.tower.type === 'sprinkler') { g.fillRect(c.x - r, ceilY(ins.floor), r * 2, FH - 18); g.strokeRect(c.x - r, ceilY(ins.floor), r * 2, FH - 18); }
      else { g.fillCircle(c.x, c.y, r); g.strokeCircle(c.x, c.y, r); }
      g.lineStyle(3, 0xffd84a, 1); g.strokeCircle(c.x, c.y, 28);
    }

    // bullets as tracers
    G.shots.forEach(b => {
      const tc = enemyCenter(b.target), a = Math.atan2(tc.y - b.y, tc.x - b.x), L = 12;
      const col = b.tier === 3 ? 0x7ff0ff : 0xffe680;
      gl.lineStyle(4, col, 0.5); gl.lineBetween(b.x - Math.cos(a) * L, b.y - Math.sin(a) * L, b.x, b.y);
      gl.lineStyle(1.6, 0xffffff, 1); gl.lineBetween(b.x - Math.cos(a) * L * 0.6, b.y - Math.sin(a) * L * 0.6, b.x, b.y);
    });
    // lightning, lasers, rails
    G.bolts.forEach(b => {
      const a = Math.min(1, b.life * 8), p0 = b.pts[0], p1 = b.pts[b.pts.length - 1];
      if (b.kind === 'beam') {
        const col = b.tier === 3 ? 0xc58bff : 0xff4060, w = b.tier === 3 ? 10 : 6;
        const offs = b.tier === 2 ? [-3, 3] : [0];
        offs.forEach(o => {
          gl.lineStyle(w, col, 0.5 * a); gl.lineBetween(p0.x, p0.y + o, p1.x, p1.y + o);
          gl.lineStyle(2, 0xffffff, a); gl.lineBetween(p0.x, p0.y + o, p1.x, p1.y + o);
        });
      } else if (b.kind === 'rail') {
        const k = b.life / 0.35;
        gl.lineStyle(18 * k + 4, b.tier === 3 ? 0xffe8a0 : 0x5ab8ff, 0.4 * k); gl.lineBetween(p0.x, p0.y, p1.x, p1.y);
        gl.lineStyle(4 * k + 1, 0xffffff, k); gl.lineBetween(p0.x, p0.y, p1.x, p1.y);
      } else {
        const col = b.tier === 3 ? 0x9fd8ff : 0xb57bff;
        [[b.tier === 3 ? 7 : 5, col, 0.55], [2, 0xffffff, 1]].forEach(([w, cc, al]) => {
          gl.lineStyle(w, cc, al * a); gl.beginPath(); gl.moveTo(p0.x, p0.y);
          for (let i = 1; i < b.pts.length; i++) {
            const q0 = b.pts[i - 1], q1 = b.pts[i];
            for (let k = 1; k < 6; k++) { const f = k / 6; gl.lineTo(q0.x + (q1.x - q0.x) * f + (Math.random() - 0.5) * 14, q0.y + (q1.y - q0.y) * f + (Math.random() - 0.5) * 14); }
            gl.lineTo(q1.x, q1.y);
          }
          gl.strokePath();
        });
      }
    });
    // health bars
    G.enemies.forEach(e => {
      if (e.hp >= e.maxHp || !visible(e.floor)) return;
      const c = enemyCenter(e), w = Math.max(24, e.r * 1.8), y = c.y - e.r * (e.type === 'boss' ? 1.7 : 1.25) - 6;
      g.fillStyle(0x000000, 0.65); g.fillRoundedRect(c.x - w / 2 - 1, y - 1, w + 2, 6, 3);
      const f = Math.max(0, e.hp / e.maxHp);
      g.fillStyle(f > 0.5 ? 0x7dff9b : f > 0.25 ? 0xffd84a : 0xff5a6e, 1); g.fillRoundedRect(c.x - w / 2, y, Math.max(2, w * f), 4, 2);
    });
  }

  update(time, delta) {
    const dt = Math.min(0.05, delta / 1000);
    const vb = Math.round(G.viewBot || VIEW_BOT);
    if (vb !== this.vb) { this.vb = vb; this.cameras.main.setViewport(0, VIEW_TOP * RES, GW * RES, (vb - VIEW_TOP) * RES); }
    for (let i = 0; i < G.speed; i++) tick(dt);
    this.handleEvents();
    this.refreshLocks();
    this.syncTowers();
    this.syncEnemies(dt);
    this.syncDrops();
    this.syncMissiles();
    this.drawFx(dt);
    this.updateStreet(dt);
    this.updateHeli(dt);
  }

  // ---------------- news helicopter circling the floor above you ----------------
  updateHeli(dt) {
    if (!this.heli) {
      this.heliTimer -= dt;
      if (this.heliTimer > 0 || G.floor >= TOP_FLOOR) return;
      this.heliTimer = 22 + Math.random() * 14;
      const dir = Math.random() < 0.5 ? 1 : -1;
      const y = G.state === 'title' ? ROOF_Y - 150 : floorBase(G.floor + 1) - FH * 0.6;
      const body = this.add.image(dir > 0 ? -80 : GW + 80, y, 'heli0').setScale(1 / RES).setFlipX(dir < 0).setDepth(8.8);
      const spot = this.add.image(0, 0, 'spot').setOrigin(0.5, 0).setBlendMode('ADD').setAlpha(0.7).setDepth(8.75).setScale(0.9, 0.75);
      this.heli = { body, spot, dir, x: body.x, y, t: 0 };
      return;
    }
    const h = this.heli; h.t += dt; h.x += h.dir * 55 * dt;
    h.body.setPosition(h.x, h.y + Math.sin(h.t * 2) * 4).setTexture(Math.floor(h.t * 20) % 2 ? 'heli1' : 'heli0');
    h.spot.setPosition(h.x + h.dir * 18, h.y + 16).setRotation(Math.sin(h.t * 0.9) * 0.5 - h.dir * 0.2);
    if (h.x < -120 || h.x > GW + 120) { h.body.destroy(); h.spot.destroy(); this.heli = null; }
  }

  // ---------------- street: traffic racing by, people panicking across the road ----------------
  updateStreet(dt) {
    const panic = G.state === 'wave' || G.state === 'gameover';
    this.carTimer -= dt;
    if (this.carTimer <= 0 && this.cars.length < 7) {
      this.carTimer = panic ? 0.6 + Math.random() * 1.0 : 1.5 + Math.random() * 2.2;
      const lane = Math.random() < 0.5 ? 0 : 1, dir = lane === 0 ? -1 : 1, base = lane === 0 ? LANE_A : LANE_B;
      const kind = panic && Math.random() < 0.3 ? 2 : Math.floor(Math.random() * CARS.length);
      const sp = this.add.image(dir > 0 ? -70 : GW + 70, base, 'car' + kind).setOrigin(0.5, 1).setScale(0.9 / RES).setFlipX(dir < 0);
      const beam = this.add.image(0, 0, 'headbeam').setOrigin(0, 0.5).setBlendMode('ADD').setScale(1 / RES).setFlipX(dir < 0).setAlpha(0.8);
      this.cars.push({ sp, beam, dir, base, y: base, police: CARS[kind][2] === 'police', v0: (panic ? 300 : 180) + Math.random() * 160, v: 0, t: 0, brake: false });
    }
    this.personTimer -= dt;
    const crossers = this.people.filter(p => p.cross).length;
    if (this.personTimer <= 0 && this.people.length < 12) {
      this.personTimer = panic ? 0.35 + Math.random() * 0.7 : 2.2 + Math.random() * 3;
      const shirts = [0xe85d5d, 0x4a9fe8, 0xffcc33, 0x6fcf7a, 0xb07ae8, 0xff9a3d, 0xf3f3f7];
      const skins = [0xf2c79c, 0xd9a273, 0x9c6b43, 0x6b4529, 0xffe0c2];
      const dir = Math.random() < 0.5 ? -1 : 1, cross = panic && crossers < 3 && Math.random() < 0.5;
      this.people.push({
        g: this.add.graphics(), x: cross ? 60 + Math.random() * 420 : (dir > 0 ? -12 : GW + 12), y: WALK_Y, dir, panic, cross,
        ty: cross ? GROUND + 40 + Math.random() * 60 : WALK_Y, t: Math.random() * 3,
        speed: panic ? 70 + Math.random() * 50 : 22 + Math.random() * 12,
        shirt: shirts[Math.floor(Math.random() * shirts.length)], skin: skins[Math.floor(Math.random() * skins.length)],
        hair: Math.random() < 0.5 ? 0x2a1f1a : 0x7a4a2a, shout: panic && Math.random() < 0.5, life: cross ? 7 + Math.random() * 4 : 99,
      });
    }
    // people
    this.people.forEach(p => {
      p.t += dt; p.life -= dt;
      if (p.cross) {
        p.x += p.dir * p.speed * 0.5 * dt;
        const near = this.cars.find(c => Math.abs(c.sp.x - p.x) < 70 && Math.abs(c.y - p.y) < 26);
        if (near) p.ty = WALK_Y;                          // dive back to the sidewalk!
        if (Math.abs(p.ty - p.y) < 3) { p.ty = p.life < 2 ? WALK_Y : (p.ty === WALK_Y ? GROUND + 40 + Math.random() * 70 : WALK_Y); if (Math.random() < 0.4) p.dir *= -1; }
        p.y += Math.sign(p.ty - p.y) * Math.min(Math.abs(p.ty - p.y), (near ? 160 : 70) * dt);
        if (p.life <= 0 && Math.abs(p.y - WALK_Y) < 3) p.cross = false;
        if (p.x < 20 || p.x > GW - 20) p.dir *= -1;
      } else p.x += p.dir * p.speed * dt;
      if (p.x < -24 || p.x > GW + 24) p.dead = true;
    });
    this.people = this.people.filter(p => { if (p.dead) p.g.destroy(); return !p.dead; });
    // cars swerve and brake around people in the road
    this.cars.forEach(c => {
      c.t += dt;
      const ahead = this.people.find(p => p.y < WALK_Y - 8 && Math.abs(p.y - c.y) < 30 && (p.x - c.sp.x) * c.dir > 0 && (p.x - c.sp.x) * c.dir < 150);
      if (ahead && !c.brake) Sound.play('honk', 500);
      c.brake = !!ahead;
      const target = ahead ? Phaser.Math.Clamp(c.base + (ahead.y > c.base ? -26 : 26), GROUND + 46, GROUND + 150) : c.base;
      c.y += (target - c.y) * Math.min(1, dt * 5);
      const want = c.brake ? c.v0 * 0.35 : c.v0;
      c.v += (want - c.v) * Math.min(1, dt * (c.brake ? 6 : 2)); if (c.t < 0.05) c.v = c.v0;
      c.sp.x += c.dir * c.v * dt;
      c.sp.setPosition(c.sp.x, c.y - Math.abs(Math.sin(c.t * 22)) * 0.6).setRotation((target - c.y) * 0.004 * c.dir).setDepth(1 + c.y / 10000);
      c.beam.setPosition(c.sp.x + c.dir * 44, c.y - 15).setDepth(1 + c.y / 10000);
      if (c.sp.x < -110 || c.sp.x > GW + 110) { c.sp.destroy(); c.beam.destroy(); c.dead = true; }
    });
    this.cars = this.cars.filter(c => !c.dead);

    const wv = this.cameras.main.worldView, show = wv.bottom > GROUND - 30;
    const gl = this.glowG;
    this.people.forEach(p => {
      const g = p.g; g.clear(); g.setVisible(show); if (!show) return;
      g.setDepth(1 + p.y / 10000 + 0.00001);
      const K = 1.7, y = p.y, run = p.panic || p.cross, ph = p.t * (run ? 18 : 8), sw = Math.sin(ph);
      const bob = (run ? Math.abs(sw) * 1.5 : 0) * K, x = p.x, lean = (run ? p.dir * 2 : 0) * K;
      g.fillStyle(0x000000, 0.3); g.fillEllipse(x, y + 1, 14, 3);
      g.lineStyle(2.8, 0x2a2e40, 1);
      g.lineBetween(x, y - 8 * K - bob, x + sw * 4.5 * K, y); g.lineBetween(x, y - 8 * K - bob, x - sw * 4.5 * K, y);
      g.fillStyle(p.shirt, 1); g.fillRoundedRect(x - 3 * K + lean * 0.5, y - 17 * K - bob, 6 * K, 10 * K, 3);
      g.lineStyle(2.4, p.skin, 1);
      const sx = x + lean * 0.5, sy = y - 15 * K - bob;
      if (run) { g.lineBetween(sx, sy, x - 5 * K + lean, sy - 8 * K + Math.sin(ph * 1.3) * 2.5 * K); g.lineBetween(sx, sy, x + 5 * K + lean, sy - 8 * K - Math.sin(ph * 1.3) * 2.5 * K); }
      else { g.lineBetween(sx, sy, x + sw * 3 * K, sy + 6 * K); g.lineBetween(sx, sy, x - sw * 3 * K, sy + 6 * K); }
      const hy = y - 20.5 * K - bob;
      g.fillStyle(p.skin, 1); g.fillCircle(x + lean, hy, 3.2 * K);
      g.fillStyle(p.hair, 1); g.fillRect(x + lean - 3.2 * K, hy - 3.6 * K, 6.4 * K, 2.2 * K);
      if (run) { g.fillStyle(0x1a1a2e, 1); g.fillCircle(x + lean + p.dir * 1.6 * K, hy + 1 * K, 1.1 * K); }
      if (p.shout && Math.sin(p.t * 6) > -0.3) { g.fillStyle(0xffffff, 0.95); g.fillRect(x + lean - 1.3, hy - 15 * K, 2.6, 6 * K); g.fillRect(x + lean - 1.3, hy - 7.5 * K, 2.6, 2.6); }
    });
    if (show) this.cars.forEach(c => {
      const tail = c.sp.x - c.dir * 44;
      if (c.brake) { gl.fillStyle(0xff2030, 0.5); gl.fillCircle(tail, c.y - 14, 9); gl.fillStyle(0xff6070, 1); gl.fillCircle(tail, c.y - 14, 3); }
      if (c.police) { const on = Math.floor(c.t * 8) % 2; gl.fillStyle(on ? 0xff3b4e : 0x3b7bff, 0.3); gl.fillCircle(c.sp.x + (on ? -5 : 5), c.y - 36, 16); gl.fillStyle(on ? 0xff3b4e : 0x3b7bff, 1); gl.fillCircle(c.sp.x + (on ? -5 : 5), c.y - 36, 3); }
    });
  }
}

function cycleSpeed() { G.speed = G.speed === 1 ? 2 : G.speed === 2 ? 3 : 1; Sound.play('click'); }

// ---------------------------------------------------------------- UI (HUD + controls)
class UIScene extends Phaser.Scene {
  constructor() { super('UI'); }

  btn(x, y, w, h, label, onClick, opt = {}) {
    const g = this.add.graphics().setDepth(opt.depth || 20);
    const t = mkText(this, x + w / 2, y + h / 2, label, opt.size || 18, opt.fg || '#1a1a2e', 0.5, 0.5).setDepth((opt.depth || 20) + 1);
    const z = this.add.zone(x, y, w, h).setOrigin(0).setInteractive({ useHandCursor: true }).setDepth((opt.depth || 20) + 2);
    const r = Math.min(16, h / 3);
    const b = {
      g, t, z, enabled: true, visible: true, bg: opt.bg || 0xffd84a, fg: opt.fg || '#1a1a2e', label, y,
      moveTo(ny) { if (ny === this.y) return; this.y = ny; y = ny; t.setY(ny + h / 2); z.setY(ny); this.draw(); },
      draw() {   // glossy button: shadow, body, top shine, bottom shade
        g.clear(); if (!this.visible) return;
        const col = this.enabled ? this.bg : 0x262b42;
        g.fillStyle(0x000000, 0.35); g.fillRoundedRect(x, y + 3, w, h, r);
        g.fillStyle(col, 1); g.fillRoundedRect(x, y, w, h, r);
        g.fillStyle(0xffffff, this.enabled ? 0.18 : 0.04); g.fillRoundedRect(x + 3, y + 3, w - 6, h * 0.42, { tl: r - 2, tr: r - 2, bl: 4, br: 4 });
        g.fillStyle(0x000000, 0.14); g.fillRoundedRect(x, y + h * 0.7, w, h * 0.3, { tl: 0, tr: 0, bl: r, br: r });
        g.lineStyle(1.5, 0xffffff, 0.12); g.strokeRoundedRect(x + 0.5, y + 0.5, w - 1, h - 1, r);
      },
      set(label, enabled = true, bg = this.bg, fg = this.fg) {
        if (label === this.label && enabled === this.enabled && bg === this.bg && fg === this.fg) return;
        this.label = label; this.enabled = enabled; this.bg = bg; this.fg = fg;
        t.setText(label).setColor(enabled ? fg : '#5f6684'); this.draw();
      },
      show(v) { if (v === this.visible) return; this.visible = v; t.setVisible(v); z.input.enabled = v; this.draw(); },
    };
    z.on('pointerdown', (p, lx, ly, ev) => {
      G.uiDownTime = p.downTime;
      if (ev && ev.stopPropagation) ev.stopPropagation();
      if (!b.enabled || !b.visible) return;
      Sound.init();
      this.tweens.add({ targets: t, scale: 0.9, duration: 70, yoyo: true });
      onClick();
    });
    b.draw();
    return b;
  }

  create() {
    const cam = this.cameras.main; cam.setOrigin(0, 0); cam.setZoom(RES);
    this.gs = this.scene.get('Game');

    // ---- HUD ----
    const hud = this.add.graphics();
    hud.fillGradientStyle(0x1a2042, 0x1a2042, 0x0c1024, 0x0c1024, 1); hud.fillRect(0, 0, GW, VIEW_TOP);
    hud.fillStyle(0xffd84a, 0.5); hud.fillRect(0, VIEW_TOP - 2, GW, 2);
    this.tFloor = mkText(this, 14, 26, '', 26, '#ffffff').setShadow(0, 2, '#000', 4, true, true);
    this.tWave = mkText(this, 14, 60, '', 14, '#aab2cf', 0, 0.5, false);
    this.tLives = mkText(this, 160, 26, '', 21, '#ff8aa0');
    this.tCred = mkText(this, 252, 26, '', 21, '#ffd84a');
    this.tLv = mkText(this, 160, 60, '', 15, '#7dff9b');
    this.xpG = this.add.graphics();
    this.tXp = mkText(this, 310, 60, '', 10, '#0b0f24', 0.5, 0.5);
    this.bView = this.btn(414, 13, 56, 54, '🔭', () => this.gs.toggleOverview(), { bg: 0x2a3466, fg: '#ffffff', size: 24 });
    this.bMusic = this.btn(476, 13, 56, 54, '🎵', () => { Sound.init(); Sound.toggleMusic(); }, { bg: 0x2a3466, fg: '#ffffff', size: 24 });
    this.tBuff = mkText(this, 12, VIEW_TOP + 18, '', 15, '#ffffff').setBackgroundColor('#0b0f24cc').setPadding(8, 4, 8, 4).setDepth(30);

    // ---- off-screen alerts ----
    this.alertUp = this.btn(160, VIEW_TOP + 8, 220, 30, '', () => this.gs.focusFloor(this.alertUpFloor), { bg: 0xd63e55, fg: '#ffffff', size: 13 });
    this.alertDown = this.btn(160, VIEW_BOT - 40, 220, 30, '', () => this.gs.focusFloor(this.alertDownFloor), { bg: 0xd63e55, fg: '#ffffff', size: 13 });

    // ---- panel ----
    this.panelG = this.add.graphics();
    G.drawer = true; G.viewBot = VIEW_BOT; this.drawerT = 1; this.lastState = G.state;
    this.cards = TOWER_ORDER.map((type, i) => this.makeCard(type, 8 + (i % 3) * 176, VIEW_BOT + 10 + Math.floor(i / 3) * 60, 170, 54));
    // info box
    this.infoG = this.add.graphics();
    this.infoG.fillStyle(0x000000, 0.3); this.infoG.fillRoundedRect(8, 953, 254, 120, 12);
    this.infoG.fillStyle(0x1a2140, 1); this.infoG.fillRoundedRect(8, 950, 254, 120, 12);
    this.infoG.lineStyle(1.5, 0x2e3656, 1); this.infoG.strokeRoundedRect(8, 950, 254, 120, 12);
    this.tInfo1 = mkText(this, 20, 968, '', 15, '#ffffff');
    this.tInfo2 = mkText(this, 20, 990, '', 13, '#ffd84a');
    this.tHint = mkText(this, 135, 1010, '', 13, '#aab2cf', 0.5, 0.5, false).setWordWrapWidth(236);
    this.bUp = this.btn(16, 1003, 238, 34, '', () => G.inspect && upgradeTower(G.inspect), { size: 14 });
    this.bSell = this.btn(16, 1041, 238, 24, '', () => G.inspect && sellTower(G.inspect), { size: 12, bg: 0x6a2d3e, fg: '#ffffff' });
    this.bDrawer = this.btn(16, 1016, 238, 46, '', () => { G.drawer = !G.drawer; Sound.play('click'); }, { size: 15, bg: 0x3d5bd9, fg: '#ffffff' });
    // action + fast forward
    this.bAction = this.btn(270, 950, 172, 120, '', () => this.onAction(), { size: 20 });
    this.bSpeed = this.btn(450, 950, 82, 120, '', cycleSpeed, { size: 20, bg: 0x2a3466, fg: '#ffffff' });

    // ---- banner ----
    this.bannerG = this.add.graphics().setDepth(40);
    this.bannerT = mkText(this, GW / 2, 150, '', 17, '#ffffff', 0.5, 0.5).setDepth(41).setWordWrapWidth(500);
    this.bannerLife = 0;

    this.makeOverlays();
  }

  makeCard(type, x, y, w, h) {
    const d = TOWERS[type];
    const bg = this.add.image(x, y, 'card').setOrigin(0).setScale(1 / RES);
    const icons = [], ix = x + 30, iy = y + h - 6;
    const ic = (k, dx, dy, ox, oy, s = 0.5) => { const im = this.add.image(ix + dx, iy + dy, k).setOrigin(ox, oy).setScale(s / RES); icons.push(im); return im; };
    const M = this.gs.t3d && this.cache.json.get('towers3d'), m = M && M[`${type}_0`];
    if (m) {   // rendered defense, scaled to fit the card
      const key = `t3d_${type}_0`, sc = Math.min(44 / (m.base.h / RES + (m.head ? m.head.h / RES * 0.5 : 0)), 50 / (m.base.w / RES));
      const cx = x + 30, cy = d.mount === 'floor' ? y + h - 6 : y + 8;
      ic(key + '_base0', cx - x - 30, cy - iy, m.base.ax, m.base.ay, sc);
      if (m.head) ic(key + '_head', m.head.at[0] * sc, cy - iy + m.head.at[1] * sc, m.head.px, m.head.py, sc);
    } else if (type === 'guard') { ic('guard_0', 0, 0, 0.5, 1); ic('gun_0', 2, -21, 0.12, 0.5); }
    if (!m && type === 'sprinkler') ic('sprinkler_0', 0, -40, 0.5, 0, 0.75);
    if (!m && type === 'tesla') { ic('tesla_0', 0, 0, 0.5, 1); ic('orb', 0, -39, 0.5, 0.5).setBlendMode('ADD'); }
    if (!m && type === 'laser') { ic('lmount_0', 0, -42, 0.5, 0, 0.7); ic('lbarrel_0', 0, -27, 0.2, 0.5, 0.7).setRotation(0.4); }
    if (!m && type === 'rocket') { ic('rbase', 0, 0, 0.5, 1, 0.65); ic('rpod_0', 0, -22, 0.35, 0.5, 0.65).setRotation(-0.5); }
    if (!m && type === 'railgun') { ic('rmount_0', 0, -42, 0.5, 0, 0.6); ic('rbarrel_0', -6, -28, 0.15, 0.5, 0.5); }
    const tName = mkText(this, x + 60, y + 18, d.short, 16, '#ffffff');
    const tCost = mkText(this, x + 60, y + 38, `🪙 ${d.cost}`, 14, '#ffd84a');
    const tMount = mkText(this, x + w - 10, y + 38, d.mount === 'floor' ? 'floor' : 'ceiling', 10, '#8a92b0', 1, 0.5, false);
    const tLock = mkText(this, x + w / 2, y + h / 2, `🔒 ${d.short} · Level ${d.unlock}`, 13, '#6b7292', 0.5, 0.5);
    const z = this.add.zone(x, y, w, h).setOrigin(0).setInteractive({ useHandCursor: true });
    z.on('pointerdown', (p, lx, ly, ev) => {
      G.uiDownTime = p.downTime; if (ev && ev.stopPropagation) ev.stopPropagation();
      if (MODAL.includes(G.state) || !towerUnlocked(type)) return;
      Sound.init(); Sound.play('click');
      G.selected = G.selected === type ? null : type; G.inspect = null;
    });
    const objs = [bg, tName, tCost, tMount, tLock, z].concat(icons);
    objs.forEach(o => { o.baseY = o.y; });
    return { type, bg, icons, tName, tCost, tMount, tLock, z, objs, key: '' };
  }

  updateCard(c) {
    const d = TOWERS[c.type], un = towerUnlocked(c.type), af = G.credits >= d.cost, sel = G.selected === c.type;
    const key = `${un}|${af}|${sel}`;
    if (key === c.key) return;
    if (c.key && c.key.startsWith('false') && un) { this.tweens.add({ targets: c.bg, alpha: 0.3, duration: 150, yoyo: true, repeat: 3 }); }
    c.key = key;
    c.bg.setTexture(!un ? 'cardLock' : sel ? 'cardSel' : 'card');
    [c.tName, c.tCost, c.tMount].concat(c.icons).forEach(o => o.setVisible(un));
    c.tLock.setVisible(!un);
    c.tCost.setColor(af ? '#ffd84a' : '#ff7a8a');
    c.icons.forEach(o => o.setAlpha(af ? 1 : 0.45));
  }

  onAction() { if (G.state === 'build') startWave(); else if (G.state === 'climb') climb(); }

  banner(msg, color) {
    this.bannerT.setText(msg).setColor(color);
    const w = Math.min(GW - 20, this.bannerT.width + 44), h = this.bannerT.height + 24;
    const c = Phaser.Display.Color.HexStringToColor(color).color;
    this.bannerG.clear();
    this.bannerG.fillStyle(0x000000, 0.4); this.bannerG.fillRoundedRect(GW / 2 - w / 2, 150 - h / 2 + 4, w, h, 16);
    this.bannerG.fillStyle(0x0b0f24, 0.92); this.bannerG.fillRoundedRect(GW / 2 - w / 2, 150 - h / 2, w, h, 16);
    this.bannerG.fillStyle(c, 0.12); this.bannerG.fillRoundedRect(GW / 2 - w / 2, 150 - h / 2, w, h, 16);
    this.bannerG.lineStyle(2.5, c, 1); this.bannerG.strokeRoundedRect(GW / 2 - w / 2, 150 - h / 2, w, h, 16);
    this.bannerLife = 2.8;
    this.bannerT.setScale(0.6); this.tweens.add({ targets: this.bannerT, scale: 1, duration: 260, ease: 'Back.easeOut' });
  }

  makeOverlays() {
    const D = 50;
    this.ovG = this.add.graphics().setDepth(D);
    this.ovTitle = mkText(this, GW / 2, 250, '', 50, '#ffd84a', 0.5, 0.5).setDepth(D + 1).setStroke('#0b0f24', 8).setLineSpacing(-8).setShadow(0, 4, '#ff8a3d', 18, true, true);
    this.ovSub = mkText(this, GW / 2, 370, '', 17, '#d6dbef', 0.5, 0.5, false).setDepth(D + 1).setWordWrapWidth(460);
    this.ovTip = mkText(this, GW / 2, 930, '', 13, '#8a92b0', 0.5, 0.5, false).setDepth(D + 1).setWordWrapWidth(460).setLineSpacing(6);
    this.ovB1 = this.btn(120, 470, 300, 70, '', () => this.ovAction1(), { size: 22, depth: D + 2 });
    this.ovB2 = this.btn(120, 560, 300, 60, '', () => this.ovAction2(), { size: 18, bg: 0x2a3466, fg: '#ffffff', depth: D + 2 });
    this.ovKey = '';
  }
  ovAction1() {
    Sound.init();
    if (G.state === 'title') { const s = loadSave(); newGame(); startFrom(s || G.snapshot); }
    else if (G.state === 'gameover') startFrom(G.snapshot);
    else if (G.state === 'win') { clearSave(); newGame(); startFrom(G.snapshot); }
  }
  ovAction2() { Sound.init(); clearSave(); newGame(); startFrom(G.snapshot); }

  updateOverlay() {
    const save = G.state === 'title' ? loadSave() : null;
    const key = G.state + (save ? save.floor : '');
    if (key === this.ovKey) return; this.ovKey = key;
    const show = MODAL.includes(G.state);
    this.ovG.clear();
    [this.ovTitle, this.ovSub, this.ovTip].forEach(o => o.setVisible(show));
    this.ovB1.show(show); this.ovB2.show(false);
    if (!show) return;
    this.ovG.fillStyle(0x04060f, G.state === 'title' ? 0.45 : 0.82); this.ovG.fillRect(0, VIEW_TOP, GW, VIEW_BOT - VIEW_TOP);
    this.ovG.fillStyle(0x0b0f24, 0.97); this.ovG.fillRect(0, 0, GW, VIEW_TOP); this.ovG.fillRect(0, VIEW_BOT, GW, GH - VIEW_BOT);
    if (G.state === 'title') {
      this.ovTitle.setText('SKYSCRAPER\nDEFENSE').setColor('#ffd84a');
      this.ovSub.setText('Robots took the tower from the roof and they\'re coming down the stairs. Fight your way up, floor by floor!');
      this.ovTip.setText('On iPhone: tap Share → "Add to Home Screen" to play full-screen.\nTurn the volume up for sound.\n\nDrag the building to scroll  •  🔭 to see the whole tower\nTap glowing power-ups that robots drop!');
      if (save && save.floor > 1) { this.ovB1.set(`CONTINUE · FLOOR ${save.floor}`); this.ovB2.show(true); this.ovB2.set('NEW GAME'); }
      else this.ovB1.set('PLAY');
    } else if (G.state === 'gameover') {
      this.ovTitle.setText('THE ROBOTS\nGOT THROUGH!').setColor('#ff5a6e');
      this.ovSub.setText(`You held the tower up to floor ${G.floor}, wave ${G.wave}. Level ${G.level}.`);
      this.ovTip.setText('Tip: upgrade defenses (tap one you placed), grab power-ups, and slow robots with Sprinklers.');
      this.ovB1.set(`RETRY FLOOR ${G.snapshot.floor}`); this.ovB2.show(true); this.ovB2.set('START OVER');
    } else {
      this.ovTitle.setText('🏆 YOU TOOK\nTHE ROOF! 🏆').setColor('#ffd84a');
      this.ovSub.setText(`All ${TOP_FLOOR} floors cleared. Final level: ${G.level}.`);
      this.ovTip.setText('');
      this.ovB1.set('PLAY AGAIN');
    }
  }

  updateDrawer(dt) {
    G.drawer = true;   // the build menu always stays on screen
    const target = G.drawer ? 1 : 0;
    this.drawerT += (target - this.drawerT) * Math.min(1, dt * 10);
    if (Math.abs(target - this.drawerT) < 0.003) this.drawerT = target;
    const off = (1 - this.drawerT) * DRAWER_H;
    G.viewBot = VIEW_BOT + off;
    this.cards.forEach(c => {
      c.objs.forEach(o => { o.y = o.baseY + off; if (o !== c.z && !c.icons.includes(o)) o.alpha = this.drawerT; });
      c.z.input.enabled = this.drawerT > 0.9;
      c.icons.forEach(o => o.setAlpha(this.drawerT * (G.credits >= TOWERS[c.type].cost ? 1 : 0.45)));
    });
    const pg = this.panelG; pg.clear();
    pg.fillGradientStyle(0x161b36, 0x161b36, 0x0a0d1e, 0x0a0d1e, 1); pg.fillRect(0, G.viewBot, GW, GH - G.viewBot);
    pg.fillStyle(0xffd84a, 0.5); pg.fillRect(0, G.viewBot, GW, 2);
    this.alertDown.moveTo(G.viewBot - 40);
  }

  update(time, delta) {
    const dt = delta / 1000, title = G.state === 'title';
    this.updateDrawer(dt);
    this.tFloor.setText(title ? '' : `FLOOR ${G.floor}`);
    this.tWave.setText(title ? '' : G.state === 'climb' ? 'Floor secured!' : `Wave ${G.wave} of ${WAVES_PER_FLOOR}`);
    this.tLives.setText(title ? '' : `❤️ ${G.lives}`);
    this.tCred.setText(title ? '' : `🪙 ${G.credits}`);
    this.tLv.setText(title ? '' : `LV ${G.level}`);
    this.xpG.clear();
    if (!title) {
      const f = Math.min(1, G.xp / xpNeeded(G.level));
      this.xpG.fillStyle(0x262b42, 1); this.xpG.fillRoundedRect(216, 52, 188, 16, 8);
      if (f > 0) { this.xpG.fillGradientStyle(0x7dff9b, 0x4fd17a, 0x3aa860, 0x2a8a4a, 1); this.xpG.fillRect(216 + 4, 52, Math.max(8, 188 * f - 8), 16); this.xpG.fillStyle(0x4fd17a, 1); this.xpG.fillCircle(224, 60, 8); this.xpG.fillCircle(216 + Math.max(16, 188 * f) - 8, 60, 8); }
      this.tXp.setText(`${G.xp} / ${xpNeeded(G.level)} XP`).setPosition(310, 60);
    } else this.tXp.setText('');
    this.bView.set(this.gs.overview ? '🔍' : '🔭');
    this.bMusic.set(Sound.musicOn ? '🎵' : '🔇');
    const buffs = [];
    if (G.buff.overcharge > 0) buffs.push(`⚡ ${Math.ceil(G.buff.overcharge)}s`);
    if (G.buff.freeze > 0) buffs.push(`❄️ ${Math.ceil(G.buff.freeze)}s`);
    this.tBuff.setText(buffs.join('   ')).setVisible(buffs.length > 0);

    this.cards.forEach(c => this.updateCard(c));

    // info box
    const s = G.inspect;
    if (s && s.tower) {
      const d = TOWERS[s.tower.type], k = s.tower.tier - 1;
      this.tInfo1.setText(`${d.tiers[k]}  ·  Floor ${s.floor}`);
      const dmg = Math.round(d.dmg * dmgMul(G.level) * TIER_DMG[k]);
      this.tInfo2.setText(`Tier ${s.tower.tier}/3   ·   Damage ${dmg}`);
      const uc = upgradeCost(s);
      this.bUp.show(true);
      if (uc === null) this.bUp.set('MAX TIER ★★★', false); else this.bUp.set(`→ ${d.tiers[k + 1]}  🪙 ${uc}`, G.credits >= uc);
      this.bSell.show(true); this.bSell.set(`Sell  +${sellValue(s)}`);
      this.tHint.setText(''); this.bDrawer.show(false);
    } else {
      this.tInfo1.setText(''); this.tInfo2.setText('');
      this.bUp.show(false); this.bSell.show(false);
      if (G.selected) { const d = TOWERS[G.selected]; this.bDrawer.show(false); this.tHint.setY(1010).setText(`${d.name}\n${d.desc}.\nTap a glowing ${d.mount === 'floor' ? 'floor' : 'ceiling'} spot to build.`); }
      else { this.bDrawer.show(false); this.tHint.setY(1010).setText('Pick a defense above, then tap a spot in the building. Tap a defense you built to upgrade it.'); }
    }

    // action
    if (G.state === 'build') this.bAction.set(`START\nWAVE ${G.wave}`, true, 0xffd84a, '#1a1a2e');
    else if (G.state === 'climb') this.bAction.set(`▲ CLIMB TO\nFLOOR ${G.floor + 1}`, true, 0x7dff9b, '#10301c');
    else if (G.state === 'wave') this.bAction.set(`${G.spawnQueue.length + G.enemies.length}\nrobots left`, true, 0x2a3466, '#ff9aa8');
    else this.bAction.set('', false);
    this.bSpeed.set(G.speed === 1 ? '▶\n1x' : G.speed === 2 ? '⏩\n2x' : '⏩\n3x', true, G.speed > 1 ? 0x3d5bd9 : 0x2a3466);

    // alerts for robots on floors you can't see
    const wv = this.gs.cameras.main.worldView;
    let up = 0, down = 0;
    G.enemies.forEach(e => {
      if (floorBase(e.floor) - FH * 0.5 < wv.y) up = Math.max(up, e.floor);
      else if (floorBase(e.floor) - FH * 0.5 > wv.bottom) down = down ? Math.min(down, e.floor) : e.floor;
    });
    const showAlerts = G.state === 'wave' && !this.gs.overview;
    this.alertUp.show(showAlerts && !!up); this.alertDown.show(showAlerts && !!down);
    if (up) { this.alertUpFloor = up; this.alertUp.set(`▲ Robots on floor ${up}`); }
    if (down) { this.alertDownFloor = down; this.alertDown.set(`▼ Robots on floor ${down}`); }

    if (this.bannerLife > 0) { this.bannerLife -= dt; const a = Math.min(1, this.bannerLife * 2); this.bannerG.setAlpha(a); this.bannerT.setAlpha(a); }
    else { this.bannerG.setAlpha(0); this.bannerT.setAlpha(0); }

    this.updateOverlay();
  }
}

// ---------------------------------------------------------------- BOOT
newGame();
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'wrap',
  width: GW * RES, height: GH * RES,
  backgroundColor: '#0b0f24',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  render: { antialias: true },
  audio: { noAudio: true },   // sound is handled by audio.js (unlocked on tap for iPhone)
  input: { activePointers: 2 },
  scene: [GameScene, UIScene],
});
document.addEventListener('visibilitychange', () => { if (!Sound.ctx) return; if (document.hidden) Sound.ctx.suspend(); else Sound.ctx.resume(); });
