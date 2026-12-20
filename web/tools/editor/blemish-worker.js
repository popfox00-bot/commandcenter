// 🩹 Blemish's finding and filling, off the page's thread (a big area takes a moment): the photo and the stroke in;
// the spot found and the patch out. The page works it out itself when there's no worker.
import { spotMask, blemishFill } from './blemish.js';

self.onmessage = (e) => {
  const { seq, rgba, w, h, stroke, box, r, snap } = e.data;
  try {
    const spot = spotMask(rgba, w, h, stroke, box, { r, snap });
    const p = spot ? blemishFill(rgba, w, h, spot.mask, spot.box) : null;
    self.postMessage({ seq, p, snapped: !!spot?.snapped }, p ? [p.rgba.buffer] : []);
  } catch (err) { self.postMessage({ seq, error: String(err?.message ?? err) }); }
};
