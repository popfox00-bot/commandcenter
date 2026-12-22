// 🔗 Links from screenshots: a screenshot (of a site's address bar, a page, a notes app, a message) read on the phone
// (Tesseract, bundled with the app: offline), and every full link in it found, each to be added on its own.
//
// Reading text isn't perfect, and links are hard for it: they wrap onto the next line, and their dots, slashes and
// letters are easily misread. So: a link that runs to the end of a line and goes on at the start of the next (its rest
// has no spaces and looks like an address's: slashes, ?, =, - or a mix of letters and digits) is joined up again;
// spaces read into it around its dots and slashes are taken out; "http5://", "htps//", "https:/", "hxxps" and the like
// are put right; a link the screenshot cut short ("…") is said to be. Links are found with or without https:// (a bare
// "site.com/page" counts when it ends in a known domain ending).

let reader = null;
async function getReader() {
  if (!reader) {
    reader = (async () => {
      const base = new URL('../../vendor/tesseract/', import.meta.url).href;
      const mod = await import('../../vendor/tesseract/tesseract.esm.min.js');
      const createWorker = mod.createWorker ?? mod.default?.createWorker;
      const wk = await createWorker('eng', 1, { workerPath: `${base}worker.min.js`, corePath: `${base}tesseract-core-simd-lstm.js`, langPath: `${base}lang/`, workerBlobURL: false, gzip: true });
      // (A screenshot: columns, paragraphs, lines, found as a page is.)
      await wk.setParameters({ tessedit_pageseg_mode: '3', preserve_interword_spaces: '1' });
      return wk;
    })();
    reader.catch(() => { reader = null; });
  }
  return reader;
}
/** Done reading (the screen closed): the reader's memory let go. */
export async function stopReading() { const r = reader; reader = null; try { (await r)?.terminate(); } catch { /* never made */ } }

/**
 * A screenshot read: its lines, top to bottom, each { text, box } in the picture's pixels, and the picture (a canvas)
 * to crop from. Small pictures are read enlarged; big ones as they are (up to 2600 px).
 */
export async function readScreenshot(file) {
  const bmp = await createImageBitmap(file);
  const k = Math.max(bmp.width, bmp.height) < 1400 ? Math.min(2.5, 1800 / Math.max(bmp.width, bmp.height)) : Math.min(1, 2600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
  const r = await getReader();
  const { data } = await r.recognize(c, {}, { blocks: true, text: false });
  const lines = [];
  for (const b of data.blocks ?? []) for (const p of b.paragraphs ?? []) for (const l of p.lines ?? []) {
    const text = (l.words ?? []).map((w) => w.text).join(' ').trim();
    if (text) lines.push({ text, box: l.bbox, right: l.bbox.x1 / c.width });
  }
  return { lines, canvas: c };
}

// Domain endings a bare address can end in (with https:// any ending counts).
const TLDS = new Set(('com org net edu gov io co ai app dev me tv us uk ca au de fr es it nl se no dk fi pl ru jp cn in br mx ar ch at be ie nz za kr tw hk sg '
  + 'info biz xyz site online store shop blog news live link page club top pro art design tech cloud media video music games fm ly gg to cc ws '
  + 'gl so sh vc tk ml ga cf eu asia mobi name tube social world today life space website wiki').split(' '));

/** A link's misreadings put right (see the top), or null when what's left isn't a link. `bare`: it had no scheme. */
export function fixLink(raw) {
  let t = String(raw ?? '').trim().replace(/^[<("'“‘[]+/, '');
  // (Cut short where the screenshot ran out of room: "…" or "...", maybe read as ".." or "…." at the end.)
  const truncated = /(…|\.\.+)[>)"'”’\].,;:!]*$/.test(t);
  t = t.replace(/(…|\.\.+)[>)"'”’\].,;:!]*$/, '');
  // (Brackets, quotes and sentence ends after it; a bracket the link opened itself, as in Name_(band), stays.)
  while (/[>)"'”’\].,;:!]$/.test(t)) { if (t.endsWith(')') && (t.match(/\(/g) ?? []).length >= (t.match(/\)/g) ?? []).length) break; t = t.slice(0, -1); }
  // The scheme, as it's often misread.
  t = t.replace(/^(?:h\s*[tf]{1,2}\s*[pq]\s*[s5$]?|hxxps?|htt?ps?|ttps?)\s*[:;.]?\s*\/\s*\/?\s*/i, (m) => (/[s5$]\s*[:;.]?\s*\/|xxps/i.test(m) ? 'https://' : 'http://'));
  // Spaces read into it, around its dots, slashes and the like.
  t = t.replace(/\s*([./?=&#:_~%-])\s*/g, '$1').replace(/\s+/g, '');
  // (A dot read as a comma between letters, in the host.)
  t = t.replace(/^((?:https?:\/\/)?[a-z0-9-]+),(?=[a-z]{2,}(?:[/.]|$))/i, '$1.');
  let u;
  try { u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`); } catch { return null; }
  const host = u.hostname.toLowerCase(); const parts = host.split('.');
  if (parts.length < 2 || parts.some((p) => !p || !/^[a-z0-9-]+$/.test(p))) return null;
  const tld = parts.at(-1);
  if (!/^https?:\/\//i.test(t) && !TLDS.has(tld)) return null;
  if (!/^[a-z]{2,24}$/.test(tld)) return null;
  return { url: u.href, truncated };
}

/** Looks like the rest of an address (a link that wrapped onto this line): no spaces, and slashes, ?, = or the like. */
const looksLikeRest = (tok) => /^[\w\-./?=&#%~+:]+$/.test(tok) && (/[/?=&%#_]/.test(tok) || (/\d/.test(tok) && /[a-z]/i.test(tok)) || /^-/.test(tok));

/**
 * The links in lines of text read off a screenshot (see the top): [{ url, raw (as read), truncated, line (index) }],
 * each once, in the order found.
 */
export function findLinks(lines) {
  const out = [];
  const add = (raw, line) => { const f = fixLink(raw); if (f && !out.some((o) => o.url === f.url)) out.push({ ...f, raw, line }); };
  const re = /(?:h\s*[tf]{1,2}\s*[pq]\s*[s5$]?\s*[:;.]?\s*\/\s*\/?|hxxps?:\/\/|www\s*\.)\S+(?:\s*[./]\s*\S+)*|\b[a-z0-9][a-z0-9-]*(?:\s*\.\s*[a-z0-9-]+)*\s*\.\s*[a-z]{2,12}(?:\s*\/\s*\S*)*/gi;
  for (let i = 0; i < lines.length; i++) {
    const text = lines[i].text ?? lines[i];
    for (const m of text.matchAll(re)) {
      let raw = m[0];
      // (A link at the end of a line that goes on at the start of the next: joined.)
      const atEnd = text.slice(m.index + raw.length).trim() === '';
      if (atEnd && i + 1 < lines.length) {
        const next = String(lines[i + 1].text ?? lines[i + 1]).trim(); const tok = next.split(/\s+/)[0] ?? '';
        const reachesEdge = lines[i].right == null || lines[i].right > 0.75;
        if (tok && reachesEdge && (looksLikeRest(tok) || /[/\-=&?_.]$/.test(raw)) && !/^(https?:|www\.)/i.test(tok)) { raw += tok; }
      }
      add(raw, i);
    }
  }
  return out;
}
