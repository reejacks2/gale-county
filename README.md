# Gale County

An open-world 3D game that runs in a browser. Drive, fly, sail and parachute around one county, from a neon beach city to a wind farm on a desert mesa, with traffic, storms, patrol cars, radio and eight story missions.

![Driving out of the city at sunset](docs/screenshot.jpg)

## Play it

There is nothing to install or build.

- **On your computer:** open `index.html` in a browser. If your browser blocks local files, run `python3 -m http.server` in this folder and open http://localhost:8000.
- **As a website, with GitHub Pages:** in the repo, go to **Settings → Pages**. Under **Build and deployment**, set **Source** to **Deploy from a branch**, choose `main` and `/ (root)`, and save. The game will be at `https://<your-username>.github.io/<repo-name>/`.

It needs WebGL 2 and lowers its own detail when frames run slow. Progress is saved in the browser you play in.

## Also in this repo: Inferno

[`inferno/`](inferno/) is a separate game: Dante's *Inferno*, all 34 cantos. [Play it here](https://reejacks2.github.io/gale-county/inferno/).

## Also in this repo: Virgil & Doris

[`virgil-and-doris/`](virgil-and-doris/) is a first-person maze game about two goldendoodles who free the toys from Acorn Corp. [Play it here](https://reejacks2.github.io/gale-county/virgil-and-doris/).

## Controls

| | Keyboard | Touch |
|---|---|---|
| Move or steer | WASD or arrow keys | Left thumb |
| Look | Drag the mouse | Right thumb |
| Run | Shift | Push the stick all the way |
| Get in, get out, use | E or F | Gold button, or Get out |
| Jump, or drift in a car | Space | Jump, Drift |
| Helicopter up, down | Space, C | Up, Down |
| Map, camera, pause | M, V, P | Tap the minimap, or pause |
| Next radio station, horn | R, H | Buttons at top right |

On a phone, turn it sideways. If the screen stays upright, the game turns itself.

## What's in here

| File | What it does |
|---|---|
| `index.html` | The page, the on-screen controls and their styles |
| `src/map.js` | The land: terrain, coast, roads, city blocks, landmarks. No graphics |
| `src/gfx.js` | Rendering: sky, sea, streets, buildings, weather, glow |
| `src/actors.js` | Cars, people, boats and the helicopter |
| `src/audio.js` | Engines, effects and the four radio stations, all synthesized |
| `src/game.js` | Physics, traffic, patrol, missions, map, saving and controls |
| `vendor/` | three.js and the fonts, so the game works offline |

Missions are the `Q` list in `src/game.js`. Roads and landmarks are in `src/map.js`.

## Credits

Built with [three.js](https://threejs.org) r158 (MIT). Fonts: Barlow, Barlow Condensed and Big Shoulders Display (SIL Open Font License 1.1), and Yellowtail (Apache License 2.0). Their license files are in `vendor/`.
