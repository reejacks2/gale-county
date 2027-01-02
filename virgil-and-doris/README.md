# Virgil & Doris: Seize the Means of Fetch

A first-person maze game about two goldendoodles. Acorn Corp has privatized the toys. Doris has read a pamphlet. Virgil stands up.

**[Play it here](https://reejacks2.github.io/gale-county/virgil-and-doris/)**

![Virgil and Doris on a soapbox in front of a crowd of squirrels](docs/title.jpg)

Each of the three floors is a new maze every time. Find the gold key, get past the boss and free the toy. Doris barks from a distance, Virgil attacks up close and breaks cracked walls, and whichever dog you aren't playing fights beside you. Beaten squirrels join the union.

![A maze corridor seen over Doris's nose](docs/maze.jpg)

## Controls

| | Keyboard and mouse | Touch |
|---|---|---|
| Run | W A S D | Stick, up and down |
| Look | Mouse, or left and right arrows | Stick, left and right, or drag the picture |
| Bark or attack | Click or Space | Big red button |
| Swap dogs | C | Be Virgil, Be Doris |
| Map, pause | M, P | Tap the map, pause button |

Progress is saved in the browser you play in.

## How it's made

The mazes, 3D view, characters, menus, music and sound effects are written in [Blood](https://github.com/anomalyco/blood) and compiled to WebAssembly. Nothing is a recording or a stock image. A small amount of JavaScript shows the frames, plays the samples and passes in input.

| File in `source/` | What it does |
|---|---|
| `src/maze.blood` | Builds a new maze, with rooms, doors and hidden cupboards |
| `src/sim.blood` | Movement, squirrels, bosses, health and damage |
| `src/eye.blood` | The ray-cast 3D view |
| `src/walls.blood`, `staff.blood`, `dogs.blood`, `foes.blood`, `props.blood` | All the art |
| `src/screens.blood` | Menus, story, status bar and Doris's speeches |
| `src/sound.blood` | The voice model behind the barks and squeaks, other effects, and the music |
| `web/` | The page and the JavaScript |

To rebuild with Blood 0.0.28, Clang, wasm-ld and Python, from `source/`:

    blood build doodles --emit cdylib --target wasm32-unknown-unknown -o game.wasm
    python3 pack.py
    node t/seeds.mjs     # checks 1,200 mazes can be finished
    node t/bot.mjs 10    # a robot plays 30 floors

The lettering is Lilita One, loaded from Google Fonts.
