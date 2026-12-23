// Two columns on a wide window (a computer, a big tablet, a phone held sideways): what's being worked on (the
// photo, the collage, the video) on the left as tall as the room there is, and every tool in a column beside it
// (its own scroll if it ever needs one), so the page itself doesn't scroll. Narrow: one column, as on a phone, in
// the same order. Used by the Photo Editor and the other Files tools (styles: .ed-layout in styles.css).
import { el } from '../../lib/dom.js';
import { icon } from '../../lib/icon.js';
import { toPx, uiZoom } from '../../lib/screen-fit.js';

/** At least this wide (CSS px) for two columns. */
export const WIDE_MIN = 760;

/**
 * Put `main` (nodes: the top bar, the stage) and `side` (the tools) in `host`, two columns when wide.
 * `onFit()` runs after each re-fit (redraw a canvas to the new size). → { layout, stop() }.
 */
export function splitLayout(host, main, side, { label = 'Tools', onFit } = {}) {
  const layout = el('div', { class: 'ed-layout' },
    el('div', { class: 'ed-main' }, ...main.filter(Boolean)),
    el('aside', { class: 'ed-side', 'aria-label': label }, ...side.filter(Boolean)));
  host.replaceChildren(layout);
  const fit = () => {
    if (!layout.isConnected) return;
    const wide = layout.clientWidth >= WIDE_MIN;
    layout.classList.toggle('wide', wide);
    if (wide) {
      // (As tall as the room left below it: in a Desk monitor's screen, else the window less what's kept below the
      // page (the view's and the body's bottom padding, which clear the Dock). Measured on the screen, set in the
      // page's pixels.)
      const box = layout.closest('.dscreen');
      const pad = (n) => (n ? parseFloat(getComputedStyle(n).paddingBottom) || 0 : 0);
      const bottom = box ? box.getBoundingClientRect().bottom : innerHeight - (pad(layout.closest('.view')) + pad(document.body)) * uiZoom();
      layout.style.height = `${Math.max(240, Math.floor(toPx(bottom - layout.getBoundingClientRect().top) - (box ? 12 : 0)))}px`;
    } else layout.style.height = '';
    onFit?.();
  };
  const ro = new ResizeObserver(() => fit()); ro.observe(layout);
  requestAnimationFrame(fit);
  return { layout, stop: () => ro.disconnect() };
}

/** The most height a stage can give its canvas: all of it when wide, else `narrow` (a share of the window). */
export function stageRoom(stage, narrow) {
  return stage?.closest('.ed-layout.wide') ? Math.max(160, stage.clientHeight) : narrow;
}

/** A small line-icon button (close, undo, redo…): the words are its accessible name and tooltip. */
export function iconButton(name, label, onclick, extra = {}) {
  return el('button', { type: 'button', class: 'icon-btn', 'aria-label': label, title: label, onclick, ...extra }, icon(name, { size: 18, stroke: 2 }));
}
