/* ===== 17b. Destruction: every building, car, tree and streetlight can be brought down ===== */
Object.assign(city, {
  wire(o) {
    Object.assign(this, o); const m = this.mesh; this.base = {}; for (const k in m) this.base[k] = m[k].instanceMatrix.array.slice(); this.lit0 = m.b.geometry.attributes.aB.array.slice(); this.carCol0 = m.car.instanceColor.array.slice();
    this.fires0 = this.fires.slice(); this.falling = []; this.loose = []; this.dirty = false; this.total = 0; this.gone = 0;
    for (const b of this.blds) { b.max = b.hp = 130 + Math.sqrt(b.w * b.d * b.h) * 1.9; b.vol = b.w * b.d * b.h; this.total += b.vol; }
    this.carSt = this.cars.map(() => 0); this.lampSt = this.lamps.map(() => 0); this.treeSt = this.trees.map(() => 0); this.wreckCols = this.cars.map((_, i) => this.boxes.find(b => b.car === i));
    this.RN = 1500; this.rb = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.62, 0), new THREE.MeshStandardMaterial({ color: 0x4a454d, roughness: .95 }), this.RN); this.rb.castShadow = this.rb.receiveShadow = true; this.rb.frustumCulled = false; for (let i = 0; i < this.RN; i++) this.rb.setMatrixAt(i, new Matrix4().makeScale(0, 0, 0)); this.ri = 0; scene.add(this.rb); this.rubCols = [];
  },
  cells(b, f) { for (let i = Math.floor(b.x0 / 35); i <= Math.floor(b.x1 / 35); i++) for (let j = Math.floor(b.z0 / 35); j <= Math.floor(b.z1 / 35); j++) { const k = this.key(i, j); let c = this.grid.get(k); if (!c) this.grid.set(k, c = []); f(c); } },
  drop(b) { if (!b || b.off) return; b.off = true; this.cells(b, c => { const i = c.indexOf(b); if (i >= 0) c.splice(i, 1); }); },
  raise(b) { if (!b.off) return; b.off = false; this.cells(b, c => c.push(b)); },
  touch(m, a, n) { m.instanceMatrix.addUpdateRange(a * 16, n * 16); m.instanceMatrix.needsUpdate = true; },
  pose(b, X) { ['b', 'd', 't', 'f'].forEach((k, q) => { const [s, e] = b.r[q]; if (e <= s) return; const m = this.mesh[k], B = this.base[k]; for (let i = s; i < e; i++) { m1.fromArray(B, i * 16).premultiply(X); m1.toArray(m.instanceMatrix.array, i * 16); } this.touch(m, s, e - s); }); },
  dim(b, k) { const a = this.mesh.b.geometry.attributes.aB, [s, e] = b.r[0]; for (let i = s; i < e; i++) a.array[i * 4 + 2] = this.lit0[i * 4 + 2] * k; a.addUpdateRange(s * 4, (e - s) * 4); a.needsUpdate = true; },
  /* damage everything breakable inside a sphere */
  smash(p, r, dmg, mode = 'sink', dir = null) {
    this.dirty = true; const near = new Map(), cars = [], q = new V3();
    for (const b of this.query(p.x, p.z, r)) { if (!b.bd && b.car === undefined) continue; q.set(clamp(p.x, b.x0, b.x1), clamp(p.y, b.y0, b.y1), clamp(p.z, b.z0, b.z1)); const d = q.distanceTo(p); if (d > r) continue; if (b.bd) { const o = near.get(b.bd); if (b.bd.st === 0 && (!o || d < o.d)) near.set(b.bd, { d, q: q.clone() }); } else cars.push(b.car); }
    for (const [b, o] of near) { const n = dmg * (1 - .5 * o.d / r), was = b.hp / b.max; b.hp -= n; if (n > 40) { fx.chunks(o.q, clamp(n / 30, 2, 9), 9, .9); fx.smoke(o.q, 3, [.13, .11, .12], 3, 2.6, 1.6, .5); fx.burst(o.q, 5, [1, .6, .25], 8, .3, .5, -9); } if (b.hp <= 0) this.fell(b, mode, dir, p); else if (was > .5 && b.hp / b.max <= .5) { this.dim(b, .35); if (this.fires.length < 60) { const f = [o.q.x, o.q.y, o.q.z, 1.5]; f.b = b; this.fires.push(f); } } }
    for (const i of cars) this.toss(i, p, 6 + dmg * .03); if (r > 3) { const kx = (l, st, f) => l.forEach((o, i) => { if (!st[i] && Math.hypot(o[0] - p.x, o[1] - p.z) < r && p.y < r + 6) { st[i] = 1; f(i, o); } }); kx(this.lamps, this.lampSt, (i, o) => this.topplePole('lamp', i, o, p)); kx(this.trees, this.treeSt, (i, o) => this.topplePole('tree', i, o, p)); }
    return near.size + cars.length;
  },
  topplePole(k, i, o, p) { const a = Math.atan2(o[0] - p.x, o[1] - p.z) + rnd(-.4, .4), ax = new V3(Math.cos(a), 0, -Math.sin(a)); const X = new Matrix4().makeTranslation(o[0], .25, o[1]).multiply(new Matrix4().makeRotationAxis(ax, 1.42)).multiply(new Matrix4().makeTranslation(-o[0], -.2, -o[1])); const m = this.mesh[k]; m1.fromArray(this.base[k], i * 16).premultiply(X).toArray(m.instanceMatrix.array, i * 16); this.touch(m, i, 1); if (k === 'lamp') { this.mesh.head.setMatrixAt(i, fx.zero); this.touch(this.mesh.head, i, 1); fx.burst(v4.set(o[0], 6, o[1]), 6, [1, .7, .3], 6, .3, .5, -12); } },
  toss(i, p, up = 10, pull) {
    if (this.carSt[i]) return; this.dirty = true; this.carSt[i] = 1; const c = this.cars[i]; this.drop(this.wreckCols[i]); const v = new V3(c[0] - p.x, 0, c[2] - p.z); v.normalize().multiplyScalar(up * rnd(.5, 1)); v.y = up * rnd(.8, 1.3); this.loose.push({ i, p: new V3(c[0], c[1] + .7, c[2]), v, r: new THREE.Euler(0, c[3], c[4]), w: new V3(rnd(-5, 5), rnd(-3, 3), rnd(-5, 5)), t: 0, pull }); game.wrecked?.('car');
  },
  fell(b, mode, dir, from) {
    if (b.st) return; b.st = 1; b.t = 0; b.mode = mode; b.landed = false; b.cols.forEach(c => this.drop(c)); this.dim(b, 0); this.fires = this.fires.filter(f => f.b !== b); this.gone += b.vol;
    const d = dir && dir.lengthSq() > .1 ? dir.clone().setY(0).normalize() : new V3(b.x - from.x, 0, b.z - from.z).normalize(); if (d.lengthSq() < .5) d.set(1, 0, 0); if (Math.abs(d.x) > Math.abs(d.z)) d.set(Math.sign(d.x), 0, d.z * .35).normalize(); else d.set(d.x * .35, 0, Math.sign(d.z)).normalize(); if (mode === 'topple' && b.h < 14) b.mode = 'sink';
    b.dir = d; b.ax = new V3(d.z, 0, -d.x); b.e = Math.min(b.w / 2 / Math.max(Math.abs(d.x), .01), b.d / 2 / Math.max(Math.abs(d.z), .01)) * .8; b.dur = b.mode === 'topple' ? 1.7 + b.h / 75 : b.mode === 'shred' ? 1.6 + b.h / 90 : 1.5 + b.h / 55; this.falling.push(b); snd.crumble(clamp(.5 + b.h / 140), v4.set(b.x, 10, b.z)); game.razed?.(b);
  },
  heap(x, z, w, d, n, h) { for (let k = 0; k < n; k++) { const a = rnd(-.5, .5), c = rnd(-.5, .5), s = rnd(1.2, 4.6), y = Math.max(0, 1 - Math.hypot(a, c) * 1.7) * h * rnd(.2, 1); m1.compose(v1.set(x + a * w, y * .6, z + c * d), q1.setFromEuler(new THREE.Euler(rnd(3), rnd(3), rnd(3))), v2.set(s * rnd(.7, 1.6), s * rnd(.3, .8), s)); this.rb.setMatrixAt(this.ri, m1); this.touch(this.rb, this.ri, 1); this.ri = (this.ri + 1) % this.RN; } },
  settle(b) { b.st = 2; this.pose(b, new Matrix4().makeTranslation(0, -900, 0)); this.heap(b.x, b.z, b.w * 1.15, b.d * 1.15, clamp(b.w * b.d / 26, 9, 26) | 0, clamp(b.h * .06, 1.5, 6)); const s = .36, y = .7; const c = this.add(b.x - b.w * s, b.x + b.w * s, 0, y, b.z - b.d * s, b.z + b.d * s); this.rubCols.push(c); if (Math.random() < .35 && this.fires.length < 60) this.fires.push([b.x + rnd(-4, 4), 1.5, b.z + rnd(-4, 4), 1.4]); },
  cloud(x, y, z, r, n) { n = Math.ceil(n * Q.part); for (let i = 0; i < n; i++) { const a = rnd(TAU); fx.smk.emit(x + Math.cos(a) * r * rnd(.5, 1), y + rnd(0, 3), z + Math.sin(a) * r * rnd(.5, 1), Math.cos(a) * rnd(4, 15), rnd(1, 7), Math.sin(a) * rnd(4, 15), rnd(2, 4.2), r * .4, r * rnd(.9, 1.5), .15, .125, .135, .55, 1.1, .1); } },
  updateRuin(dt) {
    if (!this.dirty) return; const X = new Matrix4(), R = new Matrix4();
    for (const b of this.falling) {
      b.t += dt; const k = b.t / b.dur; b.puff = (b.puff || 0) - dt;
      if (b.mode === 'topple') {
        const th = Math.min(1.5, .02 + 1.5 * Math.pow(Math.min(k, 1), 2.6)), px = b.x + b.dir.x * b.e, pz = b.z + b.dir.z * b.e, sink = Math.max(0, k - 1) * 26; X.makeTranslation(px, -sink, pz).multiply(R.makeRotationAxis(b.ax, th)).multiply(R.makeTranslation(-px, 0, -pz)); this.pose(b, X);
        if (b.puff < 0) { b.puff = .13; this.cloud(b.x, 1, b.z, Math.min(b.w, b.d) * .5, 2); const q = rnd(b.h); fx.chunks(v4.set(px + b.dir.x * Math.sin(th) * q, Math.cos(th) * q, pz + b.dir.z * Math.sin(th) * q), 2, 5, 1.4); }
        if (k >= 1 && !b.landed) { b.landed = true; snd.boom(1.2, v4.set(b.x, 5, b.z)); cam.shake(.25 + .7 * snd.near(v4.set(px + b.dir.x * b.h * .5, 5, pz + b.dir.z * b.h * .5))); for (let s = 6; s < b.h; s += 13) { const q = new V3(px + b.dir.x * s, 4, pz + b.dir.z * s); this.cloud(q.x, 1, q.z, Math.min(b.w, b.d) * .55, 3); if (s % 2) fx.chunks(q, 5, 10, 1.3); if (Math.abs(q.x) < LIMIT && Math.abs(q.z) < LIMIT) { this.smash(q, Math.min(b.w, b.d) * .5 + 1, 240, 'topple', b.dir); this.heap(q.x, q.z, 13, 13, 2, 1.5); } for (const e of game.targets()) if (e.dist(q) < 7) game.hit(e, 80, q, 18, 'wall', .5); } }
        if (k >= 1.55) this.settle(b);
      } else if (b.mode === 'shred') {
        const s = Math.max(.001, 1 - smooth(k)); X.makeTranslation(b.x + rnd(-.15, .15), 0, b.z + rnd(-.15, .15)).multiply(R.makeScale(lerp(.6, 1, s), s, lerp(.6, 1, s))).multiply(R.makeTranslation(-b.x, 0, -b.z)); this.pose(b, X); const H = reign.holes[0]; if (b.puff < 0) { b.puff = .05; for (let i = 0; i < 3; i++) { const q = v4.set(b.x + rnd(-.5, .5) * b.w, b.h * s, b.z + rnd(-.5, .5) * b.d); fx.chunks(q, 1, 8, 2); const o = fx.db[(fx.dbi + fx.debN - 1) % fx.debN]; if (H) { o.v.copy(H.p).sub(q).multiplyScalar(.9); o.v.y += 12; } } this.cloud(b.x, b.h * s, b.z, b.w * .35, 1); }
        if (k >= 1) this.settle(b);
      } else {
        X.makeTranslation(rnd(-.3, .3) * (1 - k), -(b.h + 4) * Math.pow(Math.min(1, k), 1.7), rnd(-.3, .3) * (1 - k)); if (b.tw === undefined) b.tw = rnd(-.07, .07); X.multiply(R.makeTranslation(b.x, 0, b.z)).multiply(R.makeRotationZ(b.tw * k)).multiply(R.makeTranslation(-b.x, 0, -b.z)); this.pose(b, X);
        if (b.puff < 0) { b.puff = .11; this.cloud(b.x, 1, b.z, Math.min(b.w, b.d) * .55, 3); fx.chunks(v4.set(b.x + rnd(-.5, .5) * b.w, 3, b.z + rnd(-.5, .5) * b.d), 2, 10, 1.2); cam.shake(.05 * snd.near(v4)); }
        if (k >= 1) { cam.shake(.5 * snd.near(v4.set(b.x, 5, b.z))); this.cloud(b.x, 1, b.z, Math.min(b.w, b.d) * .7, 9); this.settle(b); }
      }
    }
    this.falling = this.falling.filter(b => b.st === 1);
    for (const o of this.loose) {
      o.t += dt; const H = reign.holes[0], m = this.mesh.car; if (H && o.p.distanceTo(H.p) < 70) { v1.copy(H.p).sub(o.p); const L = v1.length(); o.v.addScaledVector(v1.divideScalar(L || 1), 75 * dt); if (L < 3.5) { o.done = true; m.setMatrixAt(o.i, fx.zero); this.touch(m, o.i, 1); fx.burst(o.p, 12, PURP, 8, .4); continue; } } else o.v.y -= 26 * dt;
      o.p.addScaledVector(o.v, dt); o.r.x += o.w.x * dt; o.r.y += o.w.y * dt; o.r.z += o.w.z * dt; const L = o.v.length(), hitB = L > 1 && this.ray(v1.copy(o.p).addScaledVector(o.v, -dt), v2.copy(o.v).divideScalar(L), L * dt + .8) < L * dt + .8;
      if ((o.p.y < .8 || (hitB && o.t > .15)) && o.v.y < 30) { o.done = true; o.p.y = Math.max(.75, o.p.y); fx.explode(o.p, 3.6, [1, .42, .08]); fx.chunks(o.p, 5, 9, .5); snd.boom(.5, o.p); cam.shake(.25 * snd.near(o.p)); m.setColorAt(o.i, tmpC.setRGB(.012, .012, .014)); m.instanceColor.needsUpdate = true; const g = this.floorAt(o.p.x, o.p.y, o.p.z, 0); o.p.y = g + .75; o.r.set(0, o.r.y, Math.abs(o.r.z % TAU) > 1.5 ? PI : 0); if (o.r.z) o.p.y += 1.4; o.p.y -= .7; this.smash(o.p.clone(), 4.5, 55, 'sink'); for (const e of game.targets()) if (e.dist(o.p) < 5) game.hit(e, 40, o.p, 16, 'wall'); if (this.fires.length < 60 && Math.random() < .4) this.fires.push([o.p.x, 1.3, o.p.z, .7]); }
      m1.compose(o.p, q1.setFromEuler(o.r), v1.set(1, 1, 1)); m1.multiply(m2.makeTranslation(0, o.done ? 0 : -.7, 0)); m.setMatrixAt(o.i, m1); this.touch(m, o.i, 1);
    }
    this.loose = this.loose.filter(o => !o.done);
  },
  /* put the whole city back, without rebuilding any geometry */
  restore() {
    if (!this.dirty) return; this.dirty = false; for (const k in this.mesh) { const a = this.mesh[k].instanceMatrix; a.array.set(this.base[k]); a.clearUpdateRanges(); a.needsUpdate = true; } const a = this.mesh.b.geometry.attributes.aB; a.array.set(this.lit0); a.clearUpdateRanges(); a.needsUpdate = true; const c = this.mesh.car.instanceColor; c.array.set(this.carCol0); c.needsUpdate = true;
    for (const b of this.blds) { if (b.st) b.cols.forEach(q => this.raise(q)); b.st = 0; b.hp = b.max; b.tw = undefined; } this.wreckCols.forEach(q => this.raise(q)); this.rubCols.forEach(q => { this.drop(q); this.boxes.splice(this.boxes.indexOf(q), 1); }); this.rubCols = []; this.carSt.fill(0); this.lampSt.fill(0); this.treeSt.fill(0); this.fires = this.fires0.slice(); this.falling = []; this.loose = []; this.gone = 0;
    for (let i = 0; i < this.RN; i++) this.rb.setMatrixAt(i, fx.zero); this.rb.instanceMatrix.clearUpdateRanges(); this.rb.instanceMatrix.needsUpdate = true;
  }
});
const m2 = new Matrix4();
