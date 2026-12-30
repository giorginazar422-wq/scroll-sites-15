// A soft tone made in the browser. The rings on the stage follow its level.
export function createSound() {
  let ctx, out, filter, analyser, data, voices = [], loud = .6;
  const api = { on: false, get level() { if (!api.on || !analyser) return api.last = (api.last || 0) * .94; analyser.getByteTimeDomainData(data); let m = 0; for (let i = 0; i < data.length; i += 4) m = Math.max(m, Math.abs(data[i] - 128)); return api.last = (api.last || 0) * .88 + Math.min(1, m / 34) * .12; } };
  const build = () => {
    ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = 0;
    filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 760; analyser = ctx.createAnalyser(); analyser.fftSize = 1024; data = new Uint8Array(1024);
    [[110, .3], [164.81, .2], [220.6, .15], [277.18, .09], [329.63, .06]].forEach(([f, g], i) => {
      const o = ctx.createOscillator(), v = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
      o.type = i < 2 ? 'sine' : 'triangle'; o.frequency.value = f; v.gain.value = g; l.frequency.value = .07 + i * .043; lg.gain.value = g * .55; l.connect(lg).connect(v.gain); o.connect(v).connect(filter); o.start(); l.start(); voices.push(o);
    });
    filter.connect(out); out.connect(analyser); analyser.connect(ctx.destination);
  };
  api.toggle = () => { if (!ctx) build(); ctx.resume(); api.on = !api.on; out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(api.on ? loud * .5 : 0, ctx.currentTime, .35); return api.on; };
  api.volume = v => { loud = v; if (api.on) out.gain.setTargetAtTime(v * .5, ctx.currentTime, .12); };
  api.mode = m => { if (api.on) filter.frequency.setTargetAtTime([760, 420, 1900][m], ctx.currentTime, .2); };
  const ping = (f, g, time) => { if (!api.on) return; const o = ctx.createOscillator(), v = ctx.createGain(), t = ctx.currentTime; o.frequency.setValueAtTime(f, t); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .01); v.gain.exponentialRampToValueAtTime(.0001, t + time); o.connect(v).connect(analyser); o.start(); o.stop(t + time); };
  api.tick = () => { ping(659, .09 * loud + .02, .5); ping(988, .04 * loud, .7); };
  api.burst = () => { ping(82, .4 * loud, 2.4); ping(330, .07, 2); };
  const onVisibility = () => { if (ctx && api.on) document.hidden ? ctx.suspend() : ctx.resume(); };
  document.addEventListener('visibilitychange', onVisibility);
  api.stop = () => { document.removeEventListener('visibilitychange', onVisibility); ctx?.close(); };
  return api;
}
