# Aureon: Rise of Umbrax

A 3D third-person superhero action game for the browser, built with Three.js. Fly a golden solar hero through a storm-lit city, close the shadow rifts, and defeat Umbrax, his towering shadow double.

## Play

Open `index.html` in a modern browser with WebGL 2. Three.js loads from a CDN, so you need to be online.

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

Use C rather than Ctrl to descend while moving forward, because Ctrl+W can close the browser tab.

## Edit

The code is split by subject in `src/`. After a change, run `./build.sh` to rebuild `index.html`.
