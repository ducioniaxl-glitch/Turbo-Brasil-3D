'use strict';
const Sound = (() => {
  let ctx, o1, o2, g, f;
  function init() {
    if (ctx) { if (ctx.resume) ctx.resume(); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    o1 = ctx.createOscillator(); o2 = ctx.createOscillator();
    o1.type = 'sawtooth'; o2.type = 'square';
    f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
    g = ctx.createGain(); g.gain.value = 0;
    o1.connect(f); o2.connect(f); f.connect(g); g.connect(ctx.destination);
    o1.start(); o2.start();
  }
  function tone(fr, d, type, vol) {
    if (!ctx) return;
    const o = ctx.createOscillator(), a = ctx.createGain();
    o.type = type || 'sine'; o.frequency.value = fr;
    a.gain.setValueAtTime(vol || 0.15, ctx.currentTime);
    a.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + d);
    o.connect(a); a.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + d);
  }
  return {
    init,
    engine(v, thr) {
      if (!ctx) return;
      const t = ctx.currentTime, fr = 40 + v * 160 + (thr ? 12 : 0);
      o1.frequency.setTargetAtTime(fr, t, 0.06); o2.frequency.setTargetAtTime(fr * 0.5, t, 0.06);
      f.frequency.setTargetAtTime(350 + v * 900, t, 0.1);
      g.gain.setTargetAtTime(thr ? 0.09 : 0.045, t, 0.1);
    },
    stop() { if (ctx) g.gain.setTargetAtTime(0, ctx.currentTime, 0.05); },
    beep(fr, d) { tone(fr, d || 0.25, 'square', 0.12); },
    bump() { tone(70, 0.18, 'sawtooth', 0.25); }
  };
})();
