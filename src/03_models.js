/* ===== 5. Sculpting: signed-distance bodies turned into skinned meshes ===== */
const BN = ['hips', 'spine', 'chest', 'neck', 'head', 'uaL', 'faL', 'haL', 'uaR', 'faR', 'haR', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR'];
const BP = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15];
const BI = Object.fromEntries(BN.map((n, i) => [n, i])), NB = BN.length;
const ARM_A = 40 * PI / 180, AD = [Math.sin(ARM_A), -Math.cos(ARM_A)];

const ell = (bone, c, r, k = .04, rz = 0, sub = 0) => ({ t: 0, bone, c, r, k, cz: Math.cos(-rz), sz: Math.sin(-rz), sub, b: c, br: Math.max(...r) });
const cap = (bone, a, b, ra, rb, k = .04, sub = 0) => ({ t: 1, bone, a, d: [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ra, rb, k, sub, b: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], br: Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2 + Math.max(ra, rb) });
const both = f => [...f(1, 'L'), ...f(-1, 'R')];
function pd(p, x, y, z) {
  if (p.t === 0) {
    let dx = x - p.c[0], dy = y - p.c[1]; const dz = z - p.c[2]; if (p.sz) { const t = dx * p.cz - dy * p.sz; dy = dx * p.sz + dy * p.cz; dx = t; }
    const a = dx / p.r[0], b = dy / p.r[1], c = dz / p.r[2], k0 = Math.sqrt(a * a + b * b + c * c), e = a / p.r[0], f = b / p.r[1], g = c / p.r[2], k1 = Math.sqrt(e * e + f * f + g * g); return k1 < 1e-6 ? -Math.min(...p.r) : k0 * (k0 - 1) / k1;
  }
  const ax = x - p.a[0], ay = y - p.a[1], az = z - p.a[2], [bx, by, bz] = p.d; const h = clamp((ax * bx + ay * by + az * bz) / (bx * bx + by * by + bz * bz + 1e-9)); return Math.hypot(ax - bx * h, ay - by * h, az - bz * h) - (p.ra + (p.rb - p.ra) * h);
}
function sdf(prims, x, y, z) {
  let d = 1e3;
  for (const p of prims) {
    const lb = Math.hypot(x - p.b[0], y - p.b[1], z - p.b[2]) - p.br;
    if (p.sub) { if (-lb < d - p.k) continue; const e = -pd(p, x, y, z), h = Math.max(p.k - Math.abs(d - e), 0) / p.k; d = Math.max(d, e) + h * h * p.k * .25; }
    else { if (lb > d + p.k) continue; const e = pd(p, x, y, z), h = Math.max(p.k - Math.abs(d - e), 0) / p.k; d = Math.min(d, e) - h * h * p.k * .25; }
  }
  return d;
}
/* surface-nets polygoniser */
function sculpt(prims, res, skin = true) {
  const lo = [1e3, 1e3, 1e3], hi = [-1e3, -1e3, -1e3];
  for (const p of prims) if (!p.sub) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p.b[i] - p.br); hi[i] = Math.max(hi[i], p.b[i] + p.br); }
  const n = lo.map((l, i) => { lo[i] = l - res * 2.5; return Math.ceil((hi[i] - lo[i]) / res) + 4; }), [nx, ny, nz] = n, F = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k), S = 5, rad = res * S * .9;
  for (let k = 0; k < nz; k += S) for (let j = 0; j < ny; j += S) for (let i = 0; i < nx; i += S) {
    const c = sdf(prims, lo[0] + (i + S / 2) * res, lo[1] + (j + S / 2) * res, lo[2] + (k + S / 2) * res), far = Math.abs(c) > rad * 1.8 + .05;
    for (let c2 = k; c2 < Math.min(k + S, nz); c2++) for (let b = j; b < Math.min(j + S, ny); b++) for (let a = i; a < Math.min(i + S, nx); a++) F[at(a, b, c2)] = far ? c : sdf(prims, lo[0] + a * res, lo[1] + b * res, lo[2] + c2 * res);
  }
  const id = new Int32Array(nx * ny * nz).fill(-1), P = [], I = [], E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const g = [], o = at(i, j, k); let m = 0; for (let c = 0; c < 8; c++) { const v = F[o + (c & 1) + (c >> 1 & 1) * nx + (c >> 2) * nx * ny]; g.push(v); if (v < 0) m |= 1 << c; }
    if (!m || m === 255) continue; let x = 0, y = 0, z = 0, w = 0;
    for (const [a, b] of E) if ((m >> a & 1) !== (m >> b & 1)) { const t = g[a] / (g[a] - g[b]); x += lerp(a & 1, b & 1, t); y += lerp(a >> 1 & 1, b >> 1 & 1, t); z += lerp(a >> 2, b >> 2, t); w++; }
    id[o] = P.length / 3; P.push(lo[0] + (i + x / w) * res, lo[1] + (j + y / w) * res, lo[2] + (k + z / w) * res);
  }
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = at(i, j, k), s = F[o] < 0;
    if (s !== F[o + 1] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[o], id[at(i, j - 1, k)], s);
    if (s !== F[o + nx] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[o], id[at(i, j, k - 1)], s);
    if (s !== F[o + nx * ny] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[o], id[at(i - 1, j, k)], s);
  }
  const N = new Float32Array(P.length), e = res * .6;
  for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2], a = sdf(prims, x + e, y - e, z - e), b = sdf(prims, x - e, y - e, z + e), c = sdf(prims, x - e, y + e, z - e), d = sdf(prims, x + e, y + e, z + e); const gx = a - b - c + d, gy = -a - b + c + d, gz = -a + b - c + d, l = Math.hypot(gx, gy, gz) || 1; N[i] = gx / l; N[i + 1] = gy / l; N[i + 2] = gz / l; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(I);
  if (skin) {
    const nv = P.length / 3, si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4), D = new Float32Array(NB);
    for (let v = 0; v < nv; v++) {
      D.fill(9); for (const p of prims) if (!p.sub) { const b = BI[p.bone], d = pd(p, P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); if (d < D[b]) D[b] = d; }
      const o = [...D.keys()].sort((a, b) => D[a] - D[b]).slice(0, 4), m = D[o[0]]; let t = 0; const w = o.map(b => { const q = Math.exp(-(D[b] - m) / .028); t += q; return q; }); o.forEach((b, i) => { si[v * 4 + i] = b; sw[v * 4 + i] = w[i] / t; });
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  }
  return g;
}

/* --- joints --- */
const jointsOf = o => { const J = { hips: [0, o.hip, 0], spine: [0, o.hip + .13, 0], chest: [0, o.chest, 0], neck: [0, o.neck, -.01], head: [0, o.head, 0] }; for (const [s, n] of [[1, 'L'], [-1, 'R']]) { J['ua' + n] = [s * o.sx, o.sy, -.005]; J['fa' + n] = [s * (o.sx + AD[0] * o.ua), o.sy + AD[1] * o.ua, -.005]; J['ha' + n] = [s * (o.sx + AD[0] * (o.ua + o.fa)), o.sy + AD[1] * (o.ua + o.fa), -.005]; J['th' + n] = [s * .095, o.hip - .05, 0]; J['sh' + n] = [s * .11, o.knee, .005]; J['ft' + n] = [s * .115, .1, -.01]; } return J; };
const HERO_J = jointsOf({ hip: 1.0, chest: 1.3, neck: 1.62, head: 1.74, sx: .222, sy: 1.565, ua: .32, fa: .29, knee: .53 });
const VOID_J = jointsOf({ hip: 1.12, chest: 1.45, neck: 1.85, head: 1.98, sx: .27, sy: 1.77, ua: .44, fa: .44, knee: .6 });
const armP = (J, s, n, t, out = 0, z = 0) => { const S = J['ua' + n]; return [S[0] + s * (AD[0] * t + .766 * out), S[1] + AD[1] * t + .643 * out, S[2] + z]; };

const heroPrims = () => [
  ell('hips', [0, 1.0, 0], [.158, .12, .112]), ell('spine', [0, 1.14, 0], [.136, .15, .098], .06), ell('chest', [0, 1.37, -.005], [.182, .2, .122], .07), cap('chest', [-.15, 1.535, -.012], [.15, 1.535, -.012], .062, .062, .06),
  ...both((s, n) => [
    ell('chest', [s * .088, 1.44, .082], [.104, .076, .052], .022, s * .18), ell('chest', [s * .152, 1.36, -.035], [.066, .165, .078], .04, -s * .16), cap('chest', [s * .13, 1.595, -.03], [s * .03, 1.695, -.022], .046, .036, .05),
    ell('chest', [s * .088, 1.47, -.092], [.074, .092, .042], .03, s * .25), ell('spine', [s * .04, 1.2, -.082], [.036, .2, .034], .025), ell('spine', [s * .112, 1.11, .018], [.05, .1, .07], .035),
    ...[1.075, 1.15, 1.225].map((y, i) => ell('spine', [s * .038, y, .088 + i * .007], [.04, .036, .022], .012)), ell('hips', [s * .076, .965, -.062], [.09, .1, .082], .03),
    cap('th' + n, [s * .098, .95, 0], [s * .11, .55, .005], .092, .058, .05), ell('th' + n, [s * .125, .77, .04], [.062, .17, .052], .03, s * .04), ell('th' + n, [s * .078, .635, .036], [.034, .065, .034], .025), ell('th' + n, [s * .1, .76, -.045], [.06, .16, .048], .03),
    ell('sh' + n, [s * .11, .535, .042], [.038, .048, .026], .02), cap('sh' + n, [s * .11, .52, 0], [s * .115, .1, -.01], .052, .036, .04), ell('sh' + n, [s * .128, .395, -.035], [.048, .12, .046], .025), ell('sh' + n, [s * .092, .385, -.034], [.036, .105, .042], .025),
    cap('ft' + n, [s * .115, .05, -.035], [s * .13, .036, .14], .046, .036, .04), ell('ft' + n, [s * .115, .1, -.01], [.045, .05, .05], .04),
    ell('ua' + n, armP(HERO_J, s, n, .03, .012), [.084, .086, .078], .045), cap('ua' + n, armP(HERO_J, s, n, .02), armP(HERO_J, s, n, .32), .058, .043, .04), cap('ua' + n, armP(HERO_J, s, n, .12, 0, .024), armP(HERO_J, s, n, .23, 0, .024), .042, .038, .02), cap('ua' + n, armP(HERO_J, s, n, .09, .01, -.026), armP(HERO_J, s, n, .21, .004, -.024), .043, .036, .02),
    cap('fa' + n, armP(HERO_J, s, n, .32), armP(HERO_J, s, n, .6), .044, .033, .035), cap('fa' + n, armP(HERO_J, s, n, .36, .014, .008), armP(HERO_J, s, n, .47, .008, .004), .041, .034, .025), cap('fa' + n, armP(HERO_J, s, n, .42), armP(HERO_J, s, n, .595), .046, .049, .012)
  ]), cap('neck', [0, 1.6, -.012], [0, 1.76, .004], .062, .058, .04)
];
/* Umbrax: gaunt, broad, with a burning hole through the chest */
const voidPrims = (minion) => [
  ell('hips', [0, 1.12, 0], [.13, .12, .09]), cap('spine', [0, 1.15, 0], [0, 1.36, .0], .085, .1, .06), ell('chest', [0, 1.6, -.01], [.2, .2, .125], .08), cap('chest', [-.23, 1.77, -.02], [.23, 1.77, -.02], .066, .066, .07),
  ...both((s, n) => [
    ell('chest', [s * .15, 1.52, 0], [.07, .19, .09], .05, -s * .2), cap('chest', [s * .16, 1.82, -.04], [s * .03, 1.93, -.02], .06, .04, .06),
    ...[0, 1, 2].map(i => cap('chest', [s * .03, 1.36 - i * .055, .09], [s * .13, 1.41 - i * .06, .03], .014, .01, .02)),
    ...[0, 1, 2].map(i => cap('ua' + n, armP(VOID_J, s, n, 0, .03, -.02), armP(VOID_J, s, n, -.1 - i * .05, .19 - i * .035 + (minion ? -.06 : .05), -.06 - i * .05), .045, .004, .04)),
    cap('th' + n, [s * .095, 1.06, 0], [s * .11, .6, .01], .082, .05, .05), ell('th' + n, [s * .11, .86, .03], [.055, .15, .045], .03), cap('sh' + n, [s * .11, .6, 0], [s * .115, .1, -.01], .05, .028, .04), cap('ft' + n, [s * .115, .06, -.03], [s * .13, .03, .19], .035, .016, .04),
    ell('ua' + n, armP(VOID_J, s, n, .02, .012), [.088, .08, .08], .05), cap('ua' + n, armP(VOID_J, s, n, 0), armP(VOID_J, s, n, .44), .056, .037, .04), cap('ua' + n, armP(VOID_J, s, n, .14, 0, .015), armP(VOID_J, s, n, .28, 0, .015), .042, .036, .03),
    cap('fa' + n, armP(VOID_J, s, n, .44), armP(VOID_J, s, n, .87), .042, .034, .035), cap('fa' + n, armP(VOID_J, s, n, .5, .015), armP(VOID_J, s, n, .68, .01), .042, .032, .03), ...(minion ? [] : [cap('fa' + n, armP(VOID_J, s, n, .5, .03, -.02), armP(VOID_J, s, n, .3, .17, -.08), .034, .003, .03)])
  ]), cap('neck', [0, 1.82, -.012], [0, 2.02, .01], .062, .052, .05), ...(minion ? [] : [ell('chest', [0, 1.6, 0], [.082, .1, .5], .03, 0, 1)])
];
const fist = () => { const p = [ell('hips', [0, -.05, 0], [.03, .05, .045], .015)]; for (let i = 0; i < 4; i++) { const z = -.034 + i * .023; p.push(cap('hips', [.01, -.078, z], [-.024, -.098, z], .0145, .013, .006), cap('hips', [-.024, -.098, z], [-.036, -.06, z], .013, .012, .006)); } p.push(cap('hips', [.0, -.03, .036], [-.018, -.06, .054], .016, .015, .012), cap('hips', [-.018, -.06, .054], [-.042, -.078, .03], .014, .012, .006)); return p; };
const palm = () => { const p = [ell('hips', [0, -.05, 0], [.024, .052, .046], .015)]; for (let i = 0; i < 4; i++) { const z = -.036 + i * .024; p.push(cap('hips', [.002, -.085, z], [.004, -.165 - (i === 1 || i === 2 ? .016 : 0), z * 1.6], .0125, .009, .01)); } p.push(cap('hips', [0, -.03, .034], [-.014, -.085, .085], .016, .011, .012)); return p; };
const claw = () => { const p = [ell('hips', [0, -.05, 0], [.026, .062, .048], .02)]; for (let i = 0; i < 4; i++) { const z = -.038 + i * .025; p.push(cap('hips', [0, -.09, z], [.03, -.2, z * 2], .016, .012, .012), cap('hips', [.03, -.2, z * 2], [-.03, -.36, z * 2.7], .012, .002, .008)); } p.push(cap('hips', [0, -.03, .035], [-.01, -.1, .1], .015, .011, .012), cap('hips', [-.01, -.1, .1], [-.05, -.2, .13], .011, .002, .008)); return p; };
/* Aureon's helmet: smooth shell, brow ridge, jaw guard, five-blade solar crest */
const helmPrims = () => [ell('head', [0, .045, -.012], [.088, .108, .108], .02), ell('head', [0, -.03, .022], [.071, .1, .077], .04), cap('head', [0, -.095, .045], [0, -.108, .066], .032, .026, .03),
  ...both((s) => [cap('head', [s * .012, .034, .098], [s * .074, .052, .05], .014, .012, .014), cap('head', [s * .062, -.07, .02], [s * .02, -.1, .075], .02, .015, .02), ell('head', [s * .083, .0, -.01], [.016, .038, .034], .012), ell('head', [s * .034, .004, .108], [.028, .012, .016], .01, s * .22, 1), cap('head', [s * .04, -.03, .094], [s * .03, -.07, .09], .012, .008, .014)]),
  cap('head', [0, .03, .1], [0, -.045, .1], .01, .012, .014), cap('head', [0, -.1, -.02], [0, -.17, -.02], .062, .06, .03)];
const crestPrims = () => { const p = []; for (let i = -2; i <= 2; i++) { const a = i * .42, x = Math.sin(a), y = Math.cos(a), l = .17 - Math.abs(i) * .022; for (let q = 0; q < 2; q++) { const w = q * .012; p.push(cap('head', [x * .07, .05 + y * .075, .035 - w], [x * (.09 + l * .25), .06 + y * .13, -.07 - w * 2], .013, .012, .006), cap('head', [x * (.09 + l * .25), .06 + y * .13, -.07 - w * 2], [x * (.1 + l * .5), .07 + y * (.11 + l * .35), -.12 - l * .62], .012, .002, .006)); } } return p; };
const voidHead = () => [ell('head', [0, .05, -.02], [.078, .115, .105], .03), ell('head', [0, -.05, .03], [.056, .12, .066], .05), cap('head', [0, -.14, .05], [0, -.2, .075], .024, .006, .03), cap('head', [0, -.08, -.02], [0, -.2, -.02], .055, .055, .03),
  ...both(s => [cap('head', [s * .015, .035, .09], [s * .07, .075, .05], .015, .01, .015), ell('head', [s * .036, .01, .098], [.024, .012, .016], .01, s * .5, 1),
    cap('head', [s * .045, .12, -.01], [s * .13, .25, -.06], .026, .018, .03), cap('head', [s * .13, .25, -.06], [s * .11, .43, -.03], .018, .003, .02), cap('head', [s * .13, .25, -.06], [s * .27, .33, -.12], .015, .003, .02), cap('head', [s * .1, .2, -.045], [s * .06, .31, .04], .013, .002, .02)])];
const shadeHead = () => [ell('head', [0, .02, .0], [.07, .1, .105], .03), cap('head', [0, -.06, .05], [0, -.11, .11], .034, .012, .04), cap('head', [0, -.08, -.02], [0, -.2, -.02], .05, .05, .03), ...both(s => [cap('head', [s * .03, .09, -.02], [s * .08, .16, -.22], .024, .002, .03), ell('head', [s * .034, .012, .1], [.022, .012, .016], .01, s * .5, 1)])];

/* ===== 6. Character materials ===== */
const heroU = { power: { value: 0 }, hit: { value: 0 }, vis: { value: 1 } };
const SUIT = `varying vec3 vRest,vRN;uniform float time,power,hit,vis;uniform sampler2D noise;float sR,sM;vec3 sE;
float ddz(vec2 p){return fract(sin(dot(floor(p),vec2(12.98,78.2)))*43758.5);}`;
const suitMat = (part) => patch(new THREE.MeshStandardMaterial({ color: 0xffffff }), 'suit' + part, 'varying vec3 vRest,vRN;', 'vRest=position;vRN=normal;', `#define PART ${part}\n` + SUIT, {
  color: `{ if(vis<.98&&ddz(gl_FragCoord.xy)>vis)discard;
   vec3 p=vRest;float ax=abs(p.x);vec3 gold=vec3(1.,.56,.06),dark=vec3(.012,.013,.02),col=gold;sR=.36;sM=.42;sE=vec3(0);float f=1.;float n=texture2D(noise,p.xy*3.+p.z*2.).r;
   #if PART==0
    vec2 rel=vec2(ax-.222,p.y-1.565);float at=dot(rel,vec2(.6428,-.766)),side=dot(rel,vec2(.766,.6428));bool arm=at>.03&&side>-.085&&ax>.2;
    float ln=1.;
    if(arm){ f=.415-at; f=max(f,-(.60-at)+.0); float g=abs(at-.415);f=.415-at;ln=min(abs(f),abs(at-.585)); float st=abs(p.z+.005)-.012;if(at<.4&&at>.11){f=max(st,-side);ln=min(ln,abs(f));}
      if(at>.13&&at<.145)ln=0.;}
    else if(p.y>.9){ float xe=.118+.034*sin((p.y-1.)*6.2);f=xe-ax;f=max(f,p.y-1.46-.25*ax);float v=1.52+ax*.62-p.y;if(p.z<0.)v=1.5+ax*.7-p.y;float fc=v;f=min(f,fc);
      if(abs(p.y-1.015)<.03){f=1.;col=gold*1.1;sR=.18;}ln=min(abs(f),abs(abs(p.y-1.015)-.03));
      if(p.z<-.02&&p.y>1.05){float sp=ax-.018;f=min(f,sp);ln=min(ln,abs(sp));}
    } else { float xe=.158+.02*sin(p.y*7.);f=xe-ax;f=max(f,.62-p.y);float top=.43+.07*smoothstep(-.02,.06,p.z)*(1.-smoothstep(.0,.05,abs(ax-.112)));float fb=p.y-top;f=min(f,fb);ln=abs(f);
      if(p.y<.1&&p.y>.085)ln=0.;if(abs(p.y-top+.06)<.012){f=1.;} }
    if(p.z>.03&&p.y>1.3&&!arm){ vec2 q=(p.xy-vec2(0.,1.445))/.074;float r=length(q),a=atan(q.x,q.y);
      if(r<1.32)f=min(f,(r-1.3)*.05);
      float cres=max(r-.86,.60-length(q-vec2(0.,.30)));float spear=max(abs(q.x)*5.5+abs(q.y+.02)*.95-.86,-1.);float wing=max(abs(abs(q.x)-.62)*2.6+abs(q.y-.62-abs(q.x)*.25)*1.3-.34,-1.);
      float em=min(cres,min(spear*.5,wing*.5));sE+=vec3(1.,.62,.16)*smoothstep(.04,-.03,em)*(2.2+power*6.);ln=min(ln,abs(r-1.3)*.05);}
    if(p.z>.05&&length(p.xy-vec2(0.,1.015))<.026)sE+=vec3(1.,.6,.15)*(1.6+power*4.);
   #elif PART==1
    f=-1.;float ln=1.;ln=min(ln,abs(p.y+.012)); 
   #elif PART==2
    float ln=1.;vec2 q=vec2(ax,p.y);
    float face=max(abs(p.y+.012-ax*.18)-.052+ax*.18,.045-p.z);f=face; f=min(f,-.112-p.y+.0);f=min(f,max(ax-.011,-(p.y-.07)));ln=min(abs(face),abs(max(ax-.011,-(p.y-.07))));if(p.z<.03)ln=max(ln,.004);
   #else
    float ln=1.;f=1.;sE+=vec3(1.,.5,.08)*(smoothstep(-.02,-.2,p.z)*(1.3+power*5.));
   #endif
   float aa=fwidth(f)+.0006;float dk=1.-smoothstep(-aa,aa,f);col=mix(col*(.86+n*.28),dark*(.7+n),dk);sR=mix(sR,.42,dk);sM=mix(sM,.35,dk);
   float la=min(fwidth(ln),.004)+.0003;float L=1.-smoothstep(.0014,.0014+la,ln);sE+=vec3(1.,.55,.1)*L*(.55+power*2.6)+gold*(1.-dk)*.045;
   diffuseColor.rgb=col; }`,
  surf: 'roughnessFactor=sR;metalnessFactor=sM;',
  emi: `float fr=pow(1.-clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.,1.),3.);totalEmissiveRadiance+=sE+vec3(1.,.52,.10)*fr*(.22+power*1.1)+vec3(.8,.25,1.)*hit*(.3+fr)+vec3(1.,.55,.12)*power*.05;`
}, { time: U.time, noise: U.noise, ...heroU });

const shadowMat = (u, head) => patch(new THREE.MeshStandardMaterial({ color: 0x050308, roughness: .55, metalness: .1, side: THREE.DoubleSide }), 'shd' + (head ? 1 : 0), 'varying vec3 vRest;', 'vRest=position;', `#define HEAD ${head ? 1 : 0}\nvarying vec3 vRest;uniform float time,crack,hit,diss,fade,charge,isBoss;uniform vec3 eyeC;uniform sampler2D noise;vec3 sE;`, {
  color: `{ vec3 p=vRest;sE=vec3(0);float n=texture2D(noise,p.xy*1.1+vec2(p.z,-time*.12)).r,n2=texture2D(noise,p.xy*2.3+p.zx*1.7).b;
   #if HEAD==0
    float cut=smoothstep(fade,fade-.55,p.y);if(cut>0.&&n<cut*1.05)discard;
    if(isBoss>.5&&p.y>1.3&&p.y<1.9){float r=length((p.xy-vec2(0.,1.6))/vec2(.082,.1));sE+=vec3(.62,.12,1.)*smoothstep(1.75,.95,r)*smoothstep(.0,.03,.24-abs(p.x))*(2.2+charge*7.);}
   #endif
   float dn=n*.6+n2*.5;if(diss>0.){float q=dn-diss*1.25;if(q<0.)discard;sE+=mix(vec3(.6,.15,1.),vec3(1.,.7,.25),step(1.5,isBoss))*smoothstep(.1,.0,q)*4.;}
   float ck=smoothstep(.030,.0,abs(n2-.5));sE+=eyeC*ck*(crack*2.4+charge*2.);
   diffuseColor.rgb=vec3(.010,.007,.016)*(.6+n); }`,
  emi: `float fr=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),2.6);totalEmissiveRadiance+=sE+eyeC*fr*(.34+isBoss*.5+crack*.3+charge*.9)*(.5+n_())+vec3(1.,.75,.35)*hit*(.08+fr*.9);`.replace('*(.5+n_())', '')
}, { time: U.time, noise: U.noise, ...u });
const newShadowU = c => ({ crack: { value: 0 }, hit: { value: 0 }, diss: { value: 0 }, fade: { value: .9 }, charge: { value: 0 }, isBoss: { value: 0 }, eyeC: { value: new Color(c) } });

/* flame-like shell that wraps the whole body */
const auraMat = (u, dark) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: dark ? THREE.NormalBlending : THREE.AdditiveBlending, side: THREE.FrontSide, uniforms: { time: U.time, noise: U.noise, amt: { value: 1 }, dir: { value: new V3(0, 1, 0) }, wid: { value: .05 }, col: { value: new Color(1, .5, .08) }, ...u },
  vertexShader: `#include <common>
  #include <skinning_pars_vertex>
  uniform float time,wid;uniform vec3 dir;uniform sampler2D noise;varying float vF,vN;varying vec3 vR;
  void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vR=position;vec4 wp=modelMatrix*vec4(transformed,1.);vec3 wn=normalize(mat3(modelMatrix)*objectNormal);float n=texture2D(noise,wp.xy*.35+wp.z*.27+vec2(0.,-time*.9)).r;vN=n;
  float sc=length(modelMatrix[1].xyz);float up=max(dot(wn,normalize(dir)),0.);wp.xyz+=wn*wid*sc*(.35+n)+dir*(up*.6+.12)*n*n*wid*sc*7.;
  vec3 v=normalize(cameraPosition-wp.xyz);vF=1.-abs(dot(v,wn));gl_Position=projectionMatrix*viewMatrix*wp;}`,
  fragmentShader: `uniform float amt,time;uniform vec3 col;uniform sampler2D noise;varying float vF,vN;varying vec3 vR;void main(){float n=texture2D(noise,vR.xy*1.6+vec2(vR.z,-time*.8)).g;
  ${dark ? 'float a=smoothstep(.25,.8,vF)*smoothstep(.3,.62,n+vN*.3)*amt*(1.-smoothstep(.85,1.,vF));gl_FragColor=vec4(mix(vec3(.004,.002,.01),col*.5,smoothstep(.6,.95,n)*vF),a*.8);' : 'float a=pow(vF,2.2)*smoothstep(.25,.75,n+vN*.35)*(1.-smoothstep(.8,1.,vF));gl_FragColor=vec4(col*a*amt*2.2,1.);'}}`
});

/* tendrils: one mesh, bent in the vertex shader */
function tendrilGeo(n, seg = 26, sides = 6) {
  const P = [], A = [], B = [], I = []; const r = seeded(9);
  for (let t = 0; t < n; t++) { const o = P.length / 3, ph = r() * 10, an = t / n * TAU + .2, len = .8 + r() * .6; for (let i = 0; i <= seg; i++) for (let k = 0; k < sides; k++) { const a = k / sides * TAU; P.push(Math.cos(a), i / seg, Math.sin(a)); A.push(an, ph, len); B.push(0); if (i < seg) { const a0 = o + i * sides + k, a1 = o + i * sides + (k + 1) % sides; I.push(a0, a0 + sides, a1, a1, a0 + sides, a1 + sides); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(A, 3)); g.setIndex(I); return g;
}
const tendrilMat = u => new THREE.ShaderMaterial({
  uniforms: { time: U.time, reach: { value: 1 }, spread: { value: 1 }, agit: { value: .3 }, diss: { value: 0 }, noise: U.noise, ...u }, transparent: false,
  vertexShader: `attribute vec3 aT;uniform float time,reach,spread,agit;varying float vT,vE;varying vec2 vQ;
  vec3 cu(float t){float a=aT.x,p=aT.y;float L=aT.z*reach;vec3 o=vec3(cos(a),sin(a)*.8+.15,-.55);vec3 d=vec3(cos(a)*spread*1.15,sin(a)*.95*spread,-.5-.35*sin(p));float s=t*t;
   vec3 c=o*vec3(.12,.16,.16)+d*L*t*1.3;float w=time*(1.1+agit*2.);c.x+=sin(w+p+t*5.)*.24*s*L*(1.+agit);c.y+=cos(w*.8+p*1.7+t*4.)*.26*s*L*(1.+agit)-t*t*.35*L;c.z+=sin(w*.9+p*2.3+t*4.5)*.25*s*L+t*t*t*.9*L*agit;return c;}
  void main(){float t=position.y;vT=t;vQ=vec2(position.x*.3+aT.y,t*2.);vec3 c=cu(t),n=normalize(cu(t+.02)-c+1e-5),x=normalize(cross(n,vec3(.3,1.,.2))),y=cross(n,x);float r=.055*pow(1.-t,.75)*(1.+.25*sin(t*30.+aT.y))+.002;
   vec3 nn=x*position.x+y*position.z;vec4 mv=modelViewMatrix*vec4(c+nn*r,1.);vec3 vn=normalize(normalMatrix*nn);vE=1.-abs(dot(vn,normalize(-mv.xyz)));gl_Position=projectionMatrix*mv;}`,
  fragmentShader: `varying float vT,vE;varying vec2 vQ;uniform float time,diss;uniform vec3 eyeC;uniform float charge,crack;uniform sampler2D noise;void main(){float n=texture2D(noise,vQ-vec2(0.,time*.25)).r;if(n<smoothstep(.55,1.05,vT)||n<diss*1.1)discard;vec3 c=vec3(.006,.004,.012)+eyeC*(pow(vE,3.)*(.35+crack*.6+charge)+smoothstep(.62,.8,n)*vT*(.25+crack));gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`
});

/* ===== 7. Rig and pose blending ===== */
const PL = NB * 3 + 3;
const pose = o => { const a = new Float32Array(PL); for (const k in o) { if (k === 'root') a.set(o[k], NB * 3); else a.set(o[k], BI[k] * 3); } return a; };
const mirror = p => { const o = new Float32Array(PL); BN.forEach((n, i) => { const m = n.endsWith('L') ? BI[n.slice(0, -1) + 'R'] : n.endsWith('R') ? BI[n.slice(0, -1) + 'L'] : i; o[m * 3] = p[i * 3]; o[m * 3 + 1] = -p[i * 3 + 1]; o[m * 3 + 2] = -p[i * 3 + 2]; }); o.set([p[NB * 3], p[NB * 3 + 1], -p[NB * 3 + 2]], NB * 3); return o; };
const UPPER = new Float32Array(NB + 1).map((_, i) => (i >= 1 && i <= 10) ? 1 : 0); UPPER[1] = .5;
class Rig {
  constructor(J, bodyGeo, bodyMat) {
    this.bones = BN.map(() => new THREE.Bone()); this.rest = []; const W = BN.map(n => new V3(...J[n]));
    BN.forEach((n, i) => { const b = this.bones[i], p = BP[i], L = n.startsWith('ua'); if (p < 0) b.position.copy(W[i]); else { b.position.copy(W[i]).sub(W[p]); if (n.startsWith('fa') || n.startsWith('ha')) { const s = n.endsWith('L') ? 1 : -1; b.position.applyAxisAngle(ZAX, -s * ARM_A); } this.bones[p].add(b); } if (L) b.rotation.z = (n.endsWith('L') ? 1 : -1) * ARM_A; this.rest.push(b.position.clone()); });
    this.root = new THREE.Group(); this.tilt = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.tilt); this.tilt.add(this.body); this.pivot = J.hips[1]; this.tilt.position.y = this.pivot; this.body.position.y = -this.pivot;
    this.body.add(this.bones[0]); this.root.updateMatrixWorld(true); this.skel = new THREE.Skeleton(this.bones);
    this.mesh = this.skin(bodyGeo, bodyMat); this.mesh.castShadow = true;
    this.cur = new Float32Array(PL); this.act = null; this.out = new Float32Array(PL); this.tmp = new Float32Array(PL);
  }
  skin(g, m) { const s = new THREE.SkinnedMesh(g, m); s.bind(this.skel, new Matrix4()); s.frustumCulled = false; this.body.add(s); return s; }
  attach(bone, geo, mat, mx = 1) { const m = new THREE.Mesh(geo, mat); m.scale.x = mx; m.castShadow = true; m.frustumCulled = false; this.bones[BI[bone]].add(m); return m; }
  play(a, speed = 1) { this.act = a; this.at = 0; this.as = speed; }
  /* base pose has been written to this.out; overlay the action, smooth, apply */
  apply(dt, rate = 14) {
    const o = this.out, a = this.act;
    if (a) {
      this.at += dt * this.as; const t = this.at; if (t >= a.dur && !a.hold) this.act = null; else {
        const K = a.keys; let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const f = smooth(t, K[i][0], K[i + 1][0]), A = K[i][1], B = K[i + 1][1], w = smooth(t, 0, a.in ?? .06) * (a.hold ? 1 : 1 - smooth(t, a.dur - (a.outT ?? .16), a.dur));
        for (let b = 0; b <= NB; b++) { const m = w * (a.mask ? a.mask[b] : 1); if (m) for (let c = b * 3; c < b * 3 + 3; c++) o[c] = lerp(o[c], lerp(A[c], B[c], f), m); } rate = Math.max(rate, a.rate ?? 30);
      }
    }
    const k = 1 - Math.exp(-rate * dt), c = this.cur; for (let i = 0; i < PL; i++) c[i] += (o[i] - c[i]) * k;
    for (let i = 0; i < NB; i++) { const b = this.bones[i], s = i === BI.uaL ? 1 : i === BI.uaR ? -1 : 0; b.rotation.set(c[i * 3], c[i * 3 + 1], c[i * 3 + 2]); }
    this.bones[0].position.y = this.rest[0].y + c[NB * 3];
  }
  mix(list) { const o = this.out; o.fill(0); let s = 0; for (const [, w] of list) s += w; if (s < 1e-4) return; for (const [p, w] of list) if (w > .002) { const k = w / s; for (let i = 0; i < PL; i++) o[i] += p[i] * k; } }
  wpos(bone, out, x = 0, y = 0, z = 0) { return this.bones[BI[bone]].localToWorld(out.set(x, y, z)); }
}
