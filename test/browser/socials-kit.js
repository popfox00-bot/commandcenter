// Socials' browser tests, what they share (socials.e2e.js, socials-2.e2e.js, socials-3.e2e.js run side by side): the
// app served from web/ and a browser (started before a file's tests, closed after), a photo and a short video made in
// the page, and the Saved Files stand-in.
import { before, after } from 'node:test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, resolve, extname } from 'node:path';
import { chromium } from 'playwright';
import { fakeSavedFiles } from './fake-saved-files.js';

const WEB = resolve(import.meta.dirname, '../../web');
export const BASE = '/commandcenter/web/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
/** The browser and where the app is served (set before the tests run). */
export const kit = { browser: null, origin: '' };
let server;

before(async () => {
  server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const rel = path.startsWith(BASE) ? path.slice(BASE.length) || 'index.html' : null;
    try { res.writeHead(200, { 'content-type': TYPES[extname(rel)] ?? 'application/octet-stream' }).end(await readFile(join(WEB, rel))); } catch { res.writeHead(404).end(); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  kit.origin = `http://127.0.0.1:${server.address().port}`;
  kit.browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined });
  // (Socials' accounts are Private Socials, in the Vault: opened here as if the Vault's been unlocked in this tab.)
  const vaultOpen = async (ctx) => { await ctx.addInitScript(() => { try { sessionStorage.setItem('cc.hidden.open', '1'); } catch { /* private mode */ } }); return ctx; };
  const newContext = kit.browser.newContext.bind(kit.browser); kit.browser.newContext = async (...o) => vaultOpen(await newContext(...o));
  const newPage = kit.browser.newPage.bind(kit.browser); kit.browser.newPage = async (...o) => { const p = await newPage(...o); await vaultOpen(p.context()); return p; };
});
after(async () => { await kit.browser?.close(); server?.close(); });

/** A small PNG made in the page (a red square), as a file to pick. */
export async function photo(page) {
  const b64 = await page.evaluate(async () => { const c = new OffscreenCanvas(64, 48); const x = c.getContext('2d'); x.fillStyle = '#e33'; x.fillRect(0, 0, 64, 48); const b = await c.convertToBlob({ type: 'image/png' }); const s = new Uint8Array(await b.arrayBuffer()); let t = ''; for (const v of s) t += String.fromCharCode(v); return btoa(t); });
  return { name: 'red.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') };
}

/** A Saved Files script stand-in (its web app's actions, in memory), shared by two "devices". */
export const fakeScript = () => fakeSavedFiles();

/** A short WebM video with a tone in it, made in the page (canvas + an oscillator, recorded). */
export async function clip(page) {
  const b64 = await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 160; c.height = 284; const x = c.getContext('2d');
    const ac = new AudioContext(); const osc = ac.createOscillator(); const dest = ac.createMediaStreamDestination(); osc.connect(dest); osc.start();
    const stream = new MediaStream([...c.captureStream(15).getVideoTracks(), ...dest.stream.getAudioTracks()]);
    const rec = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8,opus' }); const parts = []; rec.ondataavailable = (e) => parts.push(e.data);
    let t = 0; const iv = setInterval(() => { x.fillStyle = `hsl(${(t += 12) % 360} 80% 50%)`; x.fillRect(0, 0, 160, 284); }, 60);
    rec.start(); await new Promise((r) => setTimeout(r, 1200)); rec.stop(); await new Promise((r) => { rec.onstop = r; }); clearInterval(iv); osc.stop(); ac.close();
    const s = new Uint8Array(await new Blob(parts, { type: 'video/webm' }).arrayBuffer()); let out = ''; for (const v of s) out += String.fromCharCode(v); return btoa(out);
  });
  return { name: 'clip.webm', mimeType: 'video/webm', buffer: Buffer.from(b64, 'base64') };
}
