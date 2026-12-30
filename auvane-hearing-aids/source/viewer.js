import * as THREE from 'three';
import { clamp, damp, expo, inOut, mix, step } from './easing.js';
import { buildAid, buildCase, buildEnvironment, lineAt, CUT } from './models.js';
import { createSound } from './sound.js';
import { buildFocus, buildStage } from './stage.js';
import { AWAY_A, AWAY_B, BOXED, CASE, FOCUS, OPEN, OUT, PAIR, REST, RISE_A, RISE_B, SLOT, STORY, TILT } from './story.js';

const PI = Math.PI;

// Draws the whole page on one canvas and moves every element with one smoothed scroll value.
export function createViewer(stageEl) {
  const life = new AbortController();
  const on = (el, type, fn, opts) => el.addEventListener(type, fn, { ...opts, signal: life.signal });
  const $ = (s, r = stageEl) => r.querySelector(s), $$ = (s, r = stageEl) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- renderer ----------
  const canvas = $('.view');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.3; renderer.autoClear = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1.6, 1, 60), DIST = 5 / Math.tan(13 * PI / 180);
  scene.environment = buildEnvironment(renderer); scene.environmentIntensity = .62;
  camera.position.z = DIST;
  const key = new THREE.DirectionalLight('#fff0e4', 1.05); key.position.set(-4, 6, 7);
  const side = new THREE.DirectionalLight('#ffc7a4', 1.3); side.position.set(8, 2, -3);
  scene.add(key, side); for (const l of [key, side]) l.layers.enable(1); // layer 1 = the aid that is out of focus
  const world = new THREE.Group(); scene.add(world);
  const stage = buildStage(), U = stage.u, focus = buildFocus(renderer);
  const box = buildCase(); world.add(box.root);

  function rig(opens) {
    const aid = buildAid({ opens }), out = new THREE.Group(), roll = new THREE.Group(), own = new THREE.Group();
    out.add(roll); roll.add(own); own.add(aid.root); world.add(out);
    return { ...aid, out, roll, own, lift: 0, liftTo: 0, tilt: new THREE.Vector2(), tiltTo: new THREE.Vector2() };
  }
  const A = rig(true), B = rig(false);
  const pivotAt = lineAt(CUT).add(new THREE.Vector3(0, -.95, 0));
  let bLayer = 0; const setLayer = l => { if (l !== bLayer) { bLayer = l; B.out.traverse(o => { if (!o.isLight) o.layers.set(l); }); } };

  // ---------- layout ----------
  const view = { w: 1, h: 1, tall: false, g: 1, ox: 0, oy: 0, unit: 1 };
  let ratio = 1.5, best = 1.5; // best = the sharpest setting this computer draws smoothly
  function resize() {
    const w = view.w = innerWidth, h = view.h = canvas.clientHeight || innerHeight, asp = w / h;
    view.tall = asp < .95;
    const span = 10 * asp; // visible width in world units
    if (view.tall) { view.g = Math.min(1, span / 4.75, h < 640 ? .82 : 9); view.ox = 0; view.oy = h < 640 ? 1.35 : 1.2; }
    else { view.g = clamp(span / 15.2, .56, 1); view.ox = 0; view.oy = view.g < .8 ? .35 : 0; }
    view.unit = h / 900;
    setRatio(Math.min(devicePixelRatio || 1, best));
    camera.aspect = asp; camera.updateProjectionMatrix();
    U.uAspect.value = asp; U.uPortrait.value = view.tall ? 1 : 0;
    stage.arc.uRadius.value = view.tall ? Math.min(.3, asp * .43) : .36;
    stage.arc.uArcAt.value.set(0, view.oy / 10);
    root.style.setProperty('--again', `${(h * (.5 - view.oy / 10 + stage.arc.uRadius.value * (view.tall ? 1.24 : .72))).toFixed(1)}px`);
    layoutLabels(); last.width = 0;
  }
  function setRatio(r) {
    ratio = r; renderer.setPixelRatio(r); renderer.setSize(view.w, view.h, false);
    U.uPx.value = 1 / (view.h * r); focus.size(Math.round(view.w * r * .7), Math.round(view.h * r * .7)); stage.half.setSize(Math.round(view.w * r * .55), Math.round(view.h * r * .55));
  }

  // ---------- labels and leader lines ----------
  const v = new THREE.Vector3();
  const local = (p, o) => o.localToWorld(v.copy(p));
  const LABELS = $$('.label').map(el => ({ el, id: el.dataset.for, path: $(`path[data-for="${el.dataset.for}"]`), dot: $(`circle[data-for="${el.dataset.for}"]`), on: false }));
  const RANGE = { shell: [.275, .345], wire: [.282, .345], volume: [.525, .6], mode: [.532, .6], link: [.54, .6], core: [.79, .855], chip: [.797, .855] };
  const ANCHOR = {
    shell: () => local(A.anchors.shell, A.root), wire: () => local(B.anchors.wire, B.root),
    volume: () => local(A.anchors.volume, A.root), mode: () => local(A.anchors.mode, A.root), link: () => local(A.anchors.link, A.root),
    core: () => local(v.set(0, 0, 0), A.parts.core), chip: () => local(v.set(0, 0, 0), A.parts.chip),
  };
  // Position of each label, measured from the centre of the stage in design pixels (900 high). side: where the line leaves the text.
  const PLACE = {
    wide: { shell: [-330, -262, 1], wire: [118, 262, -1], volume: [-330, -198, 1], mode: [-292, -18, 1], link: [-210, 168, 1], core: [-150, -150, 1], chip: [440, 130, -1] },
    tall: { shell: [18, -238, -1], wire: [-62, 176, 1], volume: [-140, -176, 1], mode: [-140, -44, 1], link: [-140, 92, 1], core: [-74, -218, 1], chip: [36, 212, -1] },
  };
  let placed = {};
  function layoutLabels() {
    const s = view.tall ? Math.min(view.w / 390, view.h / 844) * 1.02 : view.h / 900 * (view.g < 1 ? view.g : 1), cx = view.w / 2, cy = view.h / 2 - view.oy / 10 * view.h;
    for (const l of LABELS) {
      const [x, y, d] = PLACE[view.tall ? 'tall' : 'wide'][l.id], w = l.el.offsetWidth, h = l.el.offsetHeight;
      let X = cx + x * s, Y = Math.max(cy + y * s, view.tall ? $('.top').offsetTop + $('.menu-button').offsetHeight + h * .5 + 8 : 0), left = d > 0 ? X - w : X;
      left = clamp(left, 16, view.w - w - 16); X = d > 0 ? left + w : left;
      l.el.style.transform = `translate(${left}px,${Y - h / 2}px)`; placed[l.id] = [X + d * 10, Y, d, left, w];
    }
  }
  function drawLabels(p, still) {
    for (const l of LABELS) {
      const on = still && p > RANGE[l.id][0] && p < RANGE[l.id][1];
      if (on !== l.on) { l.on = on; l.el.classList.toggle('on', on); l.path.classList.toggle('on', on); l.dot.classList.toggle('on', on); if (on) l.until = 0; else l.until = clock + .5; }
      if (!on && !(l.until > clock)) continue;
      ANCHOR[l.id]().project(camera);
      const x = (v.x * .5 + .5) * view.w, y = (.5 - v.y * .5) * view.h, [sx, sy, d, left, w] = placed[l.id];
      if (d > 0 ? x < sx + 12 : x > sx - 12) { // the point sits under or over the text: a straight line from its edge
        const X = clamp(x, left, left + w), s = Math.sign(y - sy); l.path.setAttribute('d', `M${X.toFixed(1)} ${(sy + s * 12).toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}`);
      } else {
      const run = Math.max(18, Math.abs(x - sx) - Math.abs(y - sy)), kx = d > 0 ? Math.min(sx + run, x) : Math.max(sx - run, x);
      l.path.setAttribute('d', `M${sx.toFixed(1)} ${sy.toFixed(1)}L${kx.toFixed(1)} ${sy.toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}`); }
      l.dot.setAttribute('cx', x.toFixed(1)); l.dot.setAttribute('cy', y.toFixed(1));
      if (l.spot) l.spot.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    }
  }

  // ---------- text ----------
  const TEXT = $$('.copy').map(el => ({ el, from: +el.dataset.in, to: +el.dataset.out, k: 0, on: false }));
  function drawText(p, dt, ready) {
    for (const t of TEXT) {
      const hero = t.from < 0, want = ready && p >= t.from && p <= t.to ? 1 : 0;
      const speed = want ? (hero ? .62 : 1.05) : 2.6;
      const k = calm ? want : clamp(t.k + Math.sign(want - t.k) * dt * speed);
      if (k === t.k && t.drawn) continue;
      t.k = k; t.drawn = true;
      const e = want ? 1 - (1 - k) ** 2.2 : k;
      t.el.style.setProperty('--p', e.toFixed(4)); t.el.style.visibility = k > 0 ? 'visible' : 'hidden';
      t.el.classList.toggle('leaving', !want);
    }
  }

  // ---------- scroll ----------
  const last = { width: 0 };
  let clock = 0, now = performance.now(), pos = 0, speed = 0, target = 0, idle = 0, snap = null, jump = null, touching = false, entered = -1;
  const range = () => Math.max(1, root.scrollHeight - innerHeight);
  const stopSnap = () => { snap = null; jump = null; };
  on(window, 'wheel', stopSnap, { passive: true });
  on(window, 'touchstart', () => { touching = true; stopSnap(); }, { passive: true });
  on(window, 'touchend', () => { touching = false; idle = 0; }, { passive: true });
  on(window, 'scroll', () => { idle = 0; if (!snap && Math.abs(scrollY - lastY) > .5) heading = scrollY > lastY ? 1 : -1; lastY = scrollY; }, { passive: true });
  function glide(to, time) { snap = { from: scrollY / range(), to, t: 0, time }; }
  function goTo(to) { if (loop) return; stopSnap(); const d = Math.abs(to - scrollY / range()); if (calm) return scrollTo(0, to * range()); glide(to, clamp(1 + d * 3.4, 1, 3)); snap.jump = true; }
  // Rest points: a short scroll is enough to carry on in that direction, it never pulls the visitor back.
  let heading = 1, lastY = 0;
  function restFor(at) {
    const i = Math.max(0, REST.findIndex(r => r >= at - 1e-4)), hi = REST[i], lo = REST[Math.max(0, i - 1)], f = hi > lo ? (at - lo) / (hi - lo) : 1;
    return heading > 0 ? (f > .04 ? hi : lo) : (f < .96 ? lo : hi);
  }
  function follow(dt) {
    idle += dt;
    if (snap) {
      snap.t += dt / snap.time; const e = snap.t < 1 ? (snap.jump ? inOut(snap.t) : .5 - Math.cos(clamp(snap.t) * PI) / 2) : 1;
      scrollTo(0, mix(snap.from, snap.to, e) * range()); idle = 0;
      if (snap.t >= 1) { snap = null; idle = -1e9; }
    } else if (idle > .14 && !touching && !dragBar && !calm && entered >= 0) {
      const at = scrollY / range(), to = restFor(at);
      if (Math.abs(to - at) > .0012) glide(to, clamp(.75 + Math.abs(to - at) * 5, .75, 1.8)); else idle = -1e9;
    }
    target = clamp(scrollY / range());
    // critically damped: soft start, soft stop, never past the target
    const w = calm ? 60 : snap ? 26 : 11.5; let left = dt;
    while (left > 0) { const h = Math.min(left, 1 / 240); speed += ((target - pos) * w * w - 2 * w * speed) * h; pos += speed * h; left -= h; }
    if (Math.abs(target - pos) < 1e-5 && Math.abs(speed) < 1e-4) { pos = target; speed = 0; }
  }

  // ---------- the restart: only on request, scrolling simply stops at the end ----------
  let loop = null, looped = false;
  const LOOP = 3.05;
  function startLoop(dir) {
    stopSnap(); loop = { dir, t: 0 }; looped = true; root.classList.add('locked');
    scrollTo(0, 0); pos = target = 0; speed = 0; sound.burst();
    if (calm) loop.t = LOOP;
  }
  function endLoop() { const dir = loop.dir; loop = null; root.classList.remove('locked'); if (dir < 0) { scrollTo(0, range()); pos = target = 1; } else { scrollTo(0, 0); pos = target = 0; } idle = -1e9; }
  for (const n of ['wheel', 'touchmove']) on(window, n, e => { if (loop && e.cancelable) e.preventDefault(); }, { passive: false });
  const again = $('.again'); on(again, 'click', () => { if (!loop) startLoop(1); });
  on(window, 'keydown', e => {
    if (e.target.closest?.('.panel,.menu')) return;
    const d = { ArrowDown: 1, PageDown: 1, ' ': 1, ArrowUp: -1, PageUp: -1 }[e.key];
    if (!d || (e.key === ' ' && e.target.closest?.('button,a'))) return;
    e.preventDefault(); if (loop) return;
    const at = snap ? snap.to : target, next = d > 0 ? REST.find(r => r > at + .01) : [...REST].reverse().find(r => r < at - .01);
    if (next !== undefined) goTo(next);
  });

  // ---------- pointer ----------
  const mouse = { x: 0, y: 0, px: -1e4, py: -1e4, lx: 0, ly: 0, fine: matchMedia('(hover:hover) and (pointer:fine)').matches, over: null };
  on(window, 'pointermove', e => { if (e.pointerType === 'touch') return; mouse.px = e.clientX; mouse.py = e.clientY; mouse.x = e.clientX / view.w * 2 - 1; mouse.y = e.clientY / view.h * 2 - 1; mouse.free = e.target === canvas || e.target.closest?.('.copy'); }, { passive: true });
  on(document, 'pointerleave', () => { mouse.px = mouse.py = -1e4; });
  const near = (o, at, rx, ry) => { v.copy(at); o.localToWorld(v).project(camera); const x = (v.x * .5 + .5) * view.w - mouse.px, y = (.5 - v.y * .5) * view.h - mouse.py; return Math.abs(x) < rx && Math.abs(y) < ry; };
  const MID = new THREE.Vector3(.05, .1, 0);
  function hover(p) {
    let over = null;
    if (mouse.fine && mouse.free && !loop && p < .02 && entered > 2) { const s = view.g * view.h / 900; if (near(A.root, MID, 46 * s, 104 * s)) over = 'A'; else if (near(B.root, MID, 46 * s, 104 * s)) over = 'B'; }
    if (over !== mouse.over) {
      const was = mouse.over === 'A' ? A : B;
      if (mouse.over && was.lift > .6) { dip.t = 0; wave.t = 0; wave.time = 1.75; U.uJump.value = 1; sound.tick(); }
      mouse.over = over;
    }
    A.liftTo = over === 'A' ? 1 : 0; B.liftTo = over === 'B' ? 1 : 0;
    const part = !loop && mouse.fine && mouse.free && p > .79 && p < .855 && near(A.parts.core, v.set(0, 0, 0).clone(), 60, 90);
    coreTo = part ? 1 : 0;
    canvas.style.cursor = over || part ? 'pointer' : '';
  }
  const dip = { t: 9 }, wave = { t: 9, time: 1.75 };
  let coreTo = 0, coreK = 0;
  on(canvas, 'click', e => {
    mouse.px = e.clientX; mouse.py = e.clientY; if (loop || entered < 2) return;
    const s = view.g * view.h / 900;
    if (pos < .02 && near(box.root, v.set(0, .6, 0).clone(), 200 * s, 230 * s)) return goTo(.3);
    if (pos > .79 && pos < .855 && near(A.parts.core, new THREE.Vector3(), 80, 110)) { wave.t = 0; wave.time = 1.5; corePulse = 1; sound.tick(); }
  });
  let corePulse = 0;

  // Three touch controls on the hearing aid
  const STATE = { volume: 3, mode: 0, link: 0 }, MODES = ['ROOM MODE', 'MODE: CAFE', 'MODE: MUSIC'];
  const TURN = { volume: [.12, -.34], mode: [0, -.42], link: [-.12, -.34] };
  let hot = null;
  for (const id of ['volume', 'mode', 'link']) {
    const l = LABELS.find(x => x.id === id), b = $(`.spot[data-for="${id}"]`); l.spot = b;
    const enter = () => { hot = id; b.classList.add('hot'); l.el.classList.add('hot'); }, leave = () => { if (hot === id) hot = null; b.classList.remove('hot'); l.el.classList.remove('hot'); };
    for (const x of [b, l.el]) {
      on(x, 'pointerenter', enter); on(x, 'pointerleave', leave); on(x, 'focus', enter); on(x, 'blur', leave);
      on(x, 'click', () => {
        if (id === 'volume') { STATE.volume = STATE.volume % 5 + 1; l.el.textContent = `VOLUME ${STATE.volume}/5`; sound.volume(STATE.volume / 5); }
        if (id === 'mode') { STATE.mode = (STATE.mode + 1) % 3; l.el.textContent = MODES[STATE.mode]; sound.mode(STATE.mode); }
        if (id === 'link') { STATE.link ^= 1; l.el.textContent = STATE.link ? 'PHONE LINKED' : 'PHONE LINK'; b.classList.toggle('set', !!STATE.link); }
        sound.tick(); b.classList.remove('ping'); void b.offsetWidth; b.classList.add('ping'); layoutLabels();
        clearTimeout(l.hold); hot = id; l.hold = setTimeout(() => { if (!b.matches(':hover') && !l.el.matches(':hover') && hot === id) hot = null; }, 1400);
      });
    }
  }

  // ---------- sound ----------
  const sound = createSound(), soundButton = $('.sound'), waveLine = $('.sound path'), hint = $('.hint');
  const toggleSound = () => { const on = sound.toggle(); soundButton.setAttribute('aria-pressed', on); soundButton.classList.toggle('on', on); hint.classList.add('used'); };
  on(soundButton, 'click', toggleSound);
  let waveK = 0, hintAt = { x: 0, y: 0, r: 0 };

  // ---------- slim scrollbar ----------
  const bar = $('.bar'), thumb = $('.bar i'); let dragBar = null;
  on(bar, 'pointerdown', e => { e.preventDefault(); stopSnap(); bar.setPointerCapture(e.pointerId); const h = bar.clientHeight, th = thumb.offsetHeight, y = e.clientY - bar.getBoundingClientRect().top, top = pos * (h - th); dragBar = { off: y >= top && y <= top + th ? y - top : th / 2 }; moveBar(e); });
  const moveBar = e => { if (!dragBar || loop) return; const h = bar.clientHeight, th = thumb.offsetHeight; scrollTo(0, clamp((e.clientY - bar.getBoundingClientRect().top - dragBar.off) / (h - th)) * range()); };
  on(bar, 'pointermove', moveBar);
  for (const n of ['pointerup', 'pointercancel']) on(bar, n, () => { dragBar = null; idle = 0; });

  // ---------- one frame ----------
  const slotAt = new THREE.Vector3(), fly = new THREE.Vector3(), free = new THREE.Vector3();
  const REST_TILT = new THREE.Euler(TILT, 0, 0), base = new THREE.Vector3();
  function poseAid(R, isA, p, S, turn, time, float) {
    const o = isA ? S.a(p) : S.b(p), rise = isA ? RISE_A(p) : RISE_B(p), k = isA ? AWAY_A(p) : AWAY_B(p), r = S.r(p), dir = isA ? -1 : 1, end = step(.85, 1, p);
    const face = S.pose(p) * .36 * dir, c = Math.cos(turn), n = Math.sin(turn), boxScale = .53 * (view.tall ? .98 : 1);
    // place inside the case, then straight out of it
    const q = loop ? step(0, .9, loop.t) : +(p < .5); // 1 = lying in the case; it flips mid-page, where the aids fly free and the slot has no effect
    slotAt.set(dir * mix(1.4, 1.3, q), mix(-.12, -.16, q) + R.lift, mix(.32, .02, q) + R.lift * .3).multiplyScalar(boxScale).applyEuler(REST_TILT).add(base);
    fly.copy(slotAt).addScaledVector(OUT, rise * 1.9 * (1 - end));
    // free flight: the two pass beside each other, never through each other
    const beside = -dir * (view.tall ? .68 : .5) * o.s * (1 + .5 * n * n);
    free.set(dir * r * c + o.x + n * beside, o.y, -dir * r * n + (o.z || 0) + c * beside);
    const w = k * (1 - end); // 0 in the case, 1 in free flight
    R.out.position.lerpVectors(fly, free, w);
    R.out.position.y += Math.sin((isA ? 10 : 0) + time * (isA ? 1 : .75)) * .05 * float;
    const yaw = turn + (isA ? 0 : PI) + face + PI * (1 - k);
    R.out.rotation.y = yaw + R.tilt.y; R.out.rotation.x = TILT * (1 - w) + R.tilt.x;
    R.roll.rotation.z = o.roll * k; R.own.rotation.y = o.own || 0; R.out.scale.setScalar(mix(mix(SLOT, BOXED, q) * boxScale / .53, o.s, w));
    R.root.position.copy(pivotAt).multiplyScalar(-(o.pivot || 0));
    const forming = loop ? step(.2, .75, loop.dir > 0 ? loop.t : LOOP - loop.t) * (1 - step(1.42, 1.5, loop.dir > 0 ? loop.t : LOOP - loop.t)) : 0;
    R.fade((isA ? 1 - step(.672, .715, p) * (1 - step(.875, .92, p)) : 1) * (1 - forming)); // the wire would hang across the headline in the close-up
    R.curl(Math.max(1 - step(.1, .8, k), step(.9, .985, p)));
  }

  let slow = 0, frames = 0; 
  function frame(t, forced) {
    const dt = forced ?? Math.min(.05, Math.max(0, (t - now) / 1000)); now = t; clock += dt;
    if (entered >= 0) entered += dt;
    if (!loop) follow(dt); else { loop.t += dt; if (loop.t >= LOOP) endLoop(); }
    const L = loop ? (loop.dir > 0 ? loop.t : LOOP - loop.t) : null, p = loop ? 0 : pos, S = view.tall ? STORY.tall : STORY.wide;
    const intro = entered < 0 ? 0 : entered;

    // case
    const c = CASE(p), low = view.tall ? -.95 : 0, drop = L === null ? mix(-9, 0, 1 - 2 ** (-9 * clamp((intro - .15) / 1.25))) * (intro < 1.6 ? 1 : 0) : 0;
    dip.t += dt; const d = dip.t < .25 ? inOut(dip.t / .25) : dip.t < .75 ? 1 - inOut((dip.t - .25) / .5) : 0;
    base.set(0, .1 + low + (calm ? 0 : drop) - d * .22 + Math.sin(clock * .8) * .035 * (1 - step(0, .03, p) * (1 - step(.97, 1, p))), 0);
    box.root.position.copy(base).addScaledVector(OUT, -c.back); box.root.position.y += c.y;
    box.root.rotation.set(TILT, 0, c.roll); box.root.scale.setScalar(.53 * (view.tall ? .98 : 1));
    box.lid(L === null ? (calm ? 1 : expo(clamp((intro - .75) / 1.15))) : expo(clamp((L - 1.45) / 1.05)));
    box.form(L === null ? (p > .235 ? 0 : 1) : step(.25, 1.35, L));

    // hearing aids
    const turn = PAIR(p), float = step(.12, .24, p) * (1 - step(.86, .98, p));
    for (const R of [A, B]) { R.lift = damp(R.lift, R.liftTo, 7, dt); R.tilt.x = damp(R.tilt.x, R.tiltTo.x, 6, dt); R.tilt.y = damp(R.tilt.y, R.tiltTo.y, 6, dt); }
    const hotTurn = hot && p > .52 && p < .61 ? TURN[hot] : [0, 0]; A.tiltTo.set(hotTurn[0], hotTurn[1]);
    poseAid(A, true, p, S, turn, clock, float); poseAid(B, false, p, S, turn, clock, float);
    coreK = damp(coreK, coreTo, 6, dt); corePulse = damp(corePulse, 0, 2.4, dt);
    const o = OPEN(p); A.open(o, clock, o * (1 + coreK * .25 + corePulse * .7 + sound.level * .3));
    const hideB = p > .73 && p < .858; B.out.visible = !hideB;

    // camera leans a little with the cursor
    mouse.lx = damp(mouse.lx, mouse.fine && mouse.px > -9e3 ? mouse.x : 0, 3, dt); mouse.ly = damp(mouse.ly, mouse.fine && mouse.py > -9e3 ? mouse.y : 0, 3, dt);
    world.rotation.set(mouse.ly * .035, mouse.lx * .05, 0); world.scale.setScalar(view.g); world.position.set(view.ox, view.oy, 0);
    scene.updateMatrixWorld();

    // stage
    const heroGone = step(.08, .17, p);
    U.uTime.value = clock; U.uLevel.value = sound.level;
    v.set(0, 0, 0); box.root.localToWorld(v).project(camera); U.uCenter.value.set(v.x * .5 * view.w / view.h, v.y * .5);
    U.uRings.value = 1 - heroGone; U.uDots.value = L === null ? heroGone : 1 - step(1.1, 2, L); U.uGrid.value = L === null ? step(.09, .18, p) : 1;
    U.uReveal.value = calm ? 3 : L === null ? 2.1 * (1 - (1 - clamp((intro - .5) / 5)) ** 2.4) + (looped ? 3 : 0) : L < 1.1 ? 0 : (L - 1.1) * 1.05 * (1 + (L - 1.1) * .5);
    U.uBurst.value = L === null ? 0 : Math.max(0, (L - .95) * .98 * (1 + Math.max(0, L - 1.6) * .5));
    U.uFade.value = clamp((intro - .1) / .7);
    U.uWarp.value = L === null ? (calm ? 0 : (1 - clamp(intro / 2.5)) ** 2 * 1.2) : Math.sin(PI * clamp(L / 2.4)) * .7;
    wave.t += dt; U.uWave.value = wave.t < wave.time ? .12 + 1.2 * (1 - (1 - wave.t / wave.time) ** 1.7) : -1;
    U.uJump.value = damp(U.uJump.value, 0, 3, dt); U.uSpeed.value = damp(U.uSpeed.value, clamp(Math.abs(speed) * 6, 0, 1), 8, dt);
    const arcOn = L === null ? step(.1, .16, p) : 1 - step(.5, 1.1, L);
    stage.arc.uArcOn.value = arcOn; stage.arc.uArc.value = L === null ? p * .965 : .965;
    if (intro > 6.5) looped ||= false;

    // draw
    const f = FOCUS(p); renderer.setRenderTarget(stage.half); renderer.render(stage.deep, stage.eye);
    renderer.setRenderTarget(null); renderer.clear();
    renderer.render(stage.back, stage.eye); renderer.clearDepth();
    if (f > .001 && !hideB) { setLayer(1); focus.draw(scene, camera, f, mix(1, .55, f), ratio * .7 * view.h / 900); renderer.clearDepth(); } else setLayer(0);
    renderer.render(scene, camera); renderer.clearDepth(); renderer.render(stage.front, stage.eye);

    // page
    again.classList.toggle('on', p > .975 && !loop);
    hover(p); drawLabels(p, !loop); drawText(p, dt, L === null ? intro > 1.05 : loop.dir > 0 && loop.t > 2.35);
    thumb.style.transform = `translateY(${(loop ? 0 : pos) * (bar.clientHeight - thumb.offsetHeight)}px)`;
    waveK = damp(waveK, sound.on ? 1 : 0, 5, dt);
    if (waveK > .002 || !waveLine.drawn) { waveLine.drawn = true; let s = 'M0 8'; for (let i = 1; i <= 32; i++) s += `L${i} ${(8 + Math.sin(i * .62 - clock * 7) * 4.2 * waveK * Math.sin(i / 32 * PI)).toFixed(2)}`; waveLine.setAttribute('d', s); }
    if (mouse.fine) {
      const show = p < .02 && !loop && !sound.on && mouse.free && !mouse.over && intro > 2.6 && mouse.px > 0; hint.classList.toggle('on', show);
      hintAt.x = damp(hintAt.x, mouse.px, 7, dt); hintAt.y = damp(hintAt.y, mouse.py, 7, dt); hintAt.r = damp(hintAt.r, clamp((mouse.px - hintAt.x) * .06, -9, 9), 7, dt);
      hint.style.transform = `translate(${hintAt.x + 18}px,${hintAt.y + 20}px) rotate(${hintAt.r}deg)`;
    }
    // Lower the sharpness for a moment when the computer cannot keep up
    if (forced === undefined && entered > 3) { frames++; if (dt > .021 && dt < .045) slow++; if (frames >= 120 && !loop && Math.abs(target - pos) < 1e-5) { if (slow > 24 && ratio > .81) setRatio(best = Math.max(.8, ratio - .15)); frames = slow = 0; } }
  }

  on(canvas, 'dblclick', e => e.preventDefault());
  on(canvas, 'click', () => { if (mouse.fine && pos < .02 && !mouse.over && !sound.on && !snap && entered > 2.6) toggleSound(); });
  on(window, 'resize', resize);
  history.scrollRestoration = 'manual';

  // ---------- start ----------
  let ticking = 0;
  const tick = t => { frame(t); ticking = requestAnimationFrame(tick); };
  async function start() {
    scrollTo(0, 0); resize();
    await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 2500))]); layoutLabels();
    // Draw every state once behind the loader, so nothing has to be prepared during the scroll
    U.uFade.value = 0; renderer.compile(scene, camera); renderer.compile(stage.back, stage.eye); renderer.compile(stage.deep, stage.eye);
    for (const p of [.82, .56, .9, .3, 0]) { pos = target = p; frame(performance.now(), 0); await new Promise(r => setTimeout(r, 0)); }
    // Time the heaviest poses behind the loader and pick the sharpness once, so it never changes during a scroll
    const gl = renderer.getContext(), px = new Uint8Array(4);
    for (let round = 0; round < 2; round++) {
      const times = [];
      for (const p of [.56, .82, .02]) { pos = target = p; for (let i = 0; i < 7; i++) { const s = performance.now(); frame(s, 1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (i > 1) times.push(performance.now() - s); } await new Promise(r => setTimeout(r, 0)); }
      const mid = times.sort((a, b) => a - b)[times.length >> 1];
      if (mid < 11 || ratio <= .8) break;
      setRatio(best = Math.max(.8, ratio * Math.max(.72, Math.sqrt(10 / mid))));
    }
    pos = target = 0; frame(performance.now(), 0);
    await new Promise(r => setTimeout(r, calm ? 0 : 500));
    if (life.signal.aborted) return;
    root.classList.add('ready'); entered = calm ? 9 : 0; now = performance.now();
    if (!life.signal.aborted) ticking = requestAnimationFrame(tick);
  }
  start();

  return {
    goTo,
    stop() {
      life.abort();
      cancelAnimationFrame(ticking);
      root.classList.remove('ready', 'locked');
      sound.stop();
      renderer.dispose();
    },
  };
}
