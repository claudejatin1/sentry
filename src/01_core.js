/* ===== 1. Engine loading, helpers, settings ===== */
const $ = id => document.getElementById(id);
const V_ = '0.170.0';
const CDN = [`https://cdn.jsdelivr.net/npm/three@${V_}/build/three.module.min.js`, `https://unpkg.com/three@${V_}/build/three.module.min.js`];
async function loadThree() {
  for (const url of CDN) { try { return await import(url); } catch (e) { console.warn('CDN failed, trying the next one', url); } }
  $('lmsg').textContent = 'Three.js could not be downloaded. Check your internet connection and reload the page.';
  throw new Error('Three.js unavailable');
}
const THREE = await loadThree();
const { Vector3: V3, Quaternion, Color, Matrix4 } = THREE;

const PI = Math.PI, TAU = PI * 2;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
const smooth = (x, a = 0, b = 1) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };
const seeded = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const UP = new V3(0, 1, 0), v1 = new V3(), v2 = new V3(), v3 = new V3(), v4 = new V3(), q1 = new Quaternion(), q2 = new Quaternion(), q3 = new Quaternion(), m1 = new Matrix4();
const ZAX = new V3(0, 0, 1), XAX = new V3(1, 0, 0);

const isTouchDevice = matchMedia('(pointer:coarse)').matches || (navigator.maxTouchPoints > 1 && !matchMedia('(pointer:fine)').matches);
const SET = { music: .6, sfx: .8, mute: false, quality: 'auto', diff: 'normal', sens: 1, inv: false, shake: 1 };
try { Object.assign(SET, JSON.parse(localStorage.getItem('aureon-settings') || '{}')); } catch (e) { /* storage blocked */ }
const saveSettings = () => { try { localStorage.setItem('aureon-settings', JSON.stringify(SET)); } catch (e) { /* storage blocked */ } };
const DIFF = { easy: { dmg: .55, hp: .75 }, normal: { dmg: 1, hp: 1 }, hard: { dmg: 1.5, hp: 1.35 } };
const diff = () => DIFF[SET.diff] || DIFF.normal;

const QUAL = {
  low: { pr: 1, shadow: 1024, post: false, msaa: 0, levels: 0, part: .5, far: 650 },
  medium: { pr: 1.4, shadow: 1536, post: true, msaa: 0, levels: 4, part: .75, far: 1500 },
  high: { pr: 1.75, shadow: 2048, post: true, msaa: 4, levels: 5, part: 1, far: 2400 }
};
let Q = QUAL[SET.quality] || (isTouchDevice ? QUAL.medium : QUAL.high);
const progress = async (p, msg) => { $('lbar').firstElementChild.style.width = p * 100 + '%'; $('lmsg').textContent = msg; await new Promise(r => setTimeout(r, 12)); };

/* Directional, height-aware fog shared by every standard material */
THREE.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
varying vec3 vFogV;
#endif`;
THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
vFogV = mvPosition.xyz * mat3(viewMatrix);
#endif`;
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
uniform vec3 fogColor; uniform float fogDensity; varying vec3 vFogV;
#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
float fd = length(vFogV); vec3 fdir = vFogV / max(fd, .001);
float wy = cameraPosition.y + vFogV.y * .5;
float dens = fogDensity * mix(.55, 1.35, exp(-max(wy, 0.) * .012));
float ff = 1. - exp(-dens * dens * fd * fd);
float sunAmt = pow(max(dot(fdir, normalize(vec3(-.52,.30,-.80))), 0.), 5.);
gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * (1. + sunAmt * vec3(3.2,1.7,.5)), ff);
#endif`;

/* ===== 2. Renderer, post-processing ===== */
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !Q.post, powerPreference: 'high-performance', stencil: false });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.info.autoReset = false;
const HDR = !!(renderer.extensions.get('EXT_color_buffer_float') || renderer.extensions.get('EXT_color_buffer_half_float'));

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, .15, 3000);
scene.fog = new THREE.FogExp2(0x2a1f3d, .0026);

/* tileable fractal noise used by sky, smoke, aura and ground */
const noiseTex = (() => {
  const N = 256, d = new Uint8Array(N * N * 4), r = seeded(77);
  for (let c = 0; c < 4; c++) {
    const acc = new Float32Array(N * N); let amp = 1, tot = 0;
    for (let o = 0, f = 4; o < 6; o++, f *= 2) {
      const g = Float32Array.from({ length: f * f }, r);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const u = x / N * f, v = y / N * f, i = u | 0, j = v | 0; let a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
        const i1 = (i + 1) % f, j1 = (j + 1) % f;
        acc[y * N + x] += amp * lerp(lerp(g[j * f + i], g[j * f + i1], a), lerp(g[j1 * f + i], g[j1 * f + i1], a), b);
      }
      tot += amp; amp *= .55;
    }
    for (let i = 0; i < N * N; i++) d[i * 4 + c] = clamp((acc[i] / tot - .5) * 1.7 + .5) * 255;
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
})();
const U = { time: { value: 0 }, noise: { value: noiseTex }, void_: { value: .25 }, dawn: { value: 0 }, flash: { value: 0 } };

const post = {
  rts: [], scene: null, tri: new THREE.Mesh(new THREE.BufferGeometry(), null), cam: new THREE.Camera(),
  u: { aberr: 0, radial: 0, god: 0, desat: 0, white: 0 },
  init() {
    this.tri.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.tri.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.tri);
    const vs = 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
    const mk = (fs, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: 'varying vec2 vUv;uniform sampler2D t;uniform vec2 px;' + fs, uniforms: { t: { value: null }, px: { value: new THREE.Vector2() }, ...uniforms }, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
    this.down = mk(`uniform float first;
      vec3 s(vec2 o){vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(30.));if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.85,1.9,l)/(1.+l*.06);}return c;}
      void main(){gl_FragColor=vec4(s(vec2(0))*.25+(s(vec2(1,1))+s(vec2(-1,1))+s(vec2(1,-1))+s(vec2(-1,-1)))*.1875,1.);}`, { first: { value: 0 } });
    this.up = mk(`uniform float k;void main(){vec3 c=texture2D(t,vUv).rgb*4.;
      c+=(texture2D(t,vUv+px*vec2(1,0)).rgb+texture2D(t,vUv-px*vec2(1,0)).rgb+texture2D(t,vUv+px*vec2(0,1)).rgb+texture2D(t,vUv-px*vec2(0,1)).rgb)*2.;
      c+=texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+px*vec2(1,-1)).rgb+texture2D(t,vUv+px*vec2(-1,1)).rgb;gl_FragColor=vec4(c/16.*k,1.);}`, { k: { value: .8 } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.comp = mk(`uniform sampler2D b;uniform float time,aberr,radial,god,desat,white,asp;
      vec3 aces(vec3 x){x*=.72;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){vec2 d=vUv-.5;float r2=dot(d*vec2(asp,1.)*.8,d*vec2(asp,1.)*.8);vec3 c;
        if(radial>.01){c=vec3(0);float w=smoothstep(.02,.35,r2)*radial;for(int i=0;i<6;i++){float f=float(i)/6.;c+=texture2D(t,vUv-d*f*.11*w).rgb;}c/=6.;}
        else c=texture2D(t,vUv).rgb;
        if(aberr>.01){vec2 o=d*aberr*.02;c.r=mix(c.r,texture2D(t,vUv+o).r,.85);c.b=mix(c.b,texture2D(t,vUv-o).b,.85);}
        c=min(c,vec3(30.))+texture2D(b,vUv).rgb*(.62+god*.25);
        float l=dot(c,vec3(.3,.59,.11));c=mix(c,vec3(l)*vec3(.85,.75,1.15),desat);
        c*=mix(vec3(1),vec3(1.1,1.02,.86),god);
        c=aces(c);c=mix(c,c*c*(3.-2.*c),.22);
        c*=1.-smoothstep(.12,.75,r2)*.55;c=mix(c,vec3(1.,.97,.88),white);
        c=mix(c*12.92,1.055*pow(max(c,vec3(1e-4)),vec3(1./2.4))-.055,step(.0031308,c));
        c+=(fract(sin(dot(gl_FragCoord.xy+fract(time)*61.,vec2(12.9898,78.233)))*43758.5)-.5)*.022;
        gl_FragColor=vec4(c,1.);}`, { b: { value: null }, time: { value: 0 }, aberr: { value: 0 }, radial: { value: 0 }, god: { value: 0 }, desat: { value: 0 }, white: { value: 0 }, asp: { value: 1 } });
  },
  resize(w, h) {
    this.rts.forEach(r => r.dispose()); this.rts = []; if (!Q.post) return;
    const type = HDR ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.rts.push(new THREE.WebGLRenderTarget(w, h, { type, samples: Q.msaa }));
    for (let i = 0; i < Q.levels; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); this.rts.push(new THREE.WebGLRenderTarget(w, h, { type, depthBuffer: false })); }
  },
  pass(mat, src, dst) { mat.uniforms.t.value = src.texture; mat.uniforms.px.value.set(1 / src.width, 1 / src.height); this.tri.material = mat; renderer.setRenderTarget(dst); renderer.render(this.s, this.cam); },
  render() {
    renderer.info.reset();
    if (!Q.post) { renderer.setRenderTarget(null); renderer.autoClear = true; renderer.render(scene, camera); $('fade').dataset.w = 0; return; }
    const R = this.rts; renderer.autoClear = true;
    renderer.setRenderTarget(R[0]); renderer.render(scene, camera);
    renderer.autoClear = false;
    for (let i = 1; i < R.length; i++) { this.down.uniforms.first.value = i === 1 ? 1 : 0; this.pass(this.down, R[i - 1], R[i]); }
    for (let i = R.length - 1; i > 1; i--) this.pass(this.up, R[i], R[i - 1]);
    const u = this.comp.uniforms; u.b.value = R[1].texture; u.time.value = U.time.value; u.asp.value = camera.aspect;
    for (const k in this.u) u[k].value = this.u[k];
    this.pass(this.comp, R[0], null);
  }
};
post.init();
let resScale = 1;
function resize() {
  const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
  const pr = Math.min(window.devicePixelRatio || 1, Q.pr) * resScale;
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  post.resize(Math.round(w * pr), Math.round(h * pr));
  if (typeof fx !== 'undefined' && fx.ready) fx.scale(h * pr);
}

/* ===== 3. Sky and lights ===== */
const SUN = new V3(-.52, .5, -.80).normalize();
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { time: U.time, noise: U.noise, vd: U.void_, dawn: U.dawn, flash: U.flash, fogc: { value: scene.fog.color } },
  vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.);gl_Position=p.xyww;}',
  fragmentShader: `varying vec3 d;uniform float time,vd,dawn,flash;uniform sampler2D noise;uniform vec3 fogc;
  void main(){vec3 v=normalize(d);float h=v.y;vec3 sd=normalize(vec3(-.52,.30,-.80));float s=max(dot(v,sd),0.);
    float hz=exp(-max(h,0.)*5.);
    vec3 zen=mix(vec3(.020,.018,.060),vec3(.10,.22,.48),dawn);vec3 mid=mix(vec3(.10,.055,.19),vec3(.75,.42,.22),dawn);
    vec3 c=mix(zen,mid,hz);
    c+=pow(s,4.)*vec3(.6,.23,.07)*(1.-vd*.5)+pow(s,40.)*vec3(1.5,.8,.25)*(1.-vd*.45)+pow(s,900.)*vec3(18,12,5)*(1.-vd*.7);
    if(h>.015){float t=(620.-cameraPosition.y*.6)/h;vec2 p=cameraPosition.xz+v.xz*t;float r=length(p);
      float a=exp(-r/420.)*6.*vd+time*.05*exp(-r/500.);float ca=cos(a),sa=sin(a);vec2 q=mat2(ca,-sa,sa,ca)*p;
      vec2 uv=q*.00042;float n=texture2D(noise,uv+time*.0012).r*.62+texture2D(noise,uv*2.7-time*.002).g*.38;
      float n2=texture2D(noise,uv+time*.0012+sd.xz*.018).r*.62+texture2D(noise,uv*2.7-time*.002+sd.xz*.03).g*.38;
      float cov=mix(.52,.36,vd)+dawn*.1;float dn=smoothstep(cov,cov+.26,n);float lit=clamp((n-n2)*3.5+.45,0.,1.);
      vec3 cc=mix(vec3(.035,.026,.07),mix(vec3(.55,.27,.20),vec3(1.5,.95,.55),dawn),lit*(.35+s*1.2));cc+=pow(s,8.)*vec3(1.4,.6,.15)*(1.-dn*.5)*(1.-vd*.4);
      cc+=flash*vec3(1.1,.8,2.2)*smoothstep(.45,.8,n);
      float core=exp(-r/110.)*vd;float arm=exp(-r/330.)*vd;cc+=vec3(.55,.12,1.3)*(arm*smoothstep(.42,.75,n)*2.+core*2.4);
      cc*=1.-smoothstep(60.,0.,r)*vd*.9;
      c=mix(c,cc,dn*smoothstep(.015,.16,h)*.95);}
    vec3 fc=fogc*(1.+pow(s,5.)*vec3(3.2,1.7,.5));c=mix(fc,c,smoothstep(-.02,.13,h));
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), skyMat); sky.frustumCulled = false; sky.renderOrder = -100; scene.add(sky);

const hemi = new THREE.HemisphereLight(0x8f86d8, 0x3a2a30, 1.25); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffbe7a, 3.6); scene.add(sun, sun.target);
sun.castShadow = true; sun.shadow.bias = -.0004; sun.shadow.normalBias = .06;
function applyShadow() {
  sun.shadow.mapSize.set(Q.shadow, Q.shadow); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  const c = sun.shadow.camera, e = 62; c.left = c.bottom = -e; c.right = c.top = e; c.near = 1; c.far = 520; c.updateProjectionMatrix();
}
applyShadow();
const heroLight = new THREE.PointLight(0xffc04a, 26, 26, 1.8), voidLight = new THREE.PointLight(0x9a3cff, 0, 70, 1.6);
const flashes = [0, 1].map(() => { const l = new THREE.PointLight(0xffffff, 0, 60, 1.7); l.userData = { t: 0, d: 1, i: 0 }; scene.add(l); return l; });
scene.add(heroLight, voidLight);
let pmrem = null, envRT = null;
function buildEnv() {
  if (envRT) envRT.dispose(); if (pmrem) pmrem.dispose();
  pmrem = new THREE.PMREMGenerator(renderer); const s = new THREE.Scene(); s.add(new THREE.Mesh(sky.geometry, skyMat)); s.children[0].frustumCulled = false;
  const g = new THREE.Mesh(new THREE.CircleGeometry(60, 24).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0x17131f })); g.position.y = -6; s.add(g);
  envRT = pmrem.fromScene(s, 0, .1, 200); scene.environment = envRT.texture; scene.environmentIntensity = .9; g.geometry.dispose(); g.material.dispose();
}
const FOGC = [new Color(0x2c2140), new Color(0x1a0f2e), new Color(0xd8b4a4)], tmpC = new Color();
const mood = { v: .25, d: 0, tv: .25, td: 0 };
function updateSky(dt) {
  mood.v = damp(mood.v, mood.tv, .8, dt); mood.d = damp(mood.d, mood.td, .7, dt);
  U.void_.value = mood.v; U.dawn.value = mood.d; U.flash.value = Math.max(0, U.flash.value - dt * 3.2);
  scene.fog.color.copy(FOGC[0]).lerp(FOGC[1], mood.v).lerp(FOGC[2], mood.d * .7);
  scene.fog.density = lerp(.0021, .0026, mood.v) * (1 - mood.d * .4);
  sun.intensity = lerp(lerp(4.2, 2.6, mood.v), 5, mood.d); hemi.intensity = lerp(1.75, 1.95, mood.d) + U.flash.value * 2;
}
function updateSun(p) {
  const s = 124 / Q.shadow, c = v1.copy(p); m1.lookAt(SUN, v2.set(0, 0, 0), UP); q1.setFromRotationMatrix(m1); q2.copy(q1).invert(); c.applyQuaternion(q2);
  c.x = Math.round(c.x / s) * s; c.y = Math.round(c.y / s) * s; c.applyQuaternion(q1); sun.target.position.copy(c); sun.position.copy(c).addScaledVector(SUN, 260);
}
