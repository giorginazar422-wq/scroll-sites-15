// Everything that is drawn: ocean, sky, coast, spray, wake, lens drops.
import * as T from 'three';
import { WAVE_GLSL, profileTexture, noiseTexture, oceanGeometry, TILES } from './wave.js';

export const SUN = new T.Vector3(-0.86, 0.5, -0.1).normalize();
export const U = {
  // shared by every water shader
  tP: { value: profileTexture },
  tN: { value: null },
  tSky: { value: null },
  uH: { value: 11 },
  uZ: { value: 0 },
  uT: { value: 0 },
  uC: { value: 0 },
  uSun: { value: SUN },
  uShadow: { value: new T.Vector4(0, 0, 0, 0) },
  uShadowDir: { value: new T.Vector2(0, -1) },
  uCam: { value: new T.Vector3() },
};

const SKY_GLSL = /* glsl */ `
uniform sampler2D tSky; uniform vec3 uSun;
vec3 skyAt(vec3 d,float blur){float az=atan(d.x,-d.z),el=asin(clamp(d.y,0.,1.));vec2 q=vec2(abs(mod(.16+.86*az+uT*.0012+1.,2.)-1.),clamp(.05+el/.5,.05,.985));
 vec3 c=textureLod(tSky,q,blur).rgb;c=mix(c,vec3(.02,.125,.36),smoothstep(.2,1.1,el)*.75);c=mix(c,c*vec3(.72,.86,1.04),.6*(1.-smoothstep(0.,.3,el)));
 float s=max(dot(d,uSun),0.);c+=vec3(1.,.82,.55)*(pow(s,1400.)*2.4+pow(s,260.)*.34+pow(s,40.)*.26+pow(s,6.)*.2);return c;}
`;

export function makeOcean(lite) {
  const mat = w =>
    new T.ShaderMaterial({
      uniforms: { ...U, ...w.u },
      side: T.DoubleSide,
      vertexShader: `${WAVE_GLSL}
uniform sampler2D tN; varying vec3 vP,vN,vT;varying vec4 vS;varying vec3 vI;
vec3 surf(float p,float e,float z,float st,out vec3 q){q=prof(p,st);vec3 r=vec3(q.x*uH+e+uX,q.y*uH*ampAt(z),z);
 float flatK=1.-smoothstep(.0,.3,q.y);r.y+=swell(r.x+uC,z+uZ)*(.25+.75*flatK);return r;}
void main(){float p=position.x,e=position.y,z=position.z,st=stageAt(z);vec3 q,q2;vec3 a=surf(p,e,z,st,q);
 float dp=.004;float s=p>.5?-1.:1.;vec3 tx=e!=0.?vec3(1.,(swell(a.x+uC+1.,z+uZ)-swell(a.x+uC,z+uZ)),0.):(surf(p+dp*s,0.,z,st,q2)-a)*s;
 vec3 tz=surf(p,e,z+.5,stageAt(z+.5),q2)-a;vec3 n=normalize(cross(tz,tx));
 float i=p*18.;float ww=smoothstep(2.1,2.8,st)*(1.-smoothstep(3.4,4.,st))*smoothstep(1.,4.,i)*(1.-smoothstep(14.,16.5,i));
 ww*=1.-.85*smoothstep(6.4,7.4,i)*(1.-smoothstep(9.,10.,i));
 float cr=smoothstep(3.2,6.2,i)*(1.-smoothstep(9.,11.5,i))*(1.-smoothstep(2.2,2.9,st));if(cr>0.){float h=textureLod(tN,vec2(z+uZ,uT*2.6+uWb.z*9.)/32.,1.).b+textureLod(tN,vec2((z+uZ)/8.,uT*.05),1.).b*.6-.8;cr*=uWa.x;a.y+=h*cr*1.15;a.x+=h*cr*.9;}
 if(ww>0.){float h=textureLod(tN,vec2(z+uZ,q.z*uH-uT*4.5)/32.,1.).b+textureLod(tN,vec2(z+uZ+uT*3.,q.z*uH)/8.,1.).b*.5;a+=vec3(.35,.94,0.)*(h-.5)*2.2*ww;}
 vP=a;vN=n;vT=normalize(tx);vS=vec4(z+uZ,q.z*uH-e+uArc,q.y*min(1.,.02+ampAt(z)*1.04),st);vI=vec3(i,e,q.z);
 gl_Position=projectionMatrix*viewMatrix*vec4(a,1.);}`,
      fragmentShader: `uniform sampler2D tN;uniform float uH,uZ,uT,uC;uniform vec4 uWa;uniform vec4 uShadow;uniform vec2 uShadowDir;
varying vec3 vP,vN,vT;varying vec4 vS;varying vec3 vI;${SKY_GLSL}
void main(){
 vec2 q=vS.xy;float y=vS.z,st=vS.w,i=vI.x;vec3 V=cameraPosition-vP;float D=length(V);V/=D;
 float front=smoothstep(7.4,8.6,i),steep=front*smoothstep(.02,.22,y);
 // ripples: round on the flat, drawn into long streaks up the face
 vec4 a=texture2D(tN,q/32.+vec2(uT*.006,0.)),b=texture2D(tN,q.yx/8.+vec2(0.,uT*.02)),c=texture2D(tN,q/2.+uT*.03),f1=texture2D(tN,vec2(q.x/8.,q.y/32.)),f2=texture2D(tN,vec2(q.x/4.+.3,q.y/16.));
 vec2 fl=(a.rg-.5)*1.1+(b.gr-.5)*.95+(c.rg-.5)*.55*(1.-smoothstep(12.,60.,D)),fc=(f1.rg-.5)*vec2(1.15,.4)+(f2.rg-.5)*vec2(.8,.25)+(b.gr-.5)*.22;
 vec2 sl=mix(fl,fc,steep);sl*=(1.-.72*smoothstep(40.,500.,D))*(1.-.6*steep*smoothstep(18.,100.,D));
 vec3 gN=normalize(vN);vec3 X=normalize(vT),Z=normalize(cross(X,gN));vec3 N=normalize(gN+X*sl.y*.8*(front>.5?-1.:-1.)-Z*sl.x*.8);
 if(dot(N,V)<0.)N=normalize(N-2.*dot(N,V)*V*.52);
 float nv=max(dot(N,V),0.),fr=.02+.98*pow(1.-nv,5.);
 // body colour: deep at the foot, turquoise where the sun shines through the thin upper wall
 float n1=a.b*.55+f1.b*.45,pocket=smoothstep(.5,1.7,st)*(1.-smoothstep(2.4,3.,st));
 vec3 deep=vec3(.0022,.021,.056),mid=vec3(.004,.088,.135),lit=vec3(.008,.27,.27),bright=vec3(.07,.58,.45);
 float up=smoothstep(-.05,.62,y+(n1-.5)*.55);
 vec3 col=mix(deep,mid,mix(.42+.5*(fl.x+fl.y),up,steep));
 float thin=front*smoothstep(.24,.92,y+(n1-.5)*.6);
 float through=pow(max(dot(-V,normalize(uSun+vec3(0.,-.25,0.))),0.),2.);
 col=mix(col,lit,thin*(.62+.38*through));col=mix(col,bright,front*smoothstep(.62,1.02,y+(n1-.5)*.75)*(.35+.65*through)*(.6+.4*pocket));
 col*=1.-.5*steep*(1.-smoothstep(0.,.42,y))*smoothstep(.2,1.,st);col*=1.+steep*clamp((fc.x*1.5+fc.y*1.2)*1.7+(f1.b-.5)*1.5+(f2.b-.5)*.8,-.6,.9)*(1.-.86*smoothstep(14.,95.,D));col*=1.-.42*steep*smoothstep(35.,130.,D);
 float sunN=max(dot(N,uSun),0.);col+=mid*sunN*.9*(1.-steep)+vec3(.0,.03,.04)*sunN;
 // reflection and glitter
 vec3 R=reflect(-V,N);R.y=abs(R.y);vec3 sk=skyAt(normalize(R+vec3(0.,.22,0.)),5.);vec3 inside=mix(vec3(.004,.05,.085),vec3(.03,.3,.3),y);
 sk=mix(sk,inside,steep*smoothstep(.35,-.3,R.x)*.85);col=mix(col,sk,clamp(fr*.72,0.,.62));
 vec3 Hh=normalize(uSun+V);float gl=pow(max(dot(N,Hh),0.),mix(260.,90.,steep));col+=vec3(1.,.86,.64)*gl*(.85-.45*steep);
 // foam
 vec2 gx=dFdx(q),gy=dFdy(q);
 float lip=smoothstep(5.,7.,i)*(1.-smoothstep(8.4,10.9+a.b*1.6,i)),spill=(smoothstep(.02,.55,st)*.95+.05)*(1.-.92*smoothstep(2.7,3.5,st));
 float veil=smoothstep(7.6,8.6,i)*(1.-smoothstep(9.2,13.8,i))*smoothstep(.1,.9,st);
 float ww=smoothstep(1.95,2.7,st)*(1.-smoothstep(2.8,3.5,st)*.93)*smoothstep(1.5,5.,i)*(1.-smoothstep(16.,17.,i));
 float hit=smoothstep(1.35,2.,st)*(1.-smoothstep(2.7,3.4,st))*smoothstep(14.8,15.7,i)*(1.-smoothstep(16.6,17.7,i));
 float core=smoothstep(2.3,2.8,st)*(1.-smoothstep(3.75,3.98,st))*smoothstep(8.6,10.,i)*(1.-smoothstep(15.8,17.,i));
 float streak=(1.-.7*smoothstep(25.,110.,D))*steep*(.6-.2*smoothstep(.55,.95,y))*smoothstep(.36,.66,texture2D(tN,vec2(q.x/32.,q.y/64.)).b+.05),patches=(1.-steep)*smoothstep(.53,.8,texture2D(tN,q/128.).b*.6+a.b*.4)*.62;
 float cover=max(max(lip*spill*1.15*smoothstep(.35,.95,uWa.x),veil*.74),max(max(ww,core)*1.5,max(hit*1.2,max(streak,patches))));
 if(cover>.02){ // foam is only worked out where there is some
 float fA=textureGrad(tN,vec2(q.x/16.,q.y/32.),gx/vec2(16.,32.),gy/vec2(16.,32.)).a,fB=textureGrad(tN,vec2(q.x/8.+.37,q.y/16.),gx/vec2(8.,16.),gy/vec2(8.,16.)).a,fC=textureGrad(tN,q/8.,gx/8.,gy/8.).a,fD=textureGrad(tN,q/4.+.2,gx/4.,gy/4.).a;
 float cells=fA*.5+fB*.5,fine=fC*.5+fD*.5;
 vec4 g4=textureGrad(tN,vec2(q.x/4.+.6,q.y/32.),gx/vec2(4.,32.),gy/vec2(4.,32.));cells=mix(cells,g4.b*.7+f1.b*.45-.1,.68*steep);
 float grain=mix(mix(cells,fine,.35),cells*.4+fine*.6,1.-steep);
 float foam=smoothstep(1.02-cover*.95,1.3-cover*.8,grain+.12*(b.b-.5));foam*=smoothstep(0.02,.2,cover);
 foam=clamp(foam,0.,1.)*mix(1.,.4,streak>cover-.01?1.:0.);
 float dl=.42+.72*max(dot(normalize(mix(gN,N,.9)),uSun),0.);dl=mix(dl,.62+.3*through,steep*.8);
 vec3 fcol=mix(vec3(.42,.6,.7),vec3(1.05,.97,.86),clamp(dl,0.,1.))*(.62+.42*fine+.2*b.b);
 col=mix(col,fcol*.92,foam*.94);}
 // craft shadow
 vec2 sd=vP.xz-uShadow.xy;float al=dot(sd,uShadowDir),ac=dot(sd,vec2(-uShadowDir.y,uShadowDir.x));float r=uShadow.z;
 col*=1.-uShadow.w*(1.-smoothstep(.45,1.15,length(vec2(al/(1.5*r),ac/(.75*r)))))*smoothstep(7.,9.,i);
 // distance
 if(D>120.){vec3 far=mix(vec3(.03,.16,.29),skyAt(normalize(vec3(-V.x,.012,-V.z)),4.),.38);col=mix(col,far,smoothstep(120.,2600.,D)*.86);}
 gl_FragColor=vec4(col,1.);}`,
    });
  const near = oceanGeometry(true, lite),
    far = oceanGeometry(false, lite),
    geo = { '-1': oceanGeometry(false, lite, false, true), 0: near, 1: oceanGeometry(true, true), 2: far, 3: oceanGeometry(false, lite, true) };
  const all = new T.Group();
  for (const w of TILES) {
    const o = new T.Mesh(geo[w.j], mat(w));
    o.frustumCulled = false;
    o.renderOrder = (w.j < 0 ? 4 : w.j) * 0.01;
    all.add(o);
  }
  return all;
}

export function makeSky() {
  const m = new T.ShaderMaterial({
    uniforms: U,
    side: T.BackSide,
    depthWrite: false,
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position.z=gl_Position.w*.999999;}',
    fragmentShader: `uniform float uT;varying vec3 d;${SKY_GLSL}void main(){gl_FragColor=vec4(skyAt(normalize(d),0.),1.);}`,
  });
  const o = new T.Mesh(new T.SphereGeometry(100, 32, 16), m);
  o.frustumCulled = false;
  o.renderOrder = 1;
  return o; // after the water, so hidden sky costs nothing
}

export function makeCoast(map, centre, flip) {
  const g = new T.PlaneGeometry(1250, 177, 24, 1),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = centre + (flip * p.getX(i)) / 1500;
    p.setXYZ(i, Math.sin(a) * 1500, p.getY(i) + 88 - 13, -Math.cos(a) * 1500);
  }
  const m = new T.MeshBasicMaterial({ map, transparent: true, side: T.DoubleSide, toneMapped: false, color: new T.Color(0.72, 0.78, 0.84) });
  const o = new T.Mesh(g, m);
  o.renderOrder = -5;
  o.frustumCulled = false;
  return o;
}

function spriteAtlas() {
  // left: droplets, right: soft puff
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const x = c.getContext('2d');
  let s = 11;
  const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) {
    const a = R() * 6.283,
      d = Math.pow(R(), 0.8) * 112,
      r = 0.6 + Math.pow(R(), 5) * 5.5 * (1 - d / 150);
    x.fillStyle = `rgba(255,255,255,${0.35 + R() * 0.6})`;
    x.beginPath();
    x.arc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, r, 0, 7);
    x.fill();
  }
  for (let i = 0; i < 90; i++) {
    const a = R() * 6.283,
      d = Math.pow(R(), 0.7) * 58,
      r = 12 + R() * 44,
      px = 384 + Math.cos(a) * d,
      py = 128 + Math.sin(a) * d,
      g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, 'rgba(255,255,255,.11)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(256, 0, 256, 256);
  }
  const t = new T.CanvasTexture(c);
  t.generateMipmaps = true;
  t.minFilter = T.LinearMipmapLinearFilter;
  return t;
}
const QUAD = () => {
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
};
const SPRAY_FRAG = `uniform sampler2D tS;varying vec2 vU;varying vec4 vC;void main(){float a=texture2D(tS,vU).a*vC.a;if(a<.004)discard;gl_FragColor=vec4(vC.rgb*a,a);}`;
const SPRAY_OPTS = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor };
let atlas;

// Spray thrown by the craft: simulated on the CPU
export function makeSpray(max) {
  atlas ||= spriteAtlas();
  const g = QUAD(),
    P = new Float32Array(max * 3),
    W = new Float32Array(max * 3),
    D = new Float32Array(max * 4);
  const aP = new T.InstancedBufferAttribute(P, 3),
    aW = new T.InstancedBufferAttribute(W, 3),
    aD = new T.InstancedBufferAttribute(D, 4);
  [aP, aW, aD].forEach(a => a.setUsage(T.DynamicDrawUsage));
  g.setAttribute('iP', aP);
  g.setAttribute('iV', aW);
  g.setAttribute('iD', aD);
  const m = new T.ShaderMaterial({
    ...SPRAY_OPTS,
    uniforms: { tS: { value: atlas } },
    fragmentShader: SPRAY_FRAG,
    vertexShader: `attribute vec3 iP,iV;attribute vec4 iD;varying vec2 vU;varying vec4 vC;
void main(){vec4 c=viewMatrix*vec4(iP,1.);vec3 v=mat3(viewMatrix)*iV;float puff=step(.5,iD.z),sp=length(v.xy);float an=iD.w*6.283;vec2 ax=mix(sp>.01?v.xy/sp:vec2(1.,0.),vec2(cos(an),sin(an)),puff);
 float st=mix(1.+min(sp*.07,1.5),1.,puff),s=iD.y;vec2 k=ax*position.x*s*st+vec2(-ax.y,ax.x)*position.y*s;c.xy+=k;gl_Position=projectionMatrix*c;vec4 nz=projectionMatrix*vec4(0.,0.,min(c.z+s*(.4+1.7*puff),-.4),1.);gl_Position.z=nz.z/nz.w*gl_Position.w;
 vU=vec2((position.x*.5+.5)*.5+.5*puff,position.y*.5+.5);float a=iD.x;vC=vec4(mix(vec3(.8,.92,.98),vec3(1.2,1.1,.96),clamp(.55+iV.y*.03+iD.w*.35,0.,1.)),a*mix(.95,.1,puff)*smoothstep(2.2,5.5,-c.z));}`,
  });
  const o = new T.Mesh(g, m);
  o.frustumCulled = false;
  o.renderOrder = 6;
  const list = [];
  let n = 0;
  for (let i = 0; i < max; i++) list.push({ l: 0 });
  return {
    mesh: o,
    add(x, y, z, vx, vy, vz, size, life, puff) {
      const q = list[(n = (n + 1) % max)];
      q.x = x;
      q.y = y;
      q.z = z;
      q.vx = vx;
      q.vy = vy;
      q.vz = vz;
      q.s = size;
      q.l = q.L = life;
      q.p = puff ? 1 : 0;
      q.r = Math.random();
    },
    shift(dx) {
      for (const q of list) q.x += dx;
    },
    update(dt, dz, vx) {
      // dz: how far the rider's frame moved, vx: the rider's speed towards the waves
      let k = 0;
      for (const q of list) {
        if (q.l <= 0) continue;
        q.l -= dt;
        if (q.l <= 0) continue;
        const dr = Math.exp(-dt * (q.p ? 2.2 : 0.7));
        q.vx *= dr;
        q.vz *= dr;
        q.vy = q.vy * dr - (q.p ? 1.6 : 15) * dt;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        q.z += q.vz * dt - dz;
        const t = 1 - q.l / q.L;
        P[k * 3] = q.x;
        P[k * 3 + 1] = q.y;
        P[k * 3 + 2] = q.z;
        W[k * 3] = q.vx - vx * 0.25;
        W[k * 3 + 1] = q.vy;
        W[k * 3 + 2] = q.vz - (dz / Math.max(dt, 0.001)) * 0.25;
        D[k * 4] = Math.min(1, t * 14) * Math.pow(1 - t, q.p ? 1.3 : 0.8);
        D[k * 4 + 1] = q.s * (1 + t * (q.p ? 2.2 : 1.3));
        D[k * 4 + 2] = q.p;
        D[k * 4 + 3] = q.r;
        k++;
      }
      g.instanceCount = k;
      aP.needsUpdate = aW.needsUpdate = aD.needsUpdate = true;
    },
  };
}

// Spray off the crest, the throwing lip and the foam ball: computed on the GPU
export function makeCrest(count, w) {
  atlas ||= spriteAtlas();
  const g = QUAD(),
    S = new Float32Array(count * 4);
  for (let i = 0; i < S.length; i++) S[i] = Math.random();
  g.setAttribute('iS', new T.InstancedBufferAttribute(S, 4));
  g.instanceCount = count;
  const m = new T.ShaderMaterial({
    ...SPRAY_OPTS,
    uniforms: { ...U, ...w.u, tS: { value: atlas } },
    fragmentShader: SPRAY_FRAG,
    vertexShader: `${WAVE_GLSL}attribute vec4 iS;varying vec2 vU;varying vec4 vC;
float h(float n){return fract(sin(n*91.17)*43758.5453);}
void main(){float L=.9+iS.y*1.3,ph=uT/L+iS.x*7.,k=floor(ph),t=fract(ph);float r1=h(k+iS.x*131.),r2=h(k*1.7+iS.y*77.),r3=h(k*2.3+iS.z*53.);
 float age=t*L;float z=(70.-mod(r1*170.+iS.w*13.,170.))*uWa.z;
 float st=stageAt(z);bool ball=iS.z>.6&&st>1.55;float puff=step(.52,iS.w);
 float p=ball?mix(5.,8.4,sqrt(r2))/18.:mix(5.6,8.,r2*r2)/18.;vec3 q=prof(p,st);vec3 P=vec3(q.x*uH+uX,q.y*uH*ampAt(z),z);if(ball)P.x+=r3*1.5;
 vec3 v=ball?vec3(mix(-1.,9.,r2),mix(3.,13.,r3*r3),mix(-4.,4.,r1)):vec3(mix(-7.,-1.,r3)+3.*step(.8,r2),mix(1.5,6.5,r2),mix(1.,6.,r3));
 float dr=(1.-exp(-1.4*age))/1.4;P+=v*dr;P.y-=mix(5.5,1.,puff)*age*age*(ball?1.3:.6);
 float amt=ball?.85:(.25+.75*smoothstep(.1,.8,st))*(1.-smoothstep(3.,3.8,st)*.8);amt*=step(r3,.25+amt)*smoothstep(.45,.8,uWa.x);
 float s=(ball?mix(.7,2.,r1):mix(.4,1.35,r1))*mix(1.,1.45,puff)*(1.+t*1.6)*uH/11.;
 vec4 c=viewMatrix*vec4(P,1.);float an=iS.w*40.+k;c.xy+=mat2(cos(an),sin(an),-sin(an),cos(an))*position.xy*s;gl_Position=projectionMatrix*c;vec4 nz=projectionMatrix*vec4(0.,0.,min(c.z+s*.8*puff,-.4),1.);gl_Position.z=nz.z/nz.w*gl_Position.w;
 vU=vec2((position.x*.5+.5)*.5+.5*puff,position.y*.5+.5);float near=smoothstep(3.,9.,-c.z);
 vC=vec4(mix(vec3(.95,1.03,1.08),vec3(1.25,1.16,1.02),r2*.6+.4),min(1.,t*9.)*pow(1.-t,1.2)*amt*mix(.9,.25,puff)*near);}`,
  });
  const o = new T.Mesh(g, m);
  o.frustumCulled = false;
  o.renderOrder = 5;
  return o;
}

// White trail the hull leaves on the water
export function makeWake(rows, cols) {
  const g = new T.BufferGeometry(),
    P = new Float32Array(rows * cols * 3),
    A = new Float32Array(rows * cols * 4),
    idx = [];
  for (let j = 0; j < rows - 1; j++)
    for (let i = 0; i < cols - 1; i++) {
      const a = j * cols + i;
      idx.push(a, a + 1, a + cols, a + 1, a + cols + 1, a + cols);
    }
  const p = new T.BufferAttribute(P, 3),
    a = new T.BufferAttribute(A, 4);
  [p, a].forEach(b => b.setUsage(T.DynamicDrawUsage));
  g.setAttribute('position', p);
  g.setAttribute('a', a);
  g.setIndex(idx);
  const m = new T.ShaderMaterial({
    uniforms: U,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -8,
    vertexShader: 'attribute vec4 a;varying vec4 v;void main(){v=a;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D tN;varying vec4 v;void main(){vec2 q=v.xy;float e=abs(v.z),n=texture2D(tN,q/8.).a*.5+texture2D(tN,q/4.+.3).a*.5,b=texture2D(tN,q/2.).b;
 n=mix(n,b*1.1,.45);float edge=exp(-pow((e-.66)/.22,2.))*.7+exp(-pow(e/.36,2.))*.85;float k=v.w*edge,d=texture2D(tN,q*1.5).a;n=mix(n,d,.3);float f=smoothstep(.84-k*.95,1.36-k*.6,n+.3*(b-.5));float a=f*min(1.,v.w*1.3)*(1.-smoothstep(.86,1.,e));gl_FragColor=vec4(mix(vec3(.62,.78,.84),vec3(1.,.96,.88),b),a*.9);}`,
  });
  const o = new T.Mesh(g, m);
  o.frustumCulled = false;
  o.renderOrder = 2;
  return {
    mesh: o,
    P,
    A,
    rows,
    cols,
    done() {
      p.needsUpdate = a.needsUpdate = true;
    },
  };
}

export function makePost() {
  const drops = Array.from({ length: 16 }, () => new T.Vector4(0, 0, 0.01, 0));
  const u = { tD: { value: null }, uA: { value: 1.6 }, uPx: { value: new T.Vector2(1, 1) }, uDrops: { value: drops }, uFlood: { value: 0 } };
  const m = new T.ShaderMaterial({
    uniforms: u,
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D tD;uniform float uA,uFlood;uniform vec2 uPx;uniform vec4 uDrops[16];varying vec2 v;
void main(){vec2 o=vec2(0.);float sh=0.;for(int i=0;i<16;i++){vec4 d=uDrops[i];if(d.w<.01)continue;vec2 q=(v-d.xy)*vec2(uA,1.);q.y*=q.y>0.?.62:1.;float l=length(q)/d.z;if(l<1.){float k=1.-l*l;o-=q/vec2(uA,1.)*k*1.5*d.w;sh+=(smoothstep(1.,.75,l)*(.16*q.y/d.z-.03))*d.w;}}
 vec2 p=v+o;vec3 c=texture2D(tD,p).rgb;
 const vec3 K=vec3(.3,.59,.11);float m=sqrt(dot(c,K)),n1=sqrt(dot(texture2D(tD,p+vec2(-.5,-.5)*uPx).rgb,K)),n2=sqrt(dot(texture2D(tD,p+vec2(.5,-.5)*uPx).rgb,K)),n3=sqrt(dot(texture2D(tD,p+vec2(-.5,.5)*uPx).rgb,K)),n4=sqrt(dot(texture2D(tD,p+vec2(.5,.5)*uPx).rgb,K));
 float lo=min(m,min(min(n1,n2),min(n3,n4))),hi=max(m,max(max(n1,n2),max(n3,n4)));if(hi-lo>max(.045,hi*.11)){vec2 dr=vec2(-((n1+n2)-(n3+n4)),(n1+n3)-(n2+n4));dr=clamp(dr/(min(abs(dr.x),abs(dr.y))+.015),-6.,6.)*uPx;
 vec3 q1=.5*(texture2D(tD,p-dr*.1667).rgb+texture2D(tD,p+dr*.1667).rgb),q2=.5*q1+.25*(texture2D(tD,p-dr*.5).rgb+texture2D(tD,p+dr*.5).rgb);float l2=sqrt(dot(q2,K));c=l2<lo||l2>hi?q1:q2;}c*=1.+sh*1.4;c=mix(c,vec3(.86,.92,.95),uFlood*.6);
 c=max(c,0.);vec3 h=max(c-.72,0.);c=min(c,.72)+.28*(1.-exp(-h/.3));
 c=mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));c=mix(c,c*c*(3.-2.*c),.22);gl_FragColor=vec4(c,1.);}`,
  });
  const s = new T.Scene(),
    q = new T.Mesh(new T.PlaneGeometry(2, 2), m);
  q.frustumCulled = false;
  s.add(q);
  return { scene: s, cam: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), u, drops };
}
export const loadNoise = r => {
  U.tN.value = noiseTexture(r);
};
