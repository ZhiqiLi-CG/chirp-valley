// 啾啾谷 audio: WebAudio synthesized sfx + original looping music. No external files.
const N = null;
const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  pent: [0, 2, 4, 7, 9],
  minor: [0, 2, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  mixo: [0, 2, 4, 5, 7, 9, 10],
};

// Each track: 4 bars x 8 eighth-notes. mel = scale degrees (null = rest).
// bass/perc patterns are per bar (8 chars). roots = chord root degree per bar.
const TRACKS = {
  town: {
    bpm: 112, root: 60, scale: 'major', lead: 'triangle', swing: 0,
    mel: [4, N, 2, 4, 5, N, 4, 2, 0, N, 2, N, 4, N, N, N, 5, N, 4, 5, 7, N, 5, 4, 2, N, 4, N, 0, N, N, N],
    roots: [0, 3, 4, 0], bass: 'r.f.r.f.', perc: 'k.h.s.h.', pad: true,
  },
  farm: {
    bpm: 88, root: 57, scale: 'pent', lead: 'sine', swing: 0.12,
    mel: [0, N, 2, N, 4, N, 3, N, 2, N, 0, N, 1, N, N, N, 3, N, 4, N, 5, N, 4, N, 2, N, 1, N, 0, N, N, N],
    roots: [0, 0, 2, 0], bass: 'r...f...', perc: 'k...h...', pad: false,
  },
  home: {
    bpm: 72, root: 62, scale: 'major', lead: 'sine', swing: 0,
    mel: [N, N, 4, N, N, 2, N, N, 0, N, N, N, 2, N, N, N, N, N, 5, N, N, 4, N, N, 2, N, N, N, 0, N, N, N],
    roots: [0, 5, 3, 4], bass: 'r.......', perc: '........', pad: true,
  },
  forest: {
    bpm: 84, root: 55, scale: 'lydian', lead: 'triangle', swing: 0.08,
    mel: [N, 2, N, 4, 6, N, 4, N, 5, N, N, 4, 2, N, N, N, N, 4, N, 6, 8, N, 7, N, 6, N, 4, N, 2, N, N, N],
    roots: [0, 1, 0, 4], bass: 'r...f...', perc: '..h...h.', pad: true,
  },
  beach: {
    bpm: 100, root: 64, scale: 'mixo', lead: 'triangle', swing: 0.18,
    mel: [2, N, 4, 5, 4, N, 2, N, 0, N, 2, N, 4, N, N, 2, 5, N, 7, 5, 4, N, 2, N, 4, N, 2, 0, N, N, N, N],
    roots: [0, 0, 3, 4], bass: 'r..f..r.', perc: 'k..hk.h.', pad: false,
  },
  shop: {
    bpm: 128, root: 65, scale: 'major', lead: 'square', swing: 0.1,
    mel: [4, 4, N, 2, 4, N, 5, N, 7, N, 5, 4, 2, N, N, N, 0, 2, 4, N, 2, 4, 5, N, 4, 2, 0, N, 1, N, N, N],
    roots: [0, 3, 0, 4], bass: 'r.fr.fr.', perc: 'k.hsk.hs', pad: false,
  },
  minigame: {
    bpm: 148, root: 62, scale: 'dorian', lead: 'square', swing: 0,
    mel: [0, 2, 4, 2, 5, 4, 2, 0, 1, 3, 5, 3, 6, 5, 3, 1, 0, 2, 4, 7, 6, 4, 2, 4, 5, 3, 1, 3, 4, 2, 0, N],
    roots: [0, 3, 4, 0], bass: 'rrfrrfrf', perc: 'khshkhsh', pad: false,
  },
  night: {
    bpm: 64, root: 57, scale: 'minor', lead: 'sine', swing: 0,
    mel: [N, N, 4, N, N, N, 2, N, 0, N, N, N, 2, N, N, N, N, N, 4, N, N, 5, N, N, 4, N, N, N, N, N, N, N],
    roots: [0, 5, 3, 4], bass: 'r.......', perc: '....h...', pad: true,
  },
};

const DEFAULT_VOL = { music: 0.5, sfx: 0.7 };

export default function install(game) {
  let ctx = null, master = null, musicBus = null, sfxBus = null, noiseBuf = null;
  let started = false;
  let wanted = null;            // last requested track id
  let cur = null;               // {id, gain, step, next, spb}
  let olds = [];                // fading-out tracks
  let timer = null;
  let pendingSfx = 0;
  const vol = { ...DEFAULT_VOL };
  let saved = null;
  try { saved = game.mod?.('audio', DEFAULT_VOL); } catch (e) { saved = null; }
  if (saved) {
    if (typeof saved.music === 'number') vol.music = saved.music;
    if (typeof saved.sfx === 'number') vol.sfx = saved.sfx;
  }

  const clamp = (v) => Math.max(0, Math.min(1, +v || 0));
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function degToMidi(tr, d) {
    const sc = SCALES[tr.scale], n = sc.length;
    const o = Math.floor(d / n), i = ((d % n) + n) % n;
    return tr.root + 12 * o + sc[i];
  }

  function ensureCtx() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.9;
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp); comp.connect(ctx.destination);
      musicBus = ctx.createGain(); musicBus.gain.value = vol.music * 0.5; musicBus.connect(master);
      sfxBus = ctx.createGain(); sfxBus.gain.value = vol.sfx; sfxBus.connect(master);
      const len = ctx.sampleRate;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ctx = null; }
    return ctx;
  }

  // ---------- primitives ----------
  function tone(dest, t, freq, dur, type, v, opts = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (opts.to) o.frequency.exponentialRampToValueAtTime(Math.max(20, opts.to), t + dur);
    const a = opts.attack ?? 0.008;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, a + 0.02));
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dest, t, dur, v, freq, ftype, opts = {}) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = ftype || 'bandpass';
    f.frequency.setValueAtTime(freq || 3000, t);
    if (opts.to) f.frequency.exponentialRampToValueAtTime(opts.to, t + dur);
    f.Q.value = opts.q ?? 1;
    const g = ctx.createGain();
    const a = opts.attack ?? 0.004;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }

  // ---------- sfx ----------
  const SFX = {
    click: (b, t) => tone(b, t, 900, 0.05, 'square', 0.07, { to: 600 }),
    pop: (b, t) => tone(b, t, 300, 0.12, 'sine', 0.3, { to: 800 }),
    coin: (b, t) => { tone(b, t, 988, 0.08, 'square', 0.08); tone(b, t + 0.07, 1319, 0.25, 'square', 0.08); },
    plant: (b, t) => { noise(b, t, 0.12, 0.25, 500, 'lowpass'); tone(b, t, 160, 0.12, 'sine', 0.25, { to: 90 }); },
    water: (b, t) => { for (let i = 0; i < 5; i++) noise(b, t + i * 0.06, 0.1, 0.12, 2500 + i * 300, 'bandpass', { q: 4 }); },
    harvest: (b, t) => { tone(b, t, 400, 0.1, 'triangle', 0.25, { to: 700 }); tone(b, t + 0.09, 600, 0.12, 'triangle', 0.25, { to: 1000 }); noise(b, t, 0.06, 0.12, 4000, 'highpass'); },
    splash: (b, t) => { noise(b, t, 0.4, 0.3, 1800, 'bandpass', { to: 500, q: 0.8 }); tone(b, t, 500, 0.15, 'sine', 0.15, { to: 150 }); },
    bite: (b, t) => { tone(b, t, 700, 0.06, 'square', 0.1); tone(b, t + 0.09, 700, 0.06, 'square', 0.1); tone(b, t + 0.18, 900, 0.1, 'square', 0.1); },
    success: (b, t) => [523, 659, 784, 1047].forEach((f, i) => tone(b, t + i * 0.09, f, 0.25, 'triangle', 0.22)),
    fail: (b, t) => { tone(b, t, 330, 0.18, 'sawtooth', 0.1, { to: 250 }); tone(b, t + 0.16, 220, 0.3, 'sawtooth', 0.1, { to: 150 }); },
    step: (b, t) => noise(b, t, 0.05, 0.1 + Math.random() * 0.04, 700 + Math.random() * 300, 'bandpass', { q: 1.5 }),
    open: (b, t) => tone(b, t, 400, 0.14, 'triangle', 0.2, { to: 800 }),
    close: (b, t) => tone(b, t, 700, 0.12, 'triangle', 0.2, { to: 350 }),
    levelup: (b, t) => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(b, t + i * 0.1, f, i === 6 ? 0.6 : 0.2, 'square', 0.1)),
    chirp: (b, t) => {
      const base = 1800 + Math.random() * 600;
      tone(b, t, base, 0.07, 'sine', 0.2, { to: base * 1.5 });
      tone(b, t + 0.09, base * 1.3, 0.09, 'sine', 0.2, { to: base * 1.8 });
    },
    cook: (b, t) => { noise(b, t, 0.5, 0.2, 5000, 'highpass'); tone(b, t + 0.45, 1500, 0.3, 'sine', 0.2); },
  };

  function sfx(name) {
    try {
      if (!ctx) { pendingSfx = 0; return; }
      if (ctx.state === 'suspended') ctx.resume?.();
      const t = ctx.currentTime + 0.005;
      (SFX[name] || SFX.click)(sfxBus, t);
    } catch (e) { /* never throw */ }
  }

  // ---------- music ----------
  function scheduleNote(tr, bus, t, m, dur, type, v) {
    tone(bus, t, mtof(m), dur, type, v, { attack: type === 'sine' ? 0.02 : 0.01 });
  }

  function scheduleStep(c, t) {
    const tr = c.tr, step = c.step, bar = (step >> 3) & 3, k = step & 7;
    const spb = c.spb;
    // melody
    const d = tr.mel[step % 32];
    if (d !== null && d !== undefined) {
      scheduleNote(tr, c.gain, t, degToMidi(tr, d) + 12, spb * 1.6, tr.lead, tr.lead === 'square' ? 0.07 : 0.17);
    }
    // bass
    const root = tr.roots[bar], bc = tr.bass[k];
    if (bc && bc !== '.') {
      let dd = root - 7;
      if (bc === 'f') dd += 4;
      if (bc === 'o') dd += 7;
      scheduleNote(tr, c.gain, t, degToMidi(tr, dd), spb * 1.8, 'triangle', 0.22);
    }
    // pad on bar start
    if (tr.pad && k === 0) {
      [0, 2, 4].forEach((o) => scheduleNote(tr, c.gain, t, degToMidi(tr, root + o), spb * 7.5, 'sine', 0.05));
    }
    // percussion
    const p = tr.perc[k];
    if (p === 'k') tone(c.gain, t, 120, 0.15, 'sine', 0.3, { to: 45 });
    else if (p === 's') noise(c.gain, t, 0.1, 0.1, 2200, 'bandpass', { q: 0.7 });
    else if (p === 'h') noise(c.gain, t, 0.04, 0.05, 8000, 'highpass');
  }

  function pump() {
    if (!ctx || ctx.state !== 'running') return;
    const c = cur;
    if (c) {
      const horizon = ctx.currentTime + 0.3;
      let guard = 0;
      while (c.next < horizon && guard++ < 16) {
        const sw = (c.step & 1) ? c.tr.swing * c.spb : 0;
        scheduleStep(c, c.next + sw);
        c.step++;
        c.next += c.spb;
      }
    }
    const now = ctx.currentTime;
    olds = olds.filter((o) => {
      if (now > o.end) { try { o.gain.disconnect(); } catch (e) {} return false; }
      return true;
    });
    if (!cur && !olds.length && timer) { clearInterval(timer); timer = null; }
  }

  function ensureTimer() { if (!timer) timer = setInterval(pump, 60); }

  function startTrack(id) {
    const tr = TRACKS[id];
    if (!tr || !ctx) return;
    const now = ctx.currentTime;
    if (cur) {
      cur.gain.gain.cancelScheduledValues(now);
      cur.gain.gain.setValueAtTime(cur.gain.gain.value, now);
      cur.gain.gain.linearRampToValueAtTime(0, now + 1.2);
      olds.push({ gain: cur.gain, end: now + 1.5 });
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(1, now + 1.2);
    g.connect(musicBus);
    cur = { id, tr, gain: g, step: 0, next: now + 0.08, spb: 60 / tr.bpm / 2 };
    ensureTimer();
  }

  function playMusic(id) {
    try {
      wanted = id;
      if (!ctx || !started) return;
      if (!TRACKS[id]) return;
      if (cur && cur.id === id) return;
      startTrack(id);
    } catch (e) { /* never throw */ }
  }

  function stopMusic() {
    try {
      wanted = null;
      if (!ctx || !cur) return;
      const now = ctx.currentTime;
      cur.gain.gain.cancelScheduledValues(now);
      cur.gain.gain.setValueAtTime(cur.gain.gain.value, now);
      cur.gain.gain.linearRampToValueAtTime(0, now + 0.8);
      olds.push({ gain: cur.gain, end: now + 1 });
      cur = null;
    } catch (e) { /* never throw */ }
  }

  function setVolume(v = {}) {
    try {
      if (v.music !== undefined) vol.music = clamp(v.music);
      if (v.sfx !== undefined) vol.sfx = clamp(v.sfx);
      if (saved) { saved.music = vol.music; saved.sfx = vol.sfx; game.save?.(); }
      if (ctx) {
        const t = ctx.currentTime;
        musicBus.gain.setTargetAtTime(vol.music * 0.5, t, 0.03);
        sfxBus.gain.setTargetAtTime(vol.sfx, t, 0.03);
      }
    } catch (e) { /* never throw */ }
  }
  const getVolume = () => ({ music: vol.music, sfx: vol.sfx });

  // ---------- gesture / visibility ----------
  function onGesture() {
    try {
      if (!ensureCtx()) return;
      if (ctx.state === 'suspended') ctx.resume?.();
      if (!started) {
        started = true;
        if (wanted) { const w = wanted; cur = null; playMusic(w); }
      }
    } catch (e) { /* ignore */ }
  }
  if (typeof window !== 'undefined') {
    const opts = { capture: true, passive: true };
    window.addEventListener('pointerdown', onGesture, opts);
    window.addEventListener('keydown', onGesture, opts);
    window.addEventListener('touchstart', onGesture, opts);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      try {
        if (!ctx) return;
        if (document.hidden) ctx.suspend?.();
        else if (started) ctx.resume?.();
      } catch (e) { /* ignore */ }
    });
  }

  game.audio = { sfx, playMusic, stopMusic, setVolume, getVolume };
}
