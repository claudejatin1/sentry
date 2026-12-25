/* ===== 11. Input: keyboard, mouse, multitouch ===== */
const inp = {
  k: {}, mx: 0, my: 0, up: false, down: false, boost: false, fire: false, lx: 0, ly: 0, q: new Set(), touch: isTouchDevice, joy: { id: null, x: 0, y: 0, cx: 0, cy: 0 }, tb: {}, locked: false,
  press(a) { this.q.add(a); }, take(a) { return this.q.delete(a); },
  clear() { this.k = {}; this.q.clear(); this.fire = false; this.lx = this.ly = 0; this.tb = {}; this.joy.id = null; this.joy.x = this.joy.y = 0; $('knob').style.transform = ''; $('joy').classList.remove('on'); document.querySelectorAll('.tb').forEach(b => b.classList.remove('dn')); },
  poll() {
    const k = this.k; let x = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + this.joy.x, y = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) + this.joy.y; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    this.mx = x; this.my = y; this.up = !!(k.Space || this.tb.up); this.down = !!(k.ControlLeft || k.ControlRight || k.KeyC || this.tb.down); this.boost = !!(k.ShiftLeft || k.ShiftRight || this.tb.dash); this.shoot = this.fire || !!this.tb.fire;
  }
};
const KEYMAP = { Space: 'jump', ShiftLeft: 'dash', ShiftRight: 'dash', KeyE: 'solar', KeyR: 'god', KeyF: 'fly', KeyG: 'quake', KeyT: 'storm', KeyQ: 'punch', KeyV: 'punch', Tab: 'lock' };
addEventListener('keydown', e => {
  if (e.code === 'Escape' || e.code === 'KeyP') { if (G.state === 'play' || G.state === 'cine') pauseGame(); else if (G.state === 'pause' && !e.repeat) back(); e.preventDefault(); return; }
  if (G.state !== 'play' && G.state !== 'cine') return;
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) || e.ctrlKey) e.preventDefault();
  if (e.code === 'Enter' && G.state === 'cine' && game.cine?.skip) { e.preventDefault(); game.endCine(); return; }
  if (e.repeat) return; inp.k[e.code] = true; setTouch(false); if (KEYMAP[e.code]) inp.press(KEYMAP[e.code]);
});
addEventListener('keyup', e => { inp.k[e.code] = false; });
addEventListener('blur', () => { inp.clear(); if (G.state === 'play') pauseGame(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (G.state === 'play' || G.state === 'cine') pauseGame(); snd.ctx?.suspend().catch(() => {}); } else snd.ctx?.resume().catch(() => {}); });
addEventListener('beforeunload', e => { if (G.state === 'play') { e.preventDefault(); e.returnValue = ''; } });
document.addEventListener('contextmenu', e => e.preventDefault());
for (const t of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(t, e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => { if (!e.target.closest('.box')) e.preventDefault(); }, { passive: false });
canvas.addEventListener('mousedown', e => { if (G.state !== 'play') return; if (!inp.touch) lockPointer(); if (e.button === 0) { inp.fire = true; } if (e.button === 2) inp.press('lock'); if (e.button === 1) { inp.press('punch'); e.preventDefault(); } });
addEventListener('mouseup', e => { if (e.button === 0) inp.fire = false; });
let edge = 0, edgeY = 0;
addEventListener('mousemove', e => {
  if (G.state !== 'play' || inp.touch) return; inp.lx += e.movementX; inp.ly += e.movementY;
  if (!inp.locked) { const x = e.clientX / innerWidth, y = e.clientY / innerHeight; edge = x > .93 ? 1 : x < .07 ? -1 : 0; edgeY = y > .95 ? 1 : y < .05 ? -1 : 0; } else edge = edgeY = 0;
});
function lockPointer() { if (inp.locked || inp.touch || !canvas.requestPointerLock) return; try { const p = canvas.requestPointerLock(); p?.catch?.(() => {}); } catch (e) { /* the page frame may refuse it; free-mouse look still works */ } }
document.addEventListener('pointerlockchange', () => { const was = inp.locked; inp.locked = document.pointerLockElement === canvas; if (was && !inp.locked && G.state === 'play') pauseGame(); });

function setTouch(on) { if (inp.touch === on) return; inp.touch = on; document.body.classList.toggle('touch', on); if (G.state === 'play') $('touch').classList.toggle('hide', !on); }
addEventListener('touchstart', () => setTouch(true), { passive: true });

const IC = {
  fire: '<svg viewBox="0 0 24 24"><path d="M2 12h7M4 7l5 3M4 17l5-3" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="16" cy="12" r="6"/></svg>',
  punch: '<svg viewBox="0 0 24 24"><path d="M4 9c0-2 1-3 3-3h1V5c0-1 3-1 3 0 0-1 3-1 3 0v1c0-1 3-1 3 0v1c1-1 3 0 3 1v6c0 4-2 7-6 7H9c-3 0-5-2-5-5z"/></svg>',
  dash: '<svg viewBox="0 0 24 24"><path d="M3 5l7 7-7 7h4l7-7-7-7zM12 5l7 7-7 7h3l7-7-7-7z"/></svg>',
  solar: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"/><path d="M12 0l1.6 5h-3.200zM12 24l1.600-5h-3.200zM0 12l5-1.600v3.200zM24 12l-5-1.600v3.200zM3.500 3.500l4.700 2.400-2.300 2.300zM20.500 20.500l-4.700-2.400 2.300-2.300zM20.500 3.500l-2.400 4.700-2.300-2.300zM3.500 20.500l2.400-4.700 2.300 2.300z"/></svg>',
  god: '<svg viewBox="0 0 24 24"><path d="M14 1L4 14h6l-2 9 11-14h-7z"/></svg>',
  fly: '<svg viewBox="0 0 24 24"><path d="M12 2l3 7 8 3-8 2-3 8-3-8-8-2 8-3z"/></svg>',
  quake: '<svg viewBox="0 0 24 24"><path d="M13 1l-3 7 4 3-4 5 2 7M4 13l3 9M20 13l-3 9M10 8L5 5M14 11l5-3" stroke="currentColor" stroke-width="2.4" fill="none"/></svg>',
  storm: '<svg viewBox="0 0 24 24"><circle cx="7" cy="17" r="5"/><path d="M11 12L21 2M14 16l7-7M8 9l6-6" stroke="currentColor" stroke-width="2.4" fill="none"/></svg>',
  hole: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 3a9 9 0 0 1 9 9M12 21a9 9 0 0 1-9-9M3 6c4-5 10-5 14-2M21 18c-4 5-10 5-14 2" stroke="currentColor" stroke-width="2" fill="none"/></svg>',
  up: '<svg viewBox="0 0 24 24"><path d="M12 4l9 10h-5v6H8v-6H3z"/></svg>', down: '<svg viewBox="0 0 24 24"><path d="M12 20L3 10h5V4h8v6h5z"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><path d="M11 1h2v5h-2zM11 18h2v5h-2zM1 11h5v2H1zM18 11h5v2h-5z"/><circle cx="12" cy="12" r="3"/></svg>'
};
const TB = [ // id, action, size, right, bottom, label, style
  ['fire', null, 88, 24, 24, 'Blast'], ['punch', 'punch', 66, 124, 18, 'Punch'], ['dash', 'dash', 64, 108, 94, 'Dash'], ['solar', 'solar', 62, 26, 128, 'Solar', 'u'], ['god', 'god', 52, 100, 170, 'Power', 'u'],
  ['fly', 'fly', 60, 202, 22, 'Fly'], ['up', 'jump', 56, 192, 98, 'Up'], ['down', null, 50, 272, 20, 'Down'], ['lock', 'lock', 46, 36, 208, 'Lock', 'vi'],
  ['quake', 'quake', 50, 170, 168, 'Quake', 'dk'], ['storm', 'storm', 50, 262, 88, 'Storm', 'dk']
];
for (const [id, act, s, r, b, label, cls] of TB) {
  const e = document.createElement('div'); e.className = 'tb ' + (cls || ''); e.dataset.id = id; e.setAttribute('role', 'button'); e.setAttribute('aria-label', label); e.innerHTML = `<div class="cd"></div>${IC[id]}<div class="cdn"></div><span>${label}</span>`;
  e.style.cssText = `width:${s}px;height:${s}px;right:calc(${r}px + var(--sr));bottom:calc(${b}px + var(--sb))`; $('touch').append(e); let pid = null, px = 0, py = 0;
  e.addEventListener('pointerdown', v => { v.preventDefault(); if (pid !== null) return; pid = v.pointerId; px = v.clientX; py = v.clientY; try { e.setPointerCapture(pid); } catch (x) { /* synthetic pointer */ } e.classList.add('dn'); inp.tb[id] = true; if (act) inp.press(act); navigator.vibrate?.(8); });
  e.addEventListener('pointermove', v => { if (v.pointerId !== pid) return; inp.lx += (v.clientX - px) * 1.9; inp.ly += (v.clientY - py) * 1.9; px = v.clientX; py = v.clientY; });
  const end = v => { if (v.pointerId !== pid) return; pid = null; e.classList.remove('dn'); inp.tb[id] = false; }; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(t, end);
}
{ const z = $('joyzone'), j = $('joy'), J = inp.joy;
  const mv = v => { let dx = v.clientX - J.cx, dy = v.clientY - J.cy; const l = Math.hypot(dx, dy), m = 54; if (l > m) { dx *= m / l; dy *= m / l; } const d = Math.min(1, l / m), k = d < .14 ? 0 : (d - .14) / .86 / (Math.hypot(dx, dy) || 1); J.x = dx * k; J.y = -dy * k; $('knob').style.transform = `translate(${dx}px,${dy}px)`; };
  z.addEventListener('pointerdown', v => { v.preventDefault(); if (J.id !== null) return; J.id = v.pointerId; try { z.setPointerCapture(v.pointerId); } catch (x) { /* synthetic pointer */ } const r = z.getBoundingClientRect(); J.cx = clamp(v.clientX, r.left + 70, r.right - 60); J.cy = clamp(v.clientY, r.top + 60, r.bottom - 66); const s = r.width / z.offsetWidth || 1; j.style.left = (J.cx - r.left) / s + 'px'; j.style.top = (J.cy - r.top) / s + 'px'; j.classList.add('on'); mv(v); });
  z.addEventListener('pointermove', v => { if (v.pointerId === J.id) mv(v); });
  const end = v => { if (v.pointerId !== J.id) return; J.id = null; J.x = J.y = 0; j.classList.remove('on'); j.style.left = j.style.top = ''; $('knob').style.transform = ''; }; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) z.addEventListener(t, end);
  const L = $('lookzone'); let id = null, px = 0, py = 0; L.addEventListener('pointerdown', v => { v.preventDefault(); if (id !== null) return; id = v.pointerId; px = v.clientX; py = v.clientY; try { L.setPointerCapture(id); } catch (x) { /* synthetic pointer */ } });
  L.addEventListener('pointermove', v => { if (v.pointerId !== id) return; inp.lx += (v.clientX - px) * 2.4; inp.ly += (v.clientY - py) * 2.4; px = v.clientX; py = v.clientY; }); const e2 = v => { if (v.pointerId === id) id = null; }; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) L.addEventListener(t, e2); }
