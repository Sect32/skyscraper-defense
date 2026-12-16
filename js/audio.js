// ===================== SOUND (jsfxr effects + a tiny chiptune loop) =====================
const Sound = {
  ctx: null, master: null, sfxGain: null, musicGain: null, buffers: {}, last: {},
  musicOn: true, sfxOn: true, musicTimer: null,

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    // iPhone: let game sound play even when the ring/silent switch is on (iOS 17+)
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = 0.9; this.master.connect(this.ctx.destination);
    this.sfxGain = this.ctx.createGain(); this.sfxGain.connect(this.master);
    this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = 0.5; this.musicGain.connect(this.master);
    try { this.load(); } catch (e) { console.warn('sfx', e); }
    try { const s = JSON.parse(localStorage.getItem('skyscraper-audio')); if (s) { this.musicOn = s.music; this.sfxOn = s.sfx; } } catch (e) {}
    try { this.loadKenney(); } catch (e) { console.warn('kenney audio', e); }
    if (this.musicOn) this.startMusic();
  },

  // Kenney Sci-fi Sounds + Music Jingles (CC0). They replace the jsfxr versions once loaded.
  vol: { rocket: 0.35, rail: 0.6, freeze: 0.7, strike: 0.9, pickup: 0.7, shoot: 0.35, zap: 0.4, laser: 0.4, boom: 0.5, bigboom: 0.9, hurt: 0.6, place: 0.35, wave: 0.7, level: 0.7, floor: 0.8, gameover: 0.8, win: 0.8 },
  loadKenney() {
    const files = { shoot: 3, zap: 3, laser: 3, boom: 3, hurt: 3, bigboom: 1, place: 1, rocket: 2, rail: 1, freeze: 1, strike: 1, pickup: 1 };
    const jingles = ['wave', 'level', 'floor', 'gameover', 'win'];
    const get = (url, name) => fetch(url).then(r => r.arrayBuffer()).then(data => new Promise((ok, bad) => this.ctx.decodeAudioData(data, ok, bad)))
      .then(buf => { (this.kenney[name] = this.kenney[name] || []).push(buf); }).catch(() => {});
    this.kenney = {};
    Object.keys(files).forEach(n => { for (let i = 0; i < files[n]; i++) get(`assets/sfx/${n}${i}.mp3`, n); });
    jingles.forEach(n => get(`assets/music/${n}.mp3`, n));
  },

  load() {
    const S = window.jsfxr && window.jsfxr.sfxr;
    if (!S) return;
    const make = (name, preset, tweak) => {
      const list = [];
      for (let i = 0; i < 3; i++) {
        const p = S.generate(preset, { sound_vol: 0.25 });
        if (tweak) tweak(p);
        p.p_freq_limit = Math.min(p.p_freq_limit || 0, p.p_base_freq * 0.5);
        try {
          const src = S.toWebAudio(p, this.ctx);
          if (src && src.buffer && src.buffer.length > 0) list.push(src.buffer);
        } catch (e) { /* skip a dud variant */ }
      }
      this.buffers[name] = list;
    };
    make('shoot', 'laserShoot', p => { p.p_env_decay = 0.08; p.p_base_freq = 0.55 + Math.random() * 0.1; p.sound_vol = 0.09; });
    make('zap', 'laserShoot', p => { p.wave_type = 1; p.p_base_freq = 0.3; p.p_freq_ramp = -0.1; p.p_env_decay = 0.18; p.p_vib_strength = 0.5; p.p_vib_speed = 0.6; p.sound_vol = 0.12; });
    make('laser', 'laserShoot', p => { p.wave_type = 2; p.p_env_sustain = 0.12; p.sound_vol = 0.12; });
    make('boom', 'explosion', p => { p.sound_vol = 0.14; p.p_env_decay = 0.2; });
    make('bigboom', 'explosion', p => { p.sound_vol = 0.3; p.p_env_decay = 0.5; p.p_base_freq = 0.1; });
    make('coin', 'pickupCoin', p => { p.sound_vol = 0.08; });
    make('place', 'blipSelect', p => { p.sound_vol = 0.18; });
    make('power', 'powerUp', p => { p.sound_vol = 0.2; });
    make('hurt', 'hitHurt', p => { p.sound_vol = 0.3; });
    make('honk', 'blipSelect', p => { p.wave_type = 0; p.p_base_freq = 0.28; p.p_env_attack = 0; p.p_env_sustain = 0.18; p.p_env_decay = 0.1; p.p_freq_ramp = 0; p.p_duty = 0.3; p.sound_vol = 0.1; });
    make('click', 'blipSelect', p => { p.sound_vol = 0.1; p.p_base_freq = 0.7; });
  },

  play(name, minGap = 60) {
    if (!this.ctx || !this.sfxOn) return;
    const k = this.kenney && this.kenney[name];
    const list = k && k.length ? k : this.buffers[name]; if (!list || !list.length) return;
    const now = performance.now();
    if (this.last[name] && now - this.last[name] < minGap) return;
    this.last[name] = now;
    const src = this.ctx.createBufferSource();
    src.buffer = list[Math.floor(Math.random() * list.length)];
    if (k && k.length && this.vol[name]) {
      const g = this.ctx.createGain(); g.gain.value = this.vol[name];
      src.connect(g); g.connect(this.sfxGain);
      if (['wave', 'level', 'floor', 'gameover', 'win'].includes(name)) this.duck();
    } else src.connect(this.sfxGain);
    src.start();
  },

  save() { try { localStorage.setItem('skyscraper-audio', JSON.stringify({ music: this.musicOn, sfx: this.sfxOn })); } catch (e) {} },
  toggleMusic() { this.musicOn = !this.musicOn; this.musicOn ? this.startMusic() : this.stopMusic(); this.save(); },
  toggleSfx() { this.sfxOn = !this.sfxOn; this.save(); },

  // ---- music: A minor groove, bass + arpeggio, scheduled ahead of time ----
  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    const chords = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]; // Am F C G
    const stepLen = 60 / 112 / 2; // eighth notes at 112 bpm
    let step = 0, next = this.ctx.currentTime + 0.1;
    const note = (midi, t, len, type, vol) => {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type; o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g); g.connect(this.musicGain); o.start(t); o.stop(t + len + 0.05);
    };
    this.musicTimer = setInterval(() => {
      while (next < this.ctx.currentTime + 0.25) {
        const bar = Math.floor(step / 8) % 4, s = step % 8, ch = chords[bar];
        if (s % 2 === 0) note(ch[0] - 24, next, stepLen * 1.8, 'triangle', 0.16);
        const arp = [0, 1, 2, 1, 0, 2, 1, 2][s];
        note(ch[arp] + 12, next, stepLen * 0.9, 'square', 0.025);
        if (s === 4) note(ch[2] + 12, next, stepLen * 3, 'sine', 0.03);
        next += stepLen; step++;
      }
    }, 80);
  },
  duck() {   // dip the background music while a jingle plays
    if (!this.musicGain) return;
    const t = this.ctx.currentTime, g = this.musicGain.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0.12, t + 0.05); g.linearRampToValueAtTime(0.5, t + 1.6);
  },
  stopMusic() { clearInterval(this.musicTimer); this.musicTimer = null; },
};

// iPhone browsers (Safari, Firefox, Chrome all use WebKit) only start audio from a
// finished tap (touchend/click), not from touchstart, so unlock it here.
(function () {
  const unlock = () => {
    Sound.init();
    const c = Sound.ctx; if (!c) return;
    if (c.state !== 'running') c.resume();
    try { const b = c.createBuffer(1, 1, 22050), s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0); } catch (e) {}
    if (c.state === 'running') ['touchend', 'click', 'keydown'].forEach(ev => document.removeEventListener(ev, unlock, true));
  };
  ['touchend', 'click', 'keydown'].forEach(ev => document.addEventListener(ev, unlock, true));
})();
