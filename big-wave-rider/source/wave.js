// A train of waves. Each wave is one closed cross-section that morphs from open face to barrel to whitewater;
// the sections sit end to end, `SPAN` wave heights apart, and the rider drives through one after the other.
// The same numbers drive the GPU mesh and the CPU ride physics.
import * as T from 'three';

// 19 matching points per pose, from the back of the wave over the lip to the flat water in front (x, y in wave heights)
const POSES = [
  [
    [-6.25, 0],
    [-3.7, 0.04],
    [-2.6, 0.2],
    [-1.5, 0.58],
    [-0.8, 0.86],
    [-0.35, 0.97],
    [-0.2, 0.99],
    [-0.09, 0.985],
    [0, 0.965],
    [0.05, 0.93],
    [0.1, 0.88],
    [0.17, 0.79],
    [0.28, 0.63],
    [0.46, 0.41],
    [0.76, 0.19],
    [1.2, 0.04],
    [1.95, -0.02],
    [3.1, 0],
    [6.25, 0],
  ],
  [
    [-6.25, 0],
    [-3.7, 0.04],
    [-2.4, 0.2],
    [-1.35, 0.6],
    [-0.68, 0.89],
    [-0.22, 1],
    [0, 1.01],
    [0.2, 0.96],
    [0.38, 0.84],
    [0.27, 0.86],
    [0.1, 0.85],
    [0, 0.76],
    [-0.02, 0.58],
    [0.1, 0.33],
    [0.4, 0.1],
    [0.9, -0.03],
    [1.75, -0.02],
    [3.1, 0],
    [6.25, 0],
  ],
  [
    [-6.25, 0],
    [-3.7, 0.04],
    [-2.3, 0.19],
    [-1.3, 0.57],
    [-0.66, 0.86],
    [-0.16, 0.99],
    [0.26, 0.96],
    [0.72, 0.7],
    [1, 0.05],
    [0.88, 0.26],
    [0.62, 0.62],
    [0.22, 0.82],
    [-0.12, 0.68],
    [-0.16, 0.37],
    [0.08, 0.08],
    [0.5, -0.04],
    [1.4, -0.02],
    [3.1, 0],
    [6.25, 0],
  ],
  [
    [-6.25, 0],
    [-3.7, 0.03],
    [-2.3, 0.15],
    [-1.35, 0.4],
    [-0.75, 0.6],
    [-0.2, 0.69],
    [0.3, 0.62],
    [0.76, 0.42],
    [1.08, 0.08],
    [0.98, 0.1],
    [0.82, 0.14],
    [0.55, 0.16],
    [0.3, 0.12],
    [0.34, 0.03],
    [0.55, -0.04],
    [0.95, -0.05],
    [1.6, -0.02],
    [3.1, 0],
    [6.25, 0],
  ],
  [
    [-6.25, 0],
    [-3.7, 0.02],
    [-2.3, 0.07],
    [-1.35, 0.15],
    [-0.75, 0.21],
    [-0.2, 0.24],
    [0.3, 0.22],
    [0.76, 0.15],
    [1.1, 0.02],
    [1.02, 0.03],
    [0.9, 0.04],
    [0.7, 0.04],
    [0.5, 0.02],
    [0.55, -0.02],
    [0.75, -0.05],
    [1.05, -0.05],
    [1.65, -0.02],
    [3.1, 0],
    [6.25, 0],
  ],
];
const NP = 128,
  NR = 64,
  LAST = 18;
export const SPAN = 12.5,
  ARC = 14;
const ss = (a, b, x) => {
  x = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
const at = (arr, i) => arr[Math.max(0, Math.min(arr.length - 1, i))];
export const DATA = new Float32Array(NP * NR * 4);
for (let r = 0; r < NR; r++) {
  const s = (r / (NR - 1)) * 4,
    i = Math.min(3, s | 0),
    f = s - i;
  const pts = POSES[0].map((_, k) => [0, 1].map(c => cr(at(POSES, i - 1)[k][c], POSES[i][k][c], at(POSES, i + 1)[k][c], at(POSES, i + 2)[k][c], f)));
  const row = [];
  for (let n = 0; n < NP; n++) {
    const u = (n / (NP - 1)) * LAST,
      k = Math.min(LAST - 1, u | 0),
      g = u - k;
    row.push([0, 1].map(c => cr(at(pts, k - 1)[c], pts[k][c], pts[k + 1][c], at(pts, k + 2)[c], g)));
  }
  // arc length, zero at the trough, growing up the face and over the crest
  const arc = [0];
  for (let n = 1; n < NP; n++) arc[n] = arc[n - 1] + Math.hypot(row[n][0] - row[n - 1][0], row[n][1] - row[n - 1][1]);
  const z = arc[Math.round((15 / LAST) * (NP - 1))];
  // both ends are stretched to one common length, so the water pattern runs on from one wave into the next
  const F = -4.7,
    e0 = F - (z - arc[NP - 1]),
    e1 = F + ARC - z;
  row.forEach((q, n) => {
    const u = (n / (NP - 1)) * LAST;
    DATA.set([q[0], q[1], z - arc[n] + e0 * ss(15, 18, u) + e1 * (1 - ss(0, 4, u)), 0], (r * NP + n) * 4);
  });
}
export const profileTexture = new T.DataTexture(DATA, NP, NR, T.RGBAFormat, T.FloatType);
profileTexture.minFilter = profileTexture.magFilter = T.NearestFilter;
profileTexture.needsUpdate = true;

// the waves around the rider: index 0 is the one being ridden, 1-3 are still coming, -1 has passed
// g height, gs steepness, side/cap where and how far it breaks, sh/shs shoulder and its side, ph shape
export const TILES = [-1, 0, 1, 2, 3].map(j => ({
  j,
  x: 0,
  arc: 0,
  g: 1,
  gs: 1,
  side: 1,
  cap: 4,
  sh: 0,
  shs: 1,
  ph: 0,
  u: { uWa: { value: new T.Vector4(1, 1, 1, 4) }, uWb: { value: new T.Vector4(0, 1, 0, 0) }, uX: { value: 0 }, uArc: { value: 0 } },
}));
export const tile = j => TILES[Math.max(-1, Math.min(3, j)) + 1];
export const stageAt = (w, zr, rz, t) => {
  const a = -zr * w.side + wobble(zr + rz, t);
  return Math.min(w.cap, 0.4 * ss(-70, 5, a) + 0.6 * ss(2, 34, a) + ss(22, 60, a) + ss(56, 96, a) + ss(84, 128, a)) * w.gs;
};
export const ampAt = (w, zr, rz) => {
  const q = zr + rz;
  return (
    w.g *
    (1 - w.sh * ss(15, 210, -zr * w.shs)) *
    (1 + 0.13 * Math.sin(q * 0.01840777 + w.ph * 2.3) + 0.07 * Math.sin(q * 0.0368155 + w.ph) + 0.045 * Math.sin(q * 0.0859029 - w.ph * 1.3)) *
    (1 - 0.5 * ss(400, 1500, Math.abs(zr)))
  );
};
export const wobble = (z, t) => 2.6 * Math.sin(z * 0.0368155 + t * 0.5) + 1.4 * Math.sin(z * 0.0859029 - t * 0.8);

const TW = (Math.PI * 2) / 1024;
export const swell = (x, z, t) =>
  0.5 * Math.sin((x * 7 + z * 16) * TW + t * 0.9) +
  0.34 * Math.sin((x * 26 - z * 19) * TW + t * 1.4) +
  0.16 * Math.sin((x * 58 + z * 44) * TW + t * 2.1) +
  0.5 * Math.sin((x * 21 + z * 13) * TW + t * 1.1) +
  0.4 * Math.sin((x * -17 + z * 31) * TW - t * 1.2);

export function prof(p, stage, out) {
  // p 0..1
  const n = Math.max(0, Math.min(NP - 1.001, p * (NP - 1))),
    r = Math.max(0, Math.min(NR - 1.001, (stage / 4) * (NR - 1)));
  const n0 = n | 0,
    r0 = r | 0,
    fn = n - n0,
    fr = r - r0,
    a = (r0 * NP + n0) * 4,
    b = a + NP * 4;
  for (let c = 0; c < 3; c++) out[c] = (DATA[a + c] * (1 - fn) + DATA[a + 4 + c] * fn) * (1 - fr) + (DATA[b + c] * (1 - fn) + DATA[b + 4 + c] * fn) * fr;
  return out;
}

export const WAVE_GLSL = /* glsl */ `
uniform highp sampler2D tP; uniform float uH,uZ,uT,uC,uX,uArc; uniform vec4 uWa,uWb;
vec3 prof(float p,float st){float n=clamp(p*127.,0.,126.999),r=clamp(st/4.*63.,0.,62.999);ivec2 i=ivec2(n,r);vec2 f=vec2(n,r)-vec2(i);
 return mix(mix(texelFetch(tP,i,0).xyz,texelFetch(tP,i+ivec2(1,0),0).xyz,f.x),mix(texelFetch(tP,i+ivec2(0,1),0).xyz,texelFetch(tP,i+ivec2(1,1),0).xyz,f.x),f.y);}
float wob(float z){return 2.6*sin(z*.0368155+uT*.5)+1.4*sin(z*.0859029-uT*.8);}
float stageAt(float zr){float a=-zr*uWa.z+wob(zr+uZ);return min(uWa.w,.4*smoothstep(-70.,5.,a)+.6*smoothstep(2.,34.,a)+smoothstep(22.,60.,a)+smoothstep(56.,96.,a)+smoothstep(84.,128.,a))*uWa.y;}
float ampAt(float zr){float q=zr+uZ;return uWa.x*(1.-uWb.x*smoothstep(15.,210.,-zr*uWb.y))*(1.+.13*sin(q*.01840777+uWb.z*2.3)+.07*sin(q*.0368155+uWb.z)+.045*sin(q*.0859029-uWb.z*1.3))*(1.-.5*smoothstep(400.,1500.,abs(zr)));}
const float TW=6.28318530718/1024.;
float swell(float x,float z){return .5*sin((x*7.+z*16.)*TW+uT*.9)+.34*sin((x*26.-z*19.)*TW+uT*1.4)+.16*sin((x*58.+z*44.)*TW+uT*2.1)+.5*sin((x*21.+z*13.)*TW+uT*1.1)+.4*sin((x*-17.+z*31.)*TW-uT*1.2);}
`;

// tileable noise: RG slope, B height, A foam cells
export function noiseTexture(renderer) {
  const N = 512,
    R = (() => {
      let s = 7;
      return () => (s = (s * 16807) % 2147483647) / 2147483647;
    })();
  const h = new Float32Array(N * N),
    foam = new Float32Array(N * N);
  let amp = 0.5;
  for (let o = 4; o <= 128; o *= 2, amp *= 0.53) {
    const g = new Float32Array(o * o).map(() => R() * 2 - 1);
    for (let y = 0; y < N; y++) {
      const fy = (y / N) * o,
        y0 = fy | 0,
        v = fy - y0,
        vv = v * v * (3 - 2 * v),
        ya = y0 * o,
        yb = ((y0 + 1) % o) * o;
      for (let x = 0; x < N; x++) {
        const fx = (x / N) * o,
          x0 = fx | 0,
          u = fx - x0,
          uu = u * u * (3 - 2 * u),
          x1 = (x0 + 1) % o;
        h[y * N + x] += amp * ((g[ya + x0] * (1 - uu) + g[ya + x1] * uu) * (1 - vv) + (g[yb + x0] * (1 - uu) + g[yb + x1] * uu) * vv);
      }
    }
  }
  for (const [c, w] of [
    [14, 0.62],
    [31, 0.38],
  ]) {
    const px = new Float32Array(c * c).map(R),
      py = new Float32Array(c * c).map(R);
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const wx = h[((y + 90) % N) * N + x] * 0.5,
          wy = h[y * N + ((x + 170) % N)] * 0.5;
        const fx = (x / N) * c + wx + c,
          fy = (y / N) * c + wy + c,
          cx = fx | 0,
          cy = fy | 0;
        let a = 9,
          b = 9;
        for (let j = -1; j < 2; j++)
          for (let i = -1; i < 2; i++) {
            const k = ((cy + j) % c) * c + ((cx + i) % c),
              dx = cx + i + px[k] - fx,
              dy = cy + j + py[k] - fy,
              d = dx * dx + dy * dy;
            if (d < a) {
              b = a;
              a = d;
            } else if (d < b) b = d;
          }
        foam[y * N + x] += w * (1 - Math.min(1, (Math.sqrt(b) - Math.sqrt(a)) * 2.6));
      }
  }
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x,
        sx = h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)],
        sy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
      d.set(
        [
          128 + Math.max(-127, Math.min(127, sx * 900)),
          128 + Math.max(-127, Math.min(127, sy * 900)),
          Math.max(0, Math.min(255, 128 + h[i] * 190)),
          Math.max(0, Math.min(255, foam[i] * 255)),
        ],
        i * 4,
      );
    }
  const t = new T.DataTexture(d, N, N, T.RGBAFormat);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  t.needsUpdate = true;
  return t;
}

export function oceanGeometry(near, lite, ahead, behind) {
  // columns run over the wave, rows along the crest
  const ps = [],
    zs = [],
    nf = near ? (lite ? 84 : 116) : 40,
    nz = near ? (lite ? 64 : 96) : 30;
  for (let i = 0; i <= nf; i++) {
    const t = i / nf;
    ps.push([t < 0.12 ? (t / 0.12) * 0.16 : t < 0.84 ? 0.16 + ((t - 0.12) / 0.72) * 0.7 : 0.86 + ((t - 0.84) / 0.16) * 0.14, 0]);
  } // denser on lip and face
  const ext = [6, 14, 26, 44, 70, 110, 180, 300, 520, 900, 1600, 3200, 6000];
  const cols = [...(ahead ? ext.map(e => [0, -e]).reverse() : [[0, -2.5]]), ...ps, ...(behind ? ext.map(e => [1, e]) : [[1, 2.5]])];
  for (let i = -nz; i <= nz; i++) {
    const t = i / nz;
    zs.push(-150 * t * (0.5 + 0.5 * t * t));
  }
  const out = [190, 250, 340, 480, 700, 1100, 1900, 3400, 6000];
  zs.unshift(...[...out].reverse());
  zs.push(...out.map(z => -z));
  const pos = new Float32Array(cols.length * zs.length * 3),
    idx = [];
  let k = 0;
  for (const z of zs)
    for (const [p, e] of cols) {
      pos[k++] = p;
      pos[k++] = e;
      pos[k++] = z;
    }
  const w = cols.length;
  for (let j = 0; j < zs.length - 1; j++)
    for (let i = 0; i < w - 1; i++) {
      const a = j * w + i;
      idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}
