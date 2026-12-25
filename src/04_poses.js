/* ===== 8. Pose library ===== */
const T = { // hero, radians. arms: 0 = hanging down, -x = forward/up. L is the character's left (+x side)
  stand: pose({ spine: [-.02, 0, 0], chest: [-.08, 0, 0], neck: [.05, 0, 0], uaL: [.08, 0, .30], uaR: [.08, 0, -.30], faL: [-.38, 0, 0], faR: [-.38, 0, 0], thL: [-.05, .12, .13], thR: [.05, -.12, -.13], shL: [.08, 0, 0], shR: [.04, 0, 0], ftL: [-.02, .1, -.1], ftR: [-.05, -.1, .1] }),
  guard: pose({ spine: [.1, -.3, 0], chest: [.05, -.15, 0], neck: [0, .4, 0], uaL: [-.75, 0, .35], uaR: [-.35, 0, -.45], faL: [-1.7, 0, 0], faR: [-1.95, 0, 0], thL: [-.45, .1, .16], thR: [.25, -.2, -.16], shL: [.5, 0, 0], shR: [.45, 0, 0], ftR: [-.4, 0, 0], root: [-.05, 0, 0] }),
  jump: pose({ spine: [.05, 0, 0], chest: [-.15, 0, 0], neck: [-.15, 0, 0], uaL: [.45, 0, .45], uaR: [.45, 0, -.45], faL: [-.4, 0, 0], faR: [-.4, 0, 0], thL: [-1.05, 0, .05], thR: [.2, 0, -.06], shL: [1.45, 0, 0], shR: [.35, 0, 0], ftL: [.5, 0, 0], ftR: [.6, 0, 0] }),
  fall: pose({ spine: [.1, 0, 0], chest: [.05, 0, 0], neck: [.15, 0, 0], uaL: [-.25, 0, 1.15], uaR: [-.25, 0, -1.15], faL: [-.6, 0, 0], faR: [-.6, 0, 0], thL: [-.7, .1, .14], thR: [-.25, -.1, -.14], shL: [1.0, 0, 0], shR: [.8, 0, 0], ftL: [.3, 0, 0], ftR: [.4, 0, 0] }),
  hover: pose({ spine: [-.05, 0, 0], chest: [-.16, 0, 0], neck: [.12, 0, 0], uaL: [.12, 0, .52], uaR: [.12, 0, -.52], faL: [-.5, 0, 0], faR: [-.5, 0, 0], thL: [-.42, 0, .06], thR: [.08, 0, -.07], shL: [.75, 0, 0], shR: [.22, 0, 0], ftL: [.65, 0, 0], ftR: [.75, 0, 0] }),
  cruise: pose({ spine: [-.12, 0, 0], chest: [-.12, 0, 0], neck: [-.35, 0, 0], head: [-.25, 0, 0], uaL: [.35, 0, .32], uaR: [.35, 0, -.32], faL: [-.22, 0, 0], faR: [-.22, 0, 0], thL: [.1, 0, .04], thR: [-.18, 0, -.04], shL: [.15, 0, 0], shR: [.5, 0, 0], ftL: [.95, 0, 0], ftR: [.9, 0, 0] }),
  boost: pose({ spine: [-.12, .12, 0], chest: [-.1, .15, 0], neck: [-.6, -.1, 0], head: [-.45, 0, 0], uaL: [.2, 0, .16], uaR: [-3.0, 0, -.10], faL: [-.12, 0, 0], faR: [-.08, 0, 0], thL: [.08, 0, .02], thR: [.02, 0, -.02], shL: [.05, 0, 0], shR: [.14, 0, 0], ftL: [1.1, 0, 0], ftR: [1.1, 0, 0] }),
  dash: pose({ spine: [.1, 0, 0], chest: [.05, 0, 0], neck: [-.5, 0, 0], uaL: [.75, 0, .35], uaR: [.75, 0, -.35], faL: [-.3, 0, 0], faR: [-.3, 0, 0], thL: [-.7, 0, 0], thR: [.5, 0, 0], shL: [1.1, 0, 0], shR: [.4, 0, 0], ftR: [.8, 0, 0], root: [-.08, 0, 0] })
};
const runPose = (o, ph, amt, hunch = 0) => { // amt 0 walk .. 1 sprint
  o.fill(0); const s = Math.sin(ph), c = Math.cos(ph), set = (n, x, y = 0, z = 0) => { const i = BI[n] * 3; o[i] = x; o[i + 1] = y; o[i + 2] = z; };
  const th = lerp(.48, 1.05, amt), lift = lerp(.75, 1.75, amt), el = lerp(.35, 1.6, amt), ar = lerp(.42, 1.0, amt);
  set('thL', -s * th - .15 * amt, 0, .05); set('shL', .12 + Math.max(0, c) * lift + Math.max(0, -s) * .2, 0, 0); set('ftL', s < 0 ? -s * .5 : -.12, 0, 0);
  set('thR', s * th - .15 * amt, 0, -.05); set('shR', .12 + Math.max(0, -c) * lift + Math.max(0, s) * .2, 0, 0); set('ftR', s > 0 ? s * .5 : -.12, 0, 0);
  set('uaL', s * ar + .1, 0, .18); set('uaR', -s * ar + .1, 0, -.18); set('faL', -el - s * .15); set('faR', -el + s * .15);
  set('hips', .04 + .12 * amt, -s * .14, c * .04); set('spine', .06 + .16 * amt + hunch * .5, s * .16, 0); set('chest', .02 + .05 * amt + hunch * .3, s * .14, 0); set('neck', -.08 - .2 * amt - hunch * .7, -s * .16, 0); o[NB * 3] = Math.abs(c) * .05 * (.5 + amt) - .04 * amt; return o;
};
const N0 = pose({});
const punchR0 = pose({ hips: [.05, -.35, 0], spine: [.1, -.4, 0], chest: [.05, -.35, 0], neck: [0, .7, 0], uaR: [.55, 0, -.5], faR: [-2.1, 0, 0], uaL: [-1.1, 0, .2], faL: [-1.5, 0, 0], thL: [-.5, 0, .15], thR: [.35, 0, -.2], shL: [.4, 0, 0], shR: [.5, 0, 0], root: [-.05, 0, 0] });
const punchR1 = pose({ hips: [.1, .4, 0], spine: [.15, .4, 0], chest: [.05, .45, 0], neck: [-.1, -.8, 0], uaR: [-1.6, 0, -.05], faR: [-.03, 0, 0], uaL: [.5, 0, .4], faL: [-1.9, 0, 0], thL: [-.75, 0, .1], thR: [.6, 0, -.1], shL: [.75, 0, 0], shR: [.25, 0, 0], ftR: [.5, 0, 0], root: [-.12, 0, 0] });
const smash0 = pose({ spine: [-.35, 0, 0], chest: [-.4, 0, 0], neck: [.3, 0, 0], uaL: [-3.0, 0, .2], uaR: [-3.0, 0, -.2], faL: [-1.0, 0, 0], faR: [-1.0, 0, 0], thL: [-.7, 0, .1], thR: [.2, 0, -.1], shL: [1.2, 0, 0], shR: [.9, 0, 0], root: [.1, 0, 0] });
const smash1 = pose({ hips: [.2, 0, 0], spine: [.55, 0, 0], chest: [.45, 0, 0], neck: [-.7, 0, 0], uaL: [-1.0, 0, -.12], uaR: [-1.0, 0, .12], faL: [-.1, 0, 0], faR: [-.1, 0, 0], thL: [-1.0, 0, .15], thR: [.3, 0, -.15], shL: [1.2, 0, 0], shR: [.8, 0, 0], ftR: [.5, 0, 0], root: [-.28, 0, 0] });
const blast0 = pose({ spine: [0, -.3, 0], chest: [0, -.25, 0], neck: [0, .5, 0], uaR: [-.7, 0, -.5], faR: [-2.0, 0, 0], uaL: [-.3, 0, .35], faL: [-1.0, 0, 0] });
const blast1 = pose({ spine: [0, .3, 0], chest: [-.05, .3, 0], neck: [0, -.55, 0], uaR: [-1.58, 0, -.02], faR: [-.02, 0, 0], haR: [-1.1, 0, 0], uaL: [.35, 0, .4], faL: [-1.4, 0, 0] });
const curl = pose({ hips: [.2, 0, 0], spine: [.45, 0, 0], chest: [.35, 0, 0], neck: [.4, 0, 0], uaL: [-1.1, 0, -.35], uaR: [-1.1, 0, .35], faL: [-2.0, 0, 0], faR: [-2.0, 0, 0], thL: [-1.5, 0, .05], thR: [-1.2, 0, -.05], shL: [2.0, 0, 0], shR: [1.9, 0, 0], ftL: [.6, 0, 0], ftR: [.6, 0, 0] });
const burst = pose({ spine: [-.3, 0, 0], chest: [-.45, 0, 0], neck: [-.3, 0, 0], head: [-.25, 0, 0], uaL: [.25, 0, 1.75], uaR: [.25, 0, -1.75], faL: [-.15, 0, 0], faR: [-.15, 0, 0], thL: [.15, 0, .3], thR: [.1, 0, -.25], shL: [.35, 0, 0], shR: [.6, 0, 0], ftL: [.8, 0, 0], ftR: [.8, 0, 0] });
const flex = pose({ spine: [.1, 0, 0], chest: [-.1, 0, 0], neck: [.25, 0, 0], uaL: [.1, 0, .75], uaR: [.1, 0, -.75], faL: [-1.6, 0, 0], faR: [-1.6, 0, 0], thL: [-.4, .2, .28], thR: [-.4, -.2, -.28], shL: [.75, 0, 0], shR: [.75, 0, 0], ftL: [-.3, 0, -.2], ftR: [-.3, 0, .2], root: [-.1, 0, 0] });
const landP = pose({ hips: [.35, 0, 0], spine: [.45, .15, 0], chest: [.25, .1, 0], neck: [-.6, -.2, 0], uaR: [-.75, 0, .1], faR: [-.1, 0, 0], uaL: [.9, 0, .7], faL: [-.4, 0, 0], thL: [-1.95, .15, .25], shL: [2.0, 0, 0], thR: [-.95, -.3, -.3], shR: [2.25, 0, 0], ftL: [-.45, 0, 0], ftR: [.6, 0, 0], root: [-.52, 0, 0] });
const hurtP = pose({ hips: [-.1, .2, 0], spine: [-.3, .2, .1], chest: [-.3, .2, 0], neck: [.5, -.2, 0], uaL: [-.5, 0, .9], uaR: [-.3, 0, -.9], faL: [-1.0, 0, 0], faR: [-1.1, 0, 0], thL: [-.4, 0, .1], thR: [.2, 0, -.1], shL: [.6, 0, 0], shR: [.6, 0, 0] });
const deadP = pose({ hips: [-1.45, 0, 0], spine: [-.1, 0, 0], neck: [-.2, .5, 0], uaL: [-.1, 0, 1.2], uaR: [.1, 0, -.9], faL: [-.4, 0, 0], faR: [-.3, 0, 0], thL: [-.3, 0, .2], thR: [0, 0, -.15], shL: [.6, 0, 0], shR: [.15, 0, 0], root: [-.86, 0, 0] });
const kneel = pose({ hips: [.15, 0, 0], spine: [.5, 0, 0], chest: [.3, 0, 0], neck: [.3, 0, 0], uaL: [-.4, 0, .15], uaR: [-.4, 0, -.15], faL: [-.4, 0, 0], faR: [-.4, 0, 0], thL: [-.7, 0, .1], thR: [-.7, 0, -.1], shL: [2.2, 0, 0], shR: [2.2, 0, 0], ftL: [.7, 0, 0], ftR: [.7, 0, 0], root: [-.55, 0, 0] });
const ACT = {
  punchR: { keys: [[0, punchR0], [.09, punchR0], [.16, punchR1], [.26, punchR1], [.4, N0]], dur: .4, rate: 38 },
  smash: { keys: [[0, smash0], [.16, smash0], [.25, smash1], [.42, smash1], [.6, N0]], dur: .6, rate: 36 },
  blastR: { keys: [[0, blast0], [.03, blast0], [.07, blast1], [.24, blast1], [.4, blast1]], dur: .4, mask: UPPER, rate: 42, in: .03 },
  ult: { keys: [[0, curl], [.55, curl], [.68, burst], [1.35, burst], [1.7, N0]], dur: 1.7, rate: 20, outT: .35 },
  god: { keys: [[0, flex], [.6, flex], [.75, burst], [1.3, burst], [1.6, N0]], dur: 1.6, rate: 16, outT: .35 },
  land: { keys: [[0, landP], [.28, landP], [.6, N0]], dur: .55, rate: 34, outT: .25, in: .01 },
  hurt: { keys: [[0, hurtP], [.16, hurtP], [.36, N0]], dur: .36, rate: 30, in: .02 },
  dead: { keys: [[0, hurtP], [.35, kneel], [1.1, kneel], [1.9, deadP], [9, deadP]], dur: 9, hold: true, rate: 9 },
  hold: { keys: [[0, burst], [9, burst]], dur: 9, hold: true, rate: 5 }
};
ACT.punchL = { ...ACT.punchR, keys: ACT.punchR.keys.map(([t, p]) => [t, mirror(p)]) };
ACT.blastL = { ...ACT.blastR, keys: ACT.blastR.keys.map(([t, p]) => [t, mirror(p)]) };
/* shadows */
const VP = {
  idle: pose({ hips: [.05, 0, 0], spine: [.12, 0, 0], chest: [.05, 0, 0], neck: [.1, 0, 0], uaL: [.1, 0, .75], uaR: [.1, 0, -.75], faL: [-.75, 0, 0], faR: [-.75, 0, 0], haL: [.3, 0, 0], haR: [.3, 0, 0], thL: [.12, 0, .05], thR: [.3, 0, -.05], shL: [.4, 0, 0], shR: [.6, 0, 0], ftL: [.9, 0, 0], ftR: [.9, 0, 0] }),
  cast0: pose({ hips: [0, -.3, 0], spine: [-.1, -.35, 0], chest: [-.1, -.3, 0], neck: [.1, .7, 0], uaR: [-.6, 0, -1.5], faR: [-1.3, 0, 0], uaL: [-.9, 0, .4], faL: [-.7, 0, 0], thL: [.1, 0, .1], thR: [.4, 0, -.1], shL: [.5, 0, 0], shR: [.7, 0, 0] }),
  cast1: pose({ hips: [.15, .3, 0], spine: [.25, .35, 0], chest: [.1, .35, 0], neck: [-.2, -.6, 0], uaR: [-1.6, 0, -.05], faR: [-.05, 0, 0], haR: [-.6, 0, 0], uaL: [.6, 0, .7], faL: [-.9, 0, 0], thL: [.3, 0, .1], thR: [.5, 0, -.1], shL: [.4, 0, 0], shR: [.5, 0, 0] }),
  slam0: pose({ spine: [-.4, 0, 0], chest: [-.4, 0, 0], neck: [.4, 0, 0], uaL: [-3.0, 0, .35], uaR: [-3.0, 0, -.35], faL: [-.7, 0, 0], faR: [-.7, 0, 0], thL: [-.5, 0, .1], thR: [-.2, 0, -.1], shL: [1.3, 0, 0], shR: [1.1, 0, 0] }),
  slam1: pose({ hips: [.35, 0, 0], spine: [.6, 0, 0], chest: [.4, 0, 0], neck: [-.8, 0, 0], uaL: [-.8, 0, .1], uaR: [-.8, 0, -.1], faL: [-.05, 0, 0], faR: [-.05, 0, 0], thL: [-.9, 0, .2], thR: [-.4, 0, -.2], shL: [1.4, 0, 0], shR: [1.3, 0, 0] }),
  wide: pose({ spine: [-.3, 0, 0], chest: [-.4, 0, 0], neck: [-.35, 0, 0], head: [-.2, 0, 0], uaL: [-.1, 0, 1.9], uaR: [-.1, 0, -1.9], faL: [-.5, 0, 0], faR: [-.5, 0, 0], thL: [.2, 0, .15], thR: [.35, 0, -.15], shL: [.4, 0, 0], shR: [.6, 0, 0] }),
  hunch: pose({ hips: [.2, 0, 0], spine: [.55, 0, 0], chest: [.4, 0, 0], neck: [-.5, 0, 0], uaL: [-1.2, 0, -.2], uaR: [-1.2, 0, .2], faL: [-1.9, 0, 0], faR: [-1.9, 0, 0], thL: [-.9, 0, .05], thR: [-.7, 0, -.05], shL: [1.6, 0, 0], shR: [1.5, 0, 0] }),
  limp: pose({ hips: [-.2, 0, .1], spine: [-.4, .2, 0], chest: [-.3, .2, 0], neck: [.8, 0, .2], uaL: [.3, 0, .8], uaR: [.2, 0, -.5], faL: [-.4, 0, 0], faR: [-.6, 0, 0], thL: [-.4, 0, .1], thR: [.1, 0, -.1], shL: [.9, 0, 0], shR: [.7, 0, 0] }),
  swipe0: pose({ spine: [.2, -.5, 0], chest: [.1, -.5, 0], neck: [-.2, .8, 0], uaR: [-1.2, 0, -1.6], faR: [-.9, 0, 0], uaL: [-.6, 0, .5], faL: [-1.0, 0, 0], thL: [-.7, 0, 0], thR: [.3, 0, 0], shL: [.8, 0, 0], shR: [.6, 0, 0] }),
  swipe1: pose({ spine: [.4, .6, 0], chest: [.2, .6, 0], neck: [-.4, -.9, 0], uaR: [-1.4, 0, .5], faR: [-.2, 0, 0], uaL: [.5, 0, .6], faL: [-.7, 0, 0], thL: [-.9, 0, 0], thR: [.5, 0, 0], shL: [1.0, 0, 0], shR: [.4, 0, 0] })
};
const VACT = {
  cast: { keys: [[0, VP.cast0], [.35, VP.cast0], [.45, VP.cast1], [.75, VP.cast1], [1, VP.idle]], dur: 1, rate: 18, outT: .3 },
  slash: { keys: [[0, VP.swipe0], [.38, VP.swipe0], [.5, VP.swipe1], [.72, VP.swipe1], [.95, VP.idle]], dur: .95, rate: 22, outT: .25 },
  slam: { keys: [[0, VP.slam0], [.7, VP.slam0], [.85, VP.slam1], [1.7, VP.slam1], [2.1, VP.idle]], dur: 2.1, rate: 18, outT: .4 },
  charge: { keys: [[0, VP.hunch], [1.9, VP.hunch], [2.05, VP.wide], [2.9, VP.wide], [3.4, VP.idle]], dur: 3.4, rate: 9, outT: .5 },
  roar: { keys: [[0, VP.hunch], [.7, VP.hunch], [.95, VP.wide], [2.6, VP.wide], [3.1, VP.idle]], dur: 3.1, rate: 9, outT: .5 },
  summon: { keys: [[0, VP.slam1], [.3, VP.slam1], [.9, VP.wide], [1.6, VP.wide], [2, VP.idle]], dur: 2, rate: 9, outT: .4 },
  hurt: { keys: [[0, VP.limp], [.2, VP.limp], [.42, VP.idle]], dur: .42, rate: 24 },
  stun: { keys: [[0, VP.limp], [1.6, VP.limp], [2, VP.idle]], dur: 2, rate: 8, outT: .4 },
  swipe: { keys: [[0, VP.swipe0], [.3, VP.swipe0], [.4, VP.swipe1], [.55, VP.swipe1], [.75, VP.idle]], dur: .75, rate: 24 },
  die: { keys: [[0, VP.limp], [9, VP.limp]], dur: 9, hold: true, rate: 7 }
};
VACT.slashL = { ...VACT.slash, keys: VACT.slash.keys.map(([t, p]) => [t, mirror(p)]) };
VACT.castL = { ...VACT.cast, keys: VACT.cast.keys.map(([t, p]) => [t, mirror(p)]) };
