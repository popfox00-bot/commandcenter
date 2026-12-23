// The screen it's on, fitted automatically (no setting): phones upright or sideways, tablets, computers, big monitors
// and TVs. Big screens (a 4K monitor at 100%, a TV) get the whole interface scaled up so it reads as it would on an
// ordinary computer, and a TV a step more (it's seen from the couch). The page is marked for CSS too:
// <html data-device="phone|tablet|desktop|tv" data-orient="portrait|landscape" data-short> (short: a phone sideways,
// little height).
//
// Scaling uses CSS zoom on <html>. Under it, getBoundingClientRect(), clientX/Y and innerWidth/Height are in screen
// pixels while sizes set in CSS are in the page's own (zoomed) pixels: code that turns a measurement into a size
// passes it through toPx() first.

let zoom = 1;

/** The zoom for a screen of w × h CSS pixels: 1 up to about 2000 × 1100; more, in quarter steps, up to 2.5. */
export function zoomFor(w, h, { tv = false } = {}) {
  let z = Math.floor(Math.min(w / 1700, h / 1000) * 4) / 4;
  if (tv) z = Math.max(z, 1) * 1.25;
  return Math.min(2.5, Math.max(1, z));
}

/** What kind of screen: a phone, a tablet, a computer or a TV. */
export function deviceOf(w, h, { coarse = false, fine = true, touch = false, hover = true } = {}) {
  const short = Math.min(w, h);
  if (!touch && !fine && !hover && w >= 900) return 'tv'; // (a remote: no mouse, no touch, nothing hovers)
  if (touch || coarse) return short < 600 ? 'phone' : 'tablet';
  return 'desktop';
}

/** The current zoom (1 unless the screen is big or a TV). */
export const uiZoom = () => zoom;

/** A length measured on the screen (a rect, a pointer, innerHeight) in the page's own pixels, to set as a size. */
export const toPx = (v) => v / zoom;

/** Watch the screen and keep <html> fitted to it. Call once, at start. */
export function startScreenFit(win = window) {
  const doc = win.document.documentElement;
  const mq = (q) => win.matchMedia?.(q).matches ?? false;
  const apply = () => {
    const w = win.innerWidth; const h = win.innerHeight;
    const touch = (win.navigator.maxTouchPoints || 0) > 0;
    const device = deviceOf(w, h, { coarse: mq('(pointer: coarse)'), fine: mq('(pointer: fine)'), touch, hover: mq('(hover: hover)') });
    const z = device === 'phone' || device === 'tablet' ? 1 : zoomFor(w, h, { tv: device === 'tv' });
    doc.dataset.device = device;
    doc.dataset.orient = w > h ? 'landscape' : 'portrait';
    doc.toggleAttribute('data-short', h < 520 && w > h);
    if (z !== zoom) {
      zoom = z; doc.style.zoom = z === 1 ? '' : String(z);
      // (Viewport units would count the screen's pixels, not the page's: the CSS uses these instead (var(--vh, 1vh)…).)
      for (const u of ['vh', 'dvh', 'svh', 'lvh', 'vw', 'dvw', 'svw', 'lvw']) { if (z === 1) doc.style.removeProperty(`--${u}`); else doc.style.setProperty(`--${u}`, `calc(1${u} / ${z})`); }
    }
  };
  apply();
  win.addEventListener('resize', apply);
  win.addEventListener('orientationchange', apply);
  return () => { win.removeEventListener('resize', apply); win.removeEventListener('orientationchange', apply); };
}
