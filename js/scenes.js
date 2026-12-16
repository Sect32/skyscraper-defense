// ===================== PHASER SCENES =====================
const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const VIEW_TOP = 80, VIEW_BOT = 820;  // the building view sits between the HUD and the control panel
const MODAL = ['title', 'gameover', 'win'];

function mkText(scene, x, y, str, size, color, ox = 0, oy = 0.5, bold = true) {
  return scene.add.text(x, y, str, { fontFamily: FONT, fontSize: size + 'px', color, fontStyle: bold ? 'bold' : 'normal', align: 'center' })
    .setOrigin(ox, oy).setResolution(RES);
}

// ---------------------------------------------------------------- GAME (the building)
class GameScene extends Phaser.Scene {
  constructor() { super('Game'); }

  preload() {   // Kenney robot pack + particle pack (CC0)
    ROBOT_FILES.forEach(f => this.load.image('k_' + f, `assets/robots/robot_${f}.png`));
    FX_FILES.forEach(f => this.load.image('k_' + f, `assets/fx/${f}.png`));
  }

  create() {
    makeAllTextures(this);
    makeRobotTextures(this);
    const CH = 400;
    for (let y = 0; y < WORLD_H; y += CH) {
      const h = Math.min(CH, WORLD_H - y);
      makeTex(this, 'chunk' + y, GW, h, c => { c.translate(0, -y); drawWorld(c, y, y + h); });
      this.add.image(0, y, 'chunk' + y).setOrigin(0).setScale(1 / RES).setDepth(0);
    }
    const beacon = this.add.circle(420, ROOF_Y - 172, 3.5, 0xff4d5a).setDepth(1);
    this.tweens.add({ targets: beacon, alpha: 0.15, duration: 700, yoyo: true, repeat: -1 });

    // floor number plates, locked facades
    this.plates = []; this.facades = []; this.lockLabels = [];
    for (let f = 1; f <= TOP_FLOOR; f++) {
      const top = floorBase(f) - FH;
      this.plates.push(mkText(this, BX0 - 25, top + FH / 2, String(f), 13, '#c8cde0', 0.5, 0.5).setDepth(9).setBackgroundColor('#1a2140').setPadding(5, 2, 5, 2));
      this.facades.push(this.add.image(BX0, top, 'facade').setOrigin(0).setScale(1 / RES).setDepth(8));
      this.lockLabels.push(mkText(this, GW / 2, top + FH / 2 - 4, `🔒  FLOOR ${f}`, 20, '#7c84a6', 0.5, 0.5).setDepth(9));
    }
    this.secLocks = [1, 2].map(i => ({
      img: this.add.image(0, 0, 'seclock').setOrigin(0).setScale(1 / RES).setDepth(8),
      label: mkText(this, 0, 0, `Clear wave ${i}\nto open`, 13, '#c8cde0', 0.5, 0.5).setDepth(9),
    }));
    this.gate = this.add.image(BX0 + 1, 0, 'gate').setOrigin(0).setScale(1 / RES).setDepth(3);
    this.gateLabel = mkText(this, (BX0 + STAIR_X1) / 2, 0, 'LOCKED', 9, '#ff8a8a', 0.5, 0.5).setDepth(3);

    this.slotG = this.add.graphics().setDepth(3);
    this.fxG = this.add.graphics().setDepth(7);
    this.towerSprites = {}; this.enemySprites = new Map();
    this.emitters = {};
    this.drops = this.add.particles(0, 0, 'drop', {
      lifespan: 600, speedY: { min: 120, max: 200 }, speedX: { min: -15, max: 15 }, gravityY: 300,
      scale: 1 / RES, alpha: { start: 0.9, end: 0.2 }, emitting: false,
    }).setDepth(6);
    this.flashes = [];
    this.smoke = this.add.particles(0, 0, 'k_smoke_07', {
      lifespan: { min: 600, max: 1000 }, speed: { min: 8, max: 40 }, angle: { min: 200, max: 340 },
      scale: { start: 0.07, end: 0.2 }, alpha: { start: 0.55, end: 0 }, rotate: { min: 0, max: 360 },
      gravityY: -25, tint: 0x8a8fa8, emitting: false,
    }).setDepth(6);

    // street life: traffic + people
    this.cars = []; this.people = []; this.carTimer = 0.5; this.personTimer = 1;
    this.peopleG = this.add.graphics().setDepth(1.2);
    this.sirenG = this.add.graphics().setDepth(2.7);

    // camera
    const cam = this.cameras.main;
    cam.setViewport(0, VIEW_TOP * RES, GW * RES, (VIEW_BOT - VIEW_TOP) * RES);
    cam.setBounds(0, 0, GW, WORLD_H);
    cam.setZoom(RES);
    cam.setBackgroundColor('#050816');
    cam.centerOn(GW / 2, ROOF_Y + FH * 1.2);
    this.overview = false;

    // touch: drag to scroll, tap to build / inspect
    this.input.on('pointerdown', p => {
      if (p.y < VIEW_TOP * RES || p.y > VIEW_BOT * RES) { this.drag = null; return; }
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

  focusFloor(f, dur = 600) {
    const cam = this.cameras.main;
    const y = Phaser.Math.Clamp(floorBase(f) - FH * 0.5 + FH * 0.6, 0, WORLD_H);
    if (this.overview) { this.overview = false; cam.setBounds(0, 0, GW, WORLD_H); cam.zoomTo(RES, dur, 'Sine.easeInOut', true); }
    if (dur) cam.pan(GW / 2, y, dur, 'Sine.easeInOut', true); else cam.centerOn(GW / 2, y);
  }
  toggleOverview() {
    const cam = this.cameras.main;
    if (!this.overview) {
      this.overview = true;
      cam.removeBounds();
      cam.zoomTo(((VIEW_BOT - VIEW_TOP) * RES) / WORLD_H, 500, 'Sine.easeInOut', true);
      cam.pan(GW / 2, WORLD_H / 2, 500, 'Sine.easeInOut', true);
    } else this.focusFloor(G.floor, 500);
  }

  slotAt(p) {
    const want = G.selected && TOWERS[G.selected].mount;
    let best = null, bd = 34;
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
      const cam = this.cameras.main;
      cam.setBounds(0, 0, GW, WORLD_H);
      cam.zoomTo(RES, 400, 'Sine.easeInOut', true); cam.pan(GW / 2, wp.y, 400, 'Sine.easeInOut', true);
      return;
    }
    if (MODAL.includes(G.state)) return;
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

  toast(x, y, str, color, size = 13) {
    const t = mkText(this, x, y, str, size, color, 0.5, 0.5).setDepth(10).setStroke('#0b0f24', 3);
    this.tweens.add({ targets: t, y: y - 28, alpha: 0, duration: 1000, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
  }
  burst(x, y, color, n) {
    if (!this.emitters[color]) this.emitters[color] = this.add.particles(0, 0, 'k_star_04', {
      lifespan: { min: 250, max: 650 }, speed: { min: 40, max: 170 }, angle: { min: 0, max: 360 },
      scale: { start: 0.14, end: 0 }, rotate: { min: 0, max: 360 }, gravityY: 260, tint: color, blendMode: 'ADD', emitting: false,
    }).setDepth(7);
    this.emitters[color].explode(n, x, y);
  }
  flash(x, y, key, tint, s0, s1, dur, add = true) {
    const im = this.add.image(x, y, key).setTint(tint).setScale(s0).setDepth(7).setRotation(Math.random() * 6.28);
    if (add) im.setBlendMode('ADD');
    this.tweens.add({ targets: im, scale: s1, alpha: 0, duration: dur, ease: 'Cubic.easeOut', onComplete: () => im.destroy() });
  }
  explode(x, y, color, big) {
    this.flash(x, y, 'k_fire_01', 0xffb050, big ? 0.4 : 0.14, big ? 1.1 : 0.34, big ? 600 : 320);
    this.flash(x, y, 'k_circle_05', 0xffe0a0, big ? 0.5 : 0.18, big ? 1.4 : 0.4, 250);
    this.smoke.explode(big ? 16 : 4, x, y);
    this.burst(x, y, color, big ? 40 : 9);
    if (big) this.flash(x, y, 'k_circle_02', 0xffffff, 0.2, 2.2, 700);
  }
  ui() { const u = this.scene.get('UI'); return u && u.bannerT ? u : { banner() {} }; }

  refreshLocks() {
    const key = `${G.floor}|${G.wavesCleared}|${G.state}`;
    if (key === this.lockKey) return;
    this.lockKey = key;
    for (let f = 1; f <= TOP_FLOOR; f++) {
      const locked = f > G.floor && G.state !== 'title';
      this.facades[f - 1].setVisible(locked || G.state === 'title' && f > 0 && false);
      this.lockLabels[f - 1].setVisible(locked);
      this.plates[f - 1].setColor(f === G.floor ? '#1a1a2e' : f < G.floor ? '#c8cde0' : '#5f6684').setBackgroundColor(f === G.floor ? '#ffd84a' : '#1a2140');
    }
    const top = floorBase(G.floor) - FH, open = sectionsOpen(G.floor);
    this.secLocks.forEach((L, k) => {
      const i = k + 1, s = SECTIONS[i];
      const vis = i >= open && !MODAL.includes(G.state);
      L.img.setPosition(s.x0 + 4, top + 7).setVisible(vis).setAlpha(1);
      L.label.setPosition((s.x0 + s.x1) / 2 + 2, top + FH / 2 - 30).setVisible(vis);
    });
    const gateUp = G.state === 'climb' || G.floor >= TOP_FLOOR;
    this.gate.setPosition(BX0 + 1, top + 8).setVisible(!gateUp || this.gateAnim);
    this.gateLabel.setPosition((BX0 + STAIR_X1) / 2, top + 126).setText(gateUp ? 'UP ▲' : 'LOCKED').setColor(gateUp ? '#7dff9b' : '#ff8a8a');
  }

  handleEvents() {
    const evs = G.events; G.events = [];
    evs.forEach(ev => {
      switch (ev.type) {
        case 'place': { const c = towerCenter(ev.slot); this.burst(c.x, c.y, 0xffffff, 12); this.flash(c.x, c.y, 'k_circle_02', 0x7dff9b, 0.05, 0.4, 400); Sound.play('place'); break; }
        case 'upgrade': { const c = towerCenter(ev.slot); this.burst(c.x, c.y, 0xffd84a, 18); this.toast(c.x, c.y - 30, `Tier ${ev.slot.tower.tier}!`, '#ffd84a'); Sound.play('power'); break; }
        case 'sell': { const c = towerCenter(ev.slot); this.toast(c.x, c.y - 20, `+${ev.value}`, '#ffd84a'); Sound.play('coin'); break; }
        case 'shoot': Sound.play('shoot', 70); break;
        case 'zap': Sound.play('zap', 90); ev.pts.forEach(p => this.flash(p.x, p.y, 'k_spark_02', 0xc58bff, 0.12, 0.2, 200)); break;
        case 'laser': Sound.play('laser', 110); this.flash(ev.c.x, ev.c.y, 'k_light_01', 0xff5a6e, 0.08, 0.22, 220); break;
        case 'hit': this.flash(ev.c.x, ev.c.y, 'k_star_04', 0xffe680, 0.1, 0.16, 120); break;
        case 'kill': {
          const big = ev.e.type === 'boss';
          this.explode(ev.c.x, ev.c.y, ev.e.color, big);
          this.toast(ev.c.x, ev.c.y - 16, `+${ev.e.reward}`, '#ffd84a', 12);
          Sound.play(big ? 'bigboom' : 'boom', 45);
          if (big) this.cameras.main.shake(400, 0.01);
          break;
        }
        case 'leak':
          this.cameras.main.shake(160, 0.005);
          this.flashes.push({ floor: ev.floor, t: 0.4 });
          this.toast(GOAL_X + 26, floorLine(ev.floor) - 60, `-${ev.e.dmg} ♥`, '#ff5a6e', 15);
          Sound.play('hurt', 120);
          break;
        case 'levelUp': this.ui().banner(ev.msg, '#7dff9b'); Sound.play('level', 0); break;
        case 'waveStart':
          this.ui().banner(ev.floor > 1 ? `Wave ${ev.wave}! Floors below are under attack too` : `Wave ${ev.wave}! Robots incoming`, '#ff8a8a');
          Sound.play('click'); break;
        case 'waveCleared': {
          this.ui().banner(`Wave cleared! +${ev.bonus} credits, new area open`, '#7dff9b'); Sound.play('wave', 0);
          const L = this.secLocks[ev.section - 1];
          if (L) { this.tweens.add({ targets: [L.img, L.label], alpha: 0, duration: 600 }); }
          break;
        }
        case 'floorCleared':
          this.ui().banner('FLOOR SECURED! Stairs are open ▲', '#ffd84a'); Sound.play('floor', 0);
          this.gateAnim = true;
          this.tweens.add({ targets: this.gate, y: this.gate.y - 100, alpha: 0, duration: 900, ease: 'Cubic.easeIn', onComplete: () => { this.gateAnim = false; this.gate.setVisible(false).setAlpha(1); } });
          break;
        case 'climb': {
          this.ui().banner(`FLOOR ${ev.floor}! +${ev.grant} credits`, '#ffffff'); Sound.play('power');
          const fac = this.facades[ev.floor - 1], lab = this.lockLabels[ev.floor - 1];
          this.lockKey = 'force'; this.refreshLocks();
          fac.setVisible(true).setAlpha(1); lab.setVisible(true).setAlpha(1);
          this.tweens.add({ targets: [fac, lab], alpha: 0, delay: 500, duration: 700, onComplete: () => { fac.setVisible(false).setAlpha(1); lab.setVisible(false).setAlpha(1); } });
          this.focusFloor(ev.floor, 700);
          break;
        }
        case 'floorStart': this.lockKey = 'force'; this.focusFloor(ev.floor, 0); break;
        case 'gameover': Sound.play('gameover', 0); break;
        case 'win': Sound.play('win', 0); break;
      }
    });
  }

  syncTowers() {
    G.slots.forEach(s => {
      let ts = this.towerSprites[s.id];
      if (ts && (!s.tower || ts.type !== s.tower.type)) { ts.parts.forEach(o => o.destroy()); ts = null; delete this.towerSprites[s.id]; }
      if (!s.tower) return;
      const t = s.tower, fl = floorLine(s.floor), cy = ceilY(s.floor);
      if (!ts) {
        const img = (x, y, k, ox, oy) => this.add.image(x, y, k).setOrigin(ox, oy).setScale(1 / RES).setDepth(4);
        const parts = [];
        if (t.type === 'guard') {
          parts.push(img(s.x, fl, 'guard', 0.5, 1), img(s.x + 1, fl - 31, 'gun', 0.15, 0.5));
          parts.push(this.add.image(s.x, fl - 31, 'k_muzzle_02').setOrigin(0.5, 0.85).setScale(0.12).setTint(0xffe080).setBlendMode('ADD').setDepth(5).setVisible(false));
        }
        if (t.type === 'tesla') {
          parts.push(img(s.x, fl, 'tesla', 0.5, 1));
          const orb = img(s.x, fl - 56, 'orb', 0.5, 0.5).setBlendMode('ADD');
          this.tweens.add({ targets: orb, scale: 0.62, duration: 450, yoyo: true, repeat: -1 });
          parts.push(orb);
        }
        if (t.type === 'sprinkler') parts.push(img(s.x, cy, 'sprinkler', 0.5, 0));
        if (t.type === 'laser') parts.push(img(s.x, cy, 'laserMount', 0.5, 0), img(s.x, cy + 18, 'barrel', 0.2, 0.5));
        const stars = mkText(this, s.x, s.kind === 'floor' ? fl + 1 : cy - 2, '', 9, '#ffd84a', 0.5, s.kind === 'floor' ? 1 : 0).setDepth(5).setStroke('#0b0f24', 2);
        parts.push(stars);
        ts = this.towerSprites[s.id] = { type: t.type, parts, stars, tier: 0 };
      }
      if (ts.tier !== t.tier) {
        ts.tier = t.tier;
        ts.stars.setText('★'.repeat(t.tier - 1));
        const sc = (1 + 0.08 * (t.tier - 1)) / RES;
        const own = o => o !== ts.stars && o.texture.key !== 'orb' && !o.texture.key.startsWith('k_');
        ts.parts.forEach(o => { if (own(o)) o.setScale(sc); });
        if (t.tier === 3) ts.parts.forEach(o => { if (own(o)) o.setTint(0xfff0b0); });
      }
      if (t.type === 'guard') {
        const gun = ts.parts[1], mz = ts.parts[2];
        gun.setRotation(t.aim); gun.setFlipY(Math.cos(t.aim) < 0);
        mz.setVisible(t.flash > 0.05).setRotation(t.aim + Math.PI / 2)
          .setPosition(s.x + 1 + Math.cos(t.aim) * 21, fl - 31 + Math.sin(t.aim) * 21);
      }
      if (t.type === 'laser') ts.parts[1].setRotation(t.aim);
    });
  }

  syncEnemies() {
    const alive = new Set();
    G.enemies.forEach(e => {
      alive.add(e.id);
      let sp = this.enemySprites.get(e.id);
      if (!sp) {
        sp = this.add.image(e.x, 0, `bot_${e.type}_0`).setOrigin(0.5, e.air ? 0.5 : 1).setScale(1 / RES).setDepth(5);
        this.enemySprites.set(e.id, sp);
      }
      const fr = `bot_${e.type}_${Math.floor(e.wob / 1.6) % 2}`;
      if (sp.texture.key !== fr) sp.setTexture(fr);
      const y = enemyY(e);
      sp.setPosition(e.x, e.air ? y : y - Math.abs(Math.sin(e.wob)) * 1.5);
      sp.setRotation(e.air ? Math.sin(e.wob * 0.7) * 0.06 : Math.sin(e.wob) * 0.03);
      if (e.hit > 0) sp.setTintFill(0xffffff);
      else if (e.slow > 0) sp.setTint(0x9fe8ff);
      else sp.clearTint();
    });
    this.enemySprites.forEach((sp, id) => { if (!alive.has(id)) { sp.destroy(); this.enemySprites.delete(id); } });
  }

  drawFx(dt) {
    const g = this.fxG, sg = this.slotG, cam = this.cameras.main, wv = cam.worldView;
    g.clear(); sg.clear();
    const visible = f => floorBase(f) > wv.y - 20 && floorBase(f) - FH < wv.bottom + 20;
    const pulse = 0.5 + Math.sin(G.time * 4) * 0.25;
    for (let f = 1; f <= G.floor; f++) {
      if (!visible(f) || MODAL.includes(G.state) && G.state === 'title') continue;
      g.fillStyle(0xff5a6e, pulse); g.fillRect(STAIR_X1 - 3, floorLine(f) - 96, 3, 96);
    }
    this.flashes.forEach(fl => { fl.t -= dt; g.fillStyle(0xff2040, Math.max(0, fl.t) * 0.5); g.fillRect(BX0, floorBase(fl.floor) - FH, BX1 - BX0, FH); });
    this.flashes = this.flashes.filter(fl => fl.t > 0);

    // slots
    if (!MODAL.includes(G.state)) G.slots.forEach(s => {
      if (s.tower || !slotOpen(s) || !visible(s.floor)) return;
      const c = towerCenter(s);
      if (G.selected) {
        if (TOWERS[G.selected].mount !== s.kind) return;
        const ok = G.credits >= TOWERS[G.selected].cost;
        sg.lineStyle(2, ok ? 0x7dff9b : 0xff8a8a, 0.55 + pulse * 0.5); sg.strokeCircle(c.x, c.y, 15);
        sg.fillStyle(ok ? 0x7dff9b : 0xff8a8a, 0.15); sg.fillCircle(c.x, c.y, 15);
      } else if (s.floor === G.floor) {
        sg.lineStyle(1.5, 0xffffff, 0.22); sg.strokeCircle(c.x, c.y, 12);
        sg.fillStyle(0xffffff, 0.3); sg.fillRect(c.x - 4, c.y - 0.75, 8, 1.5); sg.fillRect(c.x - 0.75, c.y - 4, 1.5, 8);
      }
    });

    // sprinklers
    G.slots.forEach(s => {
      const t = s.tower;
      if (!t || t.type !== 'sprinkler' || !t.spraying || G.state !== 'wave' || !visible(s.floor)) return;
      const r = TOWERS.sprinkler.range * rangeMul(G.level) * TIER_RANGE[t.tier - 1], cy = ceilY(s.floor) + 24, fl = floorLine(s.floor);
      g.fillStyle(0x5ee0ff, 0.08); g.fillTriangle(s.x, cy, s.x - r, fl, s.x + r, fl);
      if (Math.random() < 0.7) this.drops.emitParticleAt(s.x + (Math.random() - 0.5) * r * 0.9, cy, 1);
    });

    // inspected tower: range
    const ins = G.inspect;
    if (ins && ins.tower) {
      const c = towerCenter(ins), d = TOWERS[ins.tower.type];
      const r = d.range * rangeMul(G.level) * TIER_RANGE[ins.tower.tier - 1];
      g.lineStyle(1.5, 0xffd84a, 0.8); g.fillStyle(0xffd84a, 0.07);
      if (ins.tower.type === 'sprinkler') { g.fillRect(c.x - r, ceilY(ins.floor), r * 2, FH - 14); g.strokeRect(c.x - r, ceilY(ins.floor), r * 2, FH - 14); }
      else { g.fillCircle(c.x, c.y, r); g.strokeCircle(c.x, c.y, r); }
      g.lineStyle(2.5, 0xffd84a, 1); g.strokeCircle(c.x, c.y, 22);
    }

    // bullets
    G.shots.forEach(b => { g.fillStyle(0xffe680, 1); g.fillCircle(b.x, b.y, 2.2); });
    // lightning + lasers
    G.bolts.forEach(b => {
      const a = Math.min(1, b.life * 8);
      if (b.kind === 'beam') {
        g.lineStyle(5, 0xff5a6e, 0.45 * a); g.lineBetween(b.pts[0].x, b.pts[0].y, b.pts[1].x, b.pts[1].y);
        g.lineStyle(1.6, 0xffffff, a); g.lineBetween(b.pts[0].x, b.pts[0].y, b.pts[1].x, b.pts[1].y);
      } else {
        [[4, 0xb57bff, 0.5], [1.6, 0xffffff, 1]].forEach(([w, col, al]) => {
          g.lineStyle(w, col, al * a); g.beginPath(); g.moveTo(b.pts[0].x, b.pts[0].y);
          for (let i = 1; i < b.pts.length; i++) {
            const p0 = b.pts[i - 1], p1 = b.pts[i];
            for (let k = 1; k < 5; k++) { const f = k / 5; g.lineTo(p0.x + (p1.x - p0.x) * f + (Math.random() - 0.5) * 10, p0.y + (p1.y - p0.y) * f + (Math.random() - 0.5) * 10); }
            g.lineTo(p1.x, p1.y);
          }
          g.strokePath();
        });
      }
    });
    // health bars
    G.enemies.forEach(e => {
      if (e.hp >= e.maxHp || !visible(e.floor)) return;
      const c = enemyCenter(e), w = Math.max(18, e.r * 2), y = c.y - e.r - (e.type === 'boss' ? 26 : 9);
      g.fillStyle(0x000000, 0.6); g.fillRect(c.x - w / 2, y, w, 3.5);
      g.fillStyle(e.hp / e.maxHp > 0.4 ? 0x7dff9b : 0xff5a6e, 1); g.fillRect(c.x - w / 2, y, w * Math.max(0, e.hp / e.maxHp), 3.5);
    });
  }

  update(time, delta) {
    const dt = Math.min(0.05, delta / 1000);
    for (let i = 0; i < G.speed; i++) tick(dt);
    this.handleEvents();
    this.refreshLocks();
    this.syncTowers();
    this.syncEnemies();
    this.drawFx(dt);
    this.updateStreet(Math.min(0.05, delta / 1000));
  }

  // ---------------- street life: cars racing by, people running scared ----------------
  updateStreet(dt) {
    const panic = G.state === 'wave' || G.state === 'gameover';
    this.carTimer -= dt;
    if (this.carTimer <= 0 && this.cars.length < 8) {
      this.carTimer = panic ? 0.5 + Math.random() * 1.1 : 1.4 + Math.random() * 2.4;
      const lane = Math.random() < 0.5 ? 0 : 1, dir = lane === 0 ? -1 : 1;
      const kind = panic && Math.random() < 0.35 ? 2 : Math.floor(Math.random() * CARS.length);
      const y = lane === 0 ? GROUND + 60 : GROUND + 118;
      const sp = this.add.image(dir > 0 ? -60 : GW + 60, y, 'car' + kind).setOrigin(0.5, 1)
        .setScale((lane === 0 ? 1.05 : 1.25) / RES).setFlipX(dir < 0).setDepth(lane === 0 ? 1.5 : 2.5);
      this.cars.push({ sp, dir, y, police: CARS[kind][2] === 'police', speed: (panic ? 300 : 170) + Math.random() * 170, t: 0 });
    }
    this.cars.forEach(c => {
      c.t += dt; c.sp.x += c.dir * c.speed * dt; c.sp.y = c.y - Math.abs(Math.sin(c.t * 22)) * 0.8;
      if (c.sp.x < -90 || c.sp.x > GW + 90) { c.sp.destroy(); c.dead = true; }
    });
    this.cars = this.cars.filter(c => !c.dead);

    this.personTimer -= dt;
    if (this.personTimer <= 0 && this.people.length < 14) {
      this.personTimer = panic ? 0.3 + Math.random() * 0.7 : 2 + Math.random() * 3;
      const shirts = [0xe85d5d, 0x4a9fe8, 0xffcc33, 0x6fcf7a, 0xb07ae8, 0xff9a3d, 0xf3f3f7];
      const skins = [0xf2c79c, 0xd9a273, 0x9c6b43, 0x6b4529, 0xffe0c2];
      let x, dir;
      if (panic) { x = 110 + Math.random() * 320; dir = x < GW / 2 ? -1 : 1; }   // burst out of the building
      else { dir = Math.random() < 0.5 ? -1 : 1; x = dir > 0 ? -10 : GW + 10; }
      this.people.push({
        x, dir, panic, t: Math.random() * 3,
        speed: panic ? 75 + Math.random() * 45 : 20 + Math.random() * 12,
        shirt: shirts[Math.floor(Math.random() * shirts.length)], skin: skins[Math.floor(Math.random() * skins.length)],
        shout: panic && Math.random() < 0.45, hair: Math.random() < 0.5 ? 0x2a1f1a : 0x7a4a2a,
      });
    }
    this.people.forEach(p => { p.t += dt; p.x += p.dir * p.speed * dt; if (p.x < -20 || p.x > GW + 20) p.dead = true; });
    this.people = this.people.filter(p => !p.dead);

    // draw only when the street is on screen
    const g = this.peopleG, sg = this.sirenG; g.clear(); sg.clear();
    const wv = this.cameras.main.worldView;
    if (wv.bottom < GROUND - 40) return;
    const K = 1.55;   // people size
    this.people.forEach(p => {
      const y = GROUND + 12, ph = p.t * (p.panic ? 18 : 8), sw = Math.sin(ph);
      const bob = (p.panic ? Math.abs(sw) * 1.5 : 0) * K, x = p.x, lean = (p.panic ? p.dir * 2 : 0) * K;
      g.lineStyle(2.6, 0x2a2e40, 1);
      g.lineBetween(x, y - 8 * K - bob, x + sw * 4.5 * K, y); g.lineBetween(x, y - 8 * K - bob, x - sw * 4.5 * K, y);
      g.fillStyle(p.shirt, 1); g.fillRoundedRect(x - 3 * K + lean * 0.5, y - 17 * K - bob, 6 * K, 10 * K, 3);
      g.lineStyle(2.4, p.skin, 1);
      const sx = x + lean * 0.5, sy = y - 15 * K - bob;
      if (p.panic) {   // arms flailing in the air
        g.lineBetween(sx, sy, x - 5 * K + lean, sy - 8 * K + Math.sin(ph * 1.3) * 2.5 * K);
        g.lineBetween(sx, sy, x + 5 * K + lean, sy - 8 * K - Math.sin(ph * 1.3) * 2.5 * K);
      } else {
        g.lineBetween(sx, sy, x + sw * 3 * K, sy + 6 * K); g.lineBetween(sx, sy, x - sw * 3 * K, sy + 6 * K);
      }
      const hy = y - 20.5 * K - bob;
      g.fillStyle(p.skin, 1); g.fillCircle(x + lean, hy, 3.2 * K);
      g.fillStyle(p.hair, 1); g.fillRect(x + lean - 3.2 * K, hy - 3.6 * K, 6.4 * K, 2.2 * K);
      if (p.panic) { g.fillStyle(0x1a1a2e, 1); g.fillCircle(x + lean + p.dir * 1.6 * K, hy + 1 * K, 1.1 * K); }   // open mouth
      if (p.shout && Math.sin(p.t * 6) > -0.3) {   // "!" over their heads
        g.fillStyle(0xffffff, 0.95); g.fillRect(x + lean - 1.2, hy - 14 * K, 2.4, 6 * K); g.fillRect(x + lean - 1.2, hy - 6.5 * K, 2.4, 2.4);
      }
    });
    this.cars.forEach(c => {
      if (!c.police) return;
      const on = Math.floor(c.t * 8) % 2, cx = c.sp.x, cy = c.sp.y - 29 * c.sp.scaleY * RES;
      sg.fillStyle(on ? 0xff3b4e : 0x3b7bff, 0.25); sg.fillCircle(cx + (on ? -4 : 4), cy, 12);
      sg.fillStyle(on ? 0xff3b4e : 0x3b7bff, 0.9); sg.fillCircle(cx + (on ? -4 : 4), cy, 2.5);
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
    const b = {
      g, t, z, enabled: true, visible: true, bg: opt.bg || 0xffd84a, fg: opt.fg || '#1a1a2e', label,
      draw() {
        g.clear(); if (!this.visible) return;
        g.fillStyle(this.enabled ? this.bg : 0x262b42, 1); g.fillRoundedRect(x, y, w, h, Math.min(14, h / 3));
        if (opt.border) { g.lineStyle(2, opt.border, 1); g.strokeRoundedRect(x, y, w, h, Math.min(14, h / 3)); }
      },
      set(label, enabled = true, bg = this.bg, fg = this.fg) {
        if (label === this.label && enabled === this.enabled && bg === this.bg && fg === this.fg) return;
        this.label = label; this.enabled = enabled; this.bg = bg; this.fg = fg;
        t.setText(label).setColor(enabled ? fg : '#5f6684'); this.draw();
      },
      show(v) {
        if (v === this.visible) return;
        this.visible = v; t.setVisible(v); z.input.enabled = v; this.draw();
      },
    };
    z.on('pointerdown', (p, lx, ly, ev) => {
      G.uiDownTime = p.downTime;
      if (ev && ev.stopPropagation) ev.stopPropagation();
      if (!b.enabled || !b.visible) return;
      Sound.init();
      this.tweens.add({ targets: t, scale: 0.92, duration: 70, yoyo: true });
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
    hud.fillStyle(0x10142a, 1); hud.fillRect(0, 0, GW, VIEW_TOP); hud.fillStyle(0x2a3152, 1); hud.fillRect(0, VIEW_TOP - 2, GW, 2);
    this.tFloor = mkText(this, 14, 26, '', 26, '#ffffff');
    this.tWave = mkText(this, 14, 60, '', 14, '#aab2cf', 0, 0.5, false);
    this.tLives = mkText(this, 168, 26, '', 22, '#ff7a8a');
    this.tCred = mkText(this, 262, 26, '', 22, '#ffd84a');
    this.tLv = mkText(this, 168, 60, '', 15, '#7dff9b');
    this.xpG = this.add.graphics();
    this.tXp = mkText(this, 310, 60, '', 10, '#0b0f24', 0.5, 0.5);
    this.bView = this.btn(414, 13, 56, 54, '🔭', () => this.gs.toggleOverview(), { bg: 0x2a3152, fg: '#ffffff', size: 24 });
    this.bMusic = this.btn(476, 13, 56, 54, '🎵', () => { Sound.init(); Sound.toggleMusic(); }, { bg: 0x2a3152, fg: '#ffffff', size: 24 });

    // ---- off-screen alerts ----
    this.alertUp = this.btn(160, VIEW_TOP + 8, 220, 30, '', () => this.gs.focusFloor(this.alertUpFloor), { bg: 0xd63e55, fg: '#ffffff', size: 13 });
    this.alertDown = this.btn(160, VIEW_BOT - 38, 220, 30, '', () => this.gs.focusFloor(this.alertDownFloor), { bg: 0xd63e55, fg: '#ffffff', size: 13 });

    // ---- panel ----
    const pg = this.add.graphics();
    pg.fillStyle(0x10142a, 1); pg.fillRect(0, VIEW_BOT, GW, GH - VIEW_BOT); pg.fillStyle(0x2a3152, 1); pg.fillRect(0, VIEW_BOT, GW, 2);
    this.cards = TOWER_ORDER.map((type, i) => this.makeCard(type, 8 + i * 132, VIEW_BOT + 8, 126, 114));
    // info box
    this.infoG = this.add.graphics();
    this.infoG.fillStyle(0x1a2038, 1); this.infoG.fillRoundedRect(8, 948, 254, 124, 12);
    this.tInfo1 = mkText(this, 20, 966, '', 15, '#ffffff');
    this.tInfo2 = mkText(this, 20, 988, '', 13, '#ffd84a');
    this.tHint = mkText(this, 135, 1010, '', 13, '#aab2cf', 0.5, 0.5, false);
    this.bUp = this.btn(16, 1002, 238, 34, '', () => G.inspect && upgradeTower(G.inspect), { size: 15 });
    this.bSell = this.btn(16, 1040, 238, 26, '', () => G.inspect && sellTower(G.inspect), { size: 13, bg: 0x5a2d3a, fg: '#ffffff' });
    // action + fast forward
    this.bAction = this.btn(270, 948, 172, 124, '', () => this.onAction(), { size: 20 });
    this.bSpeed = this.btn(450, 948, 82, 124, '', cycleSpeed, { size: 20, bg: 0x2a3152, fg: '#ffffff' });

    // ---- banner ----
    this.bannerG = this.add.graphics().setDepth(40);
    this.bannerT = mkText(this, GW / 2, 150, '', 18, '#ffffff', 0.5, 0.5).setDepth(41);
    this.bannerLife = 0;

    this.makeOverlays();
  }

  makeCard(type, x, y, w, h) {
    const d = TOWERS[type];
    const g = this.add.graphics();
    const icons = [];
    const ic = (k, dx, dy, ox, oy) => { const im = this.add.image(x + 30 + dx, y + 48 + dy, k).setOrigin(ox, oy).setScale(0.75 / RES); icons.push(im); return im; };
    if (type === 'guard') { ic('guard', 0, 18, 0.5, 1); ic('gun', 1, -5, 0.15, 0.5).setRotation(Math.PI).setFlipY(true); }
    if (type === 'tesla') { ic('tesla', 0, 20, 0.5, 1); ic('orb', 0, -22, 0.5, 0.5).setBlendMode('ADD'); }
    if (type === 'sprinkler') ic('sprinkler', 0, -16, 0.5, 0);
    if (type === 'laser') { ic('laserMount', 0, -16, 0.5, 0); ic('barrel', 0, -2, 0.2, 0.5).setRotation(Math.PI * 0.8); }
    const tName = mkText(this, x + 58, y + 22, d.short, 15, '#ffffff');
    const tCost = mkText(this, x + 58, y + 46, `⛁ ${d.cost}`, 15, '#ffd84a');
    const tMount = mkText(this, x + 58, y + 66, d.mount === 'floor' ? 'floor' : 'ceiling', 11, '#8a92b0', 0, 0.5, false);
    const tDesc = mkText(this, x + w / 2, y + 96, d.desc, 11.5, '#b6bdd6', 0.5, 0.5, false);
    const tNum = mkText(this, x + 8, y + 12, String(TOWER_ORDER.indexOf(type) + 1), 10, '#5f6684');
    const tLock = mkText(this, x + w / 2, y + h / 2, `🔒\nLevel ${d.unlock}`, 15, '#8a92b0', 0.5, 0.5);
    const z = this.add.zone(x, y, w, h).setOrigin(0).setInteractive({ useHandCursor: true });
    z.on('pointerdown', (p, lx, ly, ev) => {
      G.uiDownTime = p.downTime; if (ev && ev.stopPropagation) ev.stopPropagation();
      if (MODAL.includes(G.state) || !towerUnlocked(type)) return;
      Sound.init(); Sound.play('click');
      G.selected = G.selected === type ? null : type; G.inspect = null;
    });
    return { type, x, y, w, h, g, icons, tName, tCost, tMount, tDesc, tNum, tLock, key: '' };
  }

  updateCard(c) {
    const d = TOWERS[c.type], un = towerUnlocked(c.type), af = G.credits >= d.cost, sel = G.selected === c.type;
    const key = `${un}|${af}|${sel}`;
    if (key === c.key) return; c.key = key;
    c.g.clear();
    c.g.fillStyle(sel ? 0x34447a : 0x1a2038, 1); c.g.fillRoundedRect(c.x, c.y, c.w, c.h, 12);
    c.g.lineStyle(sel ? 3 : 1.5, sel ? 0xffd84a : 0x2e3656, 1); c.g.strokeRoundedRect(c.x, c.y, c.w, c.h, 12);
    [c.tName, c.tCost, c.tMount, c.tDesc, c.tNum].concat(c.icons).forEach(o => o.setVisible(un));
    c.tLock.setVisible(!un);
    c.tCost.setColor(af ? '#ffd84a' : '#ff7a8a');
    c.icons.forEach(o => o.setAlpha(af ? 1 : 0.5));
  }

  onAction() {
    if (G.state === 'build') startWave();
    else if (G.state === 'climb') climb();
  }

  banner(msg, color) {
    this.bannerT.setText(msg).setColor(color);
    const w = Math.min(GW - 20, this.bannerT.width + 40);
    this.bannerG.clear(); this.bannerG.fillStyle(0x0b0f24, 0.88); this.bannerG.fillRoundedRect(GW / 2 - w / 2, 126, w, 48, 14);
    this.bannerG.lineStyle(2, Phaser.Display.Color.HexStringToColor(color).color, 1); this.bannerG.strokeRoundedRect(GW / 2 - w / 2, 126, w, 48, 14);
    this.bannerLife = 2.6;
  }

  makeOverlays() {
    const D = 50;
    this.ovG = this.add.graphics().setDepth(D);
    this.ovTitle = mkText(this, GW / 2, 250, '', 46, '#ffd84a', 0.5, 0.5).setDepth(D + 1).setStroke('#0b0f24', 6).setLineSpacing(-6);
    this.ovSub = mkText(this, GW / 2, 360, '', 17, '#d6dbef', 0.5, 0.5, false).setDepth(D + 1).setWordWrapWidth(460);
    this.ovTip = mkText(this, GW / 2, 930, '', 13, '#8a92b0', 0.5, 0.5, false).setDepth(D + 1).setWordWrapWidth(460).setLineSpacing(6);
    this.ovB1 = this.btn(120, 470, 300, 70, '', () => this.ovAction1(), { size: 22, depth: D + 2 });
    this.ovB2 = this.btn(120, 560, 300, 60, '', () => this.ovAction2(), { size: 18, bg: 0x2a3152, fg: '#ffffff', depth: D + 2 });
    this.ovKey = '';
  }

  ovAction1() {
    Sound.init();
    if (G.state === 'title') { const s = loadSave(); newGame(); startFrom(s || G.snapshot); }
    else if (G.state === 'gameover') startFrom(G.snapshot);
    else if (G.state === 'win') { clearSave(); newGame(); startFrom(G.snapshot); }
  }
  ovAction2() {
    Sound.init();
    clearSave(); newGame(); startFrom(G.snapshot);
  }

  updateOverlay() {
    const save = G.state === 'title' ? loadSave() : null;
    const key = G.state + (save ? save.floor : '');
    if (key === this.ovKey) return; this.ovKey = key;
    const show = MODAL.includes(G.state);
    this.ovG.clear();
    [this.ovTitle, this.ovSub, this.ovTip].forEach(o => o.setVisible(show));
    this.ovB1.show(show); this.ovB2.show(false);
    if (!show) return;
    this.ovG.fillStyle(0x060818, G.state === 'title' ? 0.55 : 0.82); this.ovG.fillRect(0, VIEW_TOP, GW, VIEW_BOT - VIEW_TOP);
    this.ovG.fillStyle(0x0b0f24, 0.97); this.ovG.fillRect(0, 0, GW, VIEW_TOP); this.ovG.fillRect(0, VIEW_BOT, GW, GH - VIEW_BOT);
    if (G.state === 'title') {
      this.ovTitle.setText('SKYSCRAPER\nDEFENSE').setColor('#ffd84a');
      this.ovSub.setText('Robots are storming the tower. Defend every floor and climb all the way to the roof!');
      this.ovTip.setText('On iPhone: tap Share → "Add to Home Screen"\nto play full-screen like an app.\n\nDrag the building to scroll  •  🔭 to see the whole tower');
      if (save && save.floor > 1) { this.ovB1.set(`CONTINUE · FLOOR ${save.floor}`); this.ovB2.show(true); this.ovB2.set('NEW GAME'); }
      else this.ovB1.set('PLAY');
    } else if (G.state === 'gameover') {
      this.ovTitle.setText('THE ROBOTS\nGOT THROUGH!').setColor('#ff5a6e');
      this.ovSub.setText(`You held the tower up to floor ${G.floor}, wave ${G.wave}. Level ${G.level}.`);
      this.ovTip.setText('Tip: upgrade your defenses (tap one you placed) and use Sprinklers to slow the robots down.');
      this.ovB1.set(`RETRY FLOOR ${G.snapshot.floor}`); this.ovB2.show(true); this.ovB2.set('START OVER');
    } else {
      this.ovTitle.setText('🏆 YOU SAVED\nTHE TOWER! 🏆').setColor('#ffd84a');
      this.ovSub.setText(`All ${TOP_FLOOR} floors defended. Final level: ${G.level}.`);
      this.ovTip.setText('');
      this.ovB1.set('PLAY AGAIN');
    }
  }

  update(time, delta) {
    const dt = delta / 1000;
    const inGame = !MODAL.includes(G.state) || G.state !== 'title';
    this.tFloor.setText(G.state === 'title' ? '' : `FLOOR ${G.floor}`);
    this.tWave.setText(G.state === 'title' ? '' : G.state === 'climb' ? 'Floor secured!' : `Wave ${G.wave} of ${WAVES_PER_FLOOR}`);
    this.tLives.setText(G.state === 'title' ? '' : `♥ ${G.lives}`);
    this.tCred.setText(G.state === 'title' ? '' : `⛁ ${G.credits}`);
    this.tLv.setText(G.state === 'title' ? '' : `LV ${G.level}`);
    this.xpG.clear();
    if (G.state !== 'title') {
      const f = Math.min(1, G.xp / xpNeeded(G.level));
      this.xpG.fillStyle(0x262b42, 1); this.xpG.fillRoundedRect(216, 52, 188, 16, 8);
      if (f > 0) { this.xpG.fillStyle(0x4fd17a, 1); this.xpG.fillRoundedRect(216, 52, Math.max(16, 188 * f), 16, 8); }
      this.tXp.setText(`${G.xp} / ${xpNeeded(G.level)} XP`).setPosition(310, 60);
    } else this.tXp.setText('');
    this.bView.set(this.gs.overview ? '🔍' : '🔭');
    this.bMusic.set(Sound.musicOn ? '🎵' : '🔇');

    this.cards.forEach(c => this.updateCard(c));

    // info box
    const s = G.inspect;
    if (s && s.tower) {
      const d = TOWERS[s.tower.type];
      this.tInfo1.setText(`${d.name}  ·  Floor ${s.floor}`);
      const dmg = Math.round(d.dmg * dmgMul(G.level) * TIER_DMG[s.tower.tier - 1]);
      this.tInfo2.setText(`Tier ${s.tower.tier} ${'★'.repeat(s.tower.tier - 1)}   ·   Damage ${dmg}`);
      const uc = upgradeCost(s);
      this.bUp.show(true);
      if (uc === null) this.bUp.set('MAX TIER ★★', false); else this.bUp.set(`Upgrade  ⛁ ${uc}`, G.credits >= uc);
      this.bSell.show(true); this.bSell.set(`Sell  +${sellValue(s)}`);
      this.tHint.setText('');
    } else {
      this.tInfo1.setText(''); this.tInfo2.setText('');
      this.bUp.show(false); this.bSell.show(false);
      this.tHint.setText(G.selected ? `Tap a glowing spot\nto place a ${TOWERS[G.selected].short}.\nTap the card again to cancel.`
        : 'Pick a defense, then tap\na spot in the building.\nTap a defense you placed\nto upgrade or sell it.');
    }

    // action
    if (G.state === 'build') this.bAction.set(`START\nWAVE ${G.wave}`, true, 0xffd84a, '#1a1a2e');
    else if (G.state === 'climb') this.bAction.set(`▲ CLIMB TO\nFLOOR ${G.floor + 1}`, true, 0x7dff9b, '#10301c');
    else if (G.state === 'wave') this.bAction.set(`${G.spawnQueue.length + G.enemies.length}\nrobots left`, true, 0x2a3152, '#ff9aa8');
    else this.bAction.set('', false);
    this.bSpeed.set(G.speed === 1 ? '▶\n1x' : G.speed === 2 ? '⏩\n2x' : '⏩\n3x', true, G.speed > 1 ? 0x3d5bd9 : 0x2a3152);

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

    // banner
    if (this.bannerLife > 0) {
      this.bannerLife -= dt;
      const a = Math.min(1, this.bannerLife * 2);
      this.bannerG.setAlpha(a); this.bannerT.setAlpha(a);
    } else { this.bannerG.setAlpha(0); this.bannerT.setAlpha(0); }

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
  input: { activePointers: 2 },
  scene: [GameScene, UIScene],
});
document.addEventListener('visibilitychange', () => { if (document.hidden && Sound.ctx) Sound.ctx.suspend(); else if (Sound.ctx) Sound.ctx.resume(); });
