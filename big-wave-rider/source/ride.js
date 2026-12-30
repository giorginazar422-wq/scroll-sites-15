import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { COAST, JET_SKI, RIDER, SKY } from '../lib/assets.js';
import { prof, stageAt, ampAt, swell, TILES, tile, SPAN, ARC } from './wave.js';
import { makeRig, mixPose, SKI_SCALE } from './rider.js';
import { U, SUN, makeOcean, makeSky, makeCoast, makeSpray, makeCrest, makeWake, makePost, loadNoise } from './scene.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches,
  touch = matchMedia('(pointer: coarse)').matches,
  lite = touch || Math.min(innerWidth, innerHeight) < 600;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  ss = (a, b, x) => {
    x = clamp((x - a) / (b - a));
    return x * x * (3 - 2 * x);
  },
  damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

// Runs the whole ride on one canvas. onReady: first picture is drawn; onTap: the water was tapped outside play mode; onSteer: the visitor steered.
export function createRide(canvas, { onReady, onTap, onSteer }) {
  const listeners = new AbortController(),
    on = (el, type, fn) => el.addEventListener(type, fn, { signal: listeners.signal });

  /* ---------- renderer ---------- */
  const R = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  R.outputColorSpace = T.LinearSRGBColorSpace;
  R.autoClear = true;
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(58, 1, 0.3, 9000),
    post = makePost();
  const target = new T.WebGLRenderTarget(4, 4, { colorSpace: T.SRGBColorSpace });
  post.u.tD.value = target.texture;
  let budget = 1.3e6,
    ratio = 1,
    W = 1,
    HH = 1,
    portrait = false;
  function resize() {
    W = innerWidth;
    HH = innerHeight;
    portrait = W / HH < 0.9;
    ratio = Math.max(0.6, Math.min(devicePixelRatio || 1, 2, Math.sqrt(budget / (W * HH))));
    R.setPixelRatio(ratio);
    R.setSize(W, HH, false);
    target.setSize(Math.round(W * ratio), Math.round(HH * ratio));
    cam.aspect = W / HH;
    cam.fov = portrait ? 66 : W / HH > 2 ? 50 : 57;
    cam.updateProjectionMatrix();
    post.u.uA.value = W / HH;
    post.u.uPx.value.set(1 / target.width, 1 / target.height);
  }
  on(window, 'resize', () => {
    resize();
    if (reduced && !playing) draw();
  });

  /* ---------- world ---------- */
  loadNoise(R);
  const spray = makeSpray(lite ? 900 : 2400),
    wake = makeWake(90, 5),
    craft = new T.Group();
  scene.add(makeSky(), makeOcean(lite), wake.mesh, makeCrest(lite ? 450 : 1100, tile(0)), makeCrest(lite ? 450 : 1100, tile(1)), spray.mesh, craft);
  const sunL = new T.DirectionalLight('#ffe2b8', 3.6);
  sunL.position.copy(SUN).multiplyScalar(10);
  const fill = new T.DirectionalLight('#ffeeda', 2.1);
  fill.position.set(3, 4, 6);
  scene.add(sunL, fill, new T.HemisphereLight('#a9d2f5', '#1a6a78', 2.3));
  const tint = { value: new T.Color('#ffb01a') };
  const recolour = m => {
    // the yellow panels take the colour of the chosen crew member
    m.onBeforeCompile = s => {
      s.uniforms.uTint = tint;
      s.fragmentShader =
        'uniform vec3 uTint;\n' +
        s.fragmentShader.replace(
          '#include <map_fragment>',
          `#include <map_fragment>
 {vec3 c=diffuseColor.rgb;float k=smoothstep(.1,.32,(min(c.r,c.g)-c.b)/max(c.r,.02))*smoothstep(.1,.25,c.r);diffuseColor.rgb=mix(c,uTint*c.r*1.05,k);}`,
        );
    };
  };

  /* ---------- ride physics (metres, seconds) ----------
   x runs across the waves (they come from -x), z along the crests. The view travels with the rider in z; in x the
   ridden wave stands still and the rider drives through it, so passing a wave moves everything back by one span. */
  let H = 13,
    Hgoal = 13,
    playing = false,
    time = 0,
    rz = 0,
    flow = 0,
    sea = 0,
    arc0 = 0,
    count = -1;
  const FIX = 1 / 120,
    CUR = 7.5,
    HALF = Math.PI / 2;
  // Eight different rides. Headings: 0 along the crest to the right, 1.57 straight at the wave, 3.14 along it to the left.
  // run + weave (size, speed): the way in · plan: [seconds, heading] turns on the face · up: heading over the top
  // size: wave height · pop: jump height · spin (turns), flip, roll, whip: what happens in the air · side, cap, sh, shs: how the wave breaks
  // low: camera beside the wall instead of behind (view: its angle before and on the face) · far: camera distance
  const RIDES = [
    {
      run: 0.82,
      weave: 0.3,
      beat: 3.4,
      plan: [[0.42, 0.16]],
      up: 1.45,
      size: 1,
      pop: 1,
      gas: 0.75,
      spin: 1,
      side: 1,
      cap: 4,
      sh: 0,
      shs: 1,
      low: 1,
      view: [0.56, 0.74],
      far: 0,
    },
    { run: 1.5, weave: 0.9, beat: 2.7, plan: [], up: 1.3, size: 1, pop: 1.1, gas: 0.8, flip: 1, side: -1, cap: 0.75, sh: 0.3, shs: -1, low: 0, far: 1.2 },
    {
      run: 0.8,
      weave: 0.35,
      beat: 2.2,
      plan: [
        [0.4, 0.35],
        [0.55, -0.42],
        [0.5, 0.5],
        [0.4, -0.25],
      ],
      up: 1.3,
      size: 1.08,
      pop: 0.95,
      gas: 0.95,
      spin: -1,
      side: 1,
      cap: 4,
      sh: 0,
      shs: -1,
      low: 0.8,
      view: [0.5, 0.6],
      far: 1.8,
    },
    { run: 1.35, weave: 0.5, beat: 3.6, plan: [], up: 1.57, size: 1.16, pop: 1.25, gas: 1, whip: 1.25, side: -1, cap: 0.8, sh: 0.35, shs: 1, low: 0, far: 3.4 },
    {
      run: 0.9,
      weave: 0.6,
      beat: 3,
      plan: [[0.7, 0.1]],
      up: 1.15,
      size: 0.95,
      pop: 1.05,
      gas: 0.75,
      roll: 1,
      side: 1,
      cap: 0.7,
      sh: 0.5,
      shs: 1,
      low: 0.5,
      view: [0.8, 0.95],
      far: -1,
    },
    {
      run: 1.05,
      weave: 0.6,
      beat: 2.4,
      plan: [
        [0.35, 1.2],
        [0.75, -0.48],
        [0.3, 0.2],
      ],
      up: 1.45,
      size: 1.1,
      pop: 1.2,
      gas: 0.85,
      spin: 2,
      side: 1,
      cap: 4,
      sh: 0.1,
      shs: -1,
      low: 0.7,
      view: [0.62, 0.7],
      far: 0.6,
    },
    { run: 1.4, weave: 0.9, beat: 3.3, plan: [], up: 1.05, size: 0.72, pop: 0.8, gas: 0.7, whip: -0.8, side: -1, cap: 0.6, sh: 0.2, shs: 1, low: 0, far: -1.6 },
    {
      run: 1.1,
      weave: 0.6,
      beat: 2.6,
      plan: [
        [0.5, 0.15],
        [0.8, 2.95],
        [0.25, 2.3],
      ],
      up: 1.8,
      size: 1.04,
      pop: 1,
      gas: 0.8,
      spin: 1,
      side: -1,
      cap: 0.85,
      sh: 0.15,
      shs: -1,
      low: 0.35,
      view: [0.95, 1.25],
      far: 1,
    },
  ];
  const orders = new Map(),
    order = c => {
      // the order of the rides in round c: nothing comes back within three waves
      if (orders.has(c)) return orders.get(c);
      const last = c > 0 ? order(c - 1).slice(-3) : [];
      let o,
        k = 0;
      do {
        o = RIDES.map((_, i) => i).sort((i, j) => hash(c * 31 + k * 5.7 + i * 7.3) - hash(c * 31 + k * 5.7 + j * 7.3));
        k++;
      } while (o.slice(0, 3).some(i => last.includes(i)) && k < 60);
      if (c === 0) {
        o.splice(o.indexOf(0), 1);
        o.unshift(0);
      }
      orders.set(c, o);
      return o;
    };
  const hash = n => {
      const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return x - Math.floor(x);
    },
    made = new Map();
  function ride(n) {
    // the nth wave: rides are shuffled in every round, neighbours never match, and the direction swaps from side to side
    if (made.has(n)) return made.get(n);
    const N = RIDES.length,
      c = Math.floor(n / N),
      i = n - c * N,
      o = order(c);
    const r = { ...RIDES[o[i]] },
      j = n === 0 ? 0 : 1;
    r.id = o[i];
    r.ph = n === 0 ? 0 : hash(n + 0.5) * 26;
    r.weave *= 1 + j * 0.3 * (hash(n + 9) - 0.5);
    r.beat *= 1 + j * 0.3 * (hash(n + 4) - 0.5);
    r.size *= 1 + j * 0.12 * (hash(n + 2) - 0.5);
    r.m = 1;
    if (Math.abs(n) % 2) {
      const f = q => Math.PI - q;
      r.m = -1;
      r.run = f(r.run);
      r.up = f(r.up);
      r.plan = r.plan.map(([t, q]) => [t, f(q)]);
      r.side *= -1;
      r.shs *= -1;
      r.spin = -(r.spin || 0);
      r.roll = -(r.roll || 0);
      r.whip = -(r.whip || 0);
    }
    made.set(n, r);
    if (made.size > 40) made.delete(made.keys().next().value);
    return r;
  }
  const wave = j => ride(count + j);
  const S = {
    flip: 0,
    roll: 0,
    trick: RIDES[0],
    ex: 0,
    side: 0,
    sv: 0,
    dip: 0,
    dv: 0,
    mid: 0,
    psi: 1.5,
    v: 26,
    x: 60,
    y: 0,
    air: false,
    vx: 0,
    vy: 0,
    tAir: 0,
    tRun: 0,
    spin: 0,
    spinV: 0,
    rate: 0,
    land: 9,
    w: V(),
    q: new T.Quaternion(),
    q0: new T.Quaternion(),
    p: 0.97,
    pose: { ride: 1, climb: 0, tuck: 0, extend: 0, land: 0 },
  };
  const inp = { left: 0, right: 0, gas: 0, drag: 0, dragging: false };
  const o3 = [0, 0, 0];
  function setWaves() {
    // every wave rises as it comes closer and sinks once it has passed
    const L = SPAN * H;
    for (const w of TILES) {
      const s = wave(w.j),
        d = ((S.x + w.j * L) * 13) / H;
      w.x = -w.j * L;
      w.arc = arc0 + w.j * ARC * H;
      w.g = (0.36 + 0.64 * (1 - ss(45, 215, d))) * (1 - 0.55 * ss(20, 135, -d)) * s.size;
      w.gs = 1 - ss(70, 190, d);
      w.side = s.side;
      w.cap = s.cap;
      w.sh = s.sh;
      w.shs = s.shs;
      w.ph = s.ph;
      w.u.uWa.value.set(w.g, w.gs, w.side, w.cap);
      w.u.uWb.value.set(w.sh, w.shs, w.ph, 0);
      w.u.uX.value = w.x;
      w.u.uArc.value = (((w.arc - flow) % 1024) + 1024) % 1024;
    }
  }
  function surf(j, p, zr, out) {
    // a point on wave j
    if (p < 0) {
      p += 1;
      j++;
    } else if (p > 1) {
      p -= 1;
      j--;
    }
    const w = tile(j),
      st = stageAt(w, zr, rz, time);
    prof(p, st, o3);
    const fl = 1 - ss(0, 0.3, o3[1]);
    out.x = o3[0] * H + w.x;
    out.y = o3[1] * H * ampAt(w, zr, rz) + swell(out.x + sea, zr + rz, time) * (0.25 + 0.75 * fl);
    out.arc = o3[2] * H + w.arc;
    out.p = p;
    out.j = j;
    return out;
  }
  const G1 = {},
    G2 = {};
  function slope(j, p, zr) {
    const e = 0.004;
    surf(j, p, zr, G1);
    surf(j, p - e, zr, G2);
    return Math.hypot(G2.x - G1.x, G2.y - G1.y) / e;
  } // metres per unit of p
  function ground(x, zr) {
    // water height under a point
    const L = SPAN * H,
      j = Math.max(-1, Math.min(3, Math.round(-x / L))),
      w = tile(j),
      st = stageAt(w, zr, rz, time),
      u = (x - w.x) / H;
    prof(0.36, st, o3);
    let lo = 0,
      hi = 0.36;
    if (u > o3[0]) {
      lo = 0.56;
      hi = 1;
    }
    for (let i = 0; i < 15; i++) {
      const m = (lo + hi) / 2;
      prof(m, st, o3);
      if (o3[0] < u) lo = m;
      else hi = m;
    }
    surf(j, hi, zr, G1);
    return G1;
  }
  const qr0 = new T.Quaternion(),
    A = {},
    B = {},
    m4 = new T.Matrix4(),
    hd = V(),
    nn = V(),
    xx = V(),
    qt = new T.Quaternion(),
    qr = new T.Quaternion(),
    ax = V(),
    eu = new T.Euler();
  function waterFrame() {
    // orientation of a hull at S.p with heading S.psi
    surf(0, S.p, 0, A);
    surf(0, S.p - 0.006, 0, B);
    let tx = B.x - A.x,
      ty = B.y - A.y;
    const l = Math.hypot(tx, ty) || 1;
    tx /= l;
    ty /= l;
    nn.set(ty, -tx, 0);
    hd.set(Math.sin(S.psi) * tx, Math.sin(S.psi) * ty, -Math.cos(S.psi));
    xx.crossVectors(nn, hd);
    m4.makeBasis(xx, nn, hd);
    qt.setFromRotationMatrix(m4);
    qr.setFromEuler(new T.Euler(-0.09, 0, -S.rate * 0.3, 'YXZ'));
    return qt.multiply(qr);
  }
  function nextWave() {
    // one wave further: the next one becomes the ridden one
    const L = SPAN * H;
    count++;
    S.x += L;
    sea -= L;
    arc0 += ARC * H;
    C.x += L;
    C.lx += L;
    spray.shift(L);
    for (const h of hist) h.j--;
    setWaves();
  }
  const autopilot = () => {
    // the measured cycle: run at the wave, carve, climb, over the top, spin, land behind it
    if (S.air) return 0;
    const back = S.p < 0.45,
      w = wave(back ? 1 : 0),
      h = back ? 0 : S.y / H;
    if (back) S.mid = 0;
    else if (h > (w.low === 1 ? 0.2 : 0.13) || S.mid) S.mid += FIX;
    let goal = w.run + w.m * w.weave * Math.sin(S.tRun * w.beat) * ss(0.05, 0.4, S.tRun) * (back ? 1 : 0.45 + 0.55 * ss(0.8, 0.93, S.p));
    if (S.mid) {
      goal = w.up;
      let t = S.mid;
      for (const [d, q] of w.plan) {
        if (t < d) {
          goal = q;
          break;
        }
        t -= d;
      }
    }
    return clamp((goal - S.psi) * 4.2, -1, 1);
  };
  const EV = []; // launch / landing events for spray and lens
  let eT = 0,
    eZ = 0,
    eX = 0;
  function step(dt, visible = true) {
    // spray, wake and lens only need updating on steps that are drawn
    time += dt;
    flow += CUR * dt;
    sea += CUR * dt;
    const H0 = H;
    H = damp(H, Hgoal, 1.6, dt);
    if (H !== H0) {
      const f = H / H0;
      S.x *= f;
      C.x *= f;
      C.lx *= f;
    }
    const k = Math.sqrt(H / 13);
    setWaves();
    let steer = playing ? clamp(inp.left - inp.right - inp.drag, -1, 1) : autopilot();
    const gas = playing ? Math.max(inp.gas, inp.dragging || touch ? 1 : 0) : wave(S.p < 0.45 && !S.air ? 1 : 0).gas;
    S.rate = damp(S.rate, S.air ? 0 : steer * 2.5, 9, dt);
    S.v = damp(S.v, (22.5 + 10 * gas) * (0.6 + 0.4 * k), 1.6, dt);
    let vz = -S.v * Math.cos(S.psi);
    const x0 = S.x;
    if (!S.air) {
      S.tRun += dt;
      S.land += dt;
      S.psi = clamp(S.psi + S.rate * dt, playing ? 0.6 : -0.5, playing ? 2.54 : 3.64);
      if (playing && !steer) S.psi = damp(S.psi, HALF, 0.8, dt); // left alone, it turns back to the waves
      const climb = S.v * Math.sin(S.psi),
        y0 = S.y;
      S.p -= ((climb + CUR) * dt) / slope(0, S.p, 0);
      const top = S.p < 0.566 && S.p > 0.4;
      surf(0, S.p, 0, A);
      S.vx = damp(S.vx, (A.x - x0) / dt, 24, dt);
      S.vy = damp(S.vy, (A.y - y0) / dt, 24, dt);
      S.x = A.x;
      S.y = A.y;
      qr0.copy(S.q);
      S.q.slerp(waterFrame(), 1 - Math.exp(-11 * dt));
      qr0.invert().premultiply(S.q);
      const sg = qr0.w < 0 ? -2 : 2;
      S.w.set(qr0.x, qr0.y, qr0.z).multiplyScalar(sg / dt);
      if (top) {
        S.air = true;
        S.tAir = 0;
        S.mid = 0;
        S.spin = S.flip = S.roll = 0;
        S.spinV = 0;
        S.q0.copy(S.q);
        {
          const push = Math.max(climb, (playing ? 15 : 20) * k),
            up = (6.5 + 4 * ss(4, 17, push)) * k * (playing ? 1 : wave(0).pop);
          S.trick = wave(0);
          S.go = -(push * 0.92 + CUR);
          S.ex = Math.max(0, S.vy - up);
          S.vy = up;
        }
        EV.push('launch');
      } else if (S.p < 0) {
        S.p += 1;
        nextWave();
      }
    } else {
      S.tAir += dt;
      const t = S.tAir;
      S.vx = damp(S.vx, S.go, 6, dt);
      S.vy -= 18 * dt;
      S.ex *= Math.exp(-9 * dt);
      S.x += S.vx * dt;
      S.y += (S.vy + S.ex) * dt; // the climbing speed fades over the first moment of the jump
      if (playing) {
        S.spinV = damp(S.spinV, steer * 5.2, 7, dt);
        S.spin += S.spinV * dt;
      } else {
        const w = S.trick,
          T0 = 1.5 * w.pop * k;
        S.spin = Math.PI * 2 * (w.spin || 0) * ss(0.1, T0, t) + (w.whip || 0) * Math.sin(Math.PI * ss(0.1, T0, t));
        S.flip = -Math.PI * 2 * (w.flip || 0) * ss(0.12, T0, t);
        S.roll = Math.PI * 2 * (w.roll || 0) * ss(0.12, T0, t);
        S.psi = damp(S.psi, wave(1).run, 1.3, dt);
      }
      m4.makeBasis(xx.set(-Math.cos(S.psi), 0, Math.sin(S.psi)), nn.set(0, 1, 0), hd.set(-Math.sin(S.psi), 0, -Math.cos(S.psi)));
      qt.setFromRotationMatrix(m4);
      qr.setFromEuler(new T.Euler(-0.22 + 0.3 * ss(0.9, 1.7, t), 0.1, 0.5 * Math.sin(Math.PI * clamp(t / 1.6)), 'YXZ'));
      qt.multiply(qr);
      const wl = S.w.length();
      S.q.copy(S.q0);
      if (wl > 0.01) {
        qr.setFromAxisAngle(ax.copy(S.w).divideScalar(wl), (Math.min(wl, 5) * (1 - Math.exp(-9 * t))) / 9);
        S.q.premultiply(qr);
      }
      S.q.slerp(qt, ss(0, 1.3, t));
      qr.setFromEuler(eu.set(S.flip, S.spin, S.roll, 'YXZ'));
      S.q.multiply(qr);
      if (S.x < (-SPAN / 2) * H) nextWave();
      const g = ground(S.x, 0),
        h = g.y;
      if (t > 0.3 && S.vy < 0 && S.y <= h) {
        S.p = g.p;
        S.dv = S.vy * 0.8;
        S.dip = S.y - h - S.vy * dt;
        S.y = h;
        S.vy = S.ex = 0;
        S.air = false;
        S.tRun = 0;
        S.land = 0;
        S.rate = 0;
        EV.push('land');
      }
    }
    S.dv += (-150 * S.dip - 21 * S.dv) * dt;
    S.dip += S.dv * dt; // the hull sinks in on landing and bobs back up
    const dz = vz * dt;
    rz += dz;
    S.vz = vz;
    // body
    const g = { ride: 1, climb: 0, tuck: 0, extend: 0, land: 0 };
    if (S.air) {
      const t = S.tAir;
      g.tuck = ss(0, 0.3, t) * (1 - ss(1, 1.45, t));
      g.extend = ss(1, 1.45, t);
      g.ride = 1 - g.tuck - g.extend;
    } else {
      g.climb = S.p > 0.45 ? ss(0.1, 0.6, S.y / H) : 0;
      g.ride = 1 - g.climb;
      const l = 1 - ss(0.08, 0.6, S.land);
      g.land = 1.6 * l;
    }
    for (const n in g) S.pose[n] = damp(S.pose[n], g[n], 13, dt);
    camera(dt);
    eT += dt;
    eZ += dz;
    if (visible) {
      emit(eT, eZ);
      trail(eT, eZ);
      lens(eT);
      eT = eZ = 0;
    }
  }

  /* ---------- spray and wake ---------- */
  const w3 = V(),
    v3 = V(),
    rnd = (a, b) => a + Math.random() * (b - a);
  let owed = 0;
  function local(x, y, z) {
    return w3.set(x, y, z).applyQuaternion(S.q).add(craft.position);
  }
  function emit(dt, dz) {
    craft.position.set(S.x + S.side, S.y + S.dip + 0.32, 0);
    craft.quaternion.copy(S.q);
    const q = lite ? 0.5 : 1;
    for (const e of EV.splice(0)) {
      const n = (e === 'land' ? 190 : 80) * q;
      for (let i = 0; i < n; i++) {
        const a = rnd(0, 6.28),
          r = rnd(2, e === 'land' ? 11 : 6),
          pf = i % 3 === 0;
        spray.add(
          S.x + Math.cos(a) * 0.7,
          S.y + rnd(0, 0.5),
          Math.sin(a) * 1.1,
          Math.cos(a) * r + S.vx * (e === 'land' ? 0.72 : 0.3),
          rnd(2, e === 'land' ? 10.5 : 9),
          Math.sin(a) * r + S.vz * 0.75,
          pf ? rnd(0.6, 1.3) : rnd(0.3, 0.8),
          rnd(0.5, 1.25),
          pf,
        );
      }
      flood = Math.max(flood, e === 'land' ? 0.14 : 0.3);
      wet(e === 'land' ? 5 : 7);
    }
    if (S.air) {
      if (S.tAir < 0.5) {
        owed += dt * 160 * q;
      }
    } else owed += dt * (380 + (300 * Math.abs(S.rate)) / 2.5) * q;
    while (owed > 1) {
      owed--;
      const side = Math.random() < 0.5 + 0.36 * Math.sign(S.rate || 0.3) * Math.min(1, Math.abs(S.rate) + 0.4) ? 1 : -1,
        pf = Math.random() < 0.26;
      const e = local(side * rnd(0.1, 0.45), rnd(-0.45, -0.1), rnd(-1.25, -0.95)),
        ex = e.x,
        ey = e.y,
        ez = e.z;
      v3.set(side * rnd(1.2, 6.5), rnd(1.6, 5.2), rnd(-7, -2)).applyQuaternion(S.q);
      spray.add(
        ex + rnd(0, 1) * S.vx * dt,
        ey,
        ez + rnd(0, 1) * dz,
        v3.x + S.vx * 0.5,
        v3.y,
        v3.z + S.vz * 0.5,
        pf ? rnd(0.35, 0.85) : rnd(0.28, 0.8),
        rnd(0.4, 1.15),
        pf,
      );
    }
    spray.update(dt, dz, S.vx);
  }
  const hist = [];
  let gap = 0,
    tick = 0;
  function trail(dt, dz) {
    tick++;
    for (let i = 0; i < hist.length; i++) {
      const h = hist[i];
      h.z -= dz;
      if (!h.m || (i + tick) % 2) h.m = slope(h.j, h.p, h.z);
      h.p -= (CUR * dt) / h.m;
      if (h.p < 0) {
        h.p += 1;
        h.j++;
      }
      h.t += dt;
    }
    gap += S.v * dt;
    if (!S.air) {
      if (gap > 0.55 || !hist.length || hist[0].cut) {
        hist.unshift({ j: 0, p: S.p, z: 0, t: 0, s: Math.sin(S.psi), c: Math.cos(S.psi), cut: false });
        gap = 0;
      }
    } else if (hist[0] && !hist[0].cut) hist[0].cut = true;
    while (hist.length > wake.rows || (hist.length && hist[hist.length - 1].t > 4)) hist.pop();
    const { P, A: At, rows, cols } = wake;
    let f = 0;
    for (let j = 0; j < rows; j++) {
      const h = hist[Math.min(j, hist.length - 1)];
      for (let i = 0; i < cols; i++) {
        const k = j * cols + i,
          u = (i / (cols - 1)) * 2 - 1;
        if (!h) {
          P[k * 3 + 1] = -99;
          continue;
        }
        const w = (0.45 + 1.05 * Math.sqrt(h.t)) * u,
          z = h.z + h.s * w;
        surf(h.j, h.p - (h.c * w) / (h.m ||= slope(h.j, h.p, h.z)), z, A);
        P[k * 3] = A.x;
        P[k * 3 + 1] = A.y + 0.07;
        P[k * 3 + 2] = z;
        f =
          h.cut || hist[j + 1]?.cut || hist[j - 1]?.cut || j >= hist.length - 1 || (A.p < 0.56 && A.p > 0.36) ? 0 : Math.pow(1 - h.t / 4, 1.7) * Math.min(1, j / 2 + 0.4);
        const n = k * 4;
        At[n] = z + (((rz % 1024) + 1024) % 1024);
        At[n + 1] = A.arc - flow;
        At[n + 2] = u;
        At[n + 3] = f;
      }
    }
    wake.done();
  }

  /* ---------- camera ---------- */
  const C = { lx: 60, ly: 0, x: 70, y: 4, z: 4, vy: 0, yaw: 1.5, sx: 0.4, sy: 0.6, roll: 0, d: 8.6 },
    look = V(),
    qa = new T.Quaternion(),
    X = V(1, 0, 0),
    Y = V(0, 1, 0);
  function camera(dt) {
    // follows behind the rider's heading: low in front of the wave, up and over with the jump
    const face = !S.air && S.p > 0.45,
      hi = face ? S.y / H : 0,
      low = playing ? 0 : wave(face ? 0 : S.air || S.p < 0.45 ? 1 : 0).low * (S.air ? 0 : 1),
      t = S.tAir;
    // on its own the ride swings across the picture: the camera turns later and less than the rider
    C.d = damp(
      C.d,
      (portrait ? 11 : 8.6) + (S.v - 26) * 0.12 + (playing ? 0 : wave(face || (S.air && S.p > 0.45 && t < 0.6) ? 0 : 1).far * (portrait ? 0.5 : 1)),
      1.6,
      dt,
    );
    const lw = face ? wave(0) : wave(1),
      side = a => (lw.m < 0 ? Math.PI - a : a);
    C.yaw = damp(C.yaw, low ? side(lw.view[face && S.mid ? 1 : 0]) : playing ? S.psi : S.psi * 0.7 + HALF * 0.3, S.air ? 1.8 : playing ? 2.7 : 1.7, dt);
    C.low = damp(C.low || 0, low, 2.4, dt);
    C.x = S.x + S.side + Math.sin(C.yaw) * C.d;
    C.z = Math.cos(C.yaw) * C.d;
    const g = ground(C.x, C.z).y;
    let gy = S.air ? S.y + 0.9 + 1.9 * ss(0.8, 1.75, t) : S.y * (1 - 0.16 * ss(0.1, 0.6, hi)) + 3.5 - 1.5 * C.low;
    gy = Math.max(gy, g + 1.5, ground(C.x - 5, C.z).y + 1);
    const w = S.air && t < 0.5 ? 11 : 7;
    C.vy += (w * w * (gy - C.y) - 2 * w * C.vy) * dt;
    C.y += C.vy * dt;
    const under = g + 0.9 - C.y;
    if (under > 0) C.vy += under * 260 * dt;
    if (under > 0.8) C.y += (under - 0.8) * (1 - Math.exp(-24 * dt));
    let sy = S.air ? 0.48 + 0.12 * ss(1.1, 1.8, t) : face ? 0.66 + 0.08 * ss(0.02, 0.16, hi) - 0.14 * ss(0.3, 0.85, hi) - 0.13 * C.low : 0.64,
      sx = playing || portrait ? 0.5 : W / HH < 1.2 ? 0.4 : 0.38;
    if (portrait && !playing) sy = 0.1 + sy * 0.6;
    sx += Math.tanh(1.5 * (C.yaw - S.psi)) * (playing ? 0.1 : portrait ? 0.24 : 0.32) * (1 - 0.75 * C.low);
    if (!playing && !portrait) sy = Math.min(sy, 0.69 - 0.16 * ss(0.36, 0.5, Math.max(sx, C.sx)));
    C.sy = damp(C.sy, sy, 3.8, dt);
    C.sx = damp(C.sx, sx, 2.7, dt);
    C.roll = damp(C.roll, S.air ? 0.02 : (S.psi - C.yaw) * -0.16 - S.rate * 0.025, 3, dt);
    C.lx = damp(C.lx, S.x + S.side + S.vx * 0.045, 22, dt);
    C.ly = damp(C.ly, S.y + S.dip + (S.vy + S.ex + S.dv) * 0.045, 22, dt);
    aim();
  }
  function aim() {
    cam.position.set(C.x, C.y, C.z);
    cam.up.set(0, 1, 0);
    look.set(C.lx, C.ly + 0.85, 0);
    cam.lookAt(look);
    const t = Math.tan((cam.fov * Math.PI) / 360);
    qa.setFromAxisAngle(Y, Math.atan((C.sx * 2 - 1) * t * cam.aspect));
    cam.quaternion.premultiply(qa);
    qa.setFromAxisAngle(X, -Math.atan((1 - C.sy * 2) * t));
    cam.quaternion.multiply(qa);
    cam.rotateZ(C.roll);
  }

  /* ---------- water on the lens ---------- */
  let flood = 0;
  const drops = post.drops.map(d => ({ d, v: 0, l: 0 }));
  function wet(n) {
    for (const q of drops) {
      if (n <= 0) break;
      if (q.l > 0.3) continue;
      let x = rnd(0.03, 0.97);
      if (Math.abs(x - C.sx) < 0.17) x = x > C.sx ? Math.min(0.97, x + 0.2) : Math.max(0.03, x - 0.2);
      q.d.set(x, rnd(0.45, 0.98), rnd(0.007, 0.016) * (portrait ? 0.7 : 1), 0);
      q.v = rnd(0.004, 0.05);
      q.l = rnd(1.4, 3.2);
      n--;
    }
  }
  function lens(dt) {
    flood = damp(flood, 0, 4.2, dt);
    post.u.uFlood.value = flood;
    for (const q of drops) {
      q.l -= dt;
      q.d.y -= q.v * dt;
      q.d.w = damp(q.d.w, q.l > 0.6 ? 0.8 : 0, 6, dt);
    }
    if (Math.random() < dt * 0.5) wet(1);
  }

  /* ---------- drawing ---------- */
  let rig,
    raf = 0,
    gone = false;
  function draw() {
    const wrap = x => ((x % 1024) + 1024) % 1024;
    U.uH.value = H;
    U.uZ.value = wrap(rz);
    U.uT.value = time;
    U.uC.value = wrap(sea);
    const alt = Math.max(0, S.y - (S.air ? ground(S.x, 0).y : S.y)),
      sh = S.air ? clamp(1 - alt / 22) : 1;
    hd.set(0, 0, 1).applyQuaternion(S.q);
    const l = Math.hypot(hd.x, hd.z) || 1;
    U.uShadow.value.set(S.x + (S.air ? alt * 0.25 : 0.25), alt * 0.15, 0.85 + alt * 0.07, 0.62 * sh);
    U.uShadowDir.value.set(hd.x / l, hd.z / l);
    if (rig)
      rig.pose(
        mixPose(S.pose, { roll: clamp(S.rate * 0.07, -0.18, 0.18), yaw: clamp(S.rate * 0.05, -0.13, 0.13), look: clamp(S.rate * 0.16 + (S.air ? 0.2 : 0), -0.45, 0.45) }),
      );
    R.setRenderTarget(target);
    R.render(scene, cam);
    R.setRenderTarget(null);
    R.render(post.scene, post.cam);
  }
  let last = 0,
    slow = 0,
    acc = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    if (document.hidden) return;
    if (reduced && !playing) return;
    acc += dt;
    const n = Math.min(6, Math.round(acc / FIX));
    if (n) {
      const h = acc / n;
      for (let i = 0; i < n; i++) step(h, i === n - 1);
      acc = 0;
    }
    draw();
    slow = dt > 0.024 ? slow + 1 : Math.max(0, slow - 0.4);
    if (slow > 30 && budget > 5e5 && ratio > 0.6) {
      budget *= 0.75;
      slow = 0;
      resize();
    }
  }

  /* ---------- controls ---------- */
  on(canvas, 'pointerdown', e => {
    if (!playing) return onTap();
    inp.dragging = true;
    inp.x0 = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  });
  on(canvas, 'pointermove', e => {
    if (inp.dragging) {
      inp.drag = clamp((e.clientX - inp.x0) / Math.min(110, W * 0.22), -1, 1);
      if (Math.abs(inp.drag) > 0.3) onSteer();
    }
  });
  for (const n of ['pointerup', 'pointercancel'])
    on(canvas, n, () => {
      inp.dragging = false;
      inp.drag = 0;
    });
  const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'gas', KeyW: 'gas' };
  on(window, 'keydown', e => {
    if (!playing || !KEYS[e.code]) return;
    e.preventDefault();
    inp[KEYS[e.code]] = 1;
    if (KEYS[e.code] !== 'gas') onSteer();
  });
  on(window, 'keyup', e => {
    if (KEYS[e.code]) inp[KEYS[e.code]] = 0;
  });
  on(window, 'blur', () => {
    inp.left = inp.right = inp.gas = 0;
  });

  /* ---------- start ---------- */
  const tex = u =>
    new T.TextureLoader().loadAsync(u).then(t => {
      t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    });
  const L = new GLTFLoader();
  L.setMeshoptDecoder(MeshoptDecoder);
  async function boot() {
    const [sky, coast, a, k] = await Promise.all([tex(SKY), tex(COAST), L.loadAsync(RIDER), L.loadAsync(JET_SKI)]);
    if (gone) return;
    U.tSky.value = sky;
    scene.add(makeCoast(coast, 0.02, 1), makeCoast(coast, -3.02, -1));
    k.scene.scale.setScalar(SKI_SCALE);
    craft.add(a.scene, k.scene);
    rig = makeRig(a.scene);
    for (const [o, r, e] of [
      [a.scene, 0.82, 1],
      [k.scene, 0.3, 1],
    ])
      o.traverse(m => {
        if (m.isMesh) {
          m.material.roughness = r;
          m.material.metalness = 0;
          m.material.metalnessMap = null;
          m.material.roughnessMap = null;
          recolour(m.material);
          m.frustumCulled = false;
        }
      });
    const pm = new T.PMREMGenerator(R),
      es = new T.Scene();
    es.add(makeSky());
    scene.environment = pm.fromScene(es, 0.03).texture;
    scene.environmentIntensity = 0.55;
    resize();
    opening();
    draw();
    calibrate();
    draw();
    onReady();
    raf = requestAnimationFrame(t => {
      last = t;
      frame(t);
    });
  }
  function calibrate() {
    // a few hidden test frames decide how sharp the picture can be on this device
    const gl = R.getContext(),
      px = new Uint8Array(4),
      t = [];
    for (let i = 0; i < 7; i++) {
      const a = performance.now();
      draw();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      t.push(performance.now() - a);
    }
    const m = t.sort((a, b) => a - b)[2];
    budget = m < 5 ? 3.6e6 : m < 9 ? 2.2e6 : m < 13 ? 8.6e5 : m < 20 ? 7e5 : 5e5;
    resize();
  }
  function opening() {
    // settle the ride, then stop at the opening moment: carving up the first wave of the set
    time = rz = flow = sea = arc0 = 0;
    count = -1;
    Object.assign(S, { x: 0.3 * SPAN * H, p: 0.93, air: false, psi: 1.5, tRun: 0, mid: 0 });
    hist.length = 0;
    for (let i = 0; i < 3000; i++) {
      step(FIX, i > 200);
      if (!S.air && count === 0 && S.p > 0.5 && S.y / H > 0.24) break;
    }
    flood = 0;
  }
  boot();

  return {
    setPlaying(on) {
      playing = on;
      Object.assign(inp, { left: 0, right: 0, gas: 0, drag: 0, dragging: false });
      if (!on) {
        S.tRun = 0;
        if (reduced) draw();
      }
    },
    setWaveHeight(metres) {
      Hgoal = metres;
      if (reduced) {
        H = Hgoal;
        draw();
      }
    },
    setTint(colour) {
      tint.value.set(colour);
      if (reduced) draw();
    },
    dispose() {
      gone = true;
      cancelAnimationFrame(raf);
      listeners.abort();
      target.dispose();
      R.dispose();
    },
  };
}
