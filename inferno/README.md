# Inferno

Dante's *Inferno*, all 34 cantos, as a world you walk through while an old man tells you the story. It runs in a browser and is written in [Blood](https://github.com/anomalyco/blood) 0.0.28, compiled to WebAssembly.

**[Play it](https://reejacks2.github.io/gale-county/inferno/)**. The first load is about 30 MB. Best with headphones, in the dark.

![The shore of Acheron, Canto III](docs/screenshot.jpg)

On your own computer, run `python3 -m http.server` in this folder and open http://localhost:8000. Opening `index.html` directly won't work, because the page has to fetch its files.

## How it's made

| Part | Where |
|---|---|
| Land, erosion, cloth, fire, monsters, story, hazards, camera and sound beds | Blood, `source/src/` |
| Drawing: light, shadow, fog, skin, hair | `gfx.js` (WebGL 2) |
| Touch, keys, captions, menus and audio | `main.js`, `core.js` |
| Compiled Blood | `engine.js` |
| Scanned surfaces, bodies and recorded movement, packed | `tex/` |
| The spoken story, one file per canto | `audio/` |

## Rebuild

`source/build.sh` compiles the Blood source and rewrites `engine.js` and `poem.json`. It needs Blood 0.0.28, Clang, wasm-ld and Python. In `source/`, `blood test` runs the unit tests, and after a build `node sim.mjs` walks every canto to its end.

`source/assets/` holds the scripts that made `tex/`, and `source/story/` holds the story and the script that recorded it. They're here for reference: their paths point at the original workspace, and the raw scans, body library, motion files and voice model aren't in this repo.

## Credits

- Surfaces, boulders, trees' bark and skies: [Poly Haven](https://polyhaven.com) and [ambientCG](https://ambientcg.com), CC0
- Bodies, skin, hair and eyes: [MakeHuman](http://www.makehumancommunity.org), CC0
- Movement: the data used in this project was obtained from [mocap.cs.cmu.edu](http://mocap.cs.cmu.edu). The database was created with funding from NSF EIA-0196217
- Voice: [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M), a synthetic voice, Apache 2.0
- The story is an original retelling. The poem behind the book icon is Longfellow's translation of 1867, public domain, from Project Gutenberg eBook 1001
