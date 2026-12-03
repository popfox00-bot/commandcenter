// Garage → the 3D car: a simple sedan (its body lofted from cross-sections along its length, four wheels), drawn on a
// canvas with flat shading, see-through so the parts inside show as dots. Drag to turn it, pinch (or the wheel, or
// + −) to zoom; tap a dot for the part; find a part and the view turns to it and marks it. No libraries.

/** The body: [{ pts: [[x, y, z]…] (a face), color }]: lofted sections from the back (x −2.3) to the front (2.3). */
export function carMesh(color = '#2c4a6e') {
  const faces = []; const N = 26; const L = 2.3;
  // (The roof line along the length: trunk, rear glass, roof, windshield, hood, nose.)
  const top = (x) => (x < -1.75 ? 0.98 : x < -0.95 ? 0.98 + ((x + 1.75) / 0.8) * 0.47 : x < 0.35 ? 1.45 : x < 1.15 ? 1.45 - ((x - 0.35) / 0.8) * 0.5 : 0.95 - ((x - 1.15) / 1.15) * 0.2);
  const half = (x) => 0.93 * (1 - Math.pow(Math.abs(x) / (L + 0.12), 6) * 0.35);
  const cabin = (x) => x > -1.2 && x < 0.8;
  const ring = (x) => { const w = half(x); const t = top(x); const wr = cabin(x) ? Math.min(w * 0.78, 0.72) : w * 0.9; return [[-w, 0.2], [-w, 0.72], [-w * 0.95, 0.9], [-wr, t], [wr, t], [w * 0.95, 0.9], [w, 0.72], [w, 0.2]].map(([z, y]) => [x, y, z]); };
  const rings = []; for (let i = 0; i <= N; i++) rings.push(ring(-L + (2 * L * i) / N));
  const glass = '#9fb7c9';
  for (let i = 0; i < N; i++) {
    const a = rings[i]; const b = rings[i + 1]; const xm = (a[0][0] + b[0][0]) / 2;
    for (let k = 0; k < a.length; k++) {
      const k2 = (k + 1) % a.length; if (k === a.length - 1) continue; // (the underside left open: you look in from below)
      const isGlass = cabin(xm) && (k === 2 || k === 4) || (k === 3 && (xm > 0.35 && xm < 1.15 || xm > -1.75 && xm < -0.95));
      faces.push({ pts: [a[k], b[k], b[k2], a[k2]], color: isGlass ? glass : color, glass: isGlass });
    }
  }
  faces.push({ pts: [...rings[0]].reverse(), color }); faces.push({ pts: rings[N], color });
  // Wheels: a dark disc each side of each, and the tread.
  for (const wx of [-1.39, 1.39]) for (const side of [-1, 1]) {
    const z0 = side * 0.78; const z1 = side * 0.99; const S = 14; const r = 0.33;
    const p = (i, z) => [wx + r * Math.cos((2 * Math.PI * i) / S), 0.33 + r * Math.sin((2 * Math.PI * i) / S), z];
    faces.push({ pts: Array.from({ length: S }, (_, i) => p(i, z1)), color: '#1d1f22', wheel: true });
    for (let i = 0; i < S; i++) faces.push({ pts: [p(i, z0), p(i + 1, z0), p(i + 1, z1), p(i, z1)], color: '#2a2c30', wheel: true });
  }
  return faces;
}

/** A camera: turned `yaw` (around the up axis) and `pitch`, `zoom` (pixels a unit), centred in a w × h view. */
export function projector({ yaw = -0.7, pitch = 0.42, zoom = 70 }, w, h) {
  const cy = Math.cos(yaw); const sy = Math.sin(yaw); const cp = Math.cos(pitch); const sp = Math.sin(pitch);
  return ([x, y, z]) => {
    const yy = y - 0.7; // (turn around the middle of the car)
    const x1 = x * cy - z * sy; const z1 = x * sy + z * cy;
    const y2 = yy * cp - z1 * sp; const z2 = yy * sp + z1 * cp;
    return [w / 2 + x1 * zoom, h / 2 - y2 * zoom, z2];
  };
}
/** The part whose dot is nearest the point (within `r` px), or null. `parts`: [{ pos }]; `proj` from projector(). */
export function pick(parts, proj, px, py, r = 24) {
  let best = null; let bd = r * r;
  for (const p of parts) { const [x, y] = proj(p.pos); const d = (x - px) ** 2 + (y - py) ** 2; if (d < bd) { bd = d; best = p; } }
  return best;
}
/** The yaw that turns a point toward the viewer (its side of the car facing you). */
// (Depth grows toward the viewer: x·sin(yaw) + z·cos(yaw) at no pitch, largest when (sin, cos) points at (x, z). A part on
// a side is seen mostly from that side; one down the middle from its end, at an angle.)
export const yawToward = ([x, , z]) => Math.atan2(x * 0.6, Math.abs(z) < 0.2 ? 0.7 : z + Math.sign(z) * 0.3);

/**
 * The viewer in `canvas`: { draw, select(part), zoomBy(f), setSeeThrough(on), destroy }. `parts`: [{ id, name, pos }];
 * `onPick(part)` when a dot is tapped.
 */
export function carViewer(canvas, { color, parts, onPick = () => {} }) {
  const ctx = canvas.getContext('2d'); const mesh = carMesh(color);
  const cam = { yaw: -0.7, pitch: 0.42, zoom: 70 }; let selected = null; let seeThrough = true; let pulse = 0; let raf = 0;
  const light = [0.4, 0.8, 0.45]; const ln = Math.hypot(...light); const L = light.map((v) => v / ln);
  const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16); const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(Math.min(255, v * f))); return `rgb(${c.join(',')})`; };
  function size() { const r = canvas.getBoundingClientRect(); const dpr = Math.min(2, window.devicePixelRatio || 1); const w = Math.max(200, Math.round(r.width)); const h = Math.max(160, Math.round(r.height)); if (canvas.width !== w * dpr) { canvas.width = w * dpr; canvas.height = h * dpr; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); return [w, h]; }
  function draw() {
    const [w, h] = size(); const proj = projector(cam, w, h);
    ctx.clearRect(0, 0, w, h);
    // (The ground's shadow.)
    ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.beginPath(); const g = [[-2.4, 0, -1.05], [2.4, 0, -1.05], [2.4, 0, 1.05], [-2.4, 0, 1.05]].map(proj); ctx.moveTo(g[0][0], g[0][1]); for (const p of g.slice(1)) ctx.lineTo(p[0], p[1]); ctx.fill();
    const drawn = mesh.map((f) => { const pts = f.pts.map(proj); const depth = pts.reduce((s, p) => s + p[2], 0) / pts.length;
      const a = f.pts[0]; const b = f.pts[1]; const c = f.pts[2]; const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const nl = Math.hypot(...n) || 1;
      const lit = 0.55 + 0.45 * Math.abs((n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) / nl);
      return { f, pts, depth, lit }; }).sort((p, q) => p.depth - q.depth);
    for (const { f, pts, lit } of drawn) {
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]); ctx.closePath();
      ctx.globalAlpha = seeThrough && !f.wheel ? (f.glass ? 0.25 : 0.42) : 1; ctx.fillStyle = shade(f.color, lit); ctx.fill();
      ctx.globalAlpha = seeThrough ? 0.35 : 0.6; ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 0.5; ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // The parts: a dot each (the chosen one large, pulsing, named).
    const dots = parts.map((p) => ({ p, at: proj(p.pos) })).sort((a, b) => a.at[2] - b.at[2]);
    for (const { p, at } of dots) {
      const on = selected?.id === p.id; const r = on ? 9 + 3 * Math.sin(pulse) : 5.5;
      ctx.beginPath(); ctx.arc(at[0], at[1], r, 0, Math.PI * 2); ctx.fillStyle = on ? '#ff3b30' : '#ffcc00'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = on ? '#fff' : 'rgba(0,0,0,.6)'; ctx.stroke();
      if (on) { ctx.font = '600 13px system-ui, sans-serif'; const tw = ctx.measureText(p.name).width; const x = Math.min(w - tw - 12, Math.max(6, at[0] + 14)); const y = Math.max(18, at[1] - 12); ctx.fillStyle = 'rgba(0,0,0,.75)'; ctx.fillRect(x - 5, y - 14, tw + 10, 20); ctx.fillStyle = '#fff'; ctx.fillText(p.name, x, y); }
    }
  }
  function animate() { cancelAnimationFrame(raf); let n = 0; const step = () => { pulse += 0.25; draw(); if (++n < 48 && selected) raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); }
  // ---- touch: one finger turns, two pinch; a tap picks ----
  const ptrs = new Map(); let start = null; let moved = false; let pinch = null;
  const onDown = (e) => { canvas.setPointerCapture?.(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); moved = false; start = { x: e.clientX, y: e.clientY, yaw: cam.yaw, pitch: cam.pitch }; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), zoom: cam.zoom }; } };
  const onMove = (e) => {
    if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 2 && pinch) { const [a, b] = [...ptrs.values()]; cam.zoom = Math.max(30, Math.min(260, pinch.zoom * (Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d))); moved = true; draw(); return; }
    const dx = e.clientX - start.x; const dy = e.clientY - start.y; if (Math.hypot(dx, dy) > 6) moved = true;
    if (moved) { cam.yaw = start.yaw + dx * 0.01; cam.pitch = Math.max(-0.2, Math.min(1.35, start.pitch + dy * 0.01)); draw(); }
  };
  const onUp = (e) => {
    const was = ptrs.has(e.pointerId); ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (!was || ptrs.size) return;
    if (!moved) { const r = canvas.getBoundingClientRect(); const [w, h] = [r.width, r.height]; const p = pick(parts, projector(cam, w, h), e.clientX - r.left, e.clientY - r.top); if (p) { selected = p; onPick(p); animate(); } }
  };
  const onWheel = (e) => { e.preventDefault(); cam.zoom = Math.max(30, Math.min(260, cam.zoom * (e.deltaY < 0 ? 1.1 : 0.9))); draw(); };
  canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onMove); canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', onUp); canvas.addEventListener('wheel', onWheel, { passive: false });
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => draw()) : null; ro?.observe(canvas);
  draw();
  return {
    draw,
    /** A part chosen (from a search, or the list): the view turned to it, zoomed in, marked. */
    select(part) { selected = part; if (part) { cam.yaw = yawToward(part.pos); cam.pitch = part.pos[1] < 0.5 ? 0.15 : 0.55; cam.zoom = Math.max(cam.zoom, 95); } animate(); },
    zoomBy(f) { cam.zoom = Math.max(30, Math.min(260, cam.zoom * f)); draw(); },
    setSeeThrough(on) { seeThrough = on; draw(); },
    get camera() { return { ...cam }; },
    get selected() { return selected; },
    destroy() { cancelAnimationFrame(raf); ro?.disconnect(); },
  };
}
