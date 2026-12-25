/* ===== 20. Boot ===== */
const GEO = {};
try {
  await progress(.12, 'Raising the city'); buildCity(); buildClouds(); buildEnv(); fx.init(); shots.init();
  const R = isTouchDevice || Q === QUAL.low ? .0175 : .0135;
  await progress(.35, 'Forging the suit'); GEO.body = sculpt(heroPrims(), R); GEO.helm = sculpt(helmPrims(), .0062, false); GEO.crest = sculpt(crestPrims(), .0062, false); GEO.fist = sculpt(fist(), .0058, false); GEO.palm = sculpt(palm(), .0058, false);
  await progress(.62, 'Waking the shadow'); GEO.umbrax = sculpt(voidPrims(false), R * 1.1); GEO.umbraxHead = sculpt(voidHead(), .0095, false); GEO.claw = sculpt(claw(), .009, false);
  await progress(.82, 'Gathering its children'); GEO.shade = sculpt(voidPrims(true), .027); GEO.shadeHead = sculpt(shadeHead(), .014, false); GEO.eye = new THREE.SphereGeometry(1, 12, 8); GEO.ten5 = tendrilGeo(5, 14, 5); GEO.ten14 = tendrilGeo(14); GEO.plane = new THREE.PlaneGeometry(1, 1); GEO.gate = new THREE.TorusGeometry(6, .28, 10, 64);
  G.hero = G.aureon = new Hero(GEO); G.boss = G.umbrax = new Umbrax(GEO); reign.init(); for (let i = 0; i < 8; i++) G.foes.push(new Foe(GEO)); props.init(); pick.init(); ui.init(); wireUI(); document.body.classList.toggle('touch', inp.touch); setQuality();
  await progress(.94, 'Lighting the sky'); G.foes[0].spawn('wraith', 0, 150, 100); game.menu(); G.foes[0].rig.root.visible = true; sim(.016); post.render(); G.foes[0].remove();
  await progress(1, 'Ready'); $('loading').classList.add('hide'); orient(); startLoop();
  window.AUREON = { reign,  G, game, sim, post, cam, inp, fx, shots, city, mood, ui, camera, renderer, stop: () => cancelAnimationFrame(raf), go: startLoop, SET, setQuality, THREE };
} catch (e) { console.error(e); $('lmsg').textContent = 'The game could not start: ' + e.message + '. A browser with WebGL 2 is needed.'; }
