# Aureon: Rise of Umbrax

A 3D third-person superhero action game for the browser, built with Three.js. Fly a golden solar hero through a storm-lit city, close the shadow rifts, and defeat Umbrax, his towering shadow double.

## Play

Open `index.html` in a modern browser with WebGL 2. Three.js loads from a CDN, so you need to be online, except in the installed game.

## Install it

On the [live page](https://claudejatin1.github.io/sentry/), choose **Install app** or **Add to Home screen** in the browser menu. On an iPhone use Share, then *Add to Home Screen*. The game gets its own icon, opens full screen and works offline.

`manifest.webmanifest`, `icons/` and `sw.js` make this work. `sw.js` fetches new files whenever there is a connection, so it needs no change when the game is updated.

## Controls

| Action | Desktop | Touch |
| --- | --- | --- |
| Move | W A S D | Left stick |
| Look | Mouse | Drag the right side |
| Energy blast | Left click | Blast |
| Super punch | Q or middle click | Punch |
| Fly | F | Fly |
| Jump or climb | Space | Up |
| Descend | C or Ctrl | Down |
| Dash, hold to boost | Shift | Dash |
| Solar explosion | E | Solar |
| Power surge | R | Power |
| Lock on | Right click or Tab | Lock |
| Pause | Esc or P | Pause button |

### Play as Umbrax

Choose **Play as Umbrax** on the title screen to tear the empty city down. Felled buildings unlock new powers, and at 48 Aureon arrives to stop you. After the ending you can keep destroying freely.

| Power | Desktop | Touch | Unlocks at |
| --- | --- | --- | --- |
| Shadow bolts | Left click | Blast | Start |
| Claw, third hit slams | Q or middle click | Claw | Start |
| Dash through buildings | Shift | Dash | Start |
| Earthquake | G | Quake | 2 buildings |
| Dark eruption | E | Erupt | 9 buildings |
| Singularity | R | Hole | 18 buildings |
| Skyfall | T | Storm | 30 buildings |

Use C rather than Ctrl to descend while moving forward, because Ctrl+W can close the browser tab.

## Edit

The code is split by subject in `src/`. After a change, run `./build.sh` to rebuild `index.html`.
