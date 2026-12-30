import * as THREE from 'three';

// Everything behind and in front of the product: sound rings, triangle grid, particles, light lines, scroll arc, grain.
const NOISE = `
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}`;
const FULL = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const shared = {
  uTime: { value: 0 }, uAspect: { value: 1.6 }, uCenter: { value: new THREE.Vector2() }, uPx: { value: 1 }, uPortrait: { value: 0 },
  uRings: { value: 1 }, uGrid: { value: 0 }, uReveal: { value: 0 }, uBurst: { value: 0 }, uLevel: { value: 0 }, uWave: { value: -1 },
  uJump: { value: 0 }, uSpeed: { value: 0 }, uDots: { value: 0 }, uFade: { value: 0 }, uWarp: { value: 0 },
};
const quad = (fragmentShader, uniforms, extra = {}) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: FULL, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra }));
  m.frustumCulled = false; return m;
};

const BACK = `varying vec2 vUv;uniform float uTime,uAspect,uRings,uGrid,uReveal,uBurst,uLevel,uWave,uSpeed,uFade,uWarp;uniform vec2 uCenter;${NOISE}
float tri(vec2 p,float w){ // triangle grid
  float a=abs(fract(p.y)-.5),b=abs(fract(p.y*.5+p.x*.866)-.5),c=abs(fract(p.y*.5-p.x*.866)-.5);
  vec3 d=vec3(a,b,c);vec3 f=fwidth(vec3(p.y,p.y*.5+p.x*.866,p.y*.5-p.x*.866))*w;
  vec3 l=1.-smoothstep(vec3(0.),f,d);return max(l.x,max(l.y,l.z));}
void main(){
  vec2 q=(vUv-.5)*vec2(uAspect,1.);
  float edge=dot(q,q);q*=1.+edge*(uWarp*.7)+edge*uSpeed*.05*(noise(q*9.+uTime)-.5);
  vec3 col=vec3(.079,.056,.052)*(1.08-.5*length(q*vec2(.7,1.)));
  // rings
  vec2 c=q-uCenter;float wob=(noise(c*2.4+uTime*.07)-.5)*.035;float r=length(c)+wob;float ang=atan(c.y,c.x);
  float seen=1.-smoothstep(uReveal-.28,uReveal,r);
  float ph=r*25.-uTime*.7;float w=.5+.5*sin(ph+sin(ph*.5)*.7);
  float ridge=pow(w,1.9),slope=cos(ph+sin(ph*.5)*.7);
  float env=smoothstep(.13,.34,r)*(1.-smoothstep(.62,1.22,r));
  float light=.34+.66*pow(max(0.,cos(ang-.45)),1.3)+.5*pow(max(0.,cos(ang-3.3)),1.5)-.18*noise(c*3.-uTime*.05);
  vec3 rc=mix(vec3(.13,.088,.077),vec3(.33,.232,.2),ridge)*ridge;
  rc+=vec3(.36,.235,.19)*pow(max(0.,slope),4.)*.1*(.4+noise(c*5.+uTime*.1));
  rc+=vec3(.12,.08,.07)*.35;
  float amp=1.+uLevel*1.5*(.5+.5*sin(r*24.-uTime*6.));
  float shade=1.-.8*exp(-r*r*38.);
  vec3 ringCol=rc*env*light*amp*shade;
  if(uWave>=0.){float d=r-uWave;ringCol+=vec3(.6,.42,.34)*exp(-d*d*420.)*(1.-smoothstep(.3,1.2,uWave))*.9;}
  // a single dark pool under the case
  col=mix(col,col*.62+ringCol,uRings*seen);
  // grid, seen slightly from the side so it has depth
  if(uGrid>.001){vec2 g=q*mat2(.985,.17,-.17,.985);g*=1.+.22*g.y;g+=vec2(uTime*.006,uTime*.0035);
    float l=tri(g*4.6,1.6);float soft=noise(q*2.1+uTime*.05);
    col+=vec3(.3,.19,.15)*l*uGrid*(1.-seen*uRings)*(.1+.2*soft)*(1.-.5*length(q));
    float l2=tri(g*4.6+.02,5.);col+=vec3(.2,.12,.1)*l2*uGrid*(1.-seen*uRings)*.05;}
  // ring burst that restarts the page
  if(uBurst>.0){float d=r-uBurst;float th=.028+uBurst*.055;float core=smoothstep(th,th*.55,abs(d));float halo=exp(-abs(d)*(15.-6.*min(uBurst,1.)));
    float white=smoothstep(.2,.5,uBurst);float streak=pow(noise(vec2(ang*46.,r*3.-uTime*2.)),5.)*smoothstep(.34,.0,abs(d));
    float out1=1.-smoothstep(1.,1.6,uBurst);
    vec3 b=mix(vec3(.62,.36,.24),vec3(1.,.93,.86),white*core)*core+vec3(.72,.4,.27)*halo*.75+vec3(1.,.72,.56)*streak*.6;
    col+=b*out1*smoothstep(0.,.08,uBurst);}
  gl_FragColor=vec4(col*uFade,1.);}`;

// The arc: starts at twelve o'clock and grows clockwise. Soft tail, bright tip.
const FRONT = `varying vec2 vUv;uniform float uTime,uAspect,uPx,uArc,uArcOn,uRadius,uWarp;uniform vec2 uArcAt;${NOISE}
void main(){vec2 q=(vUv-.5)*vec2(uAspect,1.)-uArcAt;float r=length(q);float a=atan(q.x,q.y);if(a<0.)a+=6.28318;a/=6.28318;
  float d=abs(r-uRadius);float on=step(a,uArc);float back=(uArc-a);
  float tail=smoothstep(0.,max(.14,uArc*.42),a);float w=uPx*.75;
  float line=(1.-smoothstep(w,w+uPx*1.1,d))*on*tail;
  float glow=exp(-d*95.)*on*tail*.2*smoothstep(0.,.02,back);
  float ta=uArc*6.28318;vec2 tip=vec2(sin(ta),cos(ta))*uRadius;float td=length(q-tip);
  float dot1=1.-smoothstep(uPx*2.2,uPx*3.4,td);float tg=exp(-td*70.)*.5;
  vec3 c=vec3(1.,.86,.76)*(line*.92+dot1)+vec3(1.,.6,.42)*(glow+tg);
  float g=(hash(vUv*vec2(1931.,1177.)+fract(uTime*7.31))-.5)*.034;
  gl_FragColor=vec4(c*uArcOn+max(g,0.),max(-g,0.));}`;

export function buildStage() {
  const deep = new THREE.Scene(), back = new THREE.Scene(), front = new THREE.Scene(), eye = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);
  const u = shared, arc = { uArc: { value: 0 }, uArcOn: { value: 0 }, uRadius: { value: .36 }, uArcAt: { value: new THREE.Vector2() } };
  // The rings are soft, so they are drawn at half size and enlarged. This saves most of the work per frame.
  const half = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, type: THREE.HalfFloatType });
  deep.add(quad(BACK, u));
  back.add(quad('varying vec2 vUv;uniform sampler2D t;void main(){gl_FragColor=vec4(texture2D(t,vUv).rgb,1.);}', { t: { value: half.texture } }));
  front.add(quad(FRONT, { ...u, ...arc }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));

  let seed = 7; const rnd = () => ((seed = seed * 16807 % 2147483647) - 1) / 2147483646;
  // Fine dust that gathers on the rings
  const N = 2400, a = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    const group = rnd(), ang = group < .42 ? 2.75 + (rnd() + rnd() + rnd() - 1.5) * .95 : group < .84 ? -.35 + (rnd() + rnd() + rnd() - 1.5) * .95 : rnd() * 6.283;
    a.set([ang, .4 + (rnd() + rnd() - 1) * .22 + rnd() * .16, rnd(), rnd()], i * 4);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 4));
  const dust = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 a;uniform float uTime,uAspect,uReveal,uRings,uJump,uLevel,uPx,uBurst;uniform vec2 uCenter;varying float vA;
      void main(){float s=a.z*6.283;float r=a.y;float ang=a.x+uTime*.006*(a.w-.3);
      float fly=clamp((uReveal-.15)*1.1,0.,1.);fly=1.+2.3*pow(fly-1.,3.)+1.3*pow(fly-1.,2.);r*=mix(.35,1.,fly);
      r+=.018*sin(uTime*(.25+a.w*.4)+s)+uJump*.05*(.4+a.w);ang+=.02*sin(uTime*.2+s*2.+r*9.)+.05*sin(r*7.+uTime*.12);
      vec2 p=vec2(cos(ang),sin(ang))*r+uCenter;gl_Position=vec4(p.x*2./uAspect,p.y*2.,0.,1.);
      float tw=.55+.45*sin(uTime*(.8+a.w*1.6)+s*3.);vA=uRings*tw*(.25+.75*a.w)*smoothstep(uReveal,uReveal-.25,r)*(1.+uLevel);
      gl_PointSize=(1.1+a.w*a.w*1.9)/uPx/900.;}`,
    fragmentShader: 'varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,.8,.68)*vA*(1.-smoothstep(.25,.5,d)),1.);}',
  }));
  dust.frustumCulled = false; dust.renderOrder = 1; back.add(dust);

  // Large soft dots after the hero
  const M = 60, b = new Float32Array(M * 4); for (let i = 0; i < M * 4; i++) b[i] = rnd();
  const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(new Float32Array(M * 3), 3)); g2.setAttribute('a', new THREE.BufferAttribute(b, 4));
  const dots = new THREE.Points(g2, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 a;uniform float uTime,uDots,uPx;varying float vA;
      void main(){vec2 p=fract(vec2(a.x+uTime*.004*(a.z-.5)+.02*sin(uTime*.2+a.w*6.),a.y+uTime*.006*(.3+a.w)));gl_Position=vec4(p*2.-1.,0.,1.);
      vA=uDots*(.1+.2*a.z)*(.6+.4*sin(uTime*.5+a.x*20.));gl_PointSize=(5.+a.w*10.)/uPx/900.;}`,
    fragmentShader: 'varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.8,.55,.44)*vA*(1.-smoothstep(.1,.5,d)),1.);}',
  }));
  dots.frustumCulled = false; dots.renderOrder = 1; back.add(dots);

  // Bundles of thin light lines that sweep past now and then
  const pos = [], bun = [], SEG = 60;
  for (let k = 0; k < 4; k++) for (let i = 0; i < 6; i++) for (let j = 0; j < SEG; j++) for (const e of [0, 1]) { pos.push((j + e) / SEG, i / 5 - .5, 0); bun.push(k, ((i * 37) % 11) / 11); }
  const g3 = new THREE.BufferGeometry(); g3.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g3.setAttribute('b', new THREE.Float32BufferAttribute(bun, 2));
  const lines = new THREE.LineSegments(g3, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec2 b;uniform float uTime,uAspect,uDots;varying float vA;
      void main(){float t=position.x,i=position.y;float cyc=9.,time=uTime/cyc+b.x*.25;float n=floor(time),f=fract(time);
      float dir=mod(b.x+n,2.)<1.?1.:-1.;float off=fract(sin((n+b.x*7.)*12.9898)*43758.5);
      float x=mix(-.62,.62,t)*uAspect;float y=(off-.5)*.8+(t-.5)*.5*dir+sin(t*3.1+off*6.)*.07+i*(.05+.1*t)+i*i*.05;
      gl_Position=vec4(x*2./uAspect,y*2.,0.,1.);
      float head=f*4.2-.6-b.y*.35;float w=smoothstep(head-1.1,head,t)*(1.-smoothstep(head,head+.03,t));
      vA=w*uDots*.42*smoothstep(0.,.1,t)*smoothstep(1.,.85,t);}`,
    fragmentShader: 'varying float vA;void main(){gl_FragColor=vec4(vec3(1.,.7,.54)*vA,1.);}',
  }));
  lines.frustumCulled = false; lines.renderOrder = 2; back.add(lines);
  return { deep, half, back, front, eye, u, arc };
}

// Soft focus for the second hearing aid while it waits in the background.
export function buildFocus(renderer) {
  const opt = { type: THREE.HalfFloatType, depthBuffer: false };
  const sharp = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), one = new THREE.WebGLRenderTarget(2, 2, opt), two = new THREE.WebGLRenderTarget(2, 2, opt);
  const eye = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1), scene = new THREE.Scene();
  const blur = new THREE.ShaderMaterial({
    vertexShader: FULL, depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } },
    fragmentShader: 'varying vec2 vUv;uniform sampler2D t;uniform vec2 d;void main(){vec4 s=vec4(0.);float w=0.;for(int i=-8;i<=8;i++){float x=float(i)/8.,k=exp(-x*x*3.2);s+=texture2D(t,vUv+d*x)*k;w+=k;}gl_FragColor=s/w;}',
  });
  const show = new THREE.ShaderMaterial({
    vertexShader: FULL, depthTest: false, depthWrite: false, transparent: true, premultipliedAlpha: true, uniforms: { a: { value: null }, b: { value: null }, k: { value: 0 }, dim: { value: 1 } },
    fragmentShader: 'varying vec2 vUv;uniform sampler2D a,b;uniform float k,dim;void main(){vec4 c=mix(texture2D(a,vUv),texture2D(b,vUv),smoothstep(0.,.35,k));c*=dim;float al=max(c.a,1e-4);gl_FragColor=vec4(c.rgb/al,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor=vec4(gl_FragColor.rgb*al,al);}',
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blur); mesh.frustumCulled = false; scene.add(mesh);
  const pass = (m, target) => { mesh.material = m; renderer.setRenderTarget(target); renderer.render(scene, eye); };
  return {
    size(w, h) { sharp.setSize(w, h); one.setSize(w >> 1, h >> 1); two.setSize(w >> 1, h >> 1); },
    draw(scene3, camera, k, dim, unit) {
      const c = renderer.getClearAlpha();
      renderer.setClearAlpha(0); renderer.setRenderTarget(sharp); renderer.clear(); camera.layers.set(1); renderer.render(scene3, camera); camera.layers.set(0);
      const r = k * 15 * unit;
      blur.uniforms.t.value = sharp.texture; blur.uniforms.d.value.set(r / sharp.width, 0); pass(blur, one);
      blur.uniforms.t.value = one.texture; blur.uniforms.d.value.set(0, r / sharp.height); pass(blur, two);
      renderer.setRenderTarget(null); renderer.setClearAlpha(c);
      Object.assign(show.uniforms.a, { value: sharp.texture }); show.uniforms.b.value = two.texture; show.uniforms.k.value = k; show.uniforms.dim.value = dim; pass(show, null);
    },
  };
}
