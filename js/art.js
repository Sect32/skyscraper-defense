// ===================== ARTWORK (drawn with canvas at 2x for crisp iPhone screens) =====================
const RES = 2;
const hex = n => '#' + n.toString(16).padStart(6, '0');
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }

function makeTex(scene, key, w, h, draw) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const t = scene.textures.createCanvas(key, Math.ceil(w * RES), Math.ceil(h * RES));
  const c = t.getContext();
  c.scale(RES, RES);
  draw(c, w, h);
  t.refresh();
  return t;
}

// ---------- the city + building ----------
function drawWorld(c, y0, y1) {
  // sky
  const sky = c.createLinearGradient(0, 0, 0, GROUND);
  sky.addColorStop(0, '#050816'); sky.addColorStop(0.55, '#141a42'); sky.addColorStop(0.85, '#2d2457'); sky.addColorStop(1, '#4a2e5c');
  c.fillStyle = sky; c.fillRect(0, y0, GW, Math.min(y1, GROUND) - y0);
  for (let i = 0; i < 260; i++) {
    const x = rand(i) * GW, y = rand(i * 3.3) * (GROUND - 700);
    if (y < y0 - 2 || y > y1) continue;
    c.fillStyle = `rgba(255,255,255,${0.25 + rand(i * 7) * 0.7})`; c.fillRect(x, y, 1.4, 1.4);
  }
  // moon
  if (y0 < 200) { c.fillStyle = 'rgba(255,240,200,0.12)'; c.beginPath(); c.arc(500, 96, 38, 0, 7); c.fill(); c.fillStyle = '#fff3d1'; c.beginPath(); c.arc(500, 96, 20, 0, 7); c.fill(); }
  // clouds
  for (let i = 0; i < 18; i++) {
    const y = 300 + rand(i * 5.5) * (GROUND - 900), x = rand(i * 2.7) * GW;
    if (y < y0 - 60 || y > y1 + 60) continue;
    c.fillStyle = 'rgba(160,150,220,0.06)';
    for (let k = 0; k < 4; k++) { c.beginPath(); c.ellipse(x + k * 22, y + (k % 2) * 6, 36, 12, 0, 0, 7); c.fill(); }
  }
  // neighbouring skyscrapers on both sides (they stop well below our roof)
  const side = (x, w, h, col, seed) => {
    const top = GROUND - h;
    if (top > y1) return;
    c.fillStyle = col; c.fillRect(x, top, w, h);
    c.fillStyle = 'rgba(255,214,120,0.5)';
    for (let wy = Math.max(top + 8, y0 - 10); wy < Math.min(GROUND, y1 + 10); wy += 12)
      for (let wx = x + 4; wx < x + w - 4; wx += 8) if (rand(wx * 1.7 + wy * 0.37 + seed) > 0.7) c.fillRect(wx, wy, 3, 5);
    c.fillStyle = '#ff4d5a'; c.fillRect(x + w / 2 - 1, top - 6, 2, 6);
  };
  side(-30, 60, 1500, '#121733', 1); side(10, 34, 900, '#1a2045', 2); side(-10, 40, 520, '#222a55', 3);
  side(500, 70, 1750, '#121733', 4); side(486, 40, 1050, '#1a2045', 5); side(506, 44, 600, '#222a55', 6);
  // street
  if (y1 > GROUND) {
    c.fillStyle = '#3a3f58'; c.fillRect(0, GROUND, GW, 14);
    c.fillStyle = '#1b1f31'; c.fillRect(0, GROUND + 14, GW, WORLD_H - GROUND);
    c.fillStyle = '#e8d36a'; for (let x = 10; x < GW; x += 48) c.fillRect(x, GROUND + 62, 26, 4);
    c.fillStyle = '#2b3046'; c.fillRect(0, GROUND + 110, GW, 20);
    [24, 516].forEach(x => {
      c.fillStyle = '#5a6180'; c.fillRect(x - 2, GROUND - 70, 4, 72); c.fillRect(x - 10, GROUND - 72, 20, 4);
      const g = c.createRadialGradient(x, GROUND - 66, 2, x, GROUND - 40, 60); g.addColorStop(0, 'rgba(255,220,140,0.45)'); g.addColorStop(1, 'rgba(255,220,140,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, GROUND - 40, 60, 0, 7); c.fill();
    });
    // a little car
    c.fillStyle = '#d94f5c'; rr(c, 360, GROUND + 70, 70, 20, 6); c.fill(); rr(c, 374, GROUND + 58, 40, 16, 6); c.fill();
    c.fillStyle = '#9fd8ff'; c.fillRect(380, GROUND + 61, 14, 10); c.fillRect(397, GROUND + 61, 13, 10);
    c.fillStyle = '#111'; c.beginPath(); c.arc(378, GROUND + 91, 7, 0, 7); c.arc(418, GROUND + 91, 7, 0, 7); c.fill();
  }
  // building shell
  c.fillStyle = '#2b3352'; c.fillRect(BX0 - 9, ROOF_Y - 16, BX1 - BX0 + 18, GROUND - ROOF_Y + 16);
  c.fillStyle = '#3d4770'; c.fillRect(BX0 - 9, ROOF_Y - 16, 4, GROUND - ROOF_Y + 16); c.fillRect(BX1 + 5, ROOF_Y - 16, 4, GROUND - ROOF_Y + 16);
  for (let f = 1; f <= TOP_FLOOR; f++) {
    const top = floorBase(f) - FH;
    if (top > y1 || floorBase(f) < y0) continue;
    drawFloor(c, f);
  }
  // roof
  if (y0 < ROOF_Y + 10) {
    c.fillStyle = '#39426a'; c.fillRect(BX0 - 12, ROOF_Y - 22, BX1 - BX0 + 24, 10);
    // water tower
    c.fillStyle = '#4a3d36'; c.fillRect(120, ROOF_Y - 62, 4, 42); c.fillRect(152, ROOF_Y - 62, 4, 42);
    c.fillStyle = '#7a5a44'; rr(c, 110, ROOF_Y - 100, 56, 42, 6); c.fill();
    c.fillStyle = '#5c4434'; c.beginPath(); c.moveTo(106, ROOF_Y - 100); c.lineTo(138, ROOF_Y - 122); c.lineTo(170, ROOF_Y - 100); c.fill();
    // AC units
    c.fillStyle = '#5a6384'; c.fillRect(220, ROOF_Y - 44, 46, 22); c.fillRect(276, ROOF_Y - 38, 34, 16);
    c.fillStyle = '#3a4262'; c.beginPath(); c.arc(243, ROOF_Y - 33, 8, 0, 7); c.fill();
    // sign
    c.fillStyle = '#1a1f36'; rr(c, 196, ROOF_Y - 92, 160, 34, 6); c.fill();
    c.strokeStyle = '#ffd84a'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#ffd84a'; c.font = 'bold 16px -apple-system, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('SKY TOWER', 276, ROOF_Y - 74);
    c.fillStyle = '#5a6180'; c.fillRect(228, ROOF_Y - 58, 4, 36); c.fillRect(320, ROOF_Y - 58, 4, 36);
    // antenna
    c.fillStyle = '#8a93ad'; c.fillRect(418, ROOF_Y - 170, 4, 150);
    c.strokeStyle = '#8a93ad'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(420, ROOF_Y - 150); c.lineTo(400, ROOF_Y - 22); c.moveTo(420, ROOF_Y - 150); c.lineTo(440, ROOF_Y - 22); c.stroke();
  }
}

function drawFloor(c, f) {
  const top = floorBase(f) - FH, bot = floorBase(f);
  c.fillStyle = '#222b4a'; c.fillRect(BX0, top, BX1 - BX0, FH);
  // windows on the back wall show the city at night
  const wy0 = top + 22, wy1 = bot - 62;
  const g = c.createLinearGradient(0, wy0, 0, wy1); g.addColorStop(0, '#0a1030'); g.addColorStop(1, '#2a2350');
  c.fillStyle = g; c.fillRect(STAIR_X1, wy0, BX1 - STAIR_X1, wy1 - wy0);
  const horizon = wy1 + Math.min(40, f * 3) - 30;
  for (let i = 0; i < 18; i++) {
    const bx = STAIR_X1 + i * 23 + rand(i + f) * 6, bw = 14 + rand(i * 9 + f) * 16, bh = 14 + rand(i * 4.3 + f * 2) * 50;
    const t = horizon - bh;
    c.fillStyle = i % 2 ? '#141a35' : '#1a2145'; c.fillRect(bx, Math.max(t, wy0), bw, wy1 - Math.max(t, wy0));
    c.fillStyle = 'rgba(255,214,120,0.5)';
    for (let yy = t + 4; yy < wy1; yy += 7) for (let xx = bx + 3; xx < bx + bw - 3; xx += 5) if (yy > wy0 && rand(xx * 1.3 + yy * 2.1 + f) > 0.66) c.fillRect(xx, yy, 2, 3);
  }
  c.fillStyle = '#2c3659'; for (let x = STAIR_X1; x <= BX1; x += 44) c.fillRect(x - 2, wy0, 4, wy1 - wy0);
  c.fillStyle = '#34406a'; c.fillRect(STAIR_X1, wy1 - 2, BX1 - STAIR_X1, 5);
  c.fillStyle = '#29335a'; c.fillRect(STAIR_X1, wy1 + 3, BX1 - STAIR_X1, bot - 8 - wy1 - 3);
  // background props
  for (let i = 0; i < 6; i++) {
    const x = 110 + i * 64 + rand(i + f * 3) * 20, kind = Math.floor(rand(i * 2.2 + f * 1.3) * 4), b = bot - 8;
    c.globalAlpha = 0.85;
    if (kind === 0) { c.fillStyle = '#4a3a2e'; c.fillRect(x, b - 24, 34, 4); c.fillRect(x + 2, b - 20, 3, 20); c.fillRect(x + 29, b - 20, 3, 20); c.fillStyle = '#101320'; c.fillRect(x + 10, b - 38, 15, 11); c.fillStyle = '#3d7bd9'; c.fillRect(x + 11.5, b - 36.5, 12, 8); }
    else if (kind === 1) { c.fillStyle = '#8a5a3a'; c.fillRect(x + 6, b - 13, 12, 13); c.fillStyle = '#3f9a52'; for (let k = 0; k < 5; k++) { c.beginPath(); c.ellipse(x + 12 + (k - 2) * 4, b - 20 - (k % 2) * 5, 4.5, 9, (k - 2) * 0.4, 0, 7); c.fill(); } }
    else if (kind === 2) { c.fillStyle = '#c9cede'; c.fillRect(x + 6, b - 28, 13, 28); c.fillStyle = '#7fd3ff'; c.fillRect(x + 7.5, b - 42, 10, 14); }
    else { c.fillStyle = '#5a6384'; c.fillRect(x, b - 34, 22, 34); c.fillStyle = '#7a84a6'; for (let k = 0; k < 3; k++) c.fillRect(x + 3, b - 31 + k * 11, 16, 2); }
    c.globalAlpha = 1;
  }
  // ceiling + lights
  c.fillStyle = '#181d33'; c.fillRect(BX0, top, BX1 - BX0, 7);
  for (let x = 130; x < BX1; x += 90) {
    c.fillStyle = 'rgba(210,230,255,0.75)'; c.fillRect(x, top + 7, 30, 3);
    const lg = c.createLinearGradient(0, top + 10, 0, bot); lg.addColorStop(0, 'rgba(200,220,255,0.07)'); lg.addColorStop(1, 'rgba(200,220,255,0)');
    c.fillStyle = lg; c.beginPath(); c.moveTo(x, top + 10); c.lineTo(x + 30, top + 10); c.lineTo(x + 60, bot - 8); c.lineTo(x - 30, bot - 8); c.fill();
  }
  // floor slab
  c.fillStyle = '#3b4569'; c.fillRect(BX0, bot - 8, BX1 - BX0, 8);
  c.fillStyle = '#5a6794'; c.fillRect(BX0, bot - 8, BX1 - BX0, 1.5);
  // pillars
  [SECTIONS[1].x0, SECTIONS[2].x0].forEach(x => { c.fillStyle = '#313a5e'; c.fillRect(x - 4, top + 7, 8, FH - 15); c.fillStyle = '#414c78'; c.fillRect(x - 4, top + 7, 2, FH - 15); });
  // stairwell
  c.fillStyle = '#131829'; c.fillRect(BX0, top + 7, STAIR_X1 - BX0, FH - 15);
  c.fillStyle = '#3a4363';
  for (let k = 0; k < 9; k++) c.fillRect(BX0 + 2 + k * 4.4, bot - 14 - k * 19, 18, 4);
  c.strokeStyle = '#59627f'; c.lineWidth = 2; c.beginPath(); c.moveTo(BX0 + 6, bot - 34); c.lineTo(BX0 + 44, top + 24); c.stroke();
  // broken window where the robots get in
  c.fillStyle = 'rgba(140,200,255,0.18)'; c.fillRect(BX1 - 5, top + 7, 5, FH - 15);
  c.strokeStyle = 'rgba(200,230,255,0.5)'; c.lineWidth = 1;
  c.beginPath(); c.moveTo(BX1 - 5, top + 60); c.lineTo(BX1, top + 75); c.lineTo(BX1 - 4, top + 95); c.stroke();
}

// ---------- overlays ----------
function drawFacade(c, w, h) {
  c.fillStyle = '#161d38'; c.fillRect(0, 0, w, h);
  for (let y = 10; y < h - 10; y += 34) for (let x = 6; x < w - 6; x += 36) {
    c.fillStyle = '#1f2a50'; c.fillRect(x, y, 30, 26);
    c.fillStyle = 'rgba(120,150,220,0.12)'; c.fillRect(x + 2, y + 2, 12, 22);
  }
  c.fillStyle = '#2b3352'; c.fillRect(0, h - 8, w, 8); c.fillRect(0, 0, w, 4);
  c.fillStyle = 'rgba(10,12,24,0.45)'; c.fillRect(0, 0, w, h);
}
function drawSectionLock(c, w, h) {
  c.fillStyle = 'rgba(5,7,16,0.84)'; c.fillRect(0, 0, w, h);
  c.save(); c.beginPath(); c.rect(0, h / 2 - 9, w, 18); c.clip();
  for (let x = -20, i = 0; x < w + 20; x += 18, i++) {
    c.fillStyle = i % 2 ? '#ffd84a' : '#1a1a1a';
    c.beginPath(); c.moveTo(x, h / 2 + 9); c.lineTo(x + 9, h / 2 - 9); c.lineTo(x + 18, h / 2 - 9); c.lineTo(x + 9, h / 2 + 9); c.fill();
  }
  c.restore();
}
function drawGate(c, w, h) {
  c.fillStyle = '#b5bccf';
  for (let k = 0; k < 5; k++) c.fillRect(4 + k * 9, 0, 3, h);
  c.fillRect(0, h - 6, w, 6); c.fillRect(0, h * 0.45, w, 3);
}

// ---------- defenses ----------
function drawGuard(c, w, h) {   // 36 x 52, feet at bottom
  c.fillStyle = '#7d6648'; for (let i = 0; i < 3; i++) { rr(c, 2 + i * 11, h - 12, 12, 10, 4); c.fill(); }
  c.fillStyle = '#9a805c'; for (let i = 0; i < 2; i++) { rr(c, 7 + i * 11, h - 20, 12, 10, 4); c.fill(); }
  c.fillStyle = '#2b5fa8'; rr(c, 10, h - 40, 16, 22, 5); c.fill();
  c.fillStyle = '#4aa3ff'; rr(c, 11, h - 39, 14, 9, 4); c.fill();
  c.fillStyle = '#f2c79c'; c.beginPath(); c.arc(18, h - 45, 7, 0, 7); c.fill();
  c.fillStyle = '#1f3d73'; rr(c, 10, h - 53, 16, 7, 3); c.fill(); c.fillRect(8, h - 47.5, 20, 2.5);
  c.fillStyle = '#111'; c.fillRect(14, h - 46, 2, 2);
}
function drawGun(c, w, h) { c.fillStyle = '#2a2d38'; rr(c, 0, 1, w - 2, h - 3, 2); c.fill(); c.fillStyle = '#555c70'; c.fillRect(4, 1, 8, 2); c.fillStyle = '#111'; c.fillRect(w - 6, 2, 6, 3); }
function drawTesla(c, w, h) {   // 34 x 56
  c.fillStyle = '#3a3350'; rr(c, 3, h - 10, w - 6, 10, 3); c.fill();
  for (let k = 0; k < 6; k++) { c.fillStyle = k % 2 ? '#c48a44' : '#e0a95a'; rr(c, 9, h - 17 - k * 5.5, w - 18, 5, 2); c.fill(); }
  c.fillStyle = '#6b6f80'; c.fillRect(w / 2 - 2, h - 52, 4, 18);
}
function drawOrb(c, w, h) {
  const g = c.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, '#d9b8ff'); g.addColorStop(0.6, 'rgba(197,139,255,0.6)'); g.addColorStop(1, 'rgba(197,139,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
}
function drawSprinkler(c, w, h) { // 38 x 26, hangs from top
  c.fillStyle = '#8a93ad'; c.fillRect(w / 2 - 3, 0, 6, 12);
  c.fillStyle = '#c9d3ea'; rr(c, 3, 10, w - 6, 9, 4); c.fill();
  c.fillStyle = '#5ee0ff'; for (let k = -2; k <= 2; k++) c.fillRect(w / 2 + k * 6 - 1.5, 19, 3, 5);
}
function drawLaserMount(c, w, h) { // 38 x 20
  c.fillStyle = '#555c78'; c.fillRect(w / 2 - 4, 0, 8, 8);
  c.fillStyle = '#7a3346'; rr(c, 4, 6, w - 8, h - 6, 7); c.fill();
  c.fillStyle = '#a24a5f'; rr(c, 6, 7, w - 12, 4, 2); c.fill();
}
function drawBarrel(c, w, h) { c.fillStyle = '#c9d3ea'; rr(c, 0, 1, w - 4, h - 2, 4); c.fill(); c.fillStyle = '#8a93ad'; c.fillRect(2, 3, 8, h - 6); c.fillStyle = '#ff5a6e'; c.fillRect(w - 6, 3, 6, h - 6); }

// ---------- robots (face left) ----------
function drawRobot(type) {
  return (c, w, h) => {
    const d = ENEMIES[type], col = hex(d.color);
    const dark = 'rgba(0,0,0,0.28)';
    if (type === 'drone') {
      c.fillStyle = '#9aa3bd'; c.fillRect(2, 4, w - 4, 2.5);
      c.fillStyle = 'rgba(255,255,255,0.65)'; c.fillRect(0, 2, 12, 1.5); c.fillRect(w - 12, 2, 12, 1.5);
      c.fillStyle = col; rr(c, 7, 7, w - 14, h - 9, 6); c.fill();
      c.fillStyle = dark; c.fillRect(7, h - 7, w - 14, 3);
      c.fillStyle = '#16182a'; rr(c, 9, 10, (w - 14) * 0.6, 7, 3); c.fill();
      c.fillStyle = '#ff4d5a'; c.beginPath(); c.arc(13, 13.5, 2, 0, 7); c.arc(19, 13.5, 2, 0, 7); c.fill();
      return;
    }
    const legH = type === 'boss' ? 12 : type === 'brute' ? 8 : 5;
    const bodyH = h - legH, bx = 2, bw = w - 4;
    c.fillStyle = '#3b4058'; c.fillRect(w * 0.28, h - legH, w * 0.14, legH); c.fillRect(w * 0.58, h - legH, w * 0.14, legH);
    c.fillStyle = '#2a2e40'; c.fillRect(w * 0.22, h - 2.5, w * 0.24, 2.5); c.fillRect(w * 0.52, h - 2.5, w * 0.24, 2.5);
    c.fillStyle = col; rr(c, bx, type === 'boss' ? 14 : 2, bw, bodyH - (type === 'boss' ? 14 : 2), Math.min(10, w * 0.25)); c.fill();
    c.fillStyle = dark; c.fillRect(bx + 2, bodyH - 5, bw - 4, 3);
    c.fillStyle = 'rgba(255,255,255,0.25)'; rr(c, bx + 3, (type === 'boss' ? 16 : 4), bw * 0.5, 3, 2); c.fill();
    const vy = (type === 'boss' ? 22 : 6), vh = Math.max(6, bodyH * 0.3);
    c.fillStyle = '#16182a'; rr(c, bx + 2, vy, bw * 0.62, vh, 3); c.fill();
    const er = Math.max(1.8, w * 0.07);
    c.fillStyle = '#ff4d5a'; c.beginPath(); c.arc(bx + 2 + bw * 0.16, vy + vh / 2, er, 0, 7); c.arc(bx + 2 + bw * 0.42, vy + vh / 2, er, 0, 7); c.fill();
    if (type === 'runner') { c.fillStyle = '#fff6b0'; c.beginPath(); c.moveTo(w - 3, 6); c.lineTo(w + 2, 2); c.lineTo(w - 1, 10); c.fill(); }
    if (type === 'brute') { c.fillStyle = '#8f8f9f'; c.fillRect(bx, bodyH * 0.55, bw, 4); c.fillRect(bx - 2, 8, 5, bodyH * 0.6); }
    if (type === 'boss') {
      c.fillStyle = '#ffd84a';
      c.beginPath(); c.moveTo(14, 16); c.lineTo(18, 2); c.lineTo(25, 14); c.lineTo(32, 0); c.lineTo(39, 14); c.lineTo(46, 2); c.lineTo(50, 16); c.fill();
      c.fillStyle = '#8f2a40'; c.fillRect(bx + 4, bodyH * 0.62, bw - 8, 6);
    }
  };
}
function drawSpark(c, w, h) {
  const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
}
function drawDrop(c, w, h) { c.fillStyle = '#9fefff'; rr(c, 0, 0, w, h, w / 2); c.fill(); }

const ROBOT_SIZE = { scuttler: [26, 24], runner: [20, 20], drone: [34, 24], brute: [38, 36], boss: [64, 64] };

function makeAllTextures(scene) {
  makeTex(scene, 'facade', BX1 - BX0, FH - 8, drawFacade);
  makeTex(scene, 'seclock', SECTIONS[1].x1 - SECTIONS[1].x0 - 4, FH - 15, drawSectionLock);
  makeTex(scene, 'gate', STAIR_X1 - BX0 - 2, 110, drawGate);
  makeTex(scene, 'guard', 36, 54, drawGuard);
  makeTex(scene, 'gun', 22, 7, drawGun);
  makeTex(scene, 'tesla', 34, 56, drawTesla);
  makeTex(scene, 'orb', 26, 26, drawOrb);
  makeTex(scene, 'sprinkler', 38, 26, drawSprinkler);
  makeTex(scene, 'laserMount', 38, 20, drawLaserMount);
  makeTex(scene, 'barrel', 28, 10, drawBarrel);
  Object.keys(ROBOT_SIZE).forEach(k => makeTex(scene, 'bot_' + k, ROBOT_SIZE[k][0], ROBOT_SIZE[k][1], drawRobot(k)));
  makeTex(scene, 'spark', 12, 12, drawSpark);
  makeTex(scene, 'drop', 2.5, 6, drawDrop);
}
