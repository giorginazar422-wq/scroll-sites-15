import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const V3 = THREE.Vector3;
export const PEARL = '#d5d1cf', CHAMPAGNE = '#e3c8b4';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;

// Joins all still parts that share a material and move with the same group, so each needs one draw instead of ten.
function join(root, moving, keep = []) {
  root.updateMatrixWorld(true);
  const sets = new Map(), old = [];
  root.traverse(m => {
    if (!m.isMesh || keep.includes(m) || m.material.isShaderMaterial) return;
    let home = m.parent; while (!moving.includes(home)) home = home.parent;
    const id = home.uuid + m.material.uuid + m.renderOrder;
    if (!sets.has(id)) sets.set(id, { home, material: m.material, order: m.renderOrder, list: [] });
    const g = m.geometry.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.applyMatrix4(new THREE.Matrix4().copy(home.matrixWorld).invert().multiply(m.matrixWorld));
    sets.get(id).list.push(g.index ? g.toNonIndexed() : g); old.push(m);
  });
  old.forEach(m => m.removeFromParent());
  return [...sets.values()].map(({ home, material, order, list }) => { const m = new THREE.Mesh(mergeVertices(mergeGeometries(list)), material); m.renderOrder = order; home.add(m); return m; });
}

// ---------- light ----------
export function buildEnvironment(renderer) {
  const room = new THREE.Scene();
  room.background = new THREE.Color('#1d1411');
  const box = (color, power, w, h, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
  };
  box('#fff3e8', 7.5, 7, 3.4, -4, 8, 4.5);
  box('#ffe6d2', 5, 2, 9, 9, 2, 3);
  box('#ffe0c8', 3.2, 1.4, 9, -9, 0, 2);
  box('#e2bfa6', 1.5, 9, 2.2, 0, -8, 4);
  box('#ffeadb', 5.5, 7, 1.2, 1, 5, -8);
  box('#8a6552', .9, 12, 7, 0, 1, 11);
  const pm = new THREE.PMREMGenerator(renderer), map = pm.fromScene(room, .035, .1, 60).texture;
  pm.dispose();
  return map;
}

// ---------- materials ----------
// "form" lets the case build itself out of light: the edges come first, then the body.
function formed(material, form) {
  material.onBeforeCompile = s => {
    s.uniforms.uForm = form;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uForm;')
      .replace('#include <opaque_fragment>', `
        float rimLight = pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 2.2);
        float shown = smoothstep(0., 1., uForm * 1.7 - (1. - rimLight) * .7);
        outgoingLight = mix(vec3(1., .78, .6) * (.25 + rimLight * 2.2), outgoingLight, smoothstep(.45, 1., uForm));
        diffuseColor.a *= shown;
        #include <opaque_fragment>`);
  };
  return material;
}
// Milky silicone: solid, slightly glossy. Only fades as a whole during the close-up.
const silicone = (o = {}) => new THREE.MeshPhysicalMaterial({ color: '#dcd4ce', roughness: .3, envMapIntensity: .95, transparent: true, ...o });
const pearl = (o = {}) => new THREE.MeshPhysicalMaterial({ color: PEARL, roughness: .36, clearcoat: .55, clearcoatRoughness: .22, envMapIntensity: .8, ...o });
const metal = (o = {}) => new THREE.MeshPhysicalMaterial({ color: CHAMPAGNE, metalness: 1, roughness: .27, envMapIntensity: 1.25, ...o });

// ---------- the body: one centre line with a changing radius ----------
const LINE = new THREE.CatmullRomCurve3([[.74, 1.62], [.36, 1.12], [.06, .46], [-.1, -.3], [-.09, -1.2]].map(p => new V3(p[0], p[1], 0)), false, 'centripetal');
const WIDE = [.35, .505, .6, .625, .59], DEEP = [.34, .455, .51, .53, .51];
function table(list, s) {
  const f = clamp(s) * (list.length - 1), i = Math.min(list.length - 2, Math.floor(f)), t = f - i;
  const p = [list[Math.max(0, i - 1)], list[i], list[i + 1], list[Math.min(list.length - 1, i + 2)]];
  return .5 * (2 * p[1] + (p[2] - p[0]) * t + (2 * p[0] - 5 * p[1] + 4 * p[2] - p[3]) * t * t + (3 * p[1] - p[0] - 3 * p[2] + p[3]) * t ** 3);
}
export const CUT = .83;
export const lineAt = s => LINE.getPoint(clamp(s));
export const wideAt = s => table(WIDE, s);
export const deepAt = s => table(DEEP, s);
// side: angle round the outline measured from the +normal side. k: share of the radius. z: share of the depth.
function bodyPoint(s, turn, k, z, out) {
  const c = LINE.getPoint(s), t = LINE.getTangent(s), r = wideAt(s), a = turn;
  const nx = -t.y, ny = t.x;
  out.set(c.x + (nx * Math.cos(a) + t.x * Math.sin(a)) * r * k, c.y + (ny * Math.cos(a) + t.y * Math.sin(a)) * r * k, z * deepAt(s));
  return out;
}
// The outline as a list of [s, turn], open where the body is cut.
function outline(from, to, capTop, capEnd, n = 60, m = 26) {
  const list = [];
  for (let i = 0; i <= n; i++) list.push([mix(from, to, i / n), 0]);
  if (capEnd) for (let i = 1; i < m; i++) list.push([to, Math.PI * i / m]);
  const side = [];
  for (let i = 0; i <= n; i++) side.push([mix(to, from, i / n), Math.PI]);
  const topCap = [];
  if (capTop) for (let i = 1; i <= m; i++) topCap.push([from, Math.PI + Math.PI * i / m]);
  if (capEnd || !capTop) return [[...list, ...side, ...topCap]];
  return [[...side, ...topCap, ...list.slice(1)]];
}
function loft(path, profile, closed) {
  const pos = [], nor = [], idx = [], w = profile.length, p = new V3(), a = new V3(), b = new V3(), c = new V3(), d = new V3();
  path.forEach(([s, turn], i) => {
    profile.forEach(([k, z], j) => {
      bodyPoint(s, turn, k, z, p); pos.push(p.x, p.y, p.z);
      // Normal from neighbours on the full surface, so cut edges stay invisible while closed.
      const cap = Math.sin(turn) !== 0 && Math.abs(Math.sin(turn)) > 1e-6, e = .004;
      const P0 = profile[Math.max(0, j - 1)], P1 = profile[Math.min(w - 1, j + 1)];
      const kk = Math.max(k, .02);
      if (cap) { bodyPoint(s, turn - .02, kk, z, a); bodyPoint(s, turn + .02, kk, z, b); }
      else if (turn > 1) { bodyPoint(Math.min(1, s + e), turn, kk, z, a); bodyPoint(Math.max(0, s - e), turn, kk, z, b); }
      else { bodyPoint(Math.max(0, s - e), turn, kk, z, a); bodyPoint(Math.min(1, s + e), turn, kk, z, b); }
      bodyPoint(s, turn, P0[0], P0[1], c); bodyPoint(s, turn, P1[0], P1[1], d);
      b.sub(a).cross(d.sub(c)).normalize();
      LINE.getPoint(s, c); if (b.x * (p.x - c.x) + b.y * (p.y - c.y) + b.z * (p.z - c.z) < 0) b.negate();
      if (k < .02 || !isFinite(b.x)) b.set(0, 0, Math.sign(z) || 1);
      nor.push(b.x, b.y, b.z);
      if (i < path.length - 1 && j < w - 1) { const q = i * w + j; idx.push(q, q + w, q + 1, q + 1, q + w, q + w + 1); }
    });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  // Make every face agree with its normal.
  const v = i => new V3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
  for (let i = 0; i < idx.length; i += 3) {
    const f = v(idx[i + 1]).sub(v(idx[i])).cross(v(idx[i + 2]).sub(v(idx[i])));
    const n = new V3(); for (let q = 0; q < 3; q++) n.add(new V3(nor[idx[i + q] * 3], nor[idx[i + q] * 3 + 1], nor[idx[i + q] * 3 + 2]));
    if (f.dot(n) < 0) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  }
  g.setIndex(idx);
  return g;
}
const SEAM = .24;
function shellProfile(sign) {
  const out = [[.9, SEAM * .8], [.945, SEAM + .005], [.972, SEAM + .03], [.985, SEAM + .07]];
  const n = 2.35, a0 = .3;
  for (let i = 0; i <= 26; i++) {
    const a = mix(a0, Math.PI / 2, i / 26), k = Math.cos(a) ** (2 / n), z = SEAM + (1 - SEAM) * Math.sin(a) ** (2 / n);
    out.push([i === 26 ? 0 : Math.min(k, .985), z]);
  }
  return out.map(([k, z]) => [k, z * sign]);
}
const seamProfile = [];
for (let i = 0; i <= 14; i++) { const a = mix(-Math.PI / 2, Math.PI / 2, i / 14); seamProfile.push([.9 + .085 * Math.cos(a) ** .8, SEAM * .93 * Math.sin(a)]); }

// ---------- wire and ear tip ----------
const WIRE_OUT = [[.74, 1.62], [.9, 1.93], [1.08, 2.1], [1.33, 2.1], [1.62, 1.84], [1.9, 1.3], [2.02, .7], [2.04, .12]];
const WIRE_IN = [[.74, 1.62], [.87, 1.88], [1, 1.98], [1.13, 1.91], [1.26, 1.56], [1.32, 1.12], [1.33, .66], [1.33, .16]];
const wireCurve = pts => new THREE.CatmullRomCurve3(pts.map((p, i) => new V3(p[0], p[1], 0)), false, 'centripetal');
// The tip hangs exactly on the end of the wire, so the two can never come apart.
const TIP_OUT = new V3(...WIRE_OUT.at(-1), 0), TIP_IN = new V3(...WIRE_IN.at(-1), 0);

function buildTip(soft) {
  const g = new THREE.Group();
  const turned = (pts, n) => new THREE.Mesh(new THREE.LatheGeometry(new THREE.CatmullRomCurve3([...pts].reverse().map(p => new V3(p[0], p[1], 0)), false, 'centripetal').getPoints(n).map(p => new THREE.Vector2(Math.max(0, p.x), p.y)), 40), soft);
  // Sleeve: closes round the wire at the top and flows into the bud below
  const sleeve = turned([[.03, .2], [.08, .205], [.102, .18], [.106, .06], [.114, -.06], [.15, -.15], [.24, -.24]], 18);
  // Bud: one solid piece with three soft steps and a small sound opening
  const bud = turned([[0, .37], [.16, .35], [.31, .25], [.39, .08], [.385, -.08], [.33, -.2], [.292, -.235], [.31, -.27], [.325, -.35], [.29, -.46], [.235, -.51], [.222, -.535], [.24, -.57], [.238, -.65], [.19, -.73], [.12, -.765], [.085, -.755], [.072, -.7], [.066, -.58], [0, -.57]], 72);
  bud.rotation.z = Math.PI / 2 - .12; bud.position.set(.02, -.45, 0);
  g.add(sleeve, bud);
  return g;
}

export function buildAid({ opens }) {
  const root = new THREE.Group(), body = new THREE.Group();
  const shellMat = pearl(), seamMat = metal(), wireMat = silicone(), tipMat = silicone();
  const add = (geo, mat, to = body) => { const m = new THREE.Mesh(geo, mat); to.add(m); return m; };
  const parts = { cap: new THREE.Group(), discs: new THREE.Group(), core: new THREE.Group(), chip: new THREE.Group() };
  const cut = opens ? CUT : 1;
  const main = outline(0, cut, true, !opens)[0];
  for (const z of [1, -1]) add(loft(main, shellProfile(z)), shellMat);
  add(loft(main, seamProfile), seamMat);

  // Collar that holds the wire
  const tan = LINE.getTangent(0), collar = add(new THREE.LatheGeometry([[.17, -.08], [.155, .05], [.1, .2], [.085, .4], [.07, .43], [0, .43]].map(p => new THREE.Vector2(...p)), 40), new THREE.MeshPhysicalMaterial({ color: '#dcd4ce', roughness: .3 }));
  collar.position.copy(lineAt(0)).addScaledVector(tan, -.2);
  collar.quaternion.setFromUnitVectors(new V3(0, 1, 0), tan.clone().negate());

  const wireGeo = new THREE.TubeGeometry(wireCurve(WIRE_OUT), 64, .052, 10), curled = new THREE.TubeGeometry(wireCurve(WIRE_IN), 64, .052, 10);
  wireGeo.morphAttributes.position = [curled.attributes.position]; wireGeo.morphAttributes.normal = [curled.attributes.normal];
  const wire = add(wireGeo, wireMat); wire.renderOrder = 3; wire.frustumCulled = false;
  const tip = buildTip(tipMat); body.add(tip); tip.traverse(m => { if (m.isMesh) m.renderOrder = 4; });

  // Status light on both faces, touch points along the seam
  const light = new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff3e6').multiplyScalar(1.6) });
  const at = lineAt(.9), faceZ = deepAt(.9);
  for (const z of [1, -1]) { const d = add(new THREE.SphereGeometry(.034, 18, 12), light, opens ? parts.cap : body); d.scale.z = .35; d.position.set(at.x - .16, at.y + .02, z * faceZ * .985); }
  const touches = [.2, .5, .72].map(s => {
    const p = bodyPoint(s, Math.PI, .985, 0, new V3()), q = bodyPoint(s, 0, .985, 0, new V3()), inner = p.x > q.x ? p : q;
    const d = add(new THREE.SphereGeometry(.03, 16, 10), light); d.position.copy(inner); return inner.clone();
  });
  // Anchors on the face, used for labels and hotspots
  const anchors = { shell: new V3(), wire: wireCurve(WIRE_OUT).getPoint(.93), volume: null, mode: null, link: null };
  bodyPoint(.3, 0, .35, .97, anchors.shell);
  anchors.volume = bodyPoint(.17, 0, .05, 1, new V3()); anchors.mode = bodyPoint(.52, 0, .05, 1, new V3()); anchors.link = bodyPoint(.8, 0, .02, 1, new V3());

  let coreMesh, halo;
  if (opens) {
    const capPath = outline(CUT, 1, false, true)[0];
    for (const z of [1, -1]) add(loft(capPath, shellProfile(z)), shellMat, parts.cap);
    add(loft(capPath, seamProfile), seamMat, parts.cap);
    const c = lineAt(CUT), t = LINE.getTangent(CUT), r = wideAt(CUT), d = deepAt(CUT);
    const axis = parts.axis = new THREE.Group(), capAxis = parts.capAxis = new THREE.Group(); axis.position.copy(c); axis.quaternion.setFromUnitVectors(new V3(0, 1, 0), t); body.add(axis);
    const sq = d / r, round = pts => {
      // Same soft-square outline as the body, so rims and shells meet exactly.
      const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 104), q = g.attributes.position, n = 2.35;
      for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i), l = Math.hypot(x, z); if (l > 1e-5) { const f = (Math.abs(x / l) ** n + Math.abs(z / l) ** n) ** (-1 / n); q.setX(i, x * f); q.setZ(i, z * f); } }
      g.computeVertexNormals(); return g;
    };
    const lathe = (pts, mat, to) => { const m = add(round(pts), mat, to); m.scale.z = sq; return m; };
    const dark = new THREE.MeshPhysicalMaterial({ color: '#4b3e38', metalness: .75, roughness: .42, side: THREE.DoubleSide });
    const inner = new THREE.MeshPhysicalMaterial({ color: '#7d706a', roughness: .55, side: THREE.DoubleSide });
    // Rim of the open body: metal ring, clear collar, dark well
    const rimR = r * .955;
    lathe([[r * .955, -.06], [r * .968, -.02], [rimR * .975, .012], [rimR * .9, .015], [rimR * .88, -.01], [rimR * .86, -.5]], metal({ side: THREE.DoubleSide }), axis);
    lathe([[rimR * .85, -.3], [rimR * .85, .07], [rimR * .82, .09], [rimR * .79, .07], [rimR * .77, -.45], [0, -.5]], dark, axis);
    // Cap: inner wall and rim
    capAxis.position.copy(c); capAxis.quaternion.copy(axis.quaternion); parts.cap.add(capAxis);
    lathe([[r * .955, .06], [r * .968, .02], [r * .955, -.004], [rimR * .94, -.012]], metal({ side: THREE.DoubleSide }), capAxis);
    lathe([[rimR * .95, -.008], [rimR * .92, -.006], [rimR * .88, .04], [rimR * .8, .5], [rimR * .5, .78], [0, .84]], inner, capAxis);
    lathe([[rimR * .55, .5], [rimR * .55, .16], [rimR * .5, .12], [rimR * .42, .12], [rimR * .42, .5]], dark, capAxis);
    body.add(parts.cap);

    // Glowing core
    const glow = { uTime: { value: 0 }, uPower: { value: 0 } };
    const coreMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: true,
      uniforms: glow,
      vertexShader: 'varying vec3 vP,vN,vV;void main(){vP=position;vec4 m=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',
      fragmentShader: `uniform float uTime,uPower;varying vec3 vP,vN,vV;
        float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
        float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
        void main(){vec3 q=vP*vec3(2.3,1.2,2.3)+vec3(0.,uTime*.2,uTime*.12);float a=n(q+n(q*1.1+uTime*.1)*2.2);
        float vein=smoothstep(.09,.0,abs(a-.5));float rim=pow(1.-max(dot(vN,vV),0.),2.);
        vec3 c=mix(vec3(1.,.955,.9),vec3(.88,.64,.49),clamp(vein*.62+smoothstep(.55,.85,a)*.5,0.,1.));c+=vec3(1.,.8,.6)*rim*.12;
        gl_FragColor=vec4(c*mix(.5,1.,uPower),1.);}`,
    });
    coreMesh = add(new THREE.SphereGeometry(1, 56, 40), coreMat, parts.core);
    const cp = coreMesh.geometry.attributes.position; // rounded lens
    for (let i = 0; i < cp.count; i++) { const y = cp.getY(i); cp.setY(i, Math.sign(y) * Math.abs(y) ** .8); }
    coreMesh.geometry.computeVertexNormals();
    coreMesh.scale.set(.4, .15, .4 * sq);
    halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffc49a', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false, opacity: 0 }));
    halo.scale.setScalar(3); halo.renderOrder = 1; coreMesh.renderOrder = 2; parts.core.add(halo);
    const lamp = new THREE.PointLight('#ffc9a0', 0, 7, 1.6); lamp.layers.enable(1); parts.core.add(lamp);
    axis.add(parts.core);

    // Disc stack
    const steel = metal({ color: '#a98c79', roughness: .34 }), groove = new THREE.MeshPhysicalMaterial({ color: '#2f2622', metalness: .8, roughness: .38 });
    const disc = (radius, y0, y1, mat, bevel = .018) => lathe([[0, y0], [radius - bevel, y0], [radius, y0 + bevel], [radius, y1 - bevel], [radius - bevel, y1], [0, y1]], mat, parts.discs);
    disc(.5, -.24, -.12, steel); disc(.475, -.12, -.1, groove, .004); disc(.5, -.1, 0, metal({ roughness: .28 })); disc(.47, 0, .02, groove, .004); disc(.5, .02, .1, steel);
    disc(.43, .1, .2, groove); disc(.36, .2, .3, new THREE.MeshPhysicalMaterial({ color: '#3a2f2a', metalness: .6, roughness: .5 }));
    // Fine rings on the visible face
    for (let i = 0; i < 6; i++) { const t2 = add(new THREE.TorusGeometry(.1 + i * .066, i % 2 ? .009 : .014, 10, 80), i % 2 ? metal() : steel, parts.discs); t2.rotation.x = Math.PI / 2; t2.position.y = -.243; t2.scale.y = sq; }
    const well = lathe([[0, -.252], [.075, -.252], [.082, -.245]], groove, parts.discs); well.scale.z = sq;
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, b = add(new THREE.BoxGeometry(.13, .075, .02), groove, parts.discs); b.position.set(Math.cos(a) * .497, .06, Math.sin(a) * .497 * sq); b.lookAt(parts.discs.localToWorld(new V3(0, .06, 0))); }
    axis.add(parts.discs);

    // Gold chip
    const gold = new THREE.MeshPhysicalMaterial({ color: '#c99a4e', metalness: 1, roughness: .34, envMapIntensity: 1.2 });
    const plate = new THREE.Shape(); const pw = .2, ph = .27, pr = .09;
    plate.moveTo(-pw + pr, -ph); plate.lineTo(pw - pr, -ph); plate.quadraticCurveTo(pw, -ph, pw, -ph + pr); plate.lineTo(pw, ph - pr); plate.quadraticCurveTo(pw, ph, pw - pr, ph); plate.lineTo(-pw + pr, ph); plate.quadraticCurveTo(-pw, ph, -pw, ph - pr); plate.lineTo(-pw, -ph + pr); plate.quadraticCurveTo(-pw, -ph, -pw + pr, -ph);
    const chip = add(new THREE.ExtrudeGeometry(plate, { depth: .05, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 3, curveSegments: 14 }), gold, parts.chip);
    chip.rotation.x = Math.PI / 2;
    for (let i = 0; i < 6; i++) { const b = add(new THREE.CylinderGeometry(.017, .017, .02, 14), groove, parts.chip); b.position.set((i % 2 - .5) * .15, -.07, (Math.floor(i / 2) - 1) * .13); }
    axis.add(parts.chip);
    root.userData.glow = { ...glow, halo, lamp };
    Object.assign(anchors, { axis });
  }
  root.add(body);

  // open 0..1: the parts slide out along the axis; bob keeps them alive
  const t = LINE.getTangent(CUT);
  join(root, [body, tip, parts.cap, parts.discs, parts.core, parts.chip, parts.axis, parts.capAxis].filter(Boolean), [wire, coreMesh]);
  const wells = opens ? [...parts.axis.children, ...parts.capAxis.children].filter(m => m.isMesh) : [];
  const clear = [wireMat, tipMat]; let seen = 1;
  const api = {
    fade(k) { if (k === seen) return; seen = k; clear.forEach(m => { m.opacity = k; }); wire.visible = tip.visible = k > .004; },
    root, body, tip, wire, anchors, touches, parts,
    curl(k) { wire.morphTargetInfluences[0] = k; tip.position.lerpVectors(TIP_OUT, TIP_IN, k); tip.scale.setScalar(mix(1, .96, k)); tip.rotation.y = k * 1.02 * (opens ? -1 : 1); /* a mirrored pair: the small end turns back and outwards, so the full-size bud fits inside the case */ },
    open(k, time = 0, power = k) {
      if (!opens) return;
      const b = Math.sin(time * 1.1) * .025 * k, b2 = Math.sin(time * 1.1 + 1.3) * .025 * k;
      parts.core.position.y = mix(-.2, .42, k) + b;
      parts.discs.position.y = mix(.16, 1.06, k) + b2;
      parts.chip.position.y = mix(.3, 1.82, k) + b;
      parts.cap.position.copy(t).multiplyScalar(1.86 * k + b2 * .6);
      const inside = k > .004; wells.forEach(m => { m.visible = inside; }); coreMesh.visible = halo.visible = parts.discs.visible = parts.chip.visible = inside; // the lamp stays on the stage: changing the number of lights rebuilds every material
      const g = root.userData.glow; g.uTime.value = time; g.uPower.value = power; g.halo.material.opacity = power * .85; g.lamp.intensity = power * 3.4;
    },
  };
  api.curl(0); api.open(0);
  return api;
}

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  [[0, .9], [.12, .62], [.26, .28], [.45, .1], [.7, .025], [1, 0]].forEach(([s, a]) => r.addColorStop(s, `rgba(255,255,255,${a})`));
  g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------- charging case ----------
const W = 3.86, H = 2.72, N = 2.75;
const rim = (a, k = 0) => { const c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** (2 / N) * (W + k), Math.sign(s) * Math.abs(s) ** (2 / N) * (H + k)]; };
function bowl(profile, seg = 160) { // profile: [inset, z], last inset 'c' collapses to the centre
  const pos = [], idx = [], w = profile.length;
  for (let i = 0; i < seg; i++) for (const [k, z, shrink = 1] of profile) { const p = rim(i / seg * Math.PI * 2, k); pos.push(p[0] * shrink, p[1] * shrink, z); }
  for (let i = 0; i < seg; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j, b = ((i + 1) % seg) * w + j; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const domeShell = (depth, n = 30, pw = 2.7) => { const out = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2; out.push([0, -depth * Math.sin(a) ** (2 / pw), Math.max(.0001, Math.cos(a) ** (2 / pw))]); } return out; };

export function buildCase() {
  const root = new THREE.Group(), form = { value: 1 };
  const opt = { transparent: true, side: THREE.DoubleSide, forceSinglePass: true };
  const outer = formed(pearl(opt), form), gold = formed(metal(opt), form);
  const floor = formed(pearl({ ...opt, color: '#9f9691', roughness: .5, clearcoat: 0, envMapIntensity: .5 }), form);
  const inside = formed(pearl({ ...opt, color: '#d8d0ca', roughness: .3, clearcoat: .9, envMapIntensity: .75 }), form);
  const add = (g, m, to) => { const x = new THREE.Mesh(g, m); to.add(x); return x; };
  add(bowl(domeShell(2.1, 30, 3.6)), outer, root);
  add(bowl([[0, 0], [.02, .03], [0, .055], [-.05, .065], [-.1, .055], [-.12, .02]]), gold, root);
  add(bowl([[-.12, .02], [-.2, .035], [-.3, .01]]), inside, root);
  // Tray with two cradles
  const rings = 46, seg = 160, pos = [], idx = [];
  const cradle = (x, y) => { const q = (Math.abs(Math.abs(x) - 1.86) / 1.62) ** 2.6 + (Math.abs(y) / 2.12) ** 2.6; const t = clamp((1.02 - q) / .42); return t * t * (3 - 2 * t); };
  for (let j = 0; j <= rings; j++) for (let i = 0; i < seg; i++) { const k = j / rings, p = rim(i / seg * Math.PI * 2, -.3), x = p[0] * k, y = p[1] * k; pos.push(x, y, .01 - .1 * clamp((1 - k) * 8) - .95 * cradle(x, y)); }
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg; idx.push(a, a + seg, b, b, a + seg, b + seg); }
  const tray = new THREE.BufferGeometry(); tray.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tray.setIndex(idx); tray.computeVertexNormals(); add(tray, floor, root);

  const hinge = new THREE.Group(); hinge.position.set(0, H + .02, .07); root.add(hinge);
  const lid = new THREE.Group(); lid.position.set(0, -H - .02, 0); lid.scale.z = -1; hinge.add(lid);
  add(bowl(domeShell(1.25)), outer, lid);
  add(bowl([[0, 0], [.02, .025], [0, .04], [-.05, .045], [-.1, .03], [-.11, 0]]), gold, lid);
  add(bowl(domeShell(1.05).map(([k, z, s]) => [-.11, z, s])), inside, lid);
  for (const [x, len, m] of [[0, 1.5, gold], [-1.1, .55, outer], [1.1, .55, outer]]) { const c = add(new THREE.CylinderGeometry(.09, .09, len, 24), m, root); c.rotation.z = Math.PI / 2; c.position.set(x, H + .04, .07); }
  const led = add(new THREE.SphereGeometry(.045, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff1e2').multiplyScalar(1.6), transparent: true }), root);
  led.position.set(0, -H * .93, -.85); led.scale.z = .5;
  join(root, [root, lid], [led]);
  return {
    root, hinge, led,
    lid(k) { hinge.rotation.x = -k * 1.52; },
    form(v) { form.value = v; root.visible = v > .002; led.material.opacity = clamp(v * 2 - 1); },
  };
}
