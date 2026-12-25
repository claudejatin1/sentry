/* ===== 12. Aureon ===== */
const ABIL = { // cooldown, energy cost
  fire: { cd: .15, cost: 3 }, punch: { cd: .3, cost: 0 }, dash: { cd: 1.1, cost: 12 }, solar: { cd: 14, cost: 45, lock: 'solar' }, god: { cd: 38, cost: 0, lock: 'god' }, fly: { cd: 0, cost: 0 }
};
class Mantle { // two cloth panels, simulated with verlet integration
  constructor() {
    this.W = 9; this.H = 13; const n = this.W * this.H; this.p = Array.from({ length: n }, () => new V3()); this.o = Array.from({ length: n }, () => new V3()); const uv = [], I = [];
    for (let j = 0; j < this.H; j++) for (let i = 0; i < this.W; i++) { uv.push(i / (this.W - 1), j / (this.H - 1)); if (j < this.H - 1 && i < this.W - 1 && !(i === 3 && j > 1) && !(i === 4 && j > 1)) { const a = j * this.W + i; I.push(a, a + this.W, a + 1, a + 1, a + this.W, a + this.W + 1); } }
    const g = this.g = new THREE.BufferGeometry(); this.a = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.a); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(I);
    const mat = patch(new THREE.MeshStandardMaterial({ color: 0x0b0a10, roughness: .62, metalness: .2, side: THREE.DoubleSide }), 'mantle', 'varying vec2 vC;', 'vC=uv;', 'varying vec2 vC;uniform float power,vis,time;uniform sampler2D noise;', {
      color: 'if(vis<.98&&fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.98,78.2)))*43758.5)>vis)discard;float x=vC.x*8.;float hx=x<3.5?abs(x-1.5)/1.5:abs(x-6.5)/1.5;float bn=texture2D(noise,vC*vec2(2.,1.2)-vec2(0.,time*.25)).r;float fray=smoothstep(.72,1.,vC.y);if(bn<fray*.95-.1)discard;',
      emi: 'float ed=smoothstep(.80,.97,hx)*step(.02,vC.y);totalEmissiveRadiance+=vec3(1.,.5,.08)*(ed*(1.1+power*4.)+smoothstep(.12,.0,bn-fray*.95+.1)*fray*(2.+power*5.)+power*.08);'
    }, { ...heroU, noise: U.noise, time: U.time });
    this.m = new THREE.Mesh(g, mat); this.m.frustumCulled = false; this.m.castShadow = true; scene.add(this.m); this.last = new V3(); this.init = false;
  }
  anchor(i, out, rig) { const f = i / (this.W - 1) * 2 - 1; return rig.wpos('chest', out, f * .165, .285 - Math.abs(f) * .035, -.115 + Math.abs(f) * .03); }
  reset() { this.init = false; }
  update(dt, rig, vel, pos) {
    const { W, H, p, o } = this; dt = Math.min(dt, .033); const seg = .098;
    if (!this.init) { for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { this.anchor(i, p[j * W + i], rig); p[j * W + i].y -= j * seg; o[j * W + i].copy(p[j * W + i]); } this.init = true; this.last.copy(pos); }
    const D = v4.copy(pos).sub(this.last); this.last.copy(pos); if (dt <= 0) return; const t = U.time.value, sp = vel.length(), wk = Math.min(sp, 60) * .95;
    const wx = -vel.x / (sp + .01) * wk, wy = -vel.y / (sp + .01) * wk, wz = -vel.z / (sp + .01) * wk, dd = dt * dt;
    for (let j = 1; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i, a = p[k], b = o[k]; a.add(D); b.add(D); const fl = (2.2 + sp * .32) * (j / H), s1 = Math.sin(t * 7 + i * .9 + j * .7), s2 = Math.cos(t * 5.3 + i * .6 - j * .9); const nx = a.x + (a.x - b.x) * .95 + (wx + s1 * fl) * dd, ny = a.y + (a.y - b.y) * .95 + (-11 + wy + s2 * fl) * dd, nz = a.z + (a.z - b.z) * .95 + (wz + s2 * fl) * dd; b.copy(a); a.set(nx, ny, nz); }
    for (let i = 0; i < W; i++) this.anchor(i, p[i], rig);
    const cols = [[rig.wpos('chest', new V3(), 0, .08, .0), .165], [rig.wpos('spine', new V3(), 0, .0, .0), .15], [rig.wpos('hips', new V3(), 0, -.03, .0), .165], [rig.wpos('thL', new V3(), 0, -.22, 0), .11], [rig.wpos('thR', new V3(), 0, -.22, 0), .11], [rig.wpos('shL', new V3(), 0, -.1, 0), .09], [rig.wpos('shR', new V3(), 0, -.1, 0), .09]];
    const con = (a, b, L) => { const A = p[a], B = p[b], dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z, l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, q = (l - L) / l, wa = a < W ? 0 : b < W ? 0 : .5, wb = b < W ? 0 : a < W ? 1 : .5; A.x += dx * q * wa; A.y += dy * q * wa; A.z += dz * q * wa; B.x -= dx * q * wb; B.y -= dy * q * wb; B.z -= dz * q * wb; };
    for (let it = 0; it < 4; it++) { for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i; if (j) con(k - W, k, seg); if (i && j && !((i === 4 || i === 5) && j > 1)) con(k - 1, k, .041 + j * .0022); } for (const [c, r] of cols) for (let k = W; k < p.length; k++) { const d = p[k].distanceToSquared(c); if (d < r * r) { const l = Math.sqrt(d) || 1e-5; p[k].sub(c).multiplyScalar(r / l).add(c); } } }
    const gy = city.floorAt(pos.x, pos.y + .5, pos.z, .2) + .03; for (let k = 0; k < p.length; k++) { if (p[k].y < gy) p[k].y = gy; this.a.setXYZ(k, p[k].x, p[k].y, p[k].z); } this.a.needsUpdate = true; this.g.computeVertexNormals();
  }
}
class Hero {
  constructor(geo) {
    this.p = new V3(); this.v = new V3(); this.c = new V3(); this.ff = new V3(); this.ct = {}; this.w = { stand: 1, run: 0, jump: 0, fall: 0, hover: 0, cruise: 0, boost: 0 }; this.runO = new Float32Array(PL); this.cd = {}; this.unl = {};
    this.col = GOLD; this.sz = 1; this.h = 1.95; this.r = .45; this.baseHp = 100; this.hitU = heroU.hit; this.act = { hurt: ACT.hurt, dead: ACT.dead, land: ACT.land }; this.build(geo); this.reset(0, 0, 0, 0);
  }
  build(geo) {
    const r = this.rig = new Rig(HERO_J, geo.body, suitMat(0)); scene.add(r.root); this.aura = r.skin(geo.body, auraMat({}, false)); this.aura.renderOrder = 6;
    r.attach('head', geo.helm, suitMat(2)); r.attach('head', geo.crest, suitMat(3)); const eye = new THREE.SphereGeometry(1, 14, 10), em = this.eyeM = new THREE.MeshBasicMaterial({ color: new Color(9, 5.4, 1.4) });
    for (const s of [-1, 1]) { const e = r.attach('head', eye, em); e.position.set(s * .034, .004, .0945); e.scale.set(.021, .0062, .009); e.rotation.set(0, s * .32, s * .26); e.castShadow = false; }
    const gm = suitMat(1); this.hands = { L: [r.attach('haL', geo.fist, gm), r.attach('haL', geo.palm, gm)], R: [r.attach('haR', geo.fist, gm, -1), r.attach('haR', geo.palm, gm, -1)] };
    this.mantle = new Mantle(); this.trails = [new Trail(34, .10, [1.5, .72, .12]), new Trail(34, .10, [1.5, .72, .12]), new Trail(22, .06, [1.6, .8, .15]), new Trail(22, .06, [1.6, .8, .15])];
  }
  reset(x, y, z, yaw) {
    this.p.set(x, y, z); this.v.set(0, 0, 0); this.yaw = yaw; this.fly = false; this.ground = true; this.maxHp = this.baseHp + (this.bonus || 0) * 15; this.hp = this.maxHp; this.en = 100; this.enD = 0; this.god = 0; this.dashT = 0; this.inv = 0; this.combo = 0; this.comboT = 0; this.pc = 0; this.pcT = 0; this.jumps = 0; this.coy = 0; this.tiltX = 0; this.roll = 0; this.ph = 0; this.dead = false; this.hurtT = 9; this.solarT = 0; this.side = 0; this.wasFast = false; this.airT = 0; this.busy = 0; this.lunge = null; this.max = false; this.stepS = 0; this.handT = { L: 0, R: 0 };
    for (const k in ABIL) this.cd[k] = 0; this.rig.act = null; this.rig.root.position.copy(this.p); this.rig.root.rotation.set(0, yaw, 0); this.rig.root.updateMatrixWorld(true); this.mantle.reset(); this.trails.forEach(t => t.reset(this.p)); this.center();
  }
  center() { this.c.copy(this.p); this.c.y += 1.05 * this.sz; return this.c; }
  get power() { return (this.god > 0 ? 1.8 : 1) * (this.max ? 1.5 : 1) * (1 + (this.lvl || 0) * .12); }
  can(a) { const A = ABIL[a]; if (this.cd[a] > 0 || this.dead || this.busy > 0) return false; if (A.lock && !this.unl[A.lock]) { ui.deny(A.lock); return false; } if (this.en < A.cost && !this.god) { ui.lowEnergy(); return false; } this.cd[a] = A.cd; if (!this.god) { this.en -= A.cost; if (A.cost) this.enD = .45; } return true; }
  setFly(on) { if (this.fly === on) return; this.fly = on; if (on) { if (this.ground) { this.v.y = 13; fx.dust(this.p, 14, 7); fx.ring(this.c, UP, .3, 4, .4, this.col); } this.ground = false; snd.sonic(); game.event('fly'); } else { this.jumps = 1; } }
  aim(out) { // where the crosshair points, with assist
    const o = camera.position, d = v1.copy(cam.f); let t = city.ray(o, d, 220); const skip = cam.dist * .9; if (t < skip) t = 220; out.copy(o).addScaledVector(d, t); let tgt = cam.lock && cam.lock.alive ? cam.lock : null;
    if (!tgt) { let best = inp.touch ? .955 : .984; for (const e of game.targets()) { v2.copy(e.c).sub(o); const L = v2.length(); if (L > 190) continue; const c = v2.dot(d) / L, c2 = Math.min(1, c + e.r / L * .9); if (c2 > best && city.ray(o, v3.copy(v2).divideScalar(L), L) >= L - e.r - 2) { best = c2; tgt = e; } } }
    this.tgt = tgt; if (tgt) { const L = tgt.c.distanceTo(this.c), lead = L / 105; out.copy(tgt.c).addScaledVector(tgt.v, lead * .85); } return out;
  }
  update(dt) {
    const c = this.ct, D = this.rig; for (const k in this.cd) this.cd[k] = Math.max(0, this.cd[k] - dt);
    this.inv = Math.max(0, this.inv - dt); this.hurtT += dt; this.busy = Math.max(0, this.busy - dt); this.enD -= dt; if (this.enD < 0) this.en = Math.min(100, this.en + 24 * dt); if (this.max) { this.en = 100; this.god = Math.max(this.god, 1); }
    if (this.hurtT > 5 && !this.dead) this.hp = Math.min(Math.max(this.hp, this.maxHp * .5), this.hp + 4 * dt);
    if (this.god > 0) { this.god -= dt; this.en = 100; if (this.god <= 0) { this.god = 0; snd.tone('sine', 500, 90, .5, .2); } } if ((this.comboT -= dt) < 0) this.combo = 0; if ((this.pcT -= dt) < 0) this.pc = 0;
    const ctl = G.state === 'play' && !this.dead, mx = ctl ? inp.mx : 0, my = ctl ? inp.my : 0, mv = Math.hypot(mx, my), boost = ctl && inp.boost && this.dashT <= 0, gk = this.god > 0 ? 1.3 : 1;
    const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), wish = v1.set(0, 0, 0); // camera faces (sin yaw, cos yaw); screen right is (-cos, sin)
    if (ctl) {
      if (inp.take('fly')) this.setFly(!this.fly); if (inp.take('dash') && mv + (this.fly ? 1 : 0) + 1 > 0 && this.can('dash')) this.dash(mx, my); if (inp.take('solar') && this.can('solar')) this.solar(); if (inp.take('god') && this.god <= 0 && this.can('god')) this.goGod(); if (inp.take('punch') && this.can('punch')) this.punch(); this.extra?.(); if (inp.shoot && this.can('fire')) this.blast();
      if (inp.take('jump') && !this.fly) { if (this.ground || this.coy > 0) { this.v.y = 26 * (this.god ? 1.15 : 1); this.ground = false; this.coy = 0; this.jumps = 1; snd.jump(); fx.dust(this.p, 7, 4, 1); game.event('jump'); } else if (this.jumps < 2) { this.jumps = 2; this.v.y = 24; snd.jump(); fx.ring(this.p, UP, .2, 2.4, .35, this.col); fx.burst(this.p, 14, this.col, 5, .3); } }
    }
    let faceV = null;
    if (this.dashT > 0) {
      this.dashT -= dt; this.v.copy(this.dashD).multiplyScalar(this.dashS); this.inv = Math.max(this.inv, .1);
      for (const e of game.targets()) if (!this.dashHit.has(e) && e.dist(this.c) < 2.6) { this.dashHit.add(e); game.hit(e, 32 * this.power, this.c, 22, 'melee'); }
      fx.add.emit(this.c.x, this.c.y, this.c.z, rnd(-2, 2), rnd(-2, 2), rnd(-2, 2), .5, 1.6, .1, ...this.col, .9, 1); if (this.dashT <= 0) this.v.multiplyScalar(this.fly ? .6 : .32); faceV = this.dashD;
    } else if (this.lunge) {
      const L = this.lunge; L.t -= dt; v2.copy(L.e.c).sub(this.c); const d = v2.length() - L.e.r - 1.1; if (d > .2 && L.t > 0 && L.e.alive) { v2.normalize(); this.v.copy(v2).multiplyScalar(Math.min(70, d / Math.max(dt, .012))); if (!this.fly && Math.abs(v2.y) < .3) this.v.y = Math.max(this.v.y, -1); } else { this.v.multiplyScalar(.1); this.lunge = null; } faceV = this.ff.copy(v2);
    } else if (this.fly) {
      const f = cam.f; wish.set(f.x * my - cy * mx, f.y * my, f.z * my + sy * mx); if (ctl) wish.y += (inp.up ? 1 : 0) - (inp.down ? 1 : 0); const l = wish.length(); if (l > 1) wish.divideScalar(l);
      const fast = boost && l > .1, sp = (fast ? 78 : 31) * gk; if (fast && !this.god) { this.en = Math.max(0, this.en - 3 * dt); } this.fast = fast; wish.multiplyScalar(sp); const a = 1 - Math.exp(-dt * (l > .1 ? (fast ? 2.4 : 3.4) : 4.2)); this.v.lerp(wish, a); if (l < .1 && this.v.length() < .4) this.v.set(0, 0, 0);
      if (this.p.y > 420) this.v.y = Math.min(this.v.y, (440 - this.p.y));
      const s = this.v.length(); if (s > 62 && !this.wasFast) { this.wasFast = true; v2.copy(this.v).normalize(); fx.ring(this.c, v2, .6, 9, .55, WHITE, 1); fx.ring(this.c, v2, .3, 5, .7, this.col, 1.2); snd.sonic(); cam.shake(.3); game.event('boost'); } if (s < 45) this.wasFast = false;
    } else {
      const run = (boost ? 20 : 11.5) * gk; wish.set(sy * my - cy * mx, 0, cy * my + sy * mx).multiplyScalar(run * Math.min(1, mv * 1.05)); const a = 1 - Math.exp(-dt * (this.ground ? 11 : 3.2)); this.v.x += (wish.x - this.v.x) * a; this.v.z += (wish.z - this.v.z) * a; this.v.y -= (this.v.y < 0 ? 46 : 36) * dt; if (this.v.y < -75) this.v.y = -75; if (this.v.y > 4 && ctl && !inp.up && this.jumps === 1) this.v.y -= 30 * dt;
    }
    /* world edge pushes back */
    for (const k of ['x', 'z']) if (Math.abs(this.p[k]) > LIMIT) { this.v[k] -= Math.sign(this.p[k]) * (Math.abs(this.p[k]) - LIMIT) * 6 * dt * 10; game.edge(); }
    const vy = this.v.y, was = this.ground, spd = this.v.length(); c.impact = 0; this.preMove?.(dt); city.move(this.p, this.v, dt, this.r, this.h, c);
    if (c.wall > 38 && !this.dead) { fx.chunks(this.c, 10, 9); fx.dust(this.c, 10, 6); snd.land(.8); cam.shake(.35); }
    if (c.ground) { this.coy = .1; this.jumps = 0; if (this.fly) { if ((ctl && inp.down) || (vy < -14)) { this.fly = false; this.land(Math.max(-vy, spd * .5)); } } else if (!was) this.land(-vy); this.ground = !this.fly; } else { this.coy -= dt; if (!this.fly && this.ground && this.v.y < 0 && city.floorAt(this.p.x, this.p.y, this.p.z, this.r) > this.p.y - .5 && vy < 1) { this.p.y = city.floorAt(this.p.x, this.p.y, this.p.z, this.r); this.v.y = 0; } else this.ground = false; }
    this.airT = this.ground ? 0 : this.airT + dt; this.center(); this.animate(dt, faceV, mv, ctl);
  }
  land(sp) {
    if (sp < 12) { if (sp > 5) snd.land(.25); return; } const k = clamp((sp - 12) / 45); snd.land(.4 + k); fx.dust(this.p, 10 + k * 22, 5 + k * 13, 1.4 + k * 1.6); if (this.dead) return; this.rig.play(this.act.land); cam.shake(.12 + k * .5);
    if (sp > 34) { fx.crack(this.p, 3 + k * 3.5, this.col); fx.chunks(this.p, 14, 9 + k * 6, .45); fx.wall(this.p, .5, 6 + k * 6, 1.2, .45, this.col, .8); snd.boom(.5 + k * .4); this.v.set(0, 0, 0); this.busy = .16; this.onLand?.(k); for (const e of game.targets()) if (e.dist(this.p) < 6 + k * 5) game.hit(e, (25 + 35 * k) * this.power, this.p, 16, 'melee'); }
  }
  dash(mx, my) {
    const d = this.dashD = new V3(); const f = cam.f; if (Math.hypot(mx, my) > .2 && !(my > .5 && Math.abs(mx) < .5)) { d.set(f.x * my - Math.cos(cam.yaw) * mx, this.fly ? f.y * my : 0, f.z * my + Math.sin(cam.yaw) * mx); } else d.copy(f); if (!this.fly && d.y < .35) d.y = 0; d.normalize();
    this.dashT = .24; this.dashS = 92 * (this.god ? 1.2 : 1); this.dashHit = new Set(); this.lunge = null; this.rig.play({ keys: [[0, T.dash], [.3, T.dash], [.42, N0]], dur: .36, rate: 40, in: .02 }); snd.dash(); cam.kick = 1; fx.ring(this.c, d, .3, 4.5, .35, this.col, 1.4); fx.burst(this.c, 26, this.col, 9, .4); fx.flash(this.c, this.col, 40, .25); cam.shake(.18); game.event('dash');
  }
  blast() {
    const s = this.side ^= 1, n = s ? 'R' : 'L'; this.aim(v4); const to = v4.clone(); this.rig.play(s ? ACT.blastR : ACT.blastL); this.handT[n] = .4; if (this.fly && this.tiltX > .9) { this.rig.act = null; }
    this.faceT = .7; const o = this.rig.wpos('ha' + n, new V3(), 0, -.15, 0); if (o.distanceTo(this.c) > 2) o.copy(this.c); const d = to.sub(o).normalize(); shots.fire(o, d, 105, 13 * this.power, true, this.tgt, this.god > 0 ? 1.7 : 1); fx.burst(o, 5, this.col, 5, .3, .22); fx.add.emit(o.x, o.y, o.z, 0, 0, 0, .1, 1.5, .4, ...WHITE); fx.flash(o, this.col, 14, .12); snd.blast(); cam.shake(.035);
  }
  punch() {
    let best = null, bs = 1e9; for (const e of game.targets()) { const d = e.dist(this.c); if (d > (this.fly ? 22 : 13)) continue; v2.copy(e.c).sub(this.c).normalize(); const a = v2.dot(cam.f); if (a < .1 && d > 3) continue; const s = d - a * 6 - (e === cam.lock ? 9 : 0); if (s < bs) { bs = s; best = e; } }
    const n = this.pc; this.pc = (this.pc + 1) % 3; this.pcT = 1.1; const heavy = n === 2; this.rig.play([ACT.punchR, ACT.punchL, ACT.smash][n], heavy ? 1.1 : 1.15); this.cd.punch = heavy ? .55 : .27; snd.swing(); this.faceT = .5; this.punchT = heavy ? .2 : .13; this.punchE = best; this.punchH = heavy;
    if (best) { this.lunge = { e: best, t: .22 }; this.faceE = best; } else { if (!this.fly) this.v.addScaledVector(v2.set(cam.f.x, 0, cam.f.z).normalize(), 9); else this.v.addScaledVector(cam.f, 16); }
  }
  strike() {
    const h = this.punchH, f = v3.copy(cam.f); if (this.punchE) f.copy(this.punchE.c).sub(this.c).normalize(); const at = new V3().copy(this.c).addScaledVector(f, 1.3); let n = 0;
    for (const e of game.targets()) { if (e.dist(at) < (h ? 3.4 : 2.1)) { n++; game.hit(e, (h ? 46 : 24) * this.power, this.c, h ? 40 : 17, 'melee', h ? .5 : 0); fx.impact(v2.copy(e.c).sub(at).clampLength(0, e.r).add(at).clone(), this.col, h ? 2.4 : 1.5); } }
    if (n) { snd.hit(h ? 1.1 : .8); cam.shake(h ? .5 : .26); game.stop(h ? .085 : .045); if (h) { fx.orb(at, .4, 3.4, .3, this.col, 1.2); fx.flash(at, this.col, 90, .25); } game.event('punch'); } else fx.burst(at, 5, this.col, 4, .25, .25);
    if (h && this.ground) { fx.crack(at, 2.6, this.col); fx.chunks(at, 8, 7, .35); fx.dust(at, 10, 7); snd.land(.6); }
  }
  solar() { this.solarT = .62; this.busy = .62; this.inv = 1.3; this.rig.play(ACT.ult); snd.charge(.6); this.v.multiplyScalar(.2); if (this.ground) { this.v.y = 9; } this.wasFly = this.fly; this.fly = true; this.ground = false; cam.kick = -.7; }
  nova() {
    const R = this.god > 0 ? 34 : 26; fx.orb(this.c, 1, R, .7, this.col, 1.5); fx.orb(this.c, .5, R * .6, .45, WHITE, 1.2); fx.ring(this.c, UP, 1, R * 1.35, .8, this.col, 1.5); fx.wall(v2.set(this.c.x, city.floorAt(this.c.x, this.c.y, this.c.z, 0), this.c.z).clone(), 1, R * 1.2, 5, .8, this.col, 1); fx.burst(this.c, 170, this.col, 48, .8, 1.1); fx.burst(this.c, 40, WHITE, 24, .5, .8); fx.flash(this.c, this.col, 380, .8); cam.shake(1); snd.solar(); game.stop(.07); post.u.white = Math.max(post.u.white, .5);
    for (const e of game.targets()) { const d = e.dist(this.c); if (d < R) game.hit(e, 150 * this.power * (1 - d / R * .45), this.c, 38, 'solar', .7); } shots.clearHostile(this.c, R * 1.4); game.event('solar');
  }
  goGod() { this.god = 13; this.busy = .7; this.inv = 1.4; this.v.multiplyScalar(.1); this.rig.play(ACT.god); snd.god(); this.hp = Math.min(this.maxHp, this.hp + this.maxHp * .3); cam.kick = -.6; ui.toast('Power unleashed', 'Attack and speed greatly increased'); setT(() => { fx.orb(this.c, .5, 11, .6, this.col, 1.6); fx.ring(this.c, UP, .5, 16, .6, this.col, 1.5); fx.burst(this.c, 100, this.col, 24, .6, 1); fx.flash(this.c, this.col, 220, .6); cam.shake(.8); snd.boom(.8); for (const e of game.targets()) if (e.dist(this.c) < 11) game.hit(e, 30, this.c, 34, 'solar', .5); }, .68); game.event('god'); }
  damage(n, from, kb = 10) {
    if (this.inv > 0 || this.dead || G.state !== 'play') return false; n *= diff().dmg * (this.god > 0 ? .45 : 1); this.hp -= n; this.hurtT = 0; this.inv = n > 9 ? .45 : .14; this.hitU.value = 1; ui.hurt(clamp(n / 28, .25, 1)); snd.hurt(); cam.shake(clamp(n / 32, .15, .8)); post.u.aberr = Math.max(post.u.aberr, clamp(n / 14, .4, 2)); this.combo = 0; game.stats.taken += n;
    if (n > 7) { this.rig.play(this.act.hurt); v2.copy(this.c).sub(from); v2.y = Math.max(v2.y, this.fly ? -2 : 1); v2.normalize().multiplyScalar(kb); this.v.add(v2); if (v2.y > 2) this.ground = false; this.lunge = null; } fx.burst(this.c, 10, pal(false), 7, .35, .4);
    if (this.hp <= 0) { this.hp = 0; if (this.max) { this.hp = 1; return true; } this.dead = true; this.fly = false; this.rig.play(this.act.dead); game.defeat(); } return true;
  }
  animate(dt, faceV, mv, ctl) {
    if (this.punchT > 0 && (this.punchT -= dt) <= 0) this.strike(); if (this.solarT > 0) { this.solarT -= dt; const R = 5; for (let i = 0; i < 3; i++) { v2.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); fx.add.emit(this.c.x + v2.x * R, this.c.y + v2.y * R, this.c.z + v2.z * R, -v2.x * 13, -v2.y * 13, -v2.z * 13, .38, .5, .1, ...this.col, 1, 0); } if (this.solarT <= 0) { this.nova(); if (!this.wasFly) this.fly = false; } }
    const v = this.v, hs = Math.hypot(v.x, v.z), s3 = v.length(), rig = this.rig; this.faceT = Math.max(0, (this.faceT || 0) - dt); this.handT.L -= dt; this.handT.R -= dt; const cast = this.solarT > 0 || (rig.act && (rig.act === ACT.ult || rig.act === ACT.god));
    let ty = this.yaw; if (faceV) ty = Math.atan2(faceV.x, faceV.z); else if (this.faceT > 0 && !(this.fly && s3 > 45)) { const e = this.tgt && this.tgt.alive ? this.tgt : null; ty = e ? Math.atan2(e.c.x - this.c.x, e.c.z - this.c.z) : cam.yaw; } else if (hs > 1.2 && mv > .1) ty = Math.atan2(v.x, v.z); else if (cam.lock && ctl) ty = Math.atan2(cam.lock.c.x - this.c.x, cam.lock.c.z - this.c.z); else if (this.fly && ctl) ty = cam.yaw;
    const dy = angDiff(this.yaw, ty); this.yaw += dy * (1 - Math.exp(-dt * (this.fly ? 7 : 13))); const yr = dy * 7;
    const fwd = hs > 1 ? (v.x * Math.sin(this.yaw) + v.z * Math.cos(this.yaw)) / Math.max(s3, 1) : 0, sideV = (v.x * Math.cos(this.yaw) - v.z * Math.sin(this.yaw));
    let tx = 0, rl = 0; if (this.fly && !cast) { const k = clamp((s3 - 3) / 60), el = Math.asin(clamp(v.y / Math.max(s3, 1), -1, 1)), pr = PI / 2 - el; tx = s3 > 34 || this.dashT > 0 ? lerp(.8, pr * .94, smooth(s3, 34, 60)) * (fwd > -.2 || Math.abs(v.y) > hs ? 1 : -.2) : clamp(s3 / 31) * .72 * (Math.abs(fwd) > .1 ? fwd : 0); rl = clamp(-yr * .16 * k * 3 - sideV * .012, -1.0, 1.0); }
    else if (this.dashT > 0) tx = .9; else if (this.ground) rl = clamp(-yr * .03 * hs / 11, -.25, .25);
    this.tiltX = damp(this.tiltX, tx, 7, dt); this.roll = damp(this.roll, rl, 6, dt);
    rig.root.position.copy(this.p); q1.setFromAxisAngle(UP, this.yaw); q2.setFromAxisAngle(ZAX, this.roll); q3.setFromAxisAngle(XAX, this.tiltX); rig.root.quaternion.copy(q1); rig.tilt.quaternion.copy(q2).multiply(q3);
    const t = U.time.value, w = this.w, tg = { stand: 0, run: 0, jump: 0, fall: 0, hover: 0, cruise: 0, boost: 0, guard: 0 };
    if (this.fly) { const b = smooth(s3, 36, 60), cr = smooth(s3, 5, 26) * (1 - b); tg.boost = b; tg.cruise = cr; tg.hover = Math.max(0, 1 - b - cr); } else if (!this.ground && this.airT > .06) { v.y > 0 ? tg.jump = 1 : tg.fall = 1; } else { const r = clamp(hs / 3); tg.run = r; const near = game.near && !r; tg.guard = near ? 1 - r : 0; tg.stand = near ? 0 : 1 - r; }
    for (const k in tg) w[k] = damp(w[k] || 0, tg[k], this.fly ? 6 : 11, dt); this.ph += hs * dt * lerp(1.75, .88, clamp(hs / 16)); if (this.ground && hs > 2 && (this.stepS += hs * dt) > 2.7) { this.stepS = 0; snd.foot(); if (hs > 14) fx.dust(this.p, 3, 2, .8); }
    rig.mix([[T.stand, w.stand], [T.guard, w.guard || 0], [runPose(this.runO, this.ph, clamp((hs - 2) / 14)), w.run], [T.jump, w.jump], [T.fall, w.fall], [T.hover, w.hover], [T.cruise, w.cruise], [T.boost, w.boost]]);
    const o = rig.out, br = Math.sin(t * 2.1); o[BI.chest * 3] += br * .022; o[BI.uaL * 3 + 2] += br * .02; o[BI.uaR * 3 + 2] -= br * .02; if (this.fly) { const h = w.hover; o[BI.thL * 3] += Math.sin(t * 1.7) * .09 * h; o[BI.thR * 3] += Math.cos(t * 1.4) * .07 * h; o[NB * 3] += Math.sin(t * 1.8) * .07 * h; o[BI.uaL * 3] += Math.sin(t * 1.3) * .08 * h; o[BI.uaR * 3] += Math.cos(t * 1.5) * .08 * h; }
    if (!faceV && ctl) { o[BI.neck * 3 + 1] += clamp(angDiff(this.yaw, cam.yaw), -.8, .8) * .45 * (1 - w.boost); if (!this.fly || w.hover > .5) o[BI.neck * 3] -= clamp(cam.pitch, -.5, .5) * .5; }
    if (rig.act && rig.act.mask) { const a = rig.act === ACT.blastR ? 'R' : 'L', d = this.tgt ? Math.atan2(this.tgt.c.y - this.c.y, Math.hypot(this.tgt.c.x - this.c.x, this.tgt.c.z - this.c.z)) : cam.pitch; this.armFix = [a, -d - this.tiltX]; } else this.armFix = null;
    rig.apply(dt); if (this.armFix) { const b = rig.bones[BI['ua' + this.armFix[0]]]; b.rotation.x += this.armFix[1] * smooth(rig.at, .02, .08) * (1 - smooth(rig.at, .25, .4)); }
    for (const n of ['L', 'R']) { const open = this.handT[n] > 0 || cast || (w.hover > .6 && !rig.act && !game.near); this.hands[n][0].visible = !open; this.hands[n][1].visible = open; }
    rig.root.updateMatrixWorld(true); this.mantle.update(dt, rig, v, this.p);
    const pw = this.god > 0 ? 1 : this.solarT > 0 ? 1 - this.solarT : 0; heroU.power.value = damp(heroU.power.value, pw, 5, dt); heroU.hit.value = Math.max(0, heroU.hit.value - dt * 4); const P = heroU.power.value, A = this.aura.material.uniforms; A.amt.value = .13 + clamp(s3 / 80) * .3 + P * .75; A.wid.value = .022 + clamp(s3 / 80) * .03 + P * .055; v2.copy(v).multiplyScalar(-.012); v2.y += 1; A.dir.value.lerp(v2, 1 - Math.exp(-8 * dt)); this.eyeM.color.setRGB(8 + P * 8, 4.8 + P * 5, 1.2 + P * 2);
    heroLight.position.copy(this.c).addScaledVector(UP, 1.5); heroLight.position.x -= cam.f.x * 2.2; heroLight.position.z -= cam.f.z * 2.2; heroLight.intensity = 9 + P * 26 + clamp(s3 / 80) * 6;
    const ta = clamp((s3 - 14) / 40) * (this.fly || this.dashT > 0 || s3 > 26 ? 1 : 0); for (let i = 0; i < 4; i++) this.trails[i].update(rig.wpos(['ftL', 'ftR', 'haL', 'haR'][i], v4), i > 1 ? ta * .8 : ta, dt);
    if ((this.fly || P > .1) && Math.random() < dt * (18 + s3 * .9 + P * 70) * Q.part) { const b = rig.wpos(BN[Math.random() * NB | 0], v3); fx.add.emit(b.x + rnd(-.12, .12), b.y + rnd(-.12, .12), b.z + rnd(-.12, .12), v.x * .12 + rnd(-.6, .6), v.y * .12 + rnd(0, 1.6), v.z * .12 + rnd(-.6, .6), rnd(.4, 1), rnd(.1, .26), .02, ...this.col, .9, 1); }
    if (P > .5 && Math.random() < dt * 9) { const a = rig.wpos(BN[Math.random() * NB | 0], new V3()), b = a.clone().add(v2.set(rnd(-1, 1), rnd(-.6, 1.2), rnd(-1, 1)).multiplyScalar(1.6)); fx.bolt(a, b, [1, .75, .3], .02, .18, .12); }
    if (this === G.hero) snd.wind(s3);
  }
}

/* ===== 13. Third-person camera ===== */
const cam = {
  yaw: 0, pitch: -.1, dist: 6, f: new V3(0, 0, 1), piv: new V3(), tr: 0, kick: 0, lock: null, fov: 62, cur: 6, ey: 0, off: .6, up: 1.6,
  shake(a) { this.tr = Math.min(1, this.tr + a * SET.shake); },
  snap(h) { this.yaw = h.yaw; this.pitch = -.08; this.piv.copy(h.p); this.piv.y += 1.6 * h.sz; this.cur = 6 * h.sz; this.lock = null; this.dir(); },
  dir() { const c = Math.cos(this.pitch); this.f.set(Math.sin(this.yaw) * c, Math.sin(this.pitch), Math.cos(this.yaw) * c); },
  findLock() { let b = null, bs = -1e9; for (const e of game.targets()) { v2.copy(e.c).sub(camera.position); const L = v2.length(); if (L > 230) continue; const a = v2.dot(this.f) / L, s = a * 100 - L * .35 + (e.boss ? 40 : 0); if (a > .25 && s > bs) { bs = s; b = e; } } return b; },
  update(dt, h) {
    if (inp.take('lock')) { this.lock = this.lock ? null : this.findLock(); snd.ui(); } if (this.lock && (!this.lock.alive || this.lock.c.distanceTo(h.c) > 260)) { const was = this.lock; this.lock = null; if (!was.boss) this.lock = this.findLock(); }
    const k = .0024 * SET.sens * (this.fov / 70); this.yaw -= inp.lx * k + edge * dt * 2; this.pitch -= (inp.ly * k + edgeY * dt * 1.2) * (SET.inv ? -1 : 1); const looked = Math.abs(inp.lx) + Math.abs(inp.ly) > .5; inp.lx = inp.ly = 0;
    const sp = h.v.length(), fast = h.fly ? smooth(sp, 32, 76) : 0;
    if (inp.touch && !this.lock && Math.abs(inp.mx) > .25 && !looked) this.yaw -= inp.mx * dt * (h.fly ? 1.15 : .8);
    if (this.lock) { const e = this.lock.c; v2.copy(e).sub(h.c); const L = Math.hypot(v2.x, v2.z), ty = Math.atan2(v2.x, v2.z) + .06, tp = clamp(Math.atan2(v2.y - (this.lock.boss ? 1.5 : .6), Math.max(L, 3)), -1.1, .95); if (L > 1.5) this.yaw += angDiff(this.yaw, ty) * (1 - Math.exp(-dt * 6)); this.pitch = damp(this.pitch, tp - (h.fly ? .04 : .06), 5, dt); }
    this.pitch = clamp(this.pitch, -1.35, h.fly ? 1.3 : .95); this.yaw %= TAU; this.dir(); const f = this.f, big = this.lock?.boss ? (this.lock.s - 2.3) * 1.5 + 1 : 0;
    const want = (h.fly ? lerp(7, 9.4, fast) : lerp(5.2, 6.2, clamp(sp / 20))) + (h.sz - 1) * 5.4 + big - this.kick * 1.2 + (h.solarT > 0 ? 3 : 0) + (camera.aspect < 1 ? 1.4 : 0); this.dist = damp(this.dist, want, 4, dt); this.up = damp(this.up, (h.fly ? 1.95 : 1.72) * (1 + (h.sz - 1) * 1.05), 4, dt); this.off = damp(this.off, h.fly ? 0 : .62 * h.sz * Math.min(1, camera.aspect), 4, dt);
    v1.copy(h.p); v1.y += this.up; v1.addScaledVector(h.v, -.018 * (h.dashT > 0 ? 1.5 : 1)); const r = h.fly ? 20 : 17; this.piv.x = damp(this.piv.x, v1.x, r + sp * .5, dt); this.piv.z = damp(this.piv.z, v1.z, r + sp * .5, dt); this.piv.y = damp(this.piv.y, v1.y, h.fly ? r + sp * .5 : 13, dt);
    const o = v3.copy(this.piv), rx = -Math.cos(this.yaw), rz = Math.sin(this.yaw); let so = this.off; if (so > .05) { v2.set(rx, 0, rz); const t = city.ray(o, v2, so + .4); so = Math.min(so, Math.max(0, t - .4)); } o.x += rx * so; o.z += rz * so;
    v2.copy(f).negate(); const t = city.ray(o, v2, this.dist + .5); const lim = Math.min(this.dist, Math.max(.6, t - .45)); this.cur = lim < this.cur ? damp(this.cur, lim, 40, dt) : damp(this.cur, lim, 5, dt); if (this.cur > lim + .6) this.cur = lim + .6;
    camera.position.copy(o).addScaledVector(v2, this.cur); const gy = city.ground(camera.position.x, camera.position.z) + .3; if (camera.position.y < gy) camera.position.y = gy;
    camera.lookAt(v1.copy(camera.position).add(f)); heroU.vis.value = damp(heroU.vis.value, this.cur < 1.6 * h.sz ? .25 : 1, 12, dt);
    this.fov = damp(this.fov, 64 + fast * 21 + (h.dashT > 0 ? 13 : 0) + (h.solarT > 0 ? -9 : 0) + (camera.aspect < 1 ? 12 : 0), 6, dt); this.kick = damp(this.kick, 0, 5, dt); this.applyShake(dt); post.u.radial = damp(post.u.radial, fast * .85 + (h.dashT > 0 ? 1.2 : 0), 8, dt); camera.rotateZ(-h.roll * .1 * (h.fly ? 1 : 0));
  },
  applyShake(dt) { this.tr = Math.max(0, this.tr - dt * 1.7); const a = this.tr * this.tr, t = performance.now() * .001; camera.rotateX(Math.sin(t * 61) * a * .035); camera.rotateY(Math.sin(t * 53 + 2) * a * .035); camera.rotateZ(Math.sin(t * 47 + 4) * a * .04); if (Math.abs(camera.fov - this.fov) > .01) { camera.fov = this.fov; camera.updateProjectionMatrix(); } }
};
