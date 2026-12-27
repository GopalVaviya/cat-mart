// Small synth sounds (no audio files).
globalThis.CM = globalThis.CM || {};
(function (CM) {
  let ctx = null;
  const last = {};
  const S = {
    on: true,
    unlock() {   // not only 'suspended': an iPhone says 'interrupted' after a call
      try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') { const p = ctx.resume(); if (p) p.catch(() => {}); } } catch (e) { /* no audio on this device */ }
    },
    tone(f, at, dur, type = 'sine', vol = 0.12, to = f) {
      const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
    },
    play(name, step = 0) {
      if (!S.on || !ctx || ctx.state !== 'running') return;
      if (ctx.currentTime - (last[name] || -1) < 0.05) return;
      last[name] = ctx.currentTime;
      const n = (k) => 523.25 * Math.pow(2, k / 12);
      if (name === 'pick') S.tone(n(step), 0, 0.12, 'sine', 0.14, n(step + 7));
      if (name === 'stock') S.tone(n(7 - (step % 8)), 0, 0.09, 'triangle', 0.12);
      if (name === 'pay') S.tone(900, 0, 0.05, 'square', 0.02);
      if (name === 'sale') { S.tone(n(12), 0, 0.08, 'triangle', 0.12); S.tone(n(19), 0.07, 0.2, 'triangle', 0.12); }
      if (name === 'collect') [0, 4, 7, 12].forEach((k, i) => S.tone(n(k + 5), i * 0.05, 0.12, 'triangle', 0.1));
      if (name === 'bought') [0, 7, 12].forEach((k, i) => S.tone(n(k), i * 0.08, 0.2, 'triangle', 0.14));
      if (name === 'trash') { S.tone(260, 0, 0.12, 'triangle', 0.14, 90); S.tone(120, 0.1, 0.08, 'square', 0.03); }
      if (name === 'milk') { S.tone(n(9), 0, 0.09, 'sine', 0.1, n(14)); S.tone(n(16), 0.08, 0.14, 'sine', 0.1); }
      if (name === 'broke') { S.tone(300, 0, 0.12, 'square', 0.04, 160); S.tone(200, 0.14, 0.12, 'square', 0.04, 100); S.tone(110, 0.28, 0.35, 'sawtooth', 0.05, 60); }
      if (name === 'fixed') [0, 0.13, 0.26].forEach((t, i) => S.tone(1300 + i * 250, t, 0.06, 'triangle', 0.13));
      if (name === 'moo') { S.tone(150, 0, 0.18, 'sawtooth', 0.05, 190); S.tone(190, 0.18, 0.4, 'sawtooth', 0.05, 135); }
      if (name === 'naughty') { S.tone(520, 0, 0.16, 'sawtooth', 0.05, 780); S.tone(780, 0.16, 0.34, 'sawtooth', 0.05, 420); [0.6, 0.8].forEach((t) => S.tone(880, t, 0.1, 'square', 0.04)); }
      if (name === 'throw') { S.tone(700, 0, 0.22, 'sine', 0.1, 240); S.tone(130, 0.45, 0.09, 'triangle', 0.16, 70); }
      if (name === 'shoo') { S.tone(900, 0, 0.12, 'sawtooth', 0.05, 1300); S.tone(1200, 0.12, 0.25, 'sawtooth', 0.05, 500); }
      if (name === 'sleep') { S.tone(n(4), 0, 0.35, 'sine', 0.1, n(-3)); S.tone(n(0), 0.35, 0.5, 'sine', 0.08, n(-8)); }
      if (name === 'wake') [4, 9, 16].forEach((k, i) => S.tone(n(k), i * 0.07, 0.14, 'triangle', 0.12));
      if (name === 'level') [0, 4, 7, 12, 16].forEach((k, i) => S.tone(n(k), 0.25 + i * 0.1, 0.28, 'triangle', 0.14));
    },
  };
  CM.Sound = S;
})(globalThis.CM);
