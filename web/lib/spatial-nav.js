// A TV's remote (and the arrow keys anywhere on the home screen and Dock): ← ↑ → ↓ move to the nearest button or link
// that way, OK/Enter opens it (as a browser does), Back closes a dialog or goes back a screen. On a TV (lib/screen-fit.js
// marks <html data-device="tv">) it works everywhere; elsewhere only among the home screen's tiles and the Dock, so the
// arrow keys still scroll a page, move in a text box or play a game. An app that uses the arrows itself (a game, a
// reader) keeps them: a key it has handled (defaultPrevented) is left alone, as are text boxes, sliders and menus.

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
const DIRS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
/** Keys a TV remote's Back button sends (a browser's own, LG webOS 461, Samsung Tizen 10009). */
const BACK_KEYS = new Set(['BrowserBack', 'GoBack']);
const BACK_CODES = new Set([461, 10009]);

/** Whether `el` can be seen and reached (not hidden, inert, zero-sized or off in a closed dialog). */
function reachable(el) {
  if (el.closest('[hidden], [inert], dialog:not([open])')) return false;
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return false;
  const cs = getComputedStyle(el);
  return cs.visibility !== 'hidden' && cs.display !== 'none';
}

/**
 * The best next stop from `from` (a rect) going `dir` ([dx, dy]) among `rects` ([{ rect }]): one that lies that way,
 * nearest along the way; one in line (the same row or column) first, else the nearest, being off to the side counting
 * three times as much. → its index, or -1.
 */
export function nextStop(from, dir, rects) {
  const [dx, dy] = dir; const cx = from.left + from.width / 2; const cy = from.top + from.height / 2;
  let best = -1; let score = Infinity;
  rects.forEach(({ rect: r }, i) => {
    const ox = r.left + r.width / 2; const oy = r.top + r.height / 2;
    // (That way: past the edge we leave from, a little overlap allowed.)
    const ahead = dx > 0 ? r.left >= from.right - 4 : dx < 0 ? r.right <= from.left + 4 : dy > 0 ? r.top >= from.bottom - 4 : r.bottom <= from.top + 4;
    if (!ahead) return;
    const along = dx ? Math.abs(ox - cx) : Math.abs(oy - cy);
    // (Off to the side: zero while the two overlap across the way.)
    const side = dx ? Math.max(0, Math.max(r.top, from.top) > Math.min(r.bottom, from.bottom) ? Math.min(Math.abs(r.top - from.bottom), Math.abs(from.top - r.bottom)) : 0)
      : Math.max(0, Math.max(r.left, from.left) > Math.min(r.right, from.right) ? Math.min(Math.abs(r.left - from.right), Math.abs(from.left - r.right)) : 0);
    // (Anything in line, the same row or column, comes before anything that's not, however near.)
    const s = (side > 0 ? 1e6 : 0) + along + side * 3;
    if (s < score) { score = s; best = i; }
  });
  return best;
}

/** Start: listen for the arrow keys and Back. Call once. */
export function startSpatialNav(win = window) {
  const doc = win.document;
  const isTv = () => doc.documentElement.dataset.device === 'tv';
  const scopeOf = (el) => (isTv() ? doc : el?.closest('#view-home, #dock, .desk-monitors') ? doc.querySelector('#view-home:not([hidden])') ?? doc : null);
  const onKey = (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const back = BACK_KEYS.has(e.key) || BACK_CODES.has(e.keyCode);
    if (back) {
      if (!isTv()) return;
      e.preventDefault();
      const open = [...doc.querySelectorAll('dialog[open]')].at(-1);
      if (open) open.close(); else win.history.back();
      return;
    }
    const dir = DIRS[e.key]; if (!dir) return;
    const at = doc.activeElement && doc.activeElement !== doc.body ? doc.activeElement : null;
    // (Text boxes and sliders use the arrows themselves; anything else that does says so by handling the key first.)
    if (at?.closest('input:not([type="button"]):not([type="submit"]):not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable], [role="slider"], [data-own-keys]')) return;
    const scope = at ? scopeOf(at) : isTv() ? doc : null; if (!scope) return;
    const box = [...doc.querySelectorAll('dialog[open]')].at(-1) ?? scope;
    const all = [...box.querySelectorAll(FOCUSABLE)].filter((n) => n !== at && reachable(n));
    if (!all.length) return;
    let target;
    if (!at || !box.contains(at)) {
      // (Nothing chosen yet: the first thing on screen, top left.)
      target = all.map((n) => ({ n, r: n.getBoundingClientRect() })).filter(({ r }) => r.bottom > 0 && r.top < win.innerHeight).sort((a, b) => a.r.top - b.r.top || a.r.left - b.r.left)[0]?.n;
    } else {
      const i = nextStop(at.getBoundingClientRect(), dir, all.map((n) => ({ rect: n.getBoundingClientRect() })));
      target = i >= 0 ? all[i] : null;
    }
    if (!target) return;
    e.preventDefault();
    target.focus({ preventScroll: true });
    target.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  };
  win.addEventListener('keydown', onKey);
  return () => win.removeEventListener('keydown', onKey);
}
