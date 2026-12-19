// ===================== ARTWORK — all drawn with canvas at 2x for crisp iPhone screens =====================
const RES = 2;
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function lin(c, x0, y0, x1, y1, stops) { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(s => g.addColorStop(s[0], s[1])); return g; }
function rad(c, x, y, r0, r1, stops) { const g = c.createRadialGradient(x, y, r0, x, y, r1); stops.forEach(s => g.addColorStop(s[0], s[1])); return g; }
function glowDot(c, x, y, r, col, blur = 10) { c.save(); c.shadowColor = col; c.shadowBlur = blur; c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, r * 0.45, 0, 7); c.fill(); c.restore(); }
function ink(c, w = 1.2) { c.lineWidth = w; c.strokeStyle = 'rgba(5,6,15,0.55)'; c.stroke(); }

function makeTex(scene, key, w, h, draw, res = RES) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const t = scene.textures.createCanvas(key, Math.ceil(w * res), Math.ceil(h * res));
  const c = t.getContext();
  c.scale(res, res);
  draw(c, w, h);
  t.refresh();
  return t;
}

// =============================================================== CITY + BUILDING
function drawWorld(c, y0, y1) {
  const sky = c.createLinearGradient(0, 0, 0, GROUND);
  sky.addColorStop(0, '#04060f'); sky.addColorStop(0.5, '#10173a'); sky.addColorStop(0.8, '#271f50'); sky.addColorStop(1, '#4d2c5e');
  c.fillStyle = sky; c.fillRect(0, y0, GW, Math.min(y1, GROUND) - y0);
  for (let i = 0; i < 70; i++) {
    const x = rand(i) * GW, y = rand(i * 3.3) * (GROUND - 2000);
    if (y < y0 - 2 || y > y1) continue;
    const big = rand(i * 11) > 0.85;
    c.fillStyle = `rgba(255,255,255,${0.2 + rand(i * 7) * 0.45})`; c.fillRect(x, y, big ? 1.8 : 1.1, big ? 1.8 : 1.1);
  }
  if (y0 < 220) {
    c.fillStyle = rad(c, 470, 95, 10, 70, [[0, 'rgba(255,240,200,0.25)'], [1, 'rgba(255,240,200,0)']]); c.fillRect(380, 20, 180, 160);
    c.fillStyle = lin(c, 455, 80, 485, 110, [[0, '#fffaf0'], [1, '#e9dcc0']]); c.beginPath(); c.arc(470, 95, 22, 0, 7); c.fill();
    c.fillStyle = 'rgba(180,160,130,0.35)'; c.beginPath(); c.arc(463, 90, 5, 0, 7); c.arc(476, 102, 3.5, 0, 7); c.fill();
  }
  // neighbouring towers peeking in at the sides
  const side = (x, w, h, col, seed) => {
    const top = GROUND - h; if (top > y1) return;
    c.fillStyle = lin(c, x, 0, x + w, 0, [[0, col], [1, '#0b0f22']]); c.fillRect(x, top, w, h);
    const rowH = 24, start = Math.max(0, Math.floor((y0 - top) / rowH) - 1);
    for (let r = start, wy = top + 10 + r * rowH; wy < Math.min(GROUND - 10, y1 + rowH); r++, wy += rowH)
      for (let wx = x + 5, k = 0; wx < x + w - 8; wx += 13, k++) {
        const lit = rand(r * 13.1 + k * 7.7 + seed) > 0.9;
        c.fillStyle = lit ? 'rgba(255,210,130,0.6)' : 'rgba(120,140,200,0.06)'; c.fillRect(wx, wy, 7, 11);
      }
    c.fillStyle = '#ff4d5a'; c.fillRect(x + w / 2 - 1, top - 6, 2, 6);
  };
  side(-40, 70, 1700, '#161c3c', 1); side(-14, 34, 950, '#1c2348', 2);
  side(512, 70, 1900, '#161c3c', 4); side(526, 30, 1150, '#1c2348', 5);
  if (y1 > GROUND) drawStreet(c);
  // building shell + floors + roof
  c.fillStyle = lin(c, BX0 - 12, 0, BX1 + 12, 0, [[0, '#3c4772'], [0.03, '#2a3254'], [0.97, '#2a3254'], [1, '#3c4772']]);
  c.fillRect(BX0 - 12, ROOF_Y - 18, INNER + 24, GROUND - ROOF_Y + 18);
  for (let f = 1; f <= TOP_FLOOR; f++) {
    const top = floorBase(f) - FH;
    if (top > y1 || floorBase(f) < y0) continue;
    drawFloor(c, f);
  }
  if (y0 < ROOF_Y + 10) drawRoof(c);
}

function drawStreet(c) {
  const G0 = GROUND;
  // near sidewalk
  c.fillStyle = lin(c, 0, G0, 0, G0 + 20, [[0, '#4a5070'], [1, '#383d58']]); c.fillRect(0, G0, GW, 20);
  c.fillStyle = '#2a2e44'; c.fillRect(0, G0 + 18, GW, 3);
  for (let x = 0; x < GW; x += 36) { c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(x, G0 + 2, 1, 16); }
  // road
  c.fillStyle = lin(c, 0, G0 + 21, 0, G0 + 152, [[0, '#1d2134'], [1, '#161a2a']]); c.fillRect(0, G0 + 21, GW, 131);
  c.fillStyle = '#e8d36a'; for (let x = 6; x < GW; x += 46) c.fillRect(x, G0 + 86, 24, 3);
  c.fillStyle = 'rgba(255,255,255,0.75)'; for (let i = 0; i < 7; i++) c.fillRect(232 + i * 11, G0 + 26, 6, 120);   // crosswalk
  // far sidewalk + park fence
  c.fillStyle = '#2a2e44'; c.fillRect(0, G0 + 152, GW, 3);
  c.fillStyle = lin(c, 0, G0 + 155, 0, G0 + 182, [[0, '#454b69'], [1, '#353a55']]); c.fillRect(0, G0 + 155, GW, 27);
  c.fillStyle = '#1a2a24'; c.fillRect(0, G0 + 182, GW, WORLD_H - G0 - 182);
  for (let x = 0; x < GW; x += 30) { c.fillStyle = '#28463a'; c.beginPath(); c.ellipse(x + 15, G0 + 190, 20, 12, 0, 0, 7); c.fill(); }
  c.fillStyle = '#5a6180'; for (let x = 4; x < GW; x += 14) c.fillRect(x, G0 + 176, 2, 10); c.fillRect(0, G0 + 176, GW, 2);
  // street lamps with warm pools of light, hydrant, mailbox
  [70, 300, 480].forEach(x => {
    c.fillStyle = rad(c, x, G0 + 40, 4, 90, [[0, 'rgba(255,220,150,0.28)'], [1, 'rgba(255,220,150,0)']]); c.fillRect(x - 90, G0 - 50, 180, 200);
    c.fillStyle = '#5a6180'; c.fillRect(x - 2, G0 - 64, 4, 80); c.fillRect(x - 2, G0 - 66, 18, 4);
    c.fillStyle = '#fff1c8'; c.fillRect(x + 10, G0 - 63, 8, 3);
  });
  c.fillStyle = '#d64545'; rr(c, 160, G0 + 2, 9, 14, 3); c.fill(); c.fillRect(157, G0 + 6, 15, 3);
  c.fillStyle = '#2f62c8'; rr(c, 400, G0 - 2, 16, 18, 3); c.fill();
}

function drawRoof(c) {
  const y = ROOF_Y;
  c.fillStyle = lin(c, 0, y - 26, 0, y - 12, [[0, '#4a5582'], [1, '#2e365a']]); c.fillRect(BX0 - 16, y - 26, INNER + 32, 14);
  // water tower
  c.fillStyle = '#3d322c'; c.fillRect(90, y - 70, 5, 46); c.fillRect(124, y - 70, 5, 46);
  c.fillStyle = lin(c, 80, 0, 140, 0, [[0, '#5c4434'], [0.5, '#8c6a50'], [1, '#4a3628']]); rr(c, 80, y - 112, 60, 46, 6); c.fill();
  c.fillStyle = '#4a3628'; c.beginPath(); c.moveTo(76, y - 112); c.lineTo(110, y - 136); c.lineTo(144, y - 112); c.fill();
  // big neon sign
  c.save(); c.shadowColor = '#ffd84a'; c.shadowBlur = 14;
  c.fillStyle = '#11152a'; rr(c, 180, y - 110, 190, 44, 8); c.fill();
  c.strokeStyle = '#ffd84a'; c.lineWidth = 2.5; rr(c, 180, y - 110, 190, 44, 8); c.stroke();
  c.fillStyle = '#ffe680'; c.font = '900 22px -apple-system, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('SKY TOWER', 275, y - 87); c.restore();
  c.fillStyle = '#5a6180'; c.fillRect(205, y - 66, 5, 44); c.fillRect(340, y - 66, 5, 44);
  // helipad edge + antenna
  c.fillStyle = '#5a6384'; c.fillRect(400, y - 40, 60, 14);
  c.fillStyle = '#9aa3c0'; c.fillRect(438, y - 190, 4, 164);
  c.strokeStyle = '#9aa3c0'; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(440, y - 160); c.lineTo(418, y - 26); c.moveTo(440, y - 160); c.lineTo(462, y - 26); c.stroke();
}

// a floor seen in cross-section. Your base stairwell is at u=0..STAIR_W, the robots' stairwell at the far end.
// painted room backgrounds (assets/rooms, made outside Blender). Filled in by GameScene.create; empty with ?classic.
const ROOMS = {};
const ROOM_FOR_FLOOR = ['lobby', 'office', 'server', 'office', 'office', 'server', 'server', 'office', 'office', 'server', 'office', 'server', 'server', 'office', 'lobby'];
function drawFloor(c, f) {
  const top = floorBase(f) - FH, bot = floorBase(f), fl = bot - 10, R = baseRight(f);
  const X = u => fx(f, u), x0 = Math.min(X(0), X(INNER)), lobby = f === 1;
  const room = ROOMS[ROOM_FOR_FLOOR[f - 1]];
  if (room) {   // painted background: wall, ceiling, props and floor in one picture; only the stairwells are drawn on top
    c.save();
    if (f % 2 === 0) { c.translate(BX0 + INNER, top); c.scale(-1, 1); c.drawImage(room, 0, 0, INNER, FH); }
    else c.drawImage(room, BX0, top, INNER, FH);
    c.restore();
    drawStairwell(c, f, 0, false);
    drawStairwell(c, f, INNER - STAIR_W, true);
    return;
  }
  // back wall
  c.fillStyle = lin(c, 0, top, 0, bot, [[0, '#1c2444'], [1, '#283258']]); c.fillRect(BX0, top, INNER, FH);
  // big windows with the night city outside (it sits lower the higher you climb)
  const wy0 = top + 18, wy1 = fl - 56, ux0 = STAIR_W + 6, ux1 = INNER - STAIR_W - 6;
  const wx0 = Math.min(X(ux0), X(ux1)), wx1 = Math.max(X(ux0), X(ux1));
  c.fillStyle = lin(c, 0, wy0, 0, wy1, [[0, '#0b1132'], [0.7, '#241f4c'], [1, '#3a2650']]); c.fillRect(wx0, wy0, wx1 - wx0, wy1 - wy0);
  const horizon = wy1 + Math.min(70, (f - 1) * 7) - 6;
  c.fillStyle = '#141a3a'; c.beginPath(); c.moveTo(wx0, wy1);
  for (let i = 0, x = wx0; x < wx1; i++) {
    const bw = 22 + rand(i + f * 7) * 22, bh = 16 + rand(i * 4.3 + f * 2) * 56, t = Math.max(wy0 + 4, horizon - bh);
    c.lineTo(x, t); c.lineTo(Math.min(wx1, x + bw), t); x += bw + 4; c.lineTo(Math.min(wx1, x), Math.max(wy0 + 4, horizon - bh * 0.35));
  }
  c.lineTo(wx1, wy1); c.closePath(); c.fill();
  for (let i = 0; i < 40; i++) {
    const x = wx0 + rand(i * 3.1 + f) * (wx1 - wx0), y = horizon - 6 - rand(i * 5.3 + f) * 40;
    if (y > wy0 + 6 && y < wy1 - 4 && rand(i * 9 + f) > 0.5) { c.fillStyle = 'rgba(255,210,130,0.45)'; c.fillRect(x, y, 3, 4); }
  }
  c.fillStyle = 'rgba(160,190,255,0.06)';   // glass reflection
  c.beginPath(); c.moveTo(wx0 + 30, wy0); c.lineTo(wx0 + 70, wy0); c.lineTo(wx0 + 20, wy1); c.lineTo(wx0 - 20, wy1); c.fill();
  c.fillStyle = '#2b365f'; for (let x = wx0; x <= wx1 + 1; x += (wx1 - wx0) / 8) c.fillRect(x - 2.5, wy0, 5, wy1 - wy0);
  c.fillStyle = '#3a4776'; c.fillRect(wx0 - 4, wy1 - 2, wx1 - wx0 + 8, 6); c.fillRect(wx0 - 4, wy0 - 4, wx1 - wx0 + 8, 5);
  // lower wall panels
  c.fillStyle = lobby ? '#3a3550' : '#253056'; c.fillRect(BX0, wy1 + 4, INNER, fl - wy1 - 4);
  c.fillStyle = 'rgba(255,255,255,0.04)'; for (let x = wx0; x < wx1; x += 40) c.fillRect(x, wy1 + 10, 1.5, fl - wy1 - 14);
  // props along the back wall
  for (let i = 0; i < 7; i++) {
    const u = STAIR_W + 22 + i * 56 + rand(i + f * 3) * 14, x = X(u), kind = Math.floor(rand(i * 2.2 + f * 1.3) * 5), b = fl;
    c.save(); c.globalAlpha = 0.8;
    if (lobby) {
      if (i === 1) { c.fillStyle = lin(c, 0, b - 34, 0, b, [[0, '#6b5a8a'], [1, '#3d3354']]); rr(c, x - 34, b - 34, 68, 34, 4); c.fill(); c.fillStyle = '#ffd84a'; c.fillRect(x - 30, b - 34, 60, 3); }
      else if (i % 2) { c.fillStyle = '#7a5a3a'; rr(c, x - 9, b - 18, 18, 18, 3); c.fill(); c.fillStyle = '#3f9a52'; for (let k = 0; k < 6; k++) { c.beginPath(); c.ellipse(x + (k - 2.5) * 4, b - 30 - (k % 2) * 6, 5, 13, (k - 2.5) * 0.35, 0, 7); c.fill(); } }
    } else if (kind === 0) {   // desk with glowing monitor
      c.fillStyle = '#4a3a2e'; c.fillRect(x - 22, b - 30, 44, 5); c.fillRect(x - 20, b - 25, 4, 25); c.fillRect(x + 16, b - 25, 4, 25);
      c.fillStyle = '#0e111e'; c.fillRect(x - 10, b - 50, 22, 16); c.fillStyle = '#3d7bd9'; c.fillRect(x - 8, b - 48, 18, 12);
      c.fillStyle = 'rgba(80,140,255,0.12)'; c.beginPath(); c.arc(x + 1, b - 42, 22, 0, 7); c.fill();
      c.fillStyle = '#2e3552'; rr(c, x - 4, b - 22, 14, 22, 3); c.fill();
    } else if (kind === 1) {   // plant
      c.fillStyle = '#8a5a3a'; rr(c, x - 8, b - 17, 16, 17, 3); c.fill();
      c.fillStyle = '#3f9a52'; for (let k = 0; k < 6; k++) { c.beginPath(); c.ellipse(x + (k - 2.5) * 4, b - 27 - (k % 2) * 6, 5, 12, (k - 2.5) * 0.35, 0, 7); c.fill(); }
    } else if (kind === 2) {   // water cooler
      c.fillStyle = '#c9cede'; c.fillRect(x - 8, b - 36, 16, 36); c.fillStyle = 'rgba(127,211,255,0.85)'; rr(c, x - 7, b - 56, 14, 20, 4); c.fill();
    } else if (kind === 3) {   // filing cabinet
      c.fillStyle = '#5a6384'; c.fillRect(x - 12, b - 44, 24, 44); c.fillStyle = '#7a84a6'; for (let k = 0; k < 3; k++) c.fillRect(x - 8, b - 40 + k * 14, 16, 2);
    } else {                   // vending machine
      c.fillStyle = '#b8323e'; rr(c, x - 14, b - 58, 28, 58, 3); c.fill(); c.fillStyle = 'rgba(255,230,200,0.55)'; c.fillRect(x - 10, b - 52, 14, 30);
    }
    c.restore();
  }
  // ceiling with light strips and soft cones of light
  c.fillStyle = '#151a30'; c.fillRect(BX0, top, INNER, 9);
  for (let u = STAIR_W + 40; u < INNER - STAIR_W; u += 104) {
    const x = X(u);
    c.fillStyle = 'rgba(225,238,255,0.9)'; c.fillRect(x - 18, top + 9, 36, 3);
    c.fillStyle = lin(c, 0, top + 12, 0, fl, [[0, 'rgba(200,220,255,0.10)'], [1, 'rgba(200,220,255,0)']]);
    c.beginPath(); c.moveTo(x - 18, top + 12); c.lineTo(x + 18, top + 12); c.lineTo(x + 52, fl); c.lineTo(x - 52, fl); c.fill();
  }
  // floor slab (glossy for the lobby)
  c.fillStyle = lobby ? lin(c, 0, fl, 0, bot, [[0, '#8a86a8'], [1, '#5a5678']]) : lin(c, 0, fl, 0, bot, [[0, '#4a5684'], [1, '#2f385e']]);
  c.fillRect(BX0, fl, INNER, 10);
  c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(BX0, fl, INNER, 1.5);
  // pillars
  [1, 2].forEach(k => { const x = X(secU(k)); c.fillStyle = lin(c, x - 5, 0, x + 5, 0, [[0, '#3c4877'], [1, '#262f52']]); c.fillRect(x - 5, top + 9, 10, fl - top - 9); });
  // your base stairwell (the stairs you came up)
  drawStairwell(c, f, 0, false);
  // the robots' stairwell (going up to the next floor)
  drawStairwell(c, f, INNER - STAIR_W, true);
}

function drawStairwell(c, f, u0, up) {
  const top = floorBase(f) - FH, bot = floorBase(f), fl = bot - 10;
  const xa = fx(f, u0), xb = fx(f, u0 + STAIR_W), x0 = Math.min(xa, xb), w = STAIR_W;
  c.fillStyle = up ? '#0d1020' : '#131a30'; c.fillRect(x0, top + 9, w, fl - top - 9);
  if (f === 1 && !up) {          // lobby: glass doors to the street
    c.fillStyle = 'rgba(140,190,255,0.18)'; c.fillRect(x0 + 6, fl - 90, w - 12, 90);
    c.strokeStyle = '#8a93ad'; c.lineWidth = 2; c.strokeRect(x0 + 6, fl - 90, w - 12, 90); c.beginPath(); c.moveTo(x0 + w / 2, fl - 90); c.lineTo(x0 + w / 2, fl); c.stroke();
    c.fillStyle = '#7dff9b'; c.font = 'bold 9px -apple-system, sans-serif'; c.textAlign = 'center'; c.fillText('EXIT', x0 + w / 2, fl - 98);
    return;
  }
  // steps: up-stairs rise toward the outer wall; base stairs go down toward the outer wall
  const n = 8;
  for (let i = 0; i < n; i++) {
    const t = i / n, uu = up ? u0 + t * w : u0 + w - t * w - w / n;
    const sx = Math.min(fx(f, uu), fx(f, uu + w / n));
    const sy = up ? fl - (i + 1) * STAIR_H / n : fl - (n - i) * 7;
    c.fillStyle = up ? '#2a3150' : '#2f3858'; c.fillRect(sx, sy, w / n + 1, fl - sy);
    c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(sx, sy, w / n + 1, 1.5);
  }
  if (up) {   // dark doorway the robots come out of
    const dx = fx(f, u0 + w - 4), dy = fl - STAIR_H;
    c.fillStyle = '#05060c'; c.fillRect(Math.min(dx, fx(f, u0 + w - 30)), dy - 72, 26, 72);
    c.fillStyle = 'rgba(255,60,80,0.15)'; c.fillRect(Math.min(dx, fx(f, u0 + w - 30)), dy - 72, 26, 72);
  }
  c.strokeStyle = '#59627f'; c.lineWidth = 2; c.beginPath();
  if (up) { c.moveTo(fx(f, u0 + 4), fl - 30); c.lineTo(fx(f, u0 + w - 2), fl - STAIR_H - 30); }
  else { c.moveTo(fx(f, u0 + w - 2), fl - 30); c.lineTo(fx(f, u0 + 4), fl - 4); }
  c.stroke();
}

// ---------- overlays ----------
function drawFacade(c, w, h) {   // locked floors: dark mirrored glass
  c.fillStyle = lin(c, 0, 0, w, h, [[0, '#1b2346'], [0.5, '#121833'], [1, '#1d2550']]); c.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += w / 8) { c.fillStyle = '#2a3460'; c.fillRect(x - 2, 0, 4, h); }
  c.fillStyle = '#2a3460'; c.fillRect(0, h / 2 - 2, w, 4);
  c.fillStyle = 'rgba(170,200,255,0.07)';
  for (let k = 0; k < 3; k++) { const x = 60 + k * 170; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 50, 0); c.lineTo(x - 30, h); c.lineTo(x - 80, h); c.fill(); }
  c.fillStyle = lin(c, 0, h - 12, 0, h, [[0, '#3a4672'], [1, '#262f52']]); c.fillRect(0, h - 12, w, 12);
  c.fillStyle = '#3a4672'; c.fillRect(0, 0, w, 6);
}
function drawSectionLock(c, w, h) {   // see-through: you can watch robots walk through, you just can't build here yet
  c.fillStyle = 'rgba(8,10,24,0.35)'; c.fillRect(0, 0, w, h);
  const tape = (y, hh) => {
    c.save(); c.beginPath(); c.rect(0, y, w, hh); c.clip();
    for (let x = -24, i = 0; x < w + 24; x += 16, i++) {
      c.fillStyle = i % 2 ? '#ffd84a' : '#1a1a1a';
      c.beginPath(); c.moveTo(x, y + hh); c.lineTo(x + 8, y); c.lineTo(x + 16, y); c.lineTo(x + 8, y + hh); c.fill();
    }
    c.restore();
  };
  tape(10, 11);
  c.fillStyle = '#ffd84a'; c.fillRect(0, 10, 3, h - 10);   // taped boundary post
  c.fillStyle = 'rgba(255,216,74,0.12)'; c.fillRect(3, 21, 10, h - 21);
}

// =============================================================== DEFENSES (face right; flipped on the other side)
// floor defenses: feet at the bottom of the texture. ceiling defenses: hang from the top.
function drawSandbags(c, w, h) {
  for (let i = 0; i < 3; i++) { c.fillStyle = lin(c, 0, h - 14, 0, h, [[0, '#a48a62'], [1, '#6b5438']]); rr(c, 4 + i * 15, h - 14, 16, 13, 5); c.fill(); ink(c, 0.8); }
  for (let i = 0; i < 2; i++) { c.fillStyle = lin(c, 0, h - 25, 0, h - 13, [[0, '#b89c70'], [1, '#7d6648']]); rr(c, 11 + i * 15, h - 25, 16, 12, 5); c.fill(); ink(c, 0.8); }
}
const GUARD_DRAW = [
  (c, w, h) => {   // tier 1: security guard behind sandbags
    c.fillStyle = lin(c, 0, h - 62, 0, h - 26, [[0, '#4aa3ff'], [1, '#22528f']]); rr(c, 17, h - 60, 20, 36, 6); c.fill(); ink(c);
    c.fillStyle = '#ffd84a'; c.beginPath(); c.arc(31, h - 52, 2.2, 0, 7); c.fill();
    c.fillStyle = lin(c, 20, h - 78, 34, h - 62, [[0, '#ffdcb5'], [1, '#d9a273']]); c.beginPath(); c.arc(27, h - 69, 9, 0, 7); c.fill(); ink(c);
    c.fillStyle = '#17305e'; rr(c, 17, h - 81, 20, 9, 4); c.fill(); c.fillRect(25, h - 74, 16, 3);
    c.fillStyle = '#111'; c.fillRect(31, h - 70, 2.5, 2.5);
    drawSandbags(c, w, h);
  },
  (c, w, h) => {   // tier 2: SWAT trooper with riot shield
    c.fillStyle = lin(c, 0, h - 64, 0, h - 20, [[0, '#3a4058'], [1, '#161a28']]); rr(c, 15, h - 62, 24, 42, 6); c.fill(); ink(c);
    c.fillStyle = '#2a2f44'; rr(c, 17, h - 56, 20, 14, 3); c.fill();
    c.fillStyle = '#ffd84a'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 1.6 : 3.6; c.lineTo(27 + Math.cos(a) * r, h - 49 + Math.sin(a) * r); } c.fill();   // star badge (reads the same when mirrored)
    c.fillStyle = lin(c, 16, h - 88, 38, h - 64, [[0, '#4a5070'], [1, '#1a1e2e']]); c.beginPath(); c.arc(27, h - 72, 11, Math.PI, 0); c.fill(); c.fillRect(16, h - 72, 22, 8); ink(c);
    c.fillStyle = lin(c, 24, h - 74, 40, h - 66, [[0, '#9fd8ff'], [1, '#2f6db0']]); rr(c, 25, h - 75, 15, 7, 3); c.fill();
    c.fillStyle = lin(c, 0, h - 48, 0, h, [[0, 'rgba(160,200,255,0.55)'], [1, 'rgba(60,90,140,0.7)']]); rr(c, 32, h - 48, 16, 48, 4); c.fill(); ink(c);
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(35, h - 44, 3, 36);
    c.fillStyle = '#ff4d5a'; c.fillRect(32, h - 30, 16, 3);
    c.fillStyle = '#20243a'; rr(c, 14, h - 20, 9, 20, 3); c.fill(); rr(c, 25, h - 20, 9, 20, 3); c.fill();
  },
  (c, w, h) => {   // tier 3: power armor
    c.fillStyle = lin(c, 0, h - 36, 0, h, [[0, '#8a93ad'], [1, '#3a4058']]); rr(c, 10, h - 34, 13, 34, 4); c.fill(); ink(c); rr(c, 29, h - 34, 13, 34, 4); c.fill(); ink(c);
    c.fillStyle = '#ffd84a'; c.fillRect(10, h - 22, 13, 3); c.fillRect(29, h - 22, 13, 3);
    c.fillStyle = lin(c, 0, h - 76, 0, h - 30, [[0, '#d6dbef'], [0.5, '#8a93ad'], [1, '#4a5070']]); rr(c, 6, h - 76, 42, 46, 10); c.fill(); ink(c, 1.5);
    c.fillStyle = '#ffd84a'; rr(c, 10, h - 72, 34, 5, 2); c.fill();
    glowDot(c, 27, h - 52, 5, '#5ee0ff', 14);
    c.fillStyle = lin(c, 0, h - 82, 0, h - 70, [[0, '#e8ecf8'], [1, '#6a7392']]); rr(c, 3, h - 82, 16, 14, 6); c.fill(); ink(c); rr(c, 35, h - 82, 16, 14, 6); c.fill(); ink(c);
    c.fillStyle = lin(c, 0, h - 100, 0, h - 76, [[0, '#d6dbef'], [1, '#5a6384']]); rr(c, 16, h - 100, 22, 24, 8); c.fill(); ink(c, 1.5);
    c.save(); c.shadowColor = '#5ee0ff'; c.shadowBlur = 12; c.fillStyle = '#7ff0ff'; rr(c, 24, h - 92, 13, 6, 3); c.fill(); c.restore();
  },
];
const GUN_DRAW = [
  (c, w, h) => { c.fillStyle = '#2a2d38'; rr(c, 0, h / 2 - 3, w - 4, 6, 2); c.fill(); c.fillStyle = '#555c70'; c.fillRect(4, h / 2 - 3, 8, 2); c.fillStyle = '#111'; c.fillRect(w - 6, h / 2 - 2, 6, 4); },
  (c, w, h) => { c.fillStyle = lin(c, 0, 0, 0, h, [[0, '#4a5070'], [1, '#1a1e2e']]); rr(c, 0, h / 2 - 4, w - 6, 8, 2); c.fill(); c.fillStyle = '#111'; c.fillRect(w - 10, h / 2 - 1.5, 10, 3); c.fillRect(12, h / 2 + 3, 5, 6); c.fillStyle = '#ff4d5a'; c.fillRect(18, h / 2 - 6, 6, 2); },
  (c, w, h) => {   // minigun
    c.fillStyle = lin(c, 0, 0, 0, h, [[0, '#ffe680'], [1, '#a8801a']]); rr(c, 0, h / 2 - 7, 16, 14, 4); c.fill(); ink(c);
    for (let i = 0; i < 3; i++) { c.fillStyle = lin(c, 0, 0, 0, h, [[0, '#9aa3c0'], [1, '#3a4058']]); c.fillRect(14, h / 2 - 6 + i * 4.2, w - 14, 3.4); }
    c.fillStyle = '#2a2d38'; c.fillRect(w - 6, h / 2 - 7, 3, 14); c.fillRect(24, h / 2 - 7, 3, 14);
  },
];
const TESLA_DRAW = [
  (c, w, h) => {
    c.fillStyle = lin(c, 0, h - 12, 0, h, [[0, '#4a4366'], [1, '#26223a']]); rr(c, 4, h - 12, w - 8, 12, 4); c.fill(); ink(c);
    for (let k = 0; k < 8; k++) { c.fillStyle = lin(c, 12, 0, w - 12, 0, [[0, '#8a5a24'], [0.5, k % 2 ? '#f0b866' : '#d9a050'], [1, '#7a4a1a']]); rr(c, 12, h - 20 - k * 6.4, w - 24, 6, 3); c.fill(); }
    c.fillStyle = '#7a7f94'; c.fillRect(w / 2 - 2, h - 82, 4, 16); c.fillStyle = '#a8aec8'; c.beginPath(); c.ellipse(w / 2, h - 68, 10, 3.5, 0, 0, 7); c.fill();
  },
  (c, w, h) => {
    c.fillStyle = lin(c, 0, h - 12, 0, h, [[0, '#4a4366'], [1, '#26223a']]); rr(c, 2, h - 12, w - 4, 12, 4); c.fill(); ink(c);
    [16, w - 16].forEach(cx => {
      for (let k = 0; k < 8; k++) { c.fillStyle = lin(c, cx - 9, 0, cx + 9, 0, [[0, '#8a5a24'], [0.5, k % 2 ? '#f0b866' : '#d9a050'], [1, '#7a4a1a']]); rr(c, cx - 9, h - 20 - k * 6.2, 18, 6, 3); c.fill(); }
      c.fillStyle = '#7a7f94'; c.fillRect(cx - 1.5, h - 82, 3, 14);
    });
    c.fillStyle = '#5a5f78'; c.fillRect(16, h - 56, w - 32, 4);
  },
  (c, w, h) => {
    c.fillStyle = lin(c, 0, h - 16, 0, h, [[0, '#5a5480'], [1, '#26223a']]); rr(c, 2, h - 16, w - 4, 16, 5); c.fill(); ink(c);
    c.fillStyle = lin(c, w / 2 - 6, 0, w / 2 + 6, 0, [[0, '#4a5070'], [0.5, '#b8bdd8'], [1, '#4a5070']]); c.fillRect(w / 2 - 6, h - 100, 12, 86);
    [h - 34, h - 58, h - 82].forEach((y, i) => {
      c.fillStyle = lin(c, 0, y - 5, 0, y + 5, [[0, '#ffd27a'], [1, '#a8601a']]); c.beginPath(); c.ellipse(w / 2, y, 22 - i * 4, 5.5, 0, 0, 7); c.fill(); ink(c);
      c.fillStyle = 'rgba(181,123,255,0.35)'; c.beginPath(); c.ellipse(w / 2, y, 22 - i * 4, 2, 0, 0, 7); c.fill();
    });
  },
];
const TESLA_ORBS = [[[0, -78]], [[-14, -84], [14, -84]], [[0, -106]]];
function drawOrb(c, w, h) {
  c.fillStyle = rad(c, w / 2, h / 2, 1, w / 2, [[0, '#ffffff'], [0.25, '#e8d6ff'], [0.55, 'rgba(197,139,255,0.55)'], [1, 'rgba(197,139,255,0)']]); c.fillRect(0, 0, w, h);
}
const SPRINK_DRAW = [
  (c, w, h) => { c.fillStyle = '#8a93ad'; c.fillRect(w / 2 - 3, 0, 6, 14); c.fillStyle = lin(c, 0, 12, 0, 24, [[0, '#eef2ff'], [1, '#8a93ad']]); rr(c, 6, 12, w - 12, 11, 5); c.fill(); ink(c); c.fillStyle = '#5ee0ff'; for (let k = -2; k <= 2; k++) c.fillRect(w / 2 + k * 7 - 1.5, 23, 3, 6); },
  (c, w, h) => {
    c.fillStyle = '#8a93ad'; c.fillRect(w / 2 - 3, 0, 6, 10);
    c.fillStyle = lin(c, 0, 8, 0, 30, [[0, '#ffffff'], [1, '#b8bfd6']]); rr(c, 4, 8, w - 8, 22, 10); c.fill(); ink(c);
    c.fillStyle = '#ffd84a'; c.fillRect(4, 16, w - 8, 4);
    c.fillStyle = '#5a6384'; rr(c, w / 2 - 6, 28, 12, 10, 3); c.fill(); c.fillStyle = '#d6f6ff'; c.fillRect(w / 2 - 4, 37, 8, 4);
  },
  (c, w, h) => {
    c.fillStyle = '#5a6384'; c.fillRect(w / 2 - 4, 0, 8, 8);
    c.fillStyle = lin(c, 0, 6, 0, 32, [[0, '#d6f6ff'], [0.5, '#3fb8e8'], [1, '#1a5a8a']]); rr(c, 3, 6, w - 6, 26, 10); c.fill(); ink(c, 1.4);
    c.save(); c.shadowColor = '#7fe6ff'; c.shadowBlur = 10; c.fillStyle = 'rgba(160,240,255,0.9)'; rr(c, 9, 12, w - 18, 7, 3); c.fill(); c.restore();
    c.fillStyle = '#e8fbff'; for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(6 + k * 9, 31); c.lineTo(9 + k * 9, 38); c.lineTo(12 + k * 9, 31); c.fill(); }
    glowDot(c, w / 2, 38, 4, '#7fe6ff', 12);
  },
];
const LASER_MOUNT_COL = [['#a24a5f', '#5a2030'], ['#a24a5f', '#5a2030'], ['#7a4ab8', '#3a1a68']];
function drawCeilMount(colA, colB) {
  return (c, w, h) => { c.fillStyle = '#5a6384'; c.fillRect(w / 2 - 5, 0, 10, 10); c.fillStyle = lin(c, 0, 8, 0, h, [[0, colA], [1, colB]]); rr(c, 4, 8, w - 8, h - 8, 9); c.fill(); ink(c, 1.3); c.fillStyle = 'rgba(255,255,255,0.25)'; rr(c, 8, 10, w - 16, 4, 2); c.fill(); };
}
const LASER_BARREL = [
  (c, w, h) => { c.fillStyle = lin(c, 0, 0, 0, h, [[0, '#eef2ff'], [1, '#7a84a6']]); rr(c, 0, h / 2 - 5, w - 4, 10, 4); c.fill(); ink(c); c.fillStyle = '#ff5a6e'; c.fillRect(w - 8, h / 2 - 3, 8, 6); },
  (c, w, h) => { [h / 2 - 6, h / 2 + 2].forEach(y => { c.fillStyle = lin(c, 0, y, 0, y + 6, [[0, '#eef2ff'], [1, '#7a84a6']]); rr(c, 0, y, w - 3, 6, 3); c.fill(); ink(c, 0.8); c.fillStyle = '#ff5a6e'; c.fillRect(w - 6, y + 1, 6, 4); }); c.fillStyle = '#5a6384'; rr(c, 0, h / 2 - 8, 14, 16, 4); c.fill(); },
  (c, w, h) => {
    c.fillStyle = lin(c, 0, 0, 0, h, [[0, '#d6c6ff'], [1, '#4a2a88']]); rr(c, 0, h / 2 - 8, w - 8, 16, 7); c.fill(); ink(c, 1.3);
    for (let i = 0; i < 4; i++) { c.save(); c.shadowColor = '#c58bff'; c.shadowBlur = 8; c.fillStyle = '#e0c8ff'; c.fillRect(12 + i * 9, h / 2 - 9, 3, 18); c.restore(); }
    glowDot(c, w - 5, h / 2, 5, '#c58bff', 12);
  },
];
const ROCKET_BASE = (c, w, h) => {
  c.fillStyle = lin(c, 0, h - 14, 0, h, [[0, '#4a5070'], [1, '#20243a']]); rr(c, 2, h - 14, w - 4, 14, 6); c.fill(); ink(c);
  c.fillStyle = '#2a2e40'; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(9 + i * 10, h - 7, 4, 0, 7); c.fill(); }
  c.fillStyle = lin(c, w / 2 - 6, 0, w / 2 + 6, 0, [[0, '#4a5070'], [0.5, '#9aa3c0'], [1, '#4a5070']]); c.fillRect(w / 2 - 6, h - 34, 12, 22);
};
const ROCKET_POD = [
  (c, w, h) => { c.fillStyle = lin(c, 0, 0, 0, h, [[0, '#6fcf7a'], [1, '#2a6a34']]); rr(c, 0, h / 2 - 9, w - 6, 18, 5); c.fill(); ink(c); c.fillStyle = '#111'; c.beginPath(); c.arc(w - 8, h / 2, 5, 0, 7); c.fill(); c.fillStyle = '#ff6a3d'; c.beginPath(); c.arc(w - 8, h / 2, 2.5, 0, 7); c.fill(); c.fillStyle = '#ffd84a'; c.fillRect(6, h / 2 - 9, 4, 18); },
  (c, w, h) => { c.fillStyle = lin(c, 0, 0, 0, h, [[0, '#6fcf7a'], [1, '#2a6a34']]); rr(c, 0, h / 2 - 12, w - 6, 24, 6); c.fill(); ink(c); [h / 2 - 5.5, h / 2 + 5.5].forEach(y => { c.fillStyle = '#111'; c.beginPath(); c.arc(w - 9, y, 4.5, 0, 7); c.fill(); c.fillStyle = '#ff6a3d'; c.beginPath(); c.arc(w - 9, y, 2.2, 0, 7); c.fill(); }); c.fillStyle = '#ffd84a'; c.fillRect(6, h / 2 - 12, 4, 24); },
  (c, w, h) => {
    c.fillStyle = lin(c, 0, 0, 0, h, [[0, '#3a4058'], [1, '#161a28']]); rr(c, 0, h / 2 - 14, w - 4, 28, 6); c.fill(); ink(c, 1.4);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const x = w - 22 + i * 11, y = h / 2 - 6 + j * 12; c.fillStyle = '#05060c'; c.beginPath(); c.arc(x, y, 4.5, 0, 7); c.fill(); c.fillStyle = '#ff6a3d'; c.beginPath(); c.arc(x, y, 2.4, 0, 7); c.fill(); }
    c.fillStyle = '#ffd84a'; for (let i = 0; i < 4; i++) c.fillRect(6 + i * 6, h / 2 - 14, 3, 28);
  },
];
const RAIL_BARREL = [
  (c, w, h) => { c.fillStyle = '#3a4058'; c.fillRect(0, h / 2 - 2, w, 4); [h / 2 - 6, h / 2 + 3].forEach(y => { c.fillStyle = lin(c, 0, y, 0, y + 3, [[0, '#d6dbef'], [1, '#6a7392']]); c.fillRect(6, y, w - 6, 3); }); for (let i = 0; i < 4; i++) { c.fillStyle = '#3fa8ff'; c.fillRect(12 + i * 14, h / 2 - 7, 3, 14); } },
  (c, w, h) => { c.fillStyle = '#2a2e40'; rr(c, 0, h / 2 - 8, 18, 16, 4); c.fill(); [h / 2 - 7, h / 2 + 3].forEach(y => { c.fillStyle = lin(c, 0, y, 0, y + 4, [[0, '#eef2ff'], [1, '#6a7392']]); c.fillRect(10, y, w - 10, 4); }); for (let i = 0; i < 5; i++) { c.save(); c.shadowColor = '#3fa8ff'; c.shadowBlur = 6; c.fillStyle = '#7fc8ff'; c.fillRect(20 + i * 12, h / 2 - 8, 3, 16); c.restore(); } },
  (c, w, h) => { c.fillStyle = lin(c, 0, 0, 0, h, [[0, '#ffe680'], [1, '#a8801a']]); rr(c, 0, h / 2 - 9, 22, 18, 5); c.fill(); ink(c); [h / 2 - 8, h / 2 + 4].forEach(y => { c.fillStyle = lin(c, 0, y, 0, y + 4, [[0, '#ffffff'], [1, '#8a93ad']]); c.fillRect(12, y, w - 12, 4); }); for (let i = 0; i < 6; i++) { c.save(); c.shadowColor = '#bfe6ff'; c.shadowBlur = 10; c.fillStyle = '#e6f6ff'; c.fillRect(24 + i * 11, h / 2 - 9, 3, 18); c.restore(); } glowDot(c, w - 4, h / 2, 4, '#9fe0ff', 12); },
];
const RAIL_MOUNT_COL = [['#4a6a9a', '#1a2a4a'], ['#3a5a9a', '#14224a'], ['#c8a040', '#6a4a10']];

// texture keys + layout for every defense and tier (used by the scene)
const TOWER_ART = {
  guard:     { body: [52, 104], gun: [[24, 10], [36, 12], [42, 16]], gunY: [-42, -44, -60], gunX: 4 },
  tesla:     { body: [[46, 88], [62, 92], [58, 112]] },
  sprinkler: { body: [60, 44] },
  laser:     { mount: [60, 30], barrel: [[46, 14], [50, 18], [62, 24]] },
  rocket:    { base: [58, 36], pod: [[44, 22], [46, 28], [50, 32]] },
  railgun:   { mount: [62, 30], barrel: [[80, 16], [88, 18], [96, 22]] },
};
function makeTowerTextures(scene) {
  for (let t = 0; t < 3; t++) {
    makeTex(scene, `guard_${t}`, 52, 104, GUARD_DRAW[t]);
    makeTex(scene, `gun_${t}`, ...TOWER_ART.guard.gun[t], GUN_DRAW[t]);
    makeTex(scene, `tesla_${t}`, ...TOWER_ART.tesla.body[t], TESLA_DRAW[t]);
    makeTex(scene, `sprinkler_${t}`, 60, 44, SPRINK_DRAW[t]);
    makeTex(scene, `lmount_${t}`, 60, 30, drawCeilMount(...LASER_MOUNT_COL[t]));
    makeTex(scene, `lbarrel_${t}`, ...TOWER_ART.laser.barrel[t], LASER_BARREL[t]);
    makeTex(scene, `rpod_${t}`, ...TOWER_ART.rocket.pod[t], ROCKET_POD[t]);
    makeTex(scene, `rmount_${t}`, 62, 30, drawCeilMount(...RAIL_MOUNT_COL[t]));
    makeTex(scene, `rbarrel_${t}`, ...TOWER_ART.railgun.barrel[t], RAIL_BARREL[t]);
  }
  makeTex(scene, 'rbase', 58, 36, ROCKET_BASE);
  makeTex(scene, 'orb', 34, 34, drawOrb);
}

// =============================================================== ROBOTS (face right, 4 walk frames)
const BOT_SIZE = { scuttler: [50, 42], runner: [42, 42], drone: [56, 38], brute: [70, 72], boss: [118, 124] };
function metalBody(c, x, y, w, h, light, mid, dark) { c.fillStyle = lin(c, x, y, x, y + h, [[0, light], [0.45, mid], [1, dark]]); }
const BOT_DRAW = {
  scuttler(c, w, h, f) {
    const p = f / 4 * Math.PI * 2;
    const leg = (hx, ph, col) => {
      const lift = Math.max(0, Math.sin(ph)) * 5, fx2 = hx + Math.cos(ph) * 6;
      c.strokeStyle = col; c.lineWidth = 3; c.lineCap = 'round';
      c.beginPath(); c.moveTo(hx, h - 18); c.lineTo((hx + fx2) / 2 + 2, h - 22 - lift); c.lineTo(fx2, h - 2 - lift); c.stroke();
    };
    [10, 24, 38].forEach((hx, i) => leg(hx, p + i * 2.1, '#1f3a14'));
    metalBody(c, 4, h - 36, 42, 24, '#d8ff9a', '#6fbf3a', '#2a5a18'); c.beginPath(); c.ellipse(25, h - 22, 21, 13, 0, Math.PI, 0); c.lineTo(46, h - 16); c.lineTo(4, h - 16); c.closePath(); c.fill(); ink(c, 1.4);
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(19, h - 29, 9, 3, -0.2, 0, 7); c.fill();
    c.fillStyle = '#163010'; c.fillRect(8, h - 19, 34, 3);
    c.fillStyle = '#0d0f1a'; rr(c, 30, h - 30, 16, 10, 4); c.fill();
    glowDot(c, 41, h - 25, 3.4, '#ff3048', 10);
    c.strokeStyle = '#2a5a18'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(20, h - 34); c.lineTo(16, h - 41); c.stroke(); glowDot(c, 16, h - 41, 1.6, '#ff3048', 5);
    [17, 31, 45].forEach((hx, i) => leg(hx - 4, p + i * 2.1 + Math.PI, '#3b6a24'));
  },
  runner(c, w, h, f) {
    const a = f / 4 * Math.PI;
    c.fillStyle = 'rgba(255,140,60,0.6)'; c.beginPath(); c.moveTo(6, h - 26); c.lineTo(-2 + (f % 2) * 3, h - 22); c.lineTo(6, h - 18); c.fill();
    c.fillStyle = '#161a28'; c.beginPath(); c.arc(20, h - 11, 11, 0, 7); c.fill();
    c.strokeStyle = '#8a93ad'; c.lineWidth = 1.8; for (let i = 0; i < 3; i++) { const aa = a + i * Math.PI / 3; c.beginPath(); c.moveTo(20 - Math.cos(aa) * 8, h - 11 - Math.sin(aa) * 8); c.lineTo(20 + Math.cos(aa) * 8, h - 11 + Math.sin(aa) * 8); c.stroke(); }
    c.fillStyle = '#ffd84a'; c.beginPath(); c.arc(20, h - 11, 3, 0, 7); c.fill();
    metalBody(c, 8, h - 40, 30, 26, '#fff3a0', '#ffc61a', '#a87800');
    c.beginPath(); c.moveTo(10, h - 18); c.lineTo(14, h - 34); c.lineTo(34, h - 40); c.lineTo(40, h - 28); c.lineTo(30, h - 16); c.closePath(); c.fill(); ink(c, 1.3);
    c.fillStyle = '#0d0f1a'; rr(c, 26, h - 38, 14, 8, 3); c.fill();
    glowDot(c, 36, h - 34, 3, '#ff3048', 9);
    c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(16, h - 32, 12, 2);
  },
  drone(c, w, h, f) {
    const blur = f % 2 ? 22 : 12;
    c.strokeStyle = '#5a6180'; c.lineWidth = 3; c.beginPath(); c.moveTo(10, 10); c.lineTo(22, 18); c.moveTo(w - 10, 10); c.lineTo(w - 22, 18); c.stroke();
    c.fillStyle = 'rgba(220,230,255,0.6)'; c.beginPath(); c.ellipse(10, 8, blur, 2.4, 0, 0, 7); c.ellipse(w - 10, 8, blur, 2.4, 0, 0, 7); c.fill();
    metalBody(c, 10, 12, w - 20, 18, '#d6f0ff', '#4aa3e8', '#1a4a88'); c.beginPath(); c.ellipse(w / 2, 22, w / 2 - 10, 9, 0, 0, 7); c.fill(); ink(c, 1.3);
    c.fillStyle = lin(c, 0, 10, 0, 20, [[0, '#eef8ff'], [1, '#5aa0d8']]); c.beginPath(); c.ellipse(w / 2, 16, 10, 7, 0, Math.PI, 0); c.fill(); ink(c);
    c.fillStyle = '#0d0f1a'; rr(c, w / 2 + 4, 20, 14, 7, 3); c.fill();
    glowDot(c, w / 2 + 13, 23.5, 3, '#ff3048', 9);
    c.fillStyle = '#2a2e40'; c.fillRect(w / 2 - 3, 30, 10, 3); c.fillRect(w / 2 + 4, 30, 3, 6);
    c.fillStyle = 'rgba(255,80,100,0.35)'; c.beginPath(); c.ellipse(w / 2, 32, 12, 3, 0, 0, 7); c.fill();
  },
  brute(c, w, h, f) {
    const p = f / 4 * Math.PI * 2, s1 = Math.sin(p), s2 = Math.sin(p + Math.PI);
    const legC = (x, s, col) => { c.fillStyle = col; rr(c, x + s * 5, h - 26 - Math.max(0, s) * 4, 14, 24, 4); c.fill(); ink(c); c.fillStyle = '#20243a'; rr(c, x + s * 5 - 2, h - 6 - Math.max(0, s) * 4, 19, 6, 2); c.fill(); };
    legC(20, s2, '#7a2a1a');
    c.fillStyle = '#6a2416'; rr(c, 8 + s2 * 3, h - 52, 12, 26, 5); c.fill(); ink(c);   // back arm
    metalBody(c, 10, h - 66, 48, 44, '#ffb38a', '#e0552a', '#7a2410'); rr(c, 10, h - 64, 46, 42, 10); c.fill(); ink(c, 1.6);
    c.fillStyle = 'rgba(255,255,255,0.3)'; rr(c, 15, h - 60, 30, 4, 2); c.fill();
    c.fillStyle = '#4a1a10'; c.fillRect(14, h - 34, 40, 3);
    glowDot(c, 33, h - 44, 5, '#ffa030', 16);
    metalBody(c, 22, h - 76, 26, 16, '#ffcca8', '#c84a22', '#6a200c'); rr(c, 24, h - 76, 24, 15, 5); c.fill(); ink(c);
    c.save(); c.shadowColor = '#ff3048'; c.shadowBlur = 10; c.fillStyle = '#ff5060'; c.fillRect(34, h - 71, 13, 3.5); c.restore();
    legC(34, s1, '#a8401e');
    metalBody(c, 40, h - 66, 26, 20, '#ffd0b8', '#b8461e', '#5a1a08'); c.beginPath(); c.ellipse(48, h - 58, 14, 11, 0, 0, 7); c.fill(); ink(c, 1.4);
    c.fillStyle = '#8a2c14'; rr(c, 50 + s1 * 3, h - 50, 13, 24, 5); c.fill(); ink(c);
    c.fillStyle = '#3a4058'; rr(c, 49 + s1 * 3, h - 30, 16, 12, 4); c.fill(); ink(c);
  },
  boss(c, w, h, f) {
    const p = f / 4 * Math.PI * 2, s1 = Math.sin(p), s2 = Math.sin(p + Math.PI);
    const leg = (x, s, col) => { c.fillStyle = col; rr(c, x + s * 7, h - 40 - Math.max(0, s) * 6, 22, 38, 6); c.fill(); ink(c, 1.4); c.fillStyle = '#ffd84a'; c.fillRect(x + s * 7, h - 26 - Math.max(0, s) * 6, 22, 3); c.fillStyle = '#1a1e2e'; rr(c, x + s * 7 - 4, h - 8 - Math.max(0, s) * 6, 30, 8, 3); c.fill(); };
    leg(28, s2, '#4a0f1e');
    metalBody(c, 10, h - 104, 96, 70, '#ff8aa0', '#a8102e', '#3a0410'); rr(c, 12, h - 104, 90, 68, 16); c.fill(); ink(c, 2);
    c.strokeStyle = '#ffd84a'; c.lineWidth = 2.5; rr(c, 16, h - 100, 82, 60, 13); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.25)'; rr(c, 22, h - 96, 50, 5, 2); c.fill();
    c.save(); c.shadowColor = '#ff40ff'; c.shadowBlur = 22; c.fillStyle = rad(c, 56, h - 70, 2, 16, [[0, '#ffffff'], [0.4, '#ff8aff'], [1, 'rgba(200,40,200,0.2)']]); c.beginPath(); c.arc(56, h - 70, 14, 0, 7); c.fill(); c.restore();
    // head with crown horns
    metalBody(c, 40, h - 124, 40, 26, '#ff9ab0', '#8a0c24', '#3a0410'); rr(c, 40, h - 124, 40, 24, 8); c.fill(); ink(c, 1.6);
    c.fillStyle = '#ffd84a'; c.beginPath(); c.moveTo(40, h - 118); c.lineTo(34, h - 136 + 12); c.lineTo(46, h - 122); c.lineTo(60, h - 136 + 6); c.lineTo(74, h - 122); c.lineTo(86, h - 124); c.lineTo(80, h - 118); c.closePath(); c.fill(); ink(c);
    glowDot(c, 62, h - 112, 3.6, '#ff3048', 12); glowDot(c, 73, h - 112, 3.6, '#ff3048', 12);
    leg(64, s1, '#7a1428');
    // cannon arm
    metalBody(c, 78, h - 92, 40, 22, '#d6dbef', '#5a6384', '#20243a'); rr(c, 80, h - 90, 36, 20, 6); c.fill(); ink(c, 1.4);
    c.fillStyle = '#05060c'; c.beginPath(); c.arc(114, h - 80, 6, 0, 7); c.fill(); glowDot(c, 114, h - 80, 3, '#ff40ff', 10);
    metalBody(c, 2, h - 98, 22, 24, '#ff8aa0', '#a8102e', '#3a0410'); c.beginPath(); c.arc(14, h - 86, 13, 0, 7); c.fill(); ink(c, 1.4);
  },
};
function makeRobotTextures(scene) {
  Object.keys(BOT_SIZE).forEach(type => {
    for (let f = 0; f < 4; f++) makeTex(scene, `bot_${type}_${f}`, BOT_SIZE[type][0], BOT_SIZE[type][1], (c, w, h) => BOT_DRAW[type](c, w, h, f));
  });
}

// =============================================================== STREET + SKY EXTRAS
function drawCar(body, dark, kind) {
  return (c, w, h) => {   // 104 x 40, faces right
    const x = 4, cw = w - 8, b = h - 8;
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(w / 2, h - 3, cw / 2, 3.5, 0, 0, 7); c.fill();
    if (kind === 'van') { c.fillStyle = lin(c, 0, 4, 0, b, [[0, body], [1, dark]]); rr(c, x, 4, cw, b - 4, 7); c.fill(); ink(c, 1.4); c.fillStyle = lin(c, 0, 8, 0, 20, [[0, '#cfefff'], [1, '#5a9ad8']]); rr(c, x + cw - 24, 8, 18, 12, 3); c.fill(); }
    else if (kind === 'sports') {
      c.fillStyle = lin(c, 0, 14, 0, b, [[0, body], [1, dark]]); c.beginPath(); c.moveTo(x, b); c.lineTo(x + 6, 20); c.lineTo(x + 34, 12); c.lineTo(x + 62, 12); c.lineTo(x + cw, 22); c.lineTo(x + cw, b); c.closePath(); c.fill(); ink(c, 1.4);
      c.fillStyle = lin(c, 0, 13, 0, 21, [[0, '#cfefff'], [1, '#5a9ad8']]); c.beginPath(); c.moveTo(x + 36, 14); c.lineTo(x + 60, 14); c.lineTo(x + 74, 21); c.lineTo(x + 30, 21); c.closePath(); c.fill();
    } else {
      c.fillStyle = lin(c, 0, 18, 0, b, [[0, body], [1, dark]]); rr(c, x, 18, cw, b - 18, 7); c.fill(); ink(c, 1.4);
      c.fillStyle = lin(c, 0, 4, 0, 20, [[0, body], [1, dark]]); rr(c, x + 20, 4, cw - 42, 18, 8); c.fill(); ink(c, 1.2);
      c.fillStyle = lin(c, 0, 7, 0, 19, [[0, '#cfefff'], [1, '#5a9ad8']]); rr(c, x + 24, 7, (cw - 52) / 2, 12, 3); c.fill(); rr(c, x + 28 + (cw - 52) / 2, 7, (cw - 52) / 2, 12, 3); c.fill();
    }
    c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(x + 6, 21, cw - 12, 2);
    if (kind === 'police') { c.fillStyle = '#1a1e2e'; c.fillRect(x + 30, 26, cw - 60, 6); c.fillStyle = '#fff'; c.font = 'bold 6px sans-serif'; c.textAlign = 'center'; c.fillText('POLICE', w / 2, 31); c.fillStyle = '#ff3b4e'; c.fillRect(w / 2 - 9, 0, 8, 4); c.fillStyle = '#3b7bff'; c.fillRect(w / 2 + 1, 0, 8, 4); }
    if (kind === 'taxi') { c.fillStyle = '#111'; rr(c, w / 2 - 8, 0, 16, 5, 2); c.fill(); c.fillStyle = '#111'; for (let i = 0; i < 8; i++) c.fillRect(x + 8 + i * 11, 28, 5, 3); }
    c.fillStyle = '#fff6c8'; rr(c, w - 7, 22, 4, 6, 2); c.fill();
    c.fillStyle = '#ff4d5a'; rr(c, x, 22, 3, 6, 1); c.fill();
    [x + 20, x + cw - 20].forEach(wx => { c.fillStyle = '#111'; c.beginPath(); c.arc(wx, b, 8, 0, 7); c.fill(); c.fillStyle = lin(c, 0, b - 5, 0, b + 5, [[0, '#d6dbef'], [1, '#5a6384']]); c.beginPath(); c.arc(wx, b, 4, 0, 7); c.fill(); });
  };
}
const CARS = [['#e85d5d', '#8a2a30', 'car'], ['#ffcc33', '#b88a10', 'taxi'], ['#f3f3f7', '#8a93ad', 'police'], ['#4a9fe8', '#1a4a88', 'car'], ['#6fcf7a', '#2a6a34', 'van'], ['#b07ae8', '#4a2a88', 'sports']];

function drawHeadBeam(c, w, h) { c.fillStyle = lin(c, 0, 0, w, 0, [[0, 'rgba(255,245,200,0.55)'], [1, 'rgba(255,245,200,0)']]); c.beginPath(); c.moveTo(0, h / 2 - 2); c.lineTo(w, 0); c.lineTo(w, h); c.lineTo(0, h / 2 + 2); c.fill(); }
function drawHeli(fr) {
  return (c, w, h) => {   // 110 x 46 news helicopter, faces right
    c.fillStyle = 'rgba(220,230,255,0.55)'; c.fillRect(fr ? 6 : 22, 3, fr ? w - 12 : w - 44, 2.5);
    c.fillStyle = '#5a6180'; c.fillRect(w / 2 - 2, 4, 4, 9);
    c.fillStyle = lin(c, 0, 12, 0, 38, [[0, '#eef2ff'], [1, '#6a7392']]); c.beginPath(); c.ellipse(w / 2 + 12, 26, 28, 13, 0, 0, 7); c.fill(); ink(c, 1.3);
    c.fillRect(6, 22, w / 2, 6); c.fillStyle = '#8a93ad'; c.fillRect(2, 14, 6, 14);
    c.fillStyle = lin(c, 0, 16, 0, 30, [[0, '#cfefff'], [1, '#3a7ab8']]); c.beginPath(); c.ellipse(w / 2 + 26, 24, 12, 8, 0, -1.2, 1.4); c.fill();
    c.fillStyle = '#ffd84a'; c.font = 'bold 7px sans-serif'; c.fillText('NEWS 7', w / 2 - 4, 30);
    c.fillStyle = '#3a4058'; c.fillRect(w / 2, 38, 30, 2.5); c.fillRect(w / 2 + 6, 34, 2, 5); c.fillRect(w / 2 + 22, 34, 2, 5);
    c.fillStyle = fr ? '#ff3b4e' : '#5a2030'; c.beginPath(); c.arc(4, 14, 2, 0, 7); c.fill();
  };
}
function drawSpot(c, w, h) { c.fillStyle = lin(c, 0, 0, 0, h, [[0, 'rgba(255,250,220,0.45)'], [1, 'rgba(255,250,220,0)']]); c.beginPath(); c.moveTo(w / 2 - 3, 0); c.lineTo(w / 2 + 3, 0); c.lineTo(w, h); c.lineTo(0, h); c.fill(); }
function drawMissile(c, w, h) { c.fillStyle = lin(c, 0, 0, 0, h, [[0, '#eef2ff'], [1, '#6a7392']]); rr(c, 2, 1, w - 6, h - 2, 3); c.fill(); c.fillStyle = '#ff4d5a'; c.beginPath(); c.moveTo(w - 5, 1); c.lineTo(w, h / 2); c.lineTo(w - 5, h - 1); c.fill(); c.fillStyle = '#5a6384'; c.fillRect(0, 0, 4, h); }
function drawGear(c, w, h) { c.fillStyle = '#8a93ad'; c.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = i % 2 ? w / 2 : w / 2 - 2.5; c.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } c.fill(); c.fillStyle = '#3a4058'; c.beginPath(); c.arc(w / 2, h / 2, w / 6, 0, 7); c.fill(); }
function drawPlate(c, w, h) { c.fillStyle = lin(c, 0, 0, w, h, [[0, '#d6dbef'], [1, '#5a6384']]); c.beginPath(); c.moveTo(0, 2); c.lineTo(w, 0); c.lineTo(w - 2, h); c.lineTo(2, h - 2); c.fill(); }
function drawPowerOrb(icon, col) {
  return (c, w, h) => {
    const hx = '#' + col.toString(16).padStart(6, '0');
    c.fillStyle = rad(c, w / 2, h / 2, 4, w / 2, [[0, hx], [0.55, hx + '66'], [1, hx + '00']]); c.fillRect(0, 0, w, h);
    c.fillStyle = lin(c, 0, 10, 0, h - 10, [[0, 'rgba(255,255,255,0.95)'], [1, 'rgba(230,236,255,0.85)']]); c.beginPath(); c.arc(w / 2, h / 2, w * 0.3, 0, 7); c.fill();
    c.lineWidth = 2.5; c.strokeStyle = hx; c.stroke();
    c.font = `${Math.round(w * 0.34)}px -apple-system, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(icon, w / 2, h / 2 + 1);
  };
}
function drawCard(colA, colB, border) {
  return (c, w, h) => {
    c.fillStyle = lin(c, 0, 0, 0, h, [[0, colA], [1, colB]]); rr(c, 1, 1, w - 2, h - 2, 12); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.07)'; rr(c, 3, 3, w - 6, h * 0.42, 10); c.fill();
    c.lineWidth = 2; c.strokeStyle = border; rr(c, 1, 1, w - 2, h - 2, 12); c.stroke();
  };
}

const FX_FILES = ['circle_05', 'circle_02', 'smoke_07', 'fire_01', 'star_04', 'muzzle_02', 'spark_02', 'light_01', 'scorch_02'];

function makeAllTextures(scene) {
  makeTex(scene, 'facade', INNER, FH - 10, drawFacade);
  makeTex(scene, 'seclock', SEC_W - 4, FH - 19, drawSectionLock);
  makeTowerTextures(scene);
  makeRobotTextures(scene);
  CARS.forEach((k, i) => makeTex(scene, 'car' + i, 104, 40, drawCar(k[0], k[1], k[2])));
  makeTex(scene, 'headbeam', 90, 30, drawHeadBeam);
  makeTex(scene, 'heli0', 110, 46, drawHeli(0)); makeTex(scene, 'heli1', 110, 46, drawHeli(1));
  makeTex(scene, 'spot', 120, 300, drawSpot, 1);
  makeTex(scene, 'missile', 18, 7, drawMissile);
  makeTex(scene, 'gear', 10, 10, drawGear); makeTex(scene, 'plate', 9, 6, drawPlate);
  Object.keys(POWERUPS).forEach(k => makeTex(scene, 'pu_' + k, 56, 56, drawPowerOrb(POWERUPS[k].icon, POWERUPS[k].color)));
  makeTex(scene, 'card', 170, 54, drawCard('#232a48', '#151a30', '#2e3656'));
  makeTex(scene, 'cardSel', 170, 54, drawCard('#3a4a86', '#222c58', '#ffd84a'));
  makeTex(scene, 'cardLock', 170, 54, drawCard('#171b2e', '#10142a', '#232a44'));
  makeTex(scene, 'drop', 3, 7, (c, w, h) => { c.fillStyle = '#bff4ff'; rr(c, 0, 0, w, h, w / 2); c.fill(); });
  makeTex(scene, 'snow', 5, 5, (c, w, h) => { c.fillStyle = rad(c, w / 2, h / 2, 0, w / 2, [[0, '#ffffff'], [1, 'rgba(255,255,255,0)']]); c.fillRect(0, 0, w, h); });
}
