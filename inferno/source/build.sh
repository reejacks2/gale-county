#!/bin/sh
# Rebuild the game from source. Needs Blood 0.0.28, Clang and wasm-ld on the PATH.
set -e
cd "$(dirname "$0")"
blood build inferno --cdylib --target wasm32-unknown-unknown -o inferno.wasm
python3 - <<'P'
import base64;open('../engine.js','w').write('// The game itself, written in Blood and compiled to WebAssembly.\nwindow.BLOOD="'+base64.b64encode(open('inferno.wasm','rb').read()).decode()+'";\n')
P
python3 data.py > /dev/null
echo "Built. Serve the inferno folder and open index.html."
