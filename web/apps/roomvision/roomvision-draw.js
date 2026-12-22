// 🛋️ RoomVision: each piece drawn from above as a floorplan shows it (a bed with its pillows, a sofa with its back and
// arms, a stove's burners, a door's swing), as SVG, centred on 0,0, `w` across and `d` deep (plan pixels), its back
// at the top (so at 0° its front faces down the plan). Dining tables show their chairs, pulled out, as a faint ring
// beyond the table: the room they need.

const r2 = (n) => Math.round(n * 10) / 10;
const rect = (x, y, w, h, cls = '', rx = 0) => `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(Math.max(0, w))}" height="${r2(Math.max(0, h))}"${rx ? ` rx="${r2(rx)}"` : ''}${cls ? ` class="${cls}"` : ''}/>`;
const line = (x1, y1, x2, y2, cls = 'rv-line') => `<line x1="${r2(x1)}" y1="${r2(y1)}" x2="${r2(x2)}" y2="${r2(y2)}" class="${cls}"/>`;
const ell = (cx, cy, rx, ry, cls = '') => `<ellipse cx="${r2(cx)}" cy="${r2(cy)}" rx="${r2(Math.max(0, rx))}" ry="${r2(Math.max(0, ry))}"${cls ? ` class="${cls}"` : ''}/>`;

/** The SVG of a shape `w` × `d` (plan pixels), drawn about 0,0. `scale`: plan pixels per inch (for a dining table's chairs). */
export function shapeSVG(shape, w, d, scale = 1) {
  const x0 = -w / 2; const y0 = -d / 2; const m = Math.min(w, d);
  switch (shape) {
    case 'sofa': case 'armchair': {
      const back = d * 0.24; const arm = Math.min(w * 0.14, d * 0.28); const seats = shape === 'armchair' ? 1 : w > d * 2.6 ? 3 : 2;
      const inner = w - arm * 2; let s = rect(x0, y0, w, d, 'rv-body', m * 0.12) + rect(x0 + arm, y0, inner, back, 'rv-part', m * 0.06) + rect(x0, y0, arm, d, 'rv-part', m * 0.1) + rect(x0 + w - arm, y0, arm, d, 'rv-part', m * 0.1);
      for (let i = 1; i < seats; i++) s += line(x0 + arm + (inner * i) / seats, y0 + back, x0 + arm + (inner * i) / seats, y0 + d - d * 0.06);
      return s;
    }
    case 'sectional': {
      const t = d * 0.45; const legW = w * 0.36; const back = Math.min(d, w) * 0.2;
      return `<path d="M${r2(x0)} ${r2(y0)}H${r2(x0 + w)}V${r2(y0 + t)}H${r2(x0 + legW)}V${r2(y0 + d)}H${r2(x0)}Z" class="rv-body"/>`
        + `<path d="M${r2(x0)} ${r2(y0)}H${r2(x0 + w)}V${r2(y0 + back)}H${r2(x0 + back)}V${r2(y0 + d)}H${r2(x0)}Z" class="rv-part"/>`
        + line(x0 + w * 0.62, y0 + back, x0 + w * 0.62, y0 + t) + line(x0 + back, y0 + t + (d - t) * 0.5, x0 + legW, y0 + t + (d - t) * 0.5);
    }
    case 'bed': {
      const head = d * 0.07; const pillows = w > 45 ? 2 : 1; const pw = (w - w * 0.12) / pillows; const ph = d * 0.13;
      let s = rect(x0, y0, w, d, 'rv-body', m * 0.04) + rect(x0, y0, w, head, 'rv-part');
      for (let i = 0; i < pillows; i++) s += rect(x0 + w * 0.06 + i * pw + pw * 0.06, y0 + head + d * 0.03, pw * 0.88, ph, 'rv-soft', ph * 0.3);
      return s + line(x0, y0 + d * 0.38, x0 + w, y0 + d * 0.38) + `<path d="M${r2(x0)} ${r2(y0 + d * 0.38)}L${r2(x0 + w * 0.35)} ${r2(y0 + d * 0.3)}L${r2(x0 + w)} ${r2(y0 + d * 0.38)}" class="rv-line"/>`;
    }
    case 'table': case 'desk': return rect(x0, y0, w, d, 'rv-body', m * 0.04) + rect(x0 + m * 0.08, y0 + m * 0.08, w - m * 0.16, d - m * 0.16, 'rv-inner', m * 0.03);
    case 'round': return ell(0, 0, w / 2, d / 2, 'rv-body') + ell(0, 0, w * 0.36, d * 0.36, 'rv-inner');
    case 'dining': case 'dining-round': {
      // (Chairs, 18" × 20", pulled out from the table: in plan pixels by the plan's scale.)
      const u = scale || 1; const cw = 18 * u; const cd = 20 * u;
      const chair = (cx, cy, rot) => `<g transform="translate(${r2(cx)} ${r2(cy)}) rotate(${rot})">${rect(-cw / 2, -cd / 2, cw, cd, 'rv-ghost', 2 * u)}${line(-cw / 2, -cd / 2 + 4 * u, cw / 2, -cd / 2 + 4 * u, 'rv-ghost-line')}</g>`;
      let c = '';
      if (shape === 'dining-round') { for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; const rr = w / 2 + cd * 0.35; c += chair(Math.sin(a) * rr, -Math.cos(a) * rr, (i * 90 + 180) % 360); } }
      else {
        const per = Math.max(1, Math.floor(w / (24 * u))); const ends = w >= 70 * u;
        for (let i = 0; i < per; i++) { const cx = x0 + (w * (i + 0.5)) / per; c += chair(cx, y0 - cd * 0.35, 180) + chair(cx, y0 + d + cd * 0.35, 0); }
        if (ends) c += chair(x0 - cd * 0.35, 0, 90) + chair(x0 + w + cd * 0.35, 0, 270);
      }
      return c + (shape === 'dining-round' ? ell(0, 0, w / 2, d / 2, 'rv-body') : rect(x0, y0, w, d, 'rv-body', m * 0.04));
    }
    case 'chair': return rect(x0, y0, w, d, 'rv-body', m * 0.15) + rect(x0, y0, w, d * 0.2, 'rv-part', m * 0.1);
    case 'tvstand': return rect(x0, y0, w, d, 'rv-body') + rect(x0 + w * 0.1, y0 + d * 0.2, w * 0.8, d * 0.18, 'rv-dark');
    case 'shelf': case 'dresser': { let s = rect(x0, y0, w, d, 'rv-body'); const n = shape === 'shelf' ? 3 : Math.max(2, Math.round(w / 20)); for (let i = 1; i < n; i++) s += line(x0 + (w * i) / n, y0, x0 + (w * i) / n, y0 + d); return s + line(x0, y0 + d * 0.85, x0 + w, y0 + d * 0.85); }
    case 'wardrobe': return rect(x0, y0, w, d, 'rv-body') + line(0, y0, 0, y0 + d) + line(x0, y0, 0, y0 + d, 'rv-faint') + line(x0 + w, y0, 0, y0 + d, 'rv-faint');
    case 'counter': return rect(x0, y0, w, d, 'rv-body') + line(x0, y0 + d * 0.9, x0 + w, y0 + d * 0.9);
    case 'counter-corner': { const t = Math.min(w, d) * 0.7; return `<path d="M${r2(x0)} ${r2(y0)}H${r2(x0 + w)}V${r2(y0 + t)}H${r2(x0 + t)}V${r2(y0 + d)}H${r2(x0)}Z" class="rv-body"/>`; }
    case 'sink': return rect(x0, y0, w, d, 'rv-body') + rect(x0 + w * 0.18, y0 + d * 0.2, w * 0.64, d * 0.6, 'rv-basin', m * 0.15) + ell(0, y0 + d * 0.12, m * 0.05, m * 0.05, 'rv-dark');
    case 'sink2': return rect(x0, y0, w, d, 'rv-body') + rect(x0 + w * 0.08, y0 + d * 0.2, w * 0.36, d * 0.6, 'rv-basin', m * 0.15) + rect(x0 + w * 0.56, y0 + d * 0.2, w * 0.36, d * 0.6, 'rv-basin', m * 0.15);
    case 'range': { let s = rect(x0, y0, w, d, 'rv-body'); for (const [fx, fy] of [[0.28, 0.32], [0.72, 0.32], [0.28, 0.7], [0.72, 0.7]]) s += ell(x0 + w * fx, y0 + d * fy, m * 0.15, m * 0.15, 'rv-burner'); return s; }
    case 'fridge': return rect(x0, y0, w, d, 'rv-body') + line(x0, y0 + d * 0.85, x0 + w, y0 + d * 0.85) + line(x0 + w * 0.55, y0 + d * 0.85, x0 + w * 0.55, y0 + d);
    case 'appliance': return rect(x0, y0, w, d, 'rv-body') + line(x0, y0 + d * 0.88, x0 + w, y0 + d * 0.88);
    case 'washer': return rect(x0, y0, w, d, 'rv-body') + ell(0, d * 0.06, m * 0.32, m * 0.32, 'rv-basin') + line(x0, y0 + d * 0.18, x0 + w, y0 + d * 0.18);
    case 'tub': return rect(x0, y0, w, d, 'rv-body', m * 0.1) + rect(x0 + m * 0.12, y0 + m * 0.12, w - m * 0.24, d - m * 0.24, 'rv-basin', m * 0.3) + ell(x0 + w * 0.12 + m * 0.1, 0, m * 0.04, m * 0.04, 'rv-dark');
    case 'shower': return rect(x0, y0, w, d, 'rv-basin') + line(x0, y0, x0 + w, y0 + d, 'rv-faint') + line(x0 + w, y0, x0, y0 + d, 'rv-faint') + ell(0, 0, m * 0.05, m * 0.05, 'rv-dark');
    case 'toilet': return rect(x0 + w * 0.05, y0, w * 0.9, d * 0.28, 'rv-body', m * 0.06) + ell(0, y0 + d * 0.62, w * 0.42, d * 0.36, 'rv-body') + ell(0, y0 + d * 0.64, w * 0.28, d * 0.25, 'rv-basin');
    case 'rug': return rect(x0, y0, w, d, 'rv-rug', m * 0.02) + rect(x0 + m * 0.06, y0 + m * 0.06, w - m * 0.12, d - m * 0.12, 'rv-rug-in', m * 0.02);
    case 'plant': { let s = ell(0, 0, w / 2, d / 2, 'rv-pot'); for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; s += ell(Math.cos(a) * w * 0.2, Math.sin(a) * d * 0.2, w * 0.18, d * 0.1, 'rv-leaf'); } return s; }
    case 'door': return `<path d="M${r2(x0)} ${r2(y0 + d)}V${r2(y0)}" class="rv-door"/><path d="M${r2(x0)} ${r2(y0)}A${r2(w)} ${r2(d)} 0 0 1 ${r2(x0 + w)} ${r2(y0 + d)}" class="rv-swing"/><path d="M${r2(x0)} ${r2(y0)}A${r2(w)} ${r2(d)} 0 0 1 ${r2(x0 + w)} ${r2(y0 + d)}L${r2(x0)} ${r2(y0 + d)}Z" class="rv-swing-area"/>`;
    default: return rect(x0, y0, w, d, 'rv-body', m * 0.04) + line(x0, y0, x0 + w, y0 + d, 'rv-faint') + line(x0 + w, y0, x0, y0 + d, 'rv-faint');
  }
}

/** The fill each category's pieces get (a piece's own color overrides it). */
export const CAT_FILL = { living: '#bfdbfe', bedroom: '#ddd6fe', dining: '#fde68a', kitchen: '#e5e7eb', bath: '#a5f3fc', office: '#bbf7d0', laundry: '#fed7aa' };

/** Text made safe inside SVG. */
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
