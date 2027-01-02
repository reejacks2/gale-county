// The thin line between Blood and the browser: replays Blood's pen strokes, plays its sound, passes it touches and keys.
const hex = (v) => "#" + (v >>> 0).toString(16).padStart(6, "0");
const rgba = (v, a) => a >= 1 ? hex(v) : `rgba(${v >> 16 & 255},${v >> 8 & 255},${v & 255},${a})`;
function replay(c, b, n, on, font) {
  let i = 0; const after = []; // sounds wait: making one can move Blood's memory, which would empty b
  while (i < n) {
    switch (b[i++]) {
      case 1: c.beginPath(); break;
      case 2: c.moveTo(b[i], b[i + 1]); i += 2; break;
      case 3: c.lineTo(b[i], b[i + 1]); i += 2; break;
      case 4: c.quadraticCurveTo(b[i], b[i + 1], b[i + 2], b[i + 3]); i += 4; break;
      case 5: c.bezierCurveTo(b[i], b[i + 1], b[i + 2], b[i + 3], b[i + 4], b[i + 5]); i += 6; break;
      case 6: c.ellipse(b[i], b[i + 1], Math.max(0, b[i + 2]), Math.max(0, b[i + 3]), b[i + 4], b[i + 5], b[i + 6]); i += 7; break;
      case 7: c.closePath(); break;
      case 8: c.fillStyle = rgba(b[i], b[i + 1]); c.fill(); i += 2; break;
      case 9: c.strokeStyle = rgba(b[i], b[i + 1]); c.lineWidth = b[i + 2]; c.stroke(); i += 3; break;
      case 10: b[i + 4] ? c.roundRect(b[i], b[i + 1], b[i + 2], b[i + 3], b[i + 4]) : c.rect(b[i], b[i + 1], b[i + 2], b[i + 3]); i += 5; break;
      case 11: c.save(); break;
      case 12: c.restore(); break;
      case 13: c.translate(b[i], b[i + 1]); i += 2; break;
      case 14: c.scale(b[i], b[i + 1]); i += 2; break;
      case 15: c.rotate(b[i++]); break;
      case 16: {
        const [x, y, size, al, col, edge, ew, mw, len] = b.subarray(i, i + 9); i += 9;
        const s = String.fromCharCode(...b.subarray(i, i + len)); i += len;
        c.font = `${size}px ${font}`; c.textAlign = al ? al === 1 ? "center" : "right" : "left"; c.textBaseline = "alphabetic";
        if (mw > 0) { const w = c.measureText(s).width; if (w > mw) c.font = `${size * mw / w}px ${font}`; }
        if (ew > 0) { c.strokeStyle = hex(edge); c.lineWidth = ew; c.strokeText(s, x, y); }
        c.fillStyle = hex(col); c.fillText(s, x, y); break;
      }
      case 17: { const g = c.createLinearGradient(b[i], b[i + 1], b[i + 2], b[i + 3]); g.addColorStop(0, hex(b[i + 4])); g.addColorStop(1, hex(b[i + 5])); c.fillStyle = g; c.fill(); i += 6; break; }
      case 18: { const [x, y, r, a, col] = b.subarray(i, i + 5); i += 5; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); break; }
      case 19: c.clip(); break;
      case 20: after.push(["sound", b[i++]]); break;
      case 21: after.push(["music", b[i++]]); break;
      case 22: after.push(["keep", b[i++]]); break;
      case 24: on.view(c, b[i], b[i + 1], b[i + 2], b[i + 3]); i += 4; break;
      case 23: c.globalAlpha = b[i++]; break;
      default: throw new Error("pen lost its place at " + i);
    }
  }
  for (const [k, v] of after) on[k](v);
}
