/* ===== 4. City: procedural buildings, streets, collision ===== */
const PITCH = 70, HALF = 26, CITY_N = 5, LIMIT = 430, PLAZA_R = 44;
const city = {
  boxes: [], grid: new Map(), stamp: 0, fires: [], roofs: [],
  key: (i, j) => (i + 512) * 1024 + j + 512,
  add(x0, x1, y0, y1, z0, z1) {
    const b = { x0, x1, y0, y1, z0, z1, s: 0 }; this.boxes.push(b);
    for (let i = Math.floor(x0 / 35); i <= Math.floor(x1 / 35); i++) for (let j = Math.floor(z0 / 35); j <= Math.floor(z1 / 35); j++) { const k = this.key(i, j); let c = this.grid.get(k); if (!c) this.grid.set(k, c = []); c.push(b); }
    return b;
  },
  _q: [],
  query(x, z, r) {
    const o = this._q; o.length = 0; const s = ++this.stamp;
    for (let i = Math.floor((x - r) / 35); i <= Math.floor((x + r) / 35); i++) for (let j = Math.floor((z - r) / 35); j <= Math.floor((z + r) / 35); j++) { const c = this.grid.get(this.key(i, j)); if (c) for (const b of c) if (b.s !== s) { b.s = s; o.push(b); } }
    return o;
  },
  ground(x, z) {
    if (Math.hypot(x, z) < PLAZA_R || Math.abs(x) > 385 || Math.abs(z) > 385) return 0;
    const px = Math.abs(((x + 35) % 70 + 70) % 70 - 35), pz = Math.abs(((z + 35) % 70 + 70) % 70 - 35); return px < HALF && pz < HALF ? .2 : 0;
  },
  heightAt(x, z, r = 0) { let h = this.ground(x, z); for (const b of this.query(x, z, r + .1)) if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) h = Math.max(h, b.y1); return h; },
  /* highest surface under a point */
  floorAt(x, y, z, r) { let h = this.ground(x, z); for (const b of this.query(x, z, r)) if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r && b.y1 <= y + .6) h = Math.max(h, b.y1); return h; },
  hitBox: null, nrm: new V3(),
  ray(o, d, max) {
    this.hitBox = null; let best = max;
    if (d.y < -1e-5) { const t = -o.y / d.y; if (t > 0 && t < best) { best = t; this.nrm.set(0, 1, 0); } }
    let i = Math.floor(o.x / 35), j = Math.floor(o.z / 35); const si = d.x > 0 ? 1 : -1, sj = d.z > 0 ? 1 : -1;
    const ix = Math.abs(d.x) < 1e-7 ? 1e9 : 1 / d.x, iz = Math.abs(d.z) < 1e-7 ? 1e9 : 1 / d.z, iy = Math.abs(d.y) < 1e-7 ? 1e9 : 1 / d.y;
    let tx = Math.abs(((i + (si > 0 ? 1 : 0)) * 35 - o.x) * ix), tz = Math.abs(((j + (sj > 0 ? 1 : 0)) * 35 - o.z) * iz); const dx = Math.abs(35 * ix), dz = Math.abs(35 * iz);
    let t = 0;
    for (let n = 0; n < 60 && t < best; n++) {
      const c = this.grid.get(this.key(i, j));
      if (c) for (const b of c) {
        const a0 = (b.x0 - o.x) * ix, a1 = (b.x1 - o.x) * ix, b0 = (b.y0 - o.y) * iy, b1 = (b.y1 - o.y) * iy, c0 = (b.z0 - o.z) * iz, c1 = (b.z1 - o.z) * iz;
        const nx = Math.min(a0, a1), ny = Math.min(b0, b1), nz = Math.min(c0, c1), t0 = Math.max(nx, ny, nz), t1 = Math.min(Math.max(a0, a1), Math.max(b0, b1), Math.max(c0, c1));
        if (t1 >= t0 && t0 >= 0 && t0 < best) { best = t0; this.hitBox = b; if (t0 === nx) this.nrm.set(-si, 0, 0); else if (t0 === ny) this.nrm.set(0, d.y > 0 ? -1 : 1, 0); else this.nrm.set(0, 0, -sj); }
      }
      if (tx < tz) { t = tx; tx += dx; i += si; } else { t = tz; tz += dz; j += sj; }
    }
    return best;
  },
  /* move a vertical cylinder; returns contact info */
  move(p, vel, dt, r, h, out) {
    out.ground = false; out.wall = 0; out.ceil = false; const ghost = out.ghost;
    const dist = vel.length() * dt, n = Math.min(24, Math.max(1, Math.ceil(dist / .7))), s = dt / n;
    for (let k = 0; k < n; k++) {
      p.x += vel.x * s; p.y += vel.y * s; p.z += vel.z * s;
      const g = this.ground(p.x, p.z);
      if (p.y <= g) { p.y = g; if (vel.y <= 0) { out.impact = -vel.y; vel.y = 0; out.ground = true; } }
      for (const b of this.query(p.x, p.z, r + .5)) {
        if (p.y >= b.y1 || p.y + h <= b.y0 || (ghost && (b.bd || b.car !== undefined))) continue;
        const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1); let dx = p.x - cx, dz = p.z - cz; const d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        if (b.y1 - p.y < .55 + Math.max(0, -vel.y) * s * 1.3) { if (vel.y <= 0) { out.impact = -vel.y; vel.y = 0; out.ground = true; } p.y = b.y1; continue; }
        if (p.y + h - b.y0 < .5 && vel.y > 0) { p.y = b.y0 - h - .001; vel.y = 0; out.ceil = true; continue; }
        if (d2 < 1e-8) { const e = [p.x - b.x0, b.x1 - p.x, p.z - b.z0, b.z1 - p.z], m = Math.min(...e), q = e.indexOf(m); dx = q === 0 ? -1 : q === 1 ? 1 : 0; dz = q === 2 ? -1 : q === 3 ? 1 : 0; p.x += dx * (m + r); p.z += dz * (m + r); }
        else { const d = Math.sqrt(d2); dx /= d; dz /= d; p.x = cx + dx * r; p.z = cz + dz * r; }
        const vn = vel.x * dx + vel.z * dz; if (vn < 0) { vel.x -= vn * dx; vel.z -= vn * dz; if (-vn > out.wall) { out.wall = -vn; out.nx = dx; out.nz = dz; } }
      }
    }
    return out;
  }
};

const HASH = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}`;
function patch(mat, key, vsHead, vsBody, fsHead, fsBody, uniforms = {}) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = vsHead + '\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vsBody);
    let f = fsHead + '\n' + s.fragmentShader;
    if (fsBody.color) f = f.replace('#include <color_fragment>', '#include <color_fragment>\n' + fsBody.color);
    if (fsBody.surf) f = f.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + fsBody.surf);
    if (fsBody.emi) f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + fsBody.emi);
    s.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => key; return mat;
}
const buildMat = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .85, metalness: 0 }), 'bld',
  'attribute vec4 aB;varying vec3 vBP;flat varying vec3 vBN,vBS;flat varying vec4 vB;',
  `vBS=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vBP=(position+.5)*vBS;vBP.y+=instanceMatrix[3].y-vBS.y*.5;vBN=normal;vB=aB;`,
  `varying vec3 vBP;flat varying vec3 vBN,vBS;flat varying vec4 vB;uniform sampler2D noise;float bRough,bMetal;vec3 bEmi;${HASH}`,
  {
    color: `{ bEmi=vec3(0);bRough=.9;bMetal=0.;
      vec3 base=mix(vec3(.13,.12,.14),vec3(.30,.25,.22),vB.w); if(vB.w>.75)base=vec3(.20,.21,.26);
      float gr=texture2D(noise,vBP.xz*.021+vBP.y*vec2(.013,.009)).r;
      if(abs(vBN.y)>.5){diffuseColor.rgb=base*.55*(.6+gr*.8);}
      else{ bool sx=abs(vBN.x)>.5;vec2 uv=vec2(sx?vBP.z:vBP.x,vBP.y);float W=sx?vBS.z:vBS.x;float st=vB.y;
        float tw=st<1.?2.6:st<2.?1.7:st<3.?2.2:4.2;float cw=W/max(1.,floor(W/tw));vec2 c=vec2(uv.x/cw,uv.y/3.6);vec2 id=floor(c),f=fract(c);
        vec2 mg=st<1.?vec2(.2,.2):st<2.?vec2(.045,.1):st<3.?vec2(.24,.04):vec2(.02,.27);
        vec2 aa=fwidth(c)+.0001;vec2 e=smoothstep(mg-aa,mg+aa,f)*smoothstep(mg-aa,mg+aa,1.-f);float win=e.x*e.y;
        float avg=(1.-2.*mg.x)*(1.-2.*mg.y);float far=smoothstep(.16,.5,max(aa.x,aa.y));win=mix(win,avg,far);
        float sd=vB.x*91.7+(sx?3.1:7.7)+(vBN.x+vBN.z)*1.7;float h=h21(id+sd),fl=h21(vec2(id.y,sd));
        float lit=step(1.-vB.z*(.45+fl*1.1),h);lit=mix(lit,vB.z,far);
        float h2=h21(id*1.7+sd+4.);vec3 lc=mix(vec3(1.,.62,.28),vec3(.62,.78,1.),step(.78,h2))*(.35+h2*.9);
        float blind=mix(1.,smoothstep(.0,.06,f.y-h2*.55)*.65+.35,1.-far);
        vec3 wall=base*(.65+gr*.55)*(1.-.28*smoothstep(.06,.0,abs(f.y-.02))*(1.-far));
        if(uv.y<5.2&&vBP.y<5.2&&vB.y<9.){float b=smoothstep(.06,.08,fract(uv.x/5.))*step(.9,uv.y)*step(uv.y,4.2);win=b;lit=step(.45,h21(vec2(floor(uv.x/5.),sd)));lc=mix(vec3(1.,.7,.4),vec3(.55,.75,1.),h21(vec2(floor(uv.x/5.),sd+2.)))*(.16+.4*texture2D(noise,vec2(uv.x*.09+sd,uv.y*.16)).r*smoothstep(4.4,1.2,uv.y+1.));blind=1.;}
        vec3 glass=vec3(.022,.028,.045);diffuseColor.rgb=mix(wall,glass,win);bRough=mix(.88,.14,win);bMetal=win*.75;
        bEmi=lc*lit*win*blind*1.25;} }`,
    surf: 'roughnessFactor=bRough;metalnessFactor=bMetal;', emi: 'totalEmissiveRadiance+=bEmi;'
  }, { noise: U.noise });

const groundMat = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9 }), 'gnd', 'varying vec3 vW;',
  `
#ifdef USE_INSTANCING
vW=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
#else
vW=(modelMatrix*vec4(position,1.)).xyz;
#endif`,
  `varying vec3 vW;uniform sampler2D noise;uniform float time,vd;float gR;vec3 gE;${HASH}`,
  {
    color: `{ vec2 w=vW.xz;gE=vec3(0);vec2 s=mod(w+35.,70.)-35.,p=abs(s);float n=texture2D(noise,w*.013).r,n2=texture2D(noise,w*.11).g;float r=length(w);
      vec3 c;gR=.9; bool blk=max(p.x,p.y)<26.01;
      if(r<44.){ float ring=smoothstep(.12,.0,abs(fract(r/7.)-.5)-.44);float a=atan(w.y,w.x);float sp=smoothstep(.05,.0,abs(fract(a*12./6.2832)-.5)*r*.06);
        c=mix(vec3(.13,.12,.135),vec3(.20,.18,.18),n2)*(.75+.5*n);c*=1.-.45*max(ring*0.+sp,smoothstep(.47,.5,abs(fract(r/7.)-.5)));
        float cr=texture2D(noise,w*.018).b;float k=smoothstep(.035,.0,abs(cr-.5))*smoothstep(40.,8.,r);c*=1.-k*.8;gE+=vec3(.45,.1,1.1)*k*(.5+.5*sin(time*2.+r*.3))*(.4+vd*2.)*smoothstep(30.,4.,r);gR=.6;}
      else if(blk){vec2 t=fract(w/2.);float ln=smoothstep(.03,.0,min(min(t.x,t.y),min(1.-t.x,1.-t.y)));c=vec3(.17,.16,.17)*(.7+n2*.6)*(1.-ln*.4);float curb=step(25.6,max(p.x,p.y));c=mix(c,vec3(.26),curb);}
      else{ c=vec3(.045,.045,.055)*(.6+n2*.9);float wet=smoothstep(.5,.62,n);gR=mix(.85,.16,wet);c*=1.-wet*.45;
        bool rx=p.x>26.;bool ry=p.y>26.;
        if(rx!=ry){float across=rx?35.-p.x:35.-p.y;float along=rx?w.y:w.x;float pa=rx?p.y:p.x;float ax=abs(across);
          float m=smoothstep(.09,.05,abs(ax-.22))*step(pa,21.5)*.55;vec3 mc=vec3(.75,.5,.1);
          float d=smoothstep(.09,.05,abs(ax-4.5))*step(.5,fract(along/6.))*step(pa,21.5);
          float cw=step(.5,fract(across/1.3))*step(22.6,pa)*step(pa,25.4)*step(ax,8.2);
          c=mix(c,mc*(.4+n2*.6),m);c=mix(c,vec3(.55)*(.4+n2*.7),max(d,cw)*.75);}
        float cr=texture2D(noise,w*.03).b;c*=1.-smoothstep(.02,.0,abs(cr-.55))*.6;}
      if(r>=46.&&max(abs(w.x),abs(w.y))<386.){float d1=min(length(p-vec2(24.4,13.)),length(p-vec2(13.,24.4)));gE+=c*vec3(1.,.66,.30)*(5.5*exp(-d1*d1*.022));}
      diffuseColor.rgb=c;}`,
    surf: 'roughnessFactor=gR;', emi: 'totalEmissiveRadiance+=gE;'
  }, { noise: U.noise, time: U.time, vd: U.void_ });

function mergeGeos(list) {
  let n = 0, m = 0; for (const g of list) { n += g.attributes.position.count; m += g.index.count; }
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), I = new Uint32Array(m); let o = 0, k = 0;
  for (const g of list) {
    P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); const c = new Color(g.userData.c ?? 0xffffff);
    for (let i = 0; i < g.attributes.position.count; i++) { C[(o + i) * 3] = c.r; C[(o + i) * 3 + 1] = c.g; C[(o + i) * 3 + 2] = c.b; }
    for (let i = 0; i < g.index.count; i++) I[k++] = g.index.array[i] + o; o += g.attributes.position.count; g.dispose();
  }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.BufferAttribute(P, 3)); r.setAttribute('normal', new THREE.BufferAttribute(N, 3)); r.setAttribute('color', new THREE.BufferAttribute(C, 3)); r.setIndex(new THREE.BufferAttribute(I, 1)); return r;
}
const tint = (g, c) => { g.userData.c = c; return g; };

function buildCity() {
  const R = seeded(20418), rr = (a, b) => a + R() * (b - a);
  const B = [], D = [], T = [], F = [], cars = [], lamps = [], trees = [], blds = [];
  /* remember which instances and colliders belong to one building, so that it can fall as a whole */
  const own = (f, x, z, w, d, h) => { const m = () => [B.length, D.length, T.length, F.length, city.boxes.length], a = m(); f(x, z, w, d, h); const e = m(), bd = { x, z, w, d, h, r: a.map((s, i) => [s, e[i]]), st: 0 }; bd.cols = city.boxes.slice(a[4], e[4]); bd.cols.forEach(c => { c.bd = bd; bd.h = Math.max(bd.h, c.y1); }); blds.push(bd); };
  const bld = (x, y, z, w, h, d, st, lit, tn, col = true) => { B.push([x, y + h / 2, z, w, h, d, R(), st, lit, tn]); if (col) city.add(x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2); };
  const det = (x, y, z, w, h, d, c = 0x3a3840, col = false, rx = 0, ry = 0, rz = 0) => { D.push([x, y + h / 2, z, w, h, d, c, rx, ry, rz]); if (col) city.add(x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2); };
  const roof = (x, y, z, w, d, big) => {
    const p = .5; for (const s of [-1, 1]) { det(x + s * (w / 2 - p / 2), y, z, p, 1, d, 0x4a4650, true); det(x, y, z + s * (d / 2 - p / 2), w, 1, p, 0x4a4650, true); }
    city.roofs.push([x, y, z, w, d]);
    const n = 2 + R() * 3 | 0; for (let i = 0; i < n; i++) { const a = rr(1.6, 3.4), px = x + rr(-.32, .32) * w, pz = z + rr(-.32, .32) * d; det(px, y, pz, a, rr(1.2, 2.2), rr(1.6, 3.4), 0x5b5a62, true); }
    if (R() < .4) { const px = x + rr(-.25, .25) * w, pz = z + rr(-.25, .25) * d; T.push([px, y + 3.6, pz, 1.7, 3.2, 0x5a3b28]); for (const a of [-1, 1]) for (const b of [-1, 1]) det(px + a, y, pz + b, .16, 2.1, .16, 0x2a2830); city.add(px - 1.6, px + 1.6, y, y + 5.2, pz - 1.6, pz + 1.6); }
    if (big) { const hh = rr(12, 26); T.push([x, y + hh / 2, z, .28, hh, 0x55525e]); T.push([x, y + hh * .3, z, .6, hh * .6, 0x4a4754]); F.push([x, y + hh, z, 1]); }
  };
  const towerIn = (x, z, w, d, h) => {
    const st = R() * 4 | 0, tn = R(), lit = rr(.1, .42);
    if (h > 55 && R() < .75) {
      const h1 = h * rr(.45, .65), h2 = h - h1, s = rr(.62, .8), pod = R() < .5 ? rr(9, 15) : 0;
      if (pod) { bld(x, 0, z, w, pod, d, 3, .4, tn); det(x, pod - .5, z, w + .8, .9, d + .8, 0x4b4650); w *= .86; d *= .86; }
      bld(x, pod, z, w, h1 - pod, d, st, lit, tn); det(x, h1 - .7, z, w + 1, 1.1, d + 1, 0x4b4650);
      if (h2 > 40) { bld(x, h1, z, w * s, h2 * .6, d * s, st, lit, tn); det(x, h1 + h2 * .6 - .6, z, w * s + .8, .9, d * s + .8, 0x4b4650); bld(x, h1 + h2 * .6, z, w * s * .66, h2 * .4, d * s * .66, st, lit * 1.4, tn); roof(x, h, z, w * s * .66, d * s * .66, true); }
      else { bld(x, h1, z, w * s, h2, d * s, st, lit, tn); roof(x, h, z, w * s, d * s, h > 100); }
    } else { bld(x, 0, z, w, h, d, st, lit, tn); det(x, h - 1.4, z, w + .9, 1, d + .9, 0x4b4650); det(x, 5.3, z, w + .7, .5, d + .7, 0x4b4650); roof(x, h, z, w, d, h > 80 && R() < .5); }
  };
  const ruinIn = (x, z, w, d, h) => {
    const tn = R(); bld(x, 0, z, w, h, d, 0, .05, tn); const n = 5, a = w / n, b = d / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const e = Math.hypot(i - 1, j - 3) / 4, hh = Math.max(0, e * rr(5, 20) - 2); if (hh > 1) bld(x - w / 2 + a * (i + .5), h, z - d / 2 + b * (j + .5), a, hh, b, 0, .03, tn); }
    for (let i = 0; i < 12; i++) det(x + rr(-.5, .5) * w, h - rr(0, 1), z + rr(-.5, .5) * d, rr(1.5, 5), rr(.3, .8), rr(1, 4), 0x37333a, false, rr(-.5, .5), rr(0, 3), rr(-.5, .5));
    for (let i = 0; i < 8; i++) det(x + rr(-.5, .5) * w, h, z + rr(-.5, .5) * d, .14, rr(3, 8), .14, 0x6a3a22, false, rr(-.4, .4), 0, rr(-.4, .4));
    for (let i = 0; i < 26; i++) { const an = R() * TAU, q = rr(.52, .72); const s = rr(.5, 2.6); det(x + Math.cos(an) * w * q, 0, z + Math.sin(an) * d * q, s, s * rr(.4, .8), s * rr(.6, 1.3), 0x38343b, false, rr(-.6, .6), rr(0, 3), rr(-.6, .6)); }
    city.fires.push([x + rr(-.2, .2) * w, h + 1, z + rr(-.2, .2) * d, 1.6]);
  };
  const tower = (...a) => own(towerIn, ...a), ruin = (...a) => own(ruinIn, ...a);
  const parks = new Set(['2,-2', '-3,1', '3,3', '-2,-4', '-1,3']), ruins = new Set(['1,1', '-1,-1', '-2,2', '3,-1', '1,-3', '-4,-2', '4,2', '0,-2']);
  const walks = [];
  for (let i = -CITY_N; i <= CITY_N; i++) for (let j = -CITY_N; j <= CITY_N; j++) {
    if (!i && !j) continue; const cx = i * PITCH, cz = j * PITCH, k = i + ',' + j, r = Math.hypot(i, j); walks.push([cx, cz]);
    for (const s of [-1, 1]) for (const t of [-1, 1]) { lamps.push([cx + s * 24.4, cz + t * 13, s, 0], [cx + s * 13, cz + t * 24.4, 0, t]); }
    if (parks.has(k)) { for (let q = 0; q < 26; q++) trees.push([cx + rr(-19, 19), cz + rr(-19, 19), rr(.8, 1.5)]); T.push([cx, 1.1, cz, 4, 1.8, 0x55505a]); T.push([cx, 3, cz, .8, 5, 0x6a6470]); city.add(cx - 3.4, cx + 3.4, 0, 2, cz - 3.4, cz + 3.4); continue; }
    const H = () => { const c = Math.max(0, 1 - r / 6.4); return 16 + c * c * rr(55, 170) + rr(0, 26); };
    if (ruins.has(k)) { ruin(cx - 10, cz - 2, 22, 30, rr(16, 38)); tower(cx + 13, cz - 11, 17, 19, H() * .7); tower(cx + 13, cz + 11, 17, 18, H() * .6); continue; }
    const m = R();
    if (m < .22 && r < 4) tower(cx, cz, rr(32, 40), rr(32, 40), H() * 1.25);
    else if (m < .6) { const v = R() < .5; for (const s of [-1, 1]) v ? tower(cx + s * 11.2, cz, rr(17, 20), rr(32, 41), H()) : tower(cx, cz + s * 11.2, rr(32, 41), rr(17, 20), H()); }
    else for (const s of [-1, 1]) for (const t of [-1, 1]) tower(cx + s * 11, cz + t * 11, rr(15, 20), rr(15, 20), H() * .85);
  }
  /* skyline beyond the playable area */
  for (let i = -17; i <= 17; i++) for (let j = -17; j <= 17; j++) {
    const m = Math.max(Math.abs(i), Math.abs(j)); if (m <= CITY_N || R() < .22 + (m - 6) * .035) continue;
    const h = 18 + R() * R() * (130 + (m % 4) * 20), w = rr(22, 44), d = rr(22, 44); bld(i * PITCH + rr(-6, 6), 0, j * PITCH + rr(-6, 6), w, h, d, R() * 4 | 0, rr(.08, .3), R(), m === CITY_N + 1);
    if (h > 70) bld(i * PITCH, h, j * PITCH, w * .55, h * .22, d * .55, 1, .25, R(), false);
  }
  for (let n = 0; n < 150; n++) {
    const i = Math.floor(rr(-CITY_N, CITY_N)), j = Math.floor(rr(-CITY_N, CITY_N)), side = R() < .5 ? 1 : -1, along = rr(-23, 23), v = R() < .5, wreck = R() < .22;
    const x = v ? i * 70 + 35 + side * 6.6 : i * 70 + along, z = v ? j * 70 + along : j * 70 + 35 + side * 6.6; if (Math.hypot(x, z) < 52) continue;
    const ry = (v ? 0 : PI / 2) + (wreck ? rr(-1, 1) : rr(-.05, .05)) + (side > 0 ? PI : 0), flip = wreck && R() < .5; cars.push([x, flip ? 1.45 : 0, z, ry, flip ? PI : 0, R()]);
    const a = Math.abs(Math.sin(ry)) * 2.2 + Math.abs(Math.cos(ry)) * .95, b = Math.abs(Math.cos(ry)) * 2.2 + Math.abs(Math.sin(ry)) * .95; city.add(x - a, x + a, 0, 1.4, z - b, z + b).car = cars.length - 1;
    if (wreck && city.fires.length < 24 && R() < .55) city.fires.push([x, 1.4, z, .7]);
  }
  /* plaza: broken ring of pillars */
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + .2, x = Math.cos(a) * 40, z = Math.sin(a) * 40, h = [9, 9, 3, 9, 5, 9, 9, 2][i % 8]; T.push([x, h / 2, z, .9, h, 0x6d6672]); det(x, 0, z, 2.6, .7, 2.6, 0x5a5460); if (h === 9) det(x, 9, z, 2.8, .8, 2.8, 0x5a5460); city.add(x - .9, x + .9, 0, h + (h === 9 ? .8 : 0), z - .9, z + .9); }

  const M = new Matrix4(), S = new V3(), P = new V3(), E = new THREE.Euler();
  const inst = (geo, mat, n, cast = true, recv = true) => { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = cast; m.receiveShadow = recv; m.frustumCulled = false; m.matrixAutoUpdate = false; scene.add(m); return m; };
  const put = (m, i, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, c) => { M.compose(P.set(x, y, z), q1.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)); m.setMatrixAt(i, M); if (c !== undefined) m.setColorAt(i, tmpC.set(c)); };
  const unit = new THREE.BoxGeometry(1, 1, 1), near = B.filter(b => Math.max(Math.abs(b[0]), Math.abs(b[2])) < 400), far = B.filter(b => !near.includes(b));
  let nm; for (const [L, cast] of [[near, true], [far, false]]) {
    const g = unit.clone(), a = new Float32Array(L.length * 4), m = inst(g, buildMat, L.length, cast, cast); L.forEach((b, i) => { put(m, i, b[0], b[1], b[2], b[3], b[4], b[5]); a.set(b.slice(6), i * 4); }); g.setAttribute('aB', new THREE.InstancedBufferAttribute(a, 4)); if (cast) nm = m;
  }
  const dm = inst(unit, new THREE.MeshStandardMaterial({ roughness: .85, metalness: .1 }), D.length); D.forEach((d, i) => put(dm, i, d[0], d[1], d[2], d[3], d[4], d[5], d[7], d[8], d[9], d[6]));
  const tm = inst(new THREE.CylinderGeometry(1, 1, 1, 14), new THREE.MeshStandardMaterial({ roughness: .8, metalness: .15 }), T.length); T.forEach((t, i) => put(tm, i, t[0], t[1], t[2], t[3], t[4], t[3], 0, 0, 0, t[5]));
  const bm = inst(new THREE.SphereGeometry(.5, 8, 6), new THREE.MeshBasicMaterial({ color: new Color(6, .5, .35) }), F.length, false, false); F.forEach((f, i) => put(bm, i, f[0], f[1], f[2], f[3], f[3], f[3]));
  const wm = inst(unit, groundMat, walks.length, false); walks.forEach((w, i) => put(wm, i, w[0], .1, w[1], 52, .2, 52));
  const lg = mergeGeos([new THREE.CylinderGeometry(.07, .12, 7, 6).translate(0, 3.5, 0), new THREE.BoxGeometry(.1, .1, 1.7).translate(0, 7, .75), new THREE.BoxGeometry(.34, .14, .8).translate(0, 6.98, 1.5)]);
  const lm = inst(lg, new THREE.MeshStandardMaterial({ color: 0x25232b, metalness: .5, roughness: .5 }), lamps.length), lh = inst(new THREE.BoxGeometry(.26, .06, .66).translate(0, 6.89, 1.5), new THREE.MeshBasicMaterial({ color: new Color(6, 3.6, 1.5) }), lamps.length, false, false);
  lamps.forEach((l, i) => { const ry = Math.atan2(l[2], l[3]); put(lm, i, l[0], .2, l[1], 1, 1, 1, 0, ry); put(lh, i, l[0], .2, l[1], 1, 1, 1, 0, ry); });
  const W = (x, z) => tint(new THREE.CylinderGeometry(.36, .36, .26, 10).rotateZ(PI / 2).translate(x, .36, z), 0x111114);
  const cg = mergeGeos([tint(new THREE.BoxGeometry(1.84, .55, 4.3, 1, 1, 1).translate(0, .68, 0), 0xffffff), tint(new THREE.CylinderGeometry(.98, 1.3, .55, 4, 1).rotateY(PI / 4).scale(.86, 1, 1.32).translate(0, 1.2, -.15), 0x15171f), tint(new THREE.BoxGeometry(1.3, .06, 1.5).translate(0, 1.48, -.15), 0xdddddd), W(.86, 1.35), W(-.86, 1.35), W(.86, -1.35), W(-.86, -1.35)]);
  const cm = inst(cg, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .6, roughness: .35 }), cars.length), cc = [0x8a1c1c, 0xb9b9c2, 0x24262e, 0x2c4a7a, 0xc9a227, 0x4d5a4a, 0xe4e0d8];
  cars.forEach((c, i) => put(cm, i, c[0], c[1], c[2], 1, 1, 1, 0, c[3], c[4], cc[c[5] * 7 | 0]));
  const tg = mergeGeos([tint(new THREE.CylinderGeometry(.13, .24, 3, 6).translate(0, 1.5, 0), 0x2b1d16), tint(new THREE.IcosahedronGeometry(1.7, 1).scale(1, .8, 1).translate(0, 3.7, 0), 0x24331f)].map(g => { if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); return g; }));
  const tr = inst(tg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), trees.length); trees.forEach((t, i) => put(tr, i, t[0], .2, t[1], t[2], t[2], t[2], 0, i));
  const gm = new THREE.Mesh(new THREE.PlaneGeometry(3600, 3600).rotateX(-PI / 2), groundMat); gm.receiveShadow = true; scene.add(gm);
  city.wire({ mesh: { b: nm, d: dm, t: tm, f: bm, car: cm, lamp: lm, head: lh, tree: tr }, blds, cars, lamps, trees });
}

/* drifting cloud bank high above the towers */
const cloudMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { noise: U.noise, time: U.time, vd: U.void_, dawn: U.dawn, flash: U.flash },
  vertexShader: `attribute vec4 aC;varying vec2 vU;varying float vS,vF;uniform float time;void main(){vU=uv;vS=aC.w;vec3 c=aC.xyz;c.x=mod(c.x+time*3.+900.,1800.)-900.;vec4 mv=viewMatrix*vec4(c,1.);float d=length(mv.xyz);vF=smoothstep(14.,90.,d)*smoothstep(1250.,600.,d);mv.xy+=position.xy*vec2(1.9,.8)*(70.+aC.w*70.);gl_Position=projectionMatrix*mv;}`,
  fragmentShader: `varying vec2 vU;varying float vS,vF;uniform sampler2D noise;uniform float time,vd,dawn,flash;void main(){vec2 p=vU-.5;float n=texture2D(noise,vU*.45+vS*7.+time*.003).r*.6+texture2D(noise,vU*1.3+vS*3.-time*.006).g*.4;float a=smoothstep(.0,.34,(1.-length(p)*2.)*.75+n-.62)*smoothstep(1.,.72,length(p)*2.)*vF*.5;if(a<.01)discard;vec3 c=mix(mix(vec3(.10,.065,.16),vec3(.055,.035,.10),vd),vec3(.95,.62,.42),dawn);c*=.6+vU.y*.9+n*.5;c+=flash*vec3(.4,.3,.9);gl_FragColor=vec4(c,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`
});
function buildClouds() {
  const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1), n = Q === QUAL.high ? 46 : 26, a = new Float32Array(n * 4); g.index = p.index; g.setAttribute('position', p.attributes.position); g.setAttribute('uv', p.attributes.uv);
  for (let i = 0; i < n; i++) a.set([rnd(-900, 900), rnd(215, 330), rnd(-900, 900), Math.random()], i * 4); g.setAttribute('aC', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, cloudMat); m.frustumCulled = false; m.renderOrder = 5; scene.add(m);
}
