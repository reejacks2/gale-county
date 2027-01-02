"""Folds the page, the player and the compiled game into ../index.html."""
import base64, pathlib
here = pathlib.Path(__file__).parent
read = lambda f: (here / f).read_text()
wasm = base64.b64encode((here / "game.wasm").read_bytes()).decode()
page = read("web/page.html").replace("/*PLAY*/", read("web/play.js")).replace("/*WASM*/", 'const WASM="' + wasm + '";')
(here.parent / "index.html").write_text(page)
