export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const inOut = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
export const expo = t => t <= 0 ? 0 : t >= 1 ? 1 : t < .5 ? 2 ** (20 * t - 10) / 2 : (2 - 2 ** (-20 * t + 10)) / 2;
export const damp = (a, b, k, dt) => mix(a, b, 1 - Math.exp(-k * dt));

// One smooth curve through all keys of a channel: no stops between keys, no overshoot.
export function curve(keys) {
  const x = keys.map(k => k[0]), y = keys.map(k => k[1]), n = x.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d[i] = (y[i + 1] - y[i]) / (x[i + 1] - x[i]);
  m[0] = 0; m[n - 1] = 0;
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m[i] = 0;
    else { const a = x[i] - x[i - 1], b = x[i + 1] - x[i]; m[i] = 3 * (a + b) / ((2 * b + a) / d[i - 1] + (b + 2 * a) / d[i]); }
  }
  return p => {
    if (p <= x[0]) return y[0]; if (p >= x[n - 1]) return y[n - 1];
    let i = 0; while (p > x[i + 1]) i++;
    const h = x[i + 1] - x[i], t = (p - x[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y[i] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * y[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}
export const curves = o => { const c = Object.fromEntries(Object.entries(o).map(([k, v]) => [k, curve(v)])); return p => { const r = {}; for (const k in c) r[k] = c[k](p); return r; }; };
