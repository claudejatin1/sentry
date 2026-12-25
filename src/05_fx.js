/* ===== 9. Particles and effects (everything pooled) ===== */
class Particles {
  constructor(cap, smoke) {
    this.cap = cap; this.n = 0; this.head = 0; this.d = new Float32Array(cap * 17); // p3 v3 life max s0 s1 c3 a drag grav seed
    const g = this.geo = new THREE.BufferGeometry(); this.ap = new THREE.BufferAttribute(new Float32Array(cap * 3), 3); this.ac = new THREE.BufferAttribute(new Float32Array(cap * 4), 4); this.as = new THREE.BufferAttribute(new Float32Array(cap * 2), 2);
    for (const a of [this.ap, this.ac, this.as]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.ap); g.setAttribute('aC', this.ac); g.setAttribute('aS', this.as);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: smoke ? THREE.NormalBlending : THREE.AdditiveBlending, uniforms: { k: { value: 500 }, noise: U.noise, time: U.time },
      vertexShader: 'attribute vec4 aC;attribute vec2 aS;varying vec4 c;varying float s;uniform float k;void main(){c=aC;s=aS.y;vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;float z=max(-mv.z,.1);gl_PointSize=clamp(aS.x*k/z,1.,420.);c.a*=smoothstep(.4,2.,z);}',
      fragmentShader: smoke ? 'varying vec4 c;varying float s;uniform sampler2D noise;uniform float time;void main(){vec2 p=gl_PointCoord-.5;float r=length(p)*2.;float a=s*6.28+time*.15;p=mat2(cos(a),-sin(a),sin(a),cos(a))*p;float n=texture2D(noise,p*.42+s*7.).r;float d=smoothstep(1.,.15,r+(n-.5)*1.1)*smoothstep(1.,.8,r);if(d<.01)discard;gl_FragColor=vec4(c.rgb*(.55+n*.9),c.a*d);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'
        : 'varying vec4 c;void main(){float r=length(gl_PointCoord-.5)*2.;float d=max(0.,1.-r);gl_FragColor=vec4(c.rgb*c.a*(d*d*.8+pow(d,7.)*2.2),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'
    });
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = smoke ? 8 : 9; scene.add(this.pts);
  }
  emit(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a = 1, drag = 1, grav = 0) { const o = this.head * 17, d = this.d; this.head = (this.head + 1) % this.cap; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz; d[o + 6] = life; d[o + 7] = life; d[o + 8] = s0; d[o + 9] = s1; d[o + 10] = r; d[o + 11] = g; d[o + 12] = b; d[o + 13] = a; d[o + 14] = drag; d[o + 15] = grav; d[o + 16] = Math.random(); }
  update(dt) {
    const d = this.d, P = this.ap.array, C = this.ac.array, S = this.as.array; let n = 0;
    for (let i = 0; i < this.cap; i++) {
      const o = i * 17; if (d[o + 6] <= 0) continue; d[o + 6] -= dt; const k = Math.exp(-d[o + 14] * dt); d[o + 3] *= k; d[o + 4] = d[o + 4] * k + d[o + 15] * dt; d[o + 5] *= k; d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt;
      if (d[o + 1] < .05) { d[o + 1] = .05; d[o + 4] = Math.abs(d[o + 4]) * .3; }
      const t = 1 - Math.max(0, d[o + 6] / d[o + 7]); P[n * 3] = d[o]; P[n * 3 + 1] = d[o + 1]; P[n * 3 + 2] = d[o + 2]; C[n * 4] = d[o + 10]; C[n * 4 + 1] = d[o + 11]; C[n * 4 + 2] = d[o + 12]; C[n * 4 + 3] = d[o + 13] * Math.min(1, t * 8) * (1 - t) * (1 + t); S[n * 2] = lerp(d[o + 8], d[o + 9], t); S[n * 2 + 1] = d[o + 16]; n++;
    }
    this.geo.setDrawRange(0, n); for (const a of [this.ap, this.ac, this.as]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
  }
  clear() { for (let i = 0; i < this.cap; i++) this.d[i * 17 + 6] = 0; }
}
const GOLD = [1, .55, .12], WHITE = [1, .9, .65], PURP = [.55, .14, 1], pal = mine => mine !== G.anti ? GOLD : PURP; // the player's colour and the enemy's colour swap when you play as Umbrax
const TM = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const fx = {
  ready: false,
  init() {
    this.add = new Particles(Math.round(2400 * Q.part), false); this.smk = new Particles(Math.round(620 * Q.part), true);
    const addM = (vs, fs, u, side = THREE.DoubleSide) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, col: { value: new Color() }, noise: U.noise, time: U.time, ...u }, vertexShader: vs, fragmentShader: fs.replace(/}\s*$/, TM + '}') });
    const pool = (n, geo, mk) => Array.from({ length: n }, () => { const m = new THREE.Mesh(geo, mk()); m.visible = false; m.frustumCulled = false; m.renderOrder = 7; m.userData = { life: 0 }; scene.add(m); return m; });
    const uvv = 'varying vec2 u;varying vec3 p;void main(){u=uv;p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
    this.rings = pool(12, new THREE.RingGeometry(.55, 1, 72, 3), () => addM(uvv, 'varying vec3 p;uniform float t,time;uniform vec3 col;uniform sampler2D noise;void main(){float r=length(p.xy);float n=texture2D(noise,p.xy*.9+t).r;float a=smoothstep(.55,.95,r)*smoothstep(1.,.97,r)*(1.-t)*(.4+n);gl_FragColor=vec4(col*a*2.4,1.);}'));
    this.walls = pool(6, new THREE.CylinderGeometry(1, 1, 1, 80, 1, true).translate(0, .5, 0), () => addM(uvv, 'varying vec2 u;varying vec3 p;uniform float t,time;uniform vec3 col;uniform sampler2D noise;void main(){float n=texture2D(noise,vec2(u.x*9.,u.y*.5-time*.6)).r;float a=pow(1.-u.y,1.6)*smoothstep(.25,.7,n+(1.-u.y)*.4)*(1.-t*t);gl_FragColor=vec4(col*a*2.6,1.);}'));
    this.orbs = pool(10, new THREE.IcosahedronGeometry(1, 6), () => addM('varying vec3 n,v,p;uniform float t,time;uniform sampler2D noise;void main(){float k=texture2D(noise,position.xy*.5+position.z*.3+time*.2).r;vec3 q=position*(.9+k*.2);n=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(q,1.);v=normalize(-mv.xyz);p=position;gl_Position=projectionMatrix*mv;}',
      'varying vec3 n,v,p;uniform float t,time;uniform vec3 col;uniform sampler2D noise;void main(){float f=1.-abs(dot(normalize(n),v));float k=texture2D(noise,p.xy*.8+vec2(p.z,time*.3)).r;float a=(pow(f,2.)*1.6+smoothstep(.45,.75,k)*.55)*(1.-smoothstep(.35,1.,t));gl_FragColor=vec4(col*a*1.1,1.);}'));
    this.decals = pool(12, new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), () => { const m = addM(uvv, 'varying vec2 u;uniform float t;uniform vec3 col;uniform sampler2D noise;void main(){vec2 q=u-.5;float r=length(q)*2.,a=atan(q.y,q.x);float w=texture2D(noise,u*1.3+col.xy).r;float s=abs(fract((a/6.2832)*9.+(w-.5)*1.6)-.5);float c=smoothstep(.10*(1.-r)+.012,.0,s*r)+smoothstep(.03,.0,abs(fract(r*2.6+w*.6)-.5)*.5)*.5;c*=smoothstep(1.,.35,r);float g=smoothstep(.5,.0,t);gl_FragColor=vec4(mix(vec3(0.),col*3.,g*c),c*(1.-smoothstep(.6,1.,t))*.85+smoothstep(.8,.0,r)*.35*(1.-t));}'); m.blending = THREE.NormalBlending; m.polygonOffset = true; m.polygonOffsetFactor = -2; return m; });
    this.tele = pool(8, new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), () => addM(uvv, 'varying vec2 u;uniform float t,time;uniform vec3 col;void main(){vec2 q=u-.5;float r=length(q)*2.;float e=smoothstep(.04,.0,abs(r-.97))+smoothstep(.05,.0,abs(r-t))*.8+step(r,t)*.22;e+=smoothstep(.02,.0,abs(fract(atan(q.y,q.x)*3.82+time*.5)-.5)*r*.2)*.25*step(r,.97);gl_FragColor=vec4(col*e*step(r,1.),1.);}'));
    const sg = new THREE.ConeGeometry(.5, 1, 6, 3).translate(0, .5, 0); this.spikes = new THREE.InstancedMesh(sg, new THREE.MeshStandardMaterial({ color: 0x07040d, roughness: .35, metalness: .3, emissive: 0x4a12a8, emissiveIntensity: .55 }), 60); this.spikes.frustumCulled = false; this.spikes.castShadow = true; this.sp = Array.from({ length: 60 }, () => ({ l: 0 })); this.spi = 0; scene.add(this.spikes);
    this.debN = Math.round(150 * Q.part); this.deb = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.5, 0), new THREE.MeshStandardMaterial({ color: 0x55505a, roughness: .95 }), this.debN); this.deb.frustumCulled = false; this.deb.castShadow = true; scene.add(this.deb); this.db = Array.from({ length: this.debN }, () => ({ l: 0, p: new V3(), v: new V3(), r: new THREE.Euler(), w: 0, s: 1 })); this.dbi = 0;
    this.bolts = Array.from({ length: 12 }, () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(14 * 6), 3)); const I = []; for (let i = 0; i < 13; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(I); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); m.visible = false; m.frustumCulled = false; m.renderOrder = 7; m.userData.life = 0; scene.add(m); return m; });
    this.zero = new Matrix4().makeScale(0, 0, 0); for (let i = 0; i < 60; i++) this.spikes.setMatrixAt(i, this.zero); for (let i = 0; i < this.debN; i++) this.deb.setMatrixAt(i, this.zero);
    this.ready = true;
  },
  scale(h) { const k = h / (2 * Math.tan(camera.fov * PI / 360)); this.add.mat.uniforms.k.value = this.smk.mat.uniforms.k.value = k; },
  take(pool) { let b = pool[0]; for (const m of pool) { if (m.userData.life <= 0) { b = m; break; } if (m.userData.life < b.userData.life) b = m; } return b; },
  spawn(pool, p, r0, r1, dur, col, k = 1, ex) { const m = this.take(pool); m.userData = { life: dur, dur, r0, r1, h: 0, ...ex }; m.position.copy(p); m.quaternion.identity(); m.material.uniforms.col.value.setRGB(col[0] * k, col[1] * k, col[2] * k); m.material.uniforms.t.value = 0; m.scale.setScalar(r0 || .01); m.visible = true; return m; },
  ring(p, dir, r0, r1, dur, col, k) { const m = this.spawn(this.rings, p, r0, r1, dur, col, k); m.quaternion.setFromUnitVectors(ZAX, dir); return m; },
  wall(p, r0, r1, h, dur, col, k) { return this.spawn(this.walls, p, r0, r1, dur, col, k, { h }); },
  orb(p, r0, r1, dur, col, k) { return this.spawn(this.orbs, p, r0, r1, dur, col, k); },
  crack(p, r, col) { const m = this.spawn(this.decals, p, r, r, 7, col, .8); m.position.y = city.floorAt(p.x, p.y + 1, p.z, 0) + .06; m.rotation.y = rnd(TAU); return m; },
  warn(p, r, dur, col = PURP) { const m = this.spawn(this.tele, p, r, r, dur, col, 1.3); m.position.y = city.floorAt(p.x, p.y + 1, p.z, 0) + .09; return m; },
  flash(p, col, i, d = .3) { const l = flashes[0].userData.t <= flashes[1].userData.t ? flashes[0] : flashes[1]; l.position.copy(p); l.color.setRGB(...col); l.userData = { t: d, d, i }; },
  burst(p, n, col, sp, size, life = .6, grav = 0) { n = Math.ceil(n * Q.part); for (let i = 0; i < n; i++) { const a = rnd(TAU), y = rnd(-1, 1), q = Math.sqrt(1 - y * y), s = sp * (.25 + Math.random()); this.add.emit(p.x, p.y, p.z, Math.cos(a) * q * s, y * s, Math.sin(a) * q * s, life * rnd(.5, 1.2), size * rnd(.6, 1.4), 0, col[0], col[1], col[2], 1, 2.5, grav); } },
  smoke(p, n, col, sp, size, life = 1.4, a = .6, up = 1) { n = Math.ceil(n * Q.part); for (let i = 0; i < n; i++) this.smk.emit(p.x + rnd(-1, 1) * size * .3, p.y + rnd(-1, 1) * size * .3, p.z + rnd(-1, 1) * size * .3, rnd(-1, 1) * sp, rnd(-.4, 1) * sp + up, rnd(-1, 1) * sp, life * rnd(.6, 1.3), size * .6, size * 1.9, col[0], col[1], col[2], a, 1.6, .3); },
  dust(p, n, sp, size = 1.6) { n = Math.ceil(n * Q.part); for (let i = 0; i < n; i++) { const a = i / n * TAU + rnd(.3); this.smk.emit(p.x + Math.cos(a) * .6, p.y + .3, p.z + Math.sin(a) * .6, Math.cos(a) * sp, rnd(.4, 1.6), Math.sin(a) * sp, rnd(.7, 1.5), size * .6, size * 2.1, .17, .145, .15, .5, 2.6, 0); } },
  chunks(p, n, sp, s = .5) { n = Math.ceil(n * Q.part); for (let i = 0; i < n; i++) { const d = this.db[this.dbi]; this.dbi = (this.dbi + 1) % this.debN; d.l = rnd(1.6, 3); d.p.copy(p); const a = rnd(TAU); d.v.set(Math.cos(a) * sp * rnd(.3, 1), sp * rnd(.5, 1.3), Math.sin(a) * sp * rnd(.3, 1)); d.w = rnd(-9, 9); d.s = s * rnd(.3, 1.2); } },
  explode(p, r, col, dark) {
    this.orb(p, r * .2, r, .5, col, 1.4); this.burst(p, 16 + r * 5, col, r * 5, .5 + r * .1, .7); this.burst(p, 8, WHITE, r * 2, r * .55, .28); this.flash(p, col, 30 + r * 55, .4);
    this.smoke(p, 5 + r * 1.4, dark ? [.02, .008, .04] : [.10, .075, .07], r * 1.2, r * .7, 1.3, .65);
  },
  impact(p, col, s = 1) { this.burst(p, 12 * s, col, 11, .42 * s, .4); this.burst(p, 2, WHITE, 1, 2.1 * s, .14); this.ring(p, v4.copy(camera.position).sub(p).normalize(), .15, 1.5 * s, .22, col, 1.2); },
  spike(p, h, r, dur = 1.3) { const s = this.sp[this.spi]; this.spi = (this.spi + 1) % 60; s.l = dur; s.d = dur; s.p = p.clone(); s.h = h; s.r = r; s.a = rnd(-.35, .35); s.b = rnd(-.35, .35); },
  bolt(a, b, col, w = .12, jag = .12, life = .16) {
    const m = this.take(this.bolts), P = m.geometry.attributes.position, d = v1.copy(b).sub(a), L = d.length() || 1; d.divideScalar(L); const s = v2.copy(d).cross(v3.copy(camera.position).sub(a)).normalize(), t = v3.copy(d).cross(s);
    for (let i = 0; i < 14; i++) { const f = i / 13, e = Math.sin(f * PI) * L * jag, x = rnd(-e, e), y = rnd(-e, e), q = w * (1 - f * .6); const cx = a.x + d.x * L * f + s.x * x + t.x * y, cy = a.y + d.y * L * f + s.y * x + t.y * y, cz = a.z + d.z * L * f + s.z * x + t.z * y; P.setXYZ(i * 2, cx + s.x * q, cy + s.y * q, cz + s.z * q); P.setXYZ(i * 2 + 1, cx - s.x * q, cy - s.y * q, cz - s.z * q); }
    P.needsUpdate = true; m.userData = { life, dur: life, c: col }; m.visible = true;
  },
  update(dt) {
    this.add.update(dt); this.smk.update(dt);
    for (const pool of [this.rings, this.walls, this.orbs, this.decals, this.tele]) for (const m of pool) { const u = m.userData; if (u.life <= 0) continue; u.life -= dt; if (u.life <= 0) { m.visible = false; continue; } const t = 1 - u.life / u.dur; m.material.uniforms.t.value = t; const e = pool === this.walls ? t : 1 - (1 - t) ** 3, r = lerp(u.r0, u.r1, e); m.scale.set(r, u.h || r, r); }
    for (const m of this.bolts) { const u = m.userData; if (u.life <= 0) continue; u.life -= dt; if (u.life <= 0) m.visible = false; else { const k = u.life / u.dur * 6; m.material.color.setRGB(u.c[0] * k, u.c[1] * k, u.c[2] * k); } }
    for (const l of flashes) { const u = l.userData; u.t = Math.max(0, u.t - dt); l.intensity = u.i * (u.t / u.d) ** 2 * 3; }
    let any = false; const E = new THREE.Euler();
    this.sp.forEach((s, i) => { if (s.l <= 0) return; any = true; s.l -= dt; const t = 1 - s.l / s.d, k = smooth(t, 0, .1) * (1 - smooth(t, .7, 1)); if (s.l <= 0) this.spikes.setMatrixAt(i, this.zero); else { m1.compose(s.p, q1.setFromEuler(E.set(s.a, i, s.b)), v1.set(s.r, Math.max(.01, s.h * k), s.r)); this.spikes.setMatrixAt(i, m1); } }); if (any) this.spikes.instanceMatrix.needsUpdate = true;
    any = false; this.db.forEach((d, i) => { if (d.l <= 0) return; any = true; d.l -= dt; d.v.y -= 28 * dt; d.p.addScaledVector(d.v, dt); const g = city.floorAt(d.p.x, d.p.y + 1, d.p.z, 0) + .12; if (d.p.y < g) { d.p.y = g; d.v.y = Math.abs(d.v.y) * .35; d.v.x *= .6; d.v.z *= .6; d.w *= .6; } d.r.x += d.w * dt; d.r.y += d.w * .7 * dt; if (d.l <= 0) this.deb.setMatrixAt(i, this.zero); else { m1.compose(d.p, q1.setFromEuler(d.r), v1.setScalar(d.s * Math.min(1, d.l * 2))); this.deb.setMatrixAt(i, m1); } }); if (any) this.deb.instanceMatrix.needsUpdate = true;
  },
  clear() { this.add.clear(); this.smk.clear(); for (const pool of [this.rings, this.walls, this.orbs, this.decals, this.tele, this.bolts]) for (const m of pool) { m.userData.life = 0; m.visible = false; } this.sp.forEach((s, i) => { s.l = 0; this.spikes.setMatrixAt(i, this.zero); }); this.db.forEach((s, i) => { s.l = 0; this.deb.setMatrixAt(i, this.zero); }); this.spikes.instanceMatrix.needsUpdate = this.deb.instanceMatrix.needsUpdate = true; }
};
/* camera-facing ribbon used for flight trails */
class Trail {
  constructor(n, w, col) { this.n = n; this.w = w; this.p = Array.from({ length: n }, () => new V3()); this.i = new Float32Array(n); this.amt = 0; const g = new THREE.BufferGeometry(); this.pa = new THREE.BufferAttribute(new Float32Array(n * 6), 3); this.ca = new THREE.BufferAttribute(new Float32Array(n * 6), 3); g.setAttribute('position', this.pa); g.setAttribute('color', this.ca); const I = []; for (let i = 0; i < n - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(I); this.m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); this.m.frustumCulled = false; this.m.renderOrder = 6; this.col = col; scene.add(this.m); this.acc = 0; }
  reset(p) { this.p.forEach(q => q.copy(p)); this.i.fill(0); }
  update(p, amt, dt) {
    this.acc += dt; while (this.acc > .016) { this.acc = Math.min(this.acc - .016, .05); const l = this.p.pop(); l.copy(p); this.p.unshift(l); this.i.copyWithin(1, 0, this.n - 1); this.i[0] = amt; } this.p[0].copy(p); this.i[0] = amt;
    const P = this.pa, C = this.ca; let vis = false;
    for (let i = 0; i < this.n; i++) { const a = this.p[Math.max(0, i - 1)], b = this.p[Math.min(this.n - 1, i + 1)], c = this.p[i]; v1.copy(a).sub(b); v2.copy(camera.position).sub(c); v1.cross(v2).normalize(); const f = 1 - i / (this.n - 1), w = this.w * (.35 + f * .65), k = this.i[i] * f * f * smooth(v2.length(), 2.5, 9); if (k > .01) vis = true; P.setXYZ(i * 2, c.x + v1.x * w, c.y + v1.y * w, c.z + v1.z * w); P.setXYZ(i * 2 + 1, c.x - v1.x * w, c.y - v1.y * w, c.z - v1.z * w); for (const e of [0, 1]) C.setXYZ(i * 2 + e, this.col[0] * k, this.col[1] * k, this.col[2] * k); }
    P.needsUpdate = C.needsUpdate = true; this.m.visible = vis;
  }
}

/* ===== 10. Sound: everything synthesised with Web Audio ===== */
const snd = {
  ctx: null,
  start() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const c = this.ctx = new AC();
    this.master = c.createGain(); const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; this.master.connect(comp); comp.connect(c.destination); this.sfx = c.createGain(); this.mus = c.createGain(); this.sfx.connect(this.master); this.mus.connect(this.master);
    const len = c.sampleRate * 2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; this.nb = b;
    const ir = c.createBuffer(2, c.sampleRate * 2.2, c.sampleRate); for (let k = 0; k < 2; k++) { const e = ir.getChannelData(k); for (let i = 0; i < e.length; i++) e[i] = (Math.random() * 2 - 1) * (1 - i / e.length) ** 3; } this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = .35; this.rev.connect(rg); rg.connect(this.master);
    const w = c.createBufferSource(); w.buffer = b; w.loop = true; this.wf = c.createBiquadFilter(); this.wf.type = 'bandpass'; this.wf.Q.value = .7; this.wg = c.createGain(); this.wg.gain.value = 0; w.connect(this.wf); this.wf.connect(this.wg); this.wg.connect(this.sfx); w.start(); this.next = c.currentTime + .1; this.step = 0; this.vol(); c.resume?.().catch(() => {});
  },
  vol() { if (!this.ctx) return; this.master.gain.value = SET.mute ? 0 : .9; this.sfx.gain.value = SET.sfx; this.mus.gain.value = SET.music * .55; },
  tone(type, f0, f1, dur, g, o = {}) { const c = this.ctx; if (!c || c.state !== 'running') return; const t = (o.at ?? c.currentTime) + (o.d || 0), s = c.createOscillator(), a = c.createGain(); s.type = type; s.frequency.setValueAtTime(Math.max(1, f0), t); s.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur); if (o.det) s.detune.value = o.det; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + (o.a || .005)); a.gain.exponentialRampToValueAtTime(.0008, t + dur); let n = a; s.connect(a); if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; a.connect(f); n = f; } n.connect(o.bus || this.sfx); if (o.rev) n.connect(this.rev); s.start(t); s.stop(t + dur + .05); },
  noise(f0, f1, dur, g, o = {}) { const c = this.ctx; if (!c || c.state !== 'running') return; const t = (o.at ?? c.currentTime) + (o.d || 0), s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.nb; s.loop = true; f.type = o.t || 'lowpass'; f.Q.value = o.q || .8; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + (o.a || .004)); a.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f); f.connect(a); a.connect(o.bus || this.sfx); if (o.rev) a.connect(this.rev); s.start(t, Math.random()); s.stop(t + dur + .05); },
  near(p) { return clamp(1 - camera.position.distanceTo(p) / 140) ** 1.5; },
  blast() { const r = rnd(.92, 1.08); this.tone('sawtooth', 1300 * r, 240, .17, .11, { lp: 3800 }); this.tone('sine', 620 * r, 110, .2, .22); this.noise(5200, 900, .1, .1); },
  swing() { this.noise(500, 2300, .16, .28, { t: 'bandpass', a: .05 }); },
  hit(k = 1) { this.tone('sine', 190, 38, .24, .75 * k); this.noise(2600, 240, .16, .5 * k); this.tone('square', 95, 38, .1, .16 * k, { lp: 700 }); },
  zap(p) { const g = this.near(p); if (g > .03) { this.noise(3200, 500, .14, .22 * g); this.tone('triangle', 800, 160, .13, .2 * g); } },
  dash() { this.noise(260, 4200, .3, .5, { t: 'bandpass', a: .04 }); this.tone('sawtooth', 120, 520, .24, .16, { lp: 1400 }); },
  boom(k = 1, p) { const g = k * (p ? Math.max(.12, this.near(p)) : 1); this.tone('sine', 115, 22, .95, 1.0 * g, { rev: 1 }); this.noise(1500, 60, 1.0, .85 * g, { rev: 1 }); this.noise(7000, 700, .1, .3 * g); },
  sonic() { this.tone('sine', 90, 24, .7, .8, { rev: 1 }); this.noise(3000, 130, .6, .6, { rev: 1 }); },
  charge(d) { this.tone('sawtooth', 70, 640, d, .13, { lp: 1800, a: d * .8, rev: 1 }); this.tone('sine', 210, 1500, d, .1, { a: d * .8 }); },
  solar() { this.boom(1.2); [262, 392, 523, 784].forEach((f, i) => this.tone('sawtooth', f, f * .98, 1.4, .07, { lp: 2600, det: i * 6, rev: 1 })); },
  god() { [147, 220, 294, 440, 587].forEach((f, i) => this.tone('sawtooth', f * .5, f, 1.8, .09, { lp: 2400, a: .5, rev: 1, det: i * 5 - 10 })); this.boom(.9); },
  hurt() { this.tone('square', 210, 60, .22, .22, { lp: 900 }); this.noise(900, 180, .2, .4); },
  vcast(p) { const g = Math.max(.15, this.near(p)); this.tone('sawtooth', 190, 58, .4, .24 * g, { lp: 900, rev: 1 }); this.noise(700, 2600, .28, .2 * g, { t: 'bandpass' }); },
  tele(p) { const g = Math.max(.2, this.near(p)); this.noise(4200, 180, .5, .4 * g, { t: 'bandpass', q: 3, rev: 1 }); this.tone('sine', 700, 60, .42, .28 * g, { rev: 1 }); },
  roar() { for (const d of [0, 14, -22]) this.tone('sawtooth', 96, 40, 2.1, .3, { lp: 520, det: d, a: .3, rev: 1 }); this.noise(420, 150, 2, .6, { t: 'bandpass', q: 2, a: .35, rev: 1 }); this.tone('square', 61, 31, 2.2, .22, { lp: 260, a: .2 }); },
  die(p) { const g = this.near(p); this.noise(2100, 90, .6, .42 * g, { rev: 1 }); this.tone('sawtooth', 330, 48, .5, .16 * g, { lp: 1000 }); },
  pick() { [784, 1175].forEach((f, i) => this.tone('sine', f, f, .22, .13, { d: i * .06, rev: 1 })); },
  gate() { [523, 784, 1047].forEach((f, i) => this.tone('triangle', f, f, .4, .16, { d: i * .05, rev: 1 })); },
  unlock() { [392, 523, 659, 784, 1047].forEach((f, i) => this.tone('sawtooth', f, f, .85, .075, { d: i * .09, lp: 3200, rev: 1 })); },
  ui() { this.tone('triangle', 660, 880, .08, .13); }, foot() { this.noise(480, 120, .07, .13); }, jump() { this.noise(300, 1100, .18, .25, { t: 'bandpass' }); },
  crumble(k, p) { const g = k * (p ? Math.max(.1, this.near(p)) : 1); this.noise(260, 45, 2.8, .9 * g, { a: .2, rev: 1 }); this.noise(1900, 200, 1.6, .28 * g, { a: .1 }); this.tone('sine', 62, 24, 2.4, .7 * g, { a: .1 }); },
  land(k) { this.tone('sine', 100, 30, .3, .75 * k); this.noise(900, 90, .3, .6 * k); },
  thunder() { this.noise(380, 50, 3.2, .5, { a: .1, rev: 1 }); },
  wind(sp) { if (!this.ctx) return; const t = this.ctx.currentTime; this.wg.gain.setTargetAtTime(Math.min(.5, (sp / 90) ** 1.4 * .5), t, .12); this.wf.frequency.setTargetAtTime(220 + sp * 13, t, .15); },
  level: 0,
  /* generative score: an original minor-key progression that adds layers with intensity */
  music() {
    const c = this.ctx; if (!c || c.state !== 'running') return; if (this.next < c.currentTime - .5) this.next = c.currentTime + .05; const L = this.level, spb = 60 / (L >= 3 ? 136 : 104) / 4, bus = this.mus;
    while (this.next < c.currentTime + .22) {
      const s = this.step % 64, bar = s >> 4, k = s & 15, t = this.next, root = L === 9 ? [50, 55, 57, 50][bar] : L >= 3 ? [38, 39, 43, 37][bar] + 12 : [45, 41, 48, 43][bar], hz = n => 440 * 2 ** ((n - 69) / 12), min = L === 9 || (L < 3 && bar) ? 4 : 3;
      if (!k) for (const [n, g] of [[root, .13], [root + 7, .09], [root + 12 + min, .07], [root + 19, .045]]) for (const d of [-7, 7]) this.tone('sawtooth', hz(n), hz(n), spb * 17, g * .55, { at: t, a: spb * 4, lp: 420 + L * 170, det: d, bus, rev: 1 });
      if (L >= 1 && L !== 9 && (k % (L >= 2 ? 2 : 4)) === 0) this.tone('triangle', hz(root - 12 + (k === 14 ? 7 : k === 6 && L > 2 ? 1 : 0)), hz(root - 12), spb * 1.8, L >= 2 ? .34 : .2, { at: t, lp: 700, bus });
      if (L >= 2 && L !== 9) { if (k === 0 || k === 6 || k === 10 || (L >= 3 && k === 3)) this.tone('sine', 128, 36, .28, .75, { at: t, bus }); if (k === 4 || k === 12) this.noise(2400, 420, .18, .3, { at: t, bus, rev: 1 }); if (k % 2) this.noise(9000, 6000, .035, .07, { at: t, bus, t: 'highpass' }); }
      if (L >= 3 && L !== 9 && bar % 2 === 0 && [0, 3, 6, 8, 11, 14].includes(k)) { const n = root + 24 + [0, 3, 7, 6, 3, 1][[0, 3, 6, 8, 11, 14].indexOf(k)]; this.tone('sawtooth', hz(n), hz(n), spb * 2.6, .075, { at: t, lp: 1500, bus, rev: 1 }); }
      if ((L <= 1 || L === 9) && [0, 5, 10].includes(k)) { const n = root + 24 + [0, min, 7][(k / 5 + bar) % 3]; this.tone('sine', hz(n), hz(n), spb * 9, .06, { at: t, bus, rev: 1 }); }
      this.next += spb; this.step++;
    }
  }
};
