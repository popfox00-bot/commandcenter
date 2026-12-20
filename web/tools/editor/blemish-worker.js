// 🩹 Blemish's and 🔤 Text Removal's filling, off the page's thread (a big area takes a moment). The page works it out
// itself when there's no worker.
// - { stroke, box, r, snap }: Blemish. The spot in the stroke found and filled: the patch out.
// - { many: [{ local, box }] }: Text Removal. Each area (a line's letters, as a mask over its box) filled in turn, each
//   from the photo with those before it already filled: the patches out, in order.
import { spotMask, blemishFill } from './blemish.js';

self.onmessage = (e) => {
  const { seq, rgba, w, h } = e.data;
  try {
    if (e.data.many) {
      const px = rgba; const out = [];
      for (const { local, box } of e.data.many) {
        const mask = new Uint8Array(w * h); const bw = box.x1 - box.x0;
        for (let y = box.y0; y < box.y1; y++) mask.set(local.subarray((y - box.y0) * bw, (y - box.y0 + 1) * bw), y * w + box.x0);
        const p = blemishFill(px, w, h, mask, box);
        if (!p) { out.push(null); continue; }
        // (Into the photo, so the next fills from it as it now is.)
        for (let y = 0; y < p.ph; y++) for (let x = 0; x < p.pw; x++) { const k = (y * p.pw + x) * 4; if (!p.rgba[k + 3]) continue; const i = ((p.y0 + y) * w + p.x0 + x) * 4; px[i] = p.rgba[k]; px[i + 1] = p.rgba[k + 1]; px[i + 2] = p.rgba[k + 2]; }
        out.push(p);
      }
      self.postMessage({ seq, patches: out }, out.filter(Boolean).map((p) => p.rgba.buffer));
      return;
    }
    const { stroke, box, r, snap } = e.data;
    const spot = spotMask(rgba, w, h, stroke, box, { r, snap });
    const p = spot ? blemishFill(rgba, w, h, spot.mask, spot.box) : null;
    self.postMessage({ seq, p, snapped: !!spot?.snapped }, p ? [p.rgba.buffer] : []);
  } catch (err) { self.postMessage({ seq, error: String(err?.message ?? err) }); }
};
