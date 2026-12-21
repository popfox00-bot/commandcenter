// 🔤 Text Removal's reading of a photo: its lines of text and their words, found by Tesseract (vendor/tesseract, its
// English model bundled with the app: on the phone, offline). One reader, made the first time and kept.

let reader = null;
async function getReader() {
  if (!reader) {
    reader = (async () => {
      const base = new URL('../../vendor/tesseract/', import.meta.url).href;
      const mod = await import('../../vendor/tesseract/tesseract.esm.min.js');
      const createWorker = mod.createWorker ?? mod.default?.createWorker;
      const wk = await createWorker('eng', 1, { workerPath: `${base}worker.min.js`, corePath: `${base}tesseract-core-simd-lstm.js`, langPath: `${base}lang/`, workerBlobURL: false, gzip: true });
      // (A block of text: each candidate is read on its own, made clean first.)
      await wk.setParameters({ tessedit_pageseg_mode: '6' });
      return wk;
    })();
    reader.catch(() => { reader = null; });
  }
  return reader;
}

/** Done with reading (the tool closed): the reader's memory let go. */
export async function stopReading() { const r = reader; reader = null; try { (await r)?.terminate(); } catch { /* never made */ } }

/** Whether a word read is a word (not noise read off a texture): letters or digits, and read with some confidence. */
export function goodWord(text, conf) {
  const t = String(text ?? '').trim(); const alnum = (t.match(/[\p{L}\p{N}]/gu) ?? []).length;
  if (!alnum) return false;
  if (alnum === 1) return conf >= 88 && /[\p{N}]|^[AIaI]$/u.test(t); // (a lone letter or digit only when sure)
  // (Mostly letters or digits, not a run of punctuation with one letter in it; a short word only when sure.)
  return conf >= (alnum <= 2 ? 80 : alnum === 3 ? 70 : 60) && alnum >= t.length * 0.6;
}

/**
 * The lines of text in `canvas` (the photo, w×h): [{ text, conf, words: [{ text, conf, box: { x0, y0, x1, y1 } }] }]
 * in the photo's pixels, only words that read as words (goodWord). Read at a size that suits it (small photos
 * enlarged, big ones reduced).
 */
export async function readLines(canvas) {
  const w = canvas.width; const h = canvas.height;
  const k = Math.max(w, h) < 1000 ? Math.min(2, 1400 / Math.max(w, h)) : Math.min(1, 2200 / Math.max(w, h));
  let img = canvas;
  if (k !== 1) {
    img = document.createElement('canvas'); img.width = Math.round(w * k); img.height = Math.round(h * k);
    const x = img.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(canvas, 0, 0, img.width, img.height);
  }
  const r = await getReader();
  const { data } = await r.recognize(img, {}, { blocks: true, text: true });
  const out = [];
  for (const b of data.blocks ?? []) for (const p of b.paragraphs ?? []) for (const l of p.lines ?? []) {
    const words = (l.words ?? []).filter((wd) => goodWord(wd.text, wd.confidence) && (wd.bbox.y1 - wd.bbox.y0) / k < h * 0.45)
      .map((wd) => ({ text: wd.text.trim(), conf: wd.confidence, box: { x0: Math.max(0, Math.floor(wd.bbox.x0 / k)), y0: Math.max(0, Math.floor(wd.bbox.y0 / k)), x1: Math.min(w, Math.ceil(wd.bbox.x1 / k)), y1: Math.min(h, Math.ceil(wd.bbox.y1 / k)) } }));
    if (!words.length) continue;
    out.push({ text: words.map((wd) => wd.text).join(' '), conf: words.reduce((a, wd) => a + wd.conf, 0) / words.length, words });
  }
  return out;
}

/**
 * A candidate line checked by reading it (see text-find.js candidateLines): its letters drawn black on white at a
 * size the reader likes (letters ~40 px high), read as a block. Returns the words read as words, in the photo's
 * pixels ([{ text, conf, box }]), or [] when it isn't text.
 */
export async function readCandidate(line, { min = 3 } = {}) {
  // Each kind read alone, then the whole; the words of all the readings together (where two readings overlap, the
  // surer one).
  const parts = [...(line.parts ?? []), line];
  const all = [];
  for (const part of parts) all.push(...await readOne(part, 1, { min }));
  const kept = unclash(all);
  // A long word read surely is text. A short one only if it reads the same again at another size (a shape that
  // merely looks like letters reads as something else each time; text doesn't).
  const alnum = (t) => (t.match(/[\p{L}\p{N}]/gu) ?? []).length;
  const unsure = kept.filter((wd) => !(alnum(wd.text) >= 5 && wd.conf >= 85));
  if (unsure.length) {
    const again = [];
    for (const part of parts) again.push(...await readOne(part, 1.6, { min: 1 }));
    const norm = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
    for (const wd of unsure) {
      const same = again.some((a) => norm(a.text) === norm(wd.text) && overlap(a.box, wd.box) > 0.3);
      if (!same) kept.splice(kept.indexOf(wd), 1);
    }
  }
  const sure = kept.reduce((n, wd) => n + (wd.conf >= 70 ? alnum(wd.text) : 0), 0) >= min;
  if (!sure) return [];
  // Text: the letters of the line that weren't read (a "50%" between two read words, a "4" just after one) go with
  // it, those between the words read and those chained on at either end, a letter's gap at a time.
  const y0 = Math.min(...kept.map((k) => k.box.y0)); const y1 = Math.max(...kept.map((k) => k.box.y1)); const lh = y1 - y0;
  const extra = []; const covered = (b) => kept.some((k) => overlap(k.box, b) > 0.5);
  // (Letter-sized, as the letters read are: not a tray's rim or an edge running on from the line.)
  const inRead = (line.glyphBoxes ?? []).filter((b) => covered(b) || kept.some((k) => b.x0 >= k.box.x0 - 2 && b.x1 <= k.box.x1 + 2)).map((b) => b.y1 - b.y0).sort((a, b) => a - b);
  const hl = inRead.length ? inRead[inRead.length >> 1] : lh * 0.7;
  const gl = (line.glyphBoxes ?? []).filter((b) => { const cy = (b.y0 + b.y1) / 2; const bh = b.y1 - b.y0; return cy >= y0 - lh * 0.3 && cy <= y1 + lh * 0.3 && !covered(b) && bh >= hl * 0.3 && bh <= hl * 1.5 && b.x1 - b.x0 <= hl * 2.5; }).sort((a, b) => a.x0 - b.x0);
  let lo = Math.min(...kept.map((k) => k.box.x0)); let hi = Math.max(...kept.map((k) => k.box.x1));
  for (const b of gl) if (b.x0 >= lo && b.x1 <= hi) extra.push(b);
  for (const b of gl) if (b.x0 >= hi && b.x0 - hi <= lh * 1.2) { extra.push(b); hi = b.x1; }
  for (const b of [...gl].reverse()) if (b.x1 <= lo && lo - b.x1 <= lh * 1.2) { extra.push(b); lo = b.x0; }
  return [...kept, ...extra.map((b) => ({ text: '', conf: 0, extra: true, box: { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 }, kind: null, src: line }))].sort((a, b) => a.box.x0 - b.box.x0);
}

/** How much two boxes overlap, as a share of the smaller. */
function overlap(a, b) { const ix = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0); const iy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0); return ix > 0 && iy > 0 ? (ix * iy) / Math.min((a.x1 - a.x0) * (a.y1 - a.y0), (b.x1 - b.x0) * (b.y1 - b.y0)) : 0; }

/** Words of several readings as one: where two overlap, the surer. */
function unclash(all) {
  const kept = [];
  for (const wd of [...all].sort((a, b) => b.conf - a.conf)) if (!kept.some((k) => overlap(k.box, wd.box) > 0.3)) kept.push(wd);
  return kept;
}

async function readOne(line, zoom = 1, { min = 3 } = {}) {
  const { box, seed } = line; const bw = box.x1 - box.x0; const bh = box.y1 - box.y0;
  const k = Math.max(0.5, Math.min(6, (40 * zoom) / Math.max(4, line.hMed))); const pad = 16;
  const c = document.createElement('canvas'); c.width = Math.round(bw * k) + pad * 2; c.height = Math.round(bh * k) + pad * 2;
  const small = document.createElement('canvas'); small.width = bw; small.height = bh;
  const sx = small.getContext('2d'); const d = sx.createImageData(bw, bh);
  for (let i = 0; i < bw * bh; i++) { const v = seed[i] ? 0 : 255; d.data[i * 4] = v; d.data[i * 4 + 1] = v; d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; }
  sx.putImageData(d, 0, 0);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(small, pad, pad, c.width - pad * 2, c.height - pad * 2);
  const r = await getReader();
  const { data } = await r.recognize(c, {}, { blocks: true, text: false });
  const words = [];
  const toPhoto = (tb) => ({ x0: Math.max(0, Math.floor(box.x0 + (tb.x0 - pad) / k)), y0: Math.max(0, Math.floor(box.y0 + (tb.y0 - pad) / k)), x1: Math.ceil(box.x0 + (tb.x1 - pad) / k), y1: Math.ceil(box.y0 + (tb.y1 - pad) / k) });
  for (const b of data.blocks ?? []) for (const p of b.paragraphs ?? []) for (const l of p.lines ?? []) for (const wd of l.words ?? []) {
    if (goodWord(wd.text, wd.confidence)) { words.push({ text: wd.text.trim(), conf: wd.confidence, box: toPhoto(wd.bbox) }); continue; }
    // (A word with a misread mark glued in, "SALE+«50%": its runs of letters read with confidence, each a word.)
    let run = [];
    const flush = () => { const al = run.filter((y) => /[\p{L}\p{N}]/u.test(y.text)).length; if (al >= 3) { const conf = run.reduce((a, y) => a + y.confidence, 0) / run.length; words.push({ text: run.map((y) => y.text).join(''), conf, box: toPhoto({ x0: Math.min(...run.map((y) => y.bbox.x0)), y0: Math.min(...run.map((y) => y.bbox.y0)), x1: Math.max(...run.map((y) => y.bbox.x1)), y1: Math.max(...run.map((y) => y.bbox.y1)) }) }); } run = []; };
    for (const y of wd.symbols ?? []) { if (y.confidence >= 80 && /^[\p{L}\p{N}%&@#$€£!?'.,-]$/u.test(y.text)) run.push(y); else flush(); }
    flush();
  }
  // (Text: at least three letters or digits read surely, all told.)
  const sure = words.reduce((n, wd) => n + (wd.conf >= 70 ? (wd.text.match(/[\p{L}\p{N}]/gu) ?? []).length : 0), 0) >= min;
  for (const wd of words) { wd.kind = line.kind ?? null; wd.src = line; }
  // (A word's box is about its letters' height: one far taller was read off some big shape, not text.)
  for (let i = words.length - 1; i >= 0; i--) if (words[i].box.y1 - words[i].box.y0 > Math.max(8, line.hMed) * 2.6) words.splice(i, 1);
  return sure ? words : [];
}

/** What a line (its letters, as found) reads as, if anything: the words, however sure (for a label). */
export async function readAs(line) {
  const all = [];
  for (const part of [...(line.parts ?? []), line]) all.push(...await readOne(part, 1, { min: 1 }));
  return unclash(all).sort((a, b) => a.box.x0 - b.box.x0).map((wd) => wd.text).join(' ');
}
