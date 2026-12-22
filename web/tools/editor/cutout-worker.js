// ✂️ Cutout's worker: the subject of a photo found by a background-removal model run on the phone (Transformers.js:
// the graphics chip with WebGPU where there is one, else WebAssembly). Two models, downloaded from Hugging Face once and
// then kept by the browser (works offline after): ⚡ Quick, ORMBG (Apache 2.0, ~44 MB) and 💎 Best, BiRefNet lite (MIT,
// ~115 MB, sharper on hair and fine edges). The photo never leaves the phone: the worker's network is fenced in to
// those models' own files (apps/socials/socials-ai-guard.js), and to nothing at all once the model is here.
// Messages: { id, type: 'find', model ('quick' | 'best'), download (may it download), image: { data, width, height } }
// → progress { loaded, total } …, done { mask (Uint8Array, the image's size), device } | error { message, needsDownload }.

import { guardedFetch, fenceWorker } from '../../apps/socials/socials-ai-guard.js';

export const MODELS = {
  quick: { id: 'onnx-community/ormbg-ONNX', dtype: 'q8', mb: 44 },
  best: { id: 'onnx-community/BiRefNet_lite-ONNX', dtype: 'fp16', mb: 115 },
};
let current = MODELS.quick.id; let remote = false;
const fence = { origin: self.location.origin, model: () => current, remote: () => remote };
self.fetch = guardedFetch(self.fetch.bind(self), fence);
fenceWorker(self, fence);

const tfP = import('../../vendor/transformers/transformers.min.js').then((tf) => {
  tf.env.allowLocalModels = false; tf.env.useBrowserCache = true;
  tf.env.backends.onnx.wasm.wasmPaths = new URL('../../vendor/transformers/', import.meta.url).href;
  tf.env.backends.onnx.wasm.numThreads = 1;
  return tf;
});
const loaded = new Map(); // model key → Promise<{ model, processor, device }>

async function load(key, id, download) {
  const m = MODELS[key] ?? MODELS.quick;
  if (loaded.has(key)) return loaded.get(key);
  current = m.id; remote = !!download;
  const tf = await tfP;
  const gpu = !!self.navigator?.gpu && !!(await self.navigator.gpu.requestAdapter?.().catch(() => null));
  const progress_callback = (p) => { if (p.status === 'progress') postMessage({ id, type: 'progress', loaded: p.loaded, total: p.total, file: p.file }); };
  const p = (async () => {
    const attempt = async (device) => ({
      model: await tf.AutoModel.from_pretrained(m.id, { dtype: m.dtype, device, progress_callback }),
      processor: await tf.AutoProcessor.from_pretrained(m.id, { progress_callback }), device,
    });
    try { return await attempt(gpu ? 'webgpu' : 'wasm'); } catch (e) { if (!gpu) throw e; return attempt('wasm'); }
  })();
  loaded.set(key, p);
  try { return await p; } catch (e) { loaded.delete(key); throw e; } finally { remote = false; }
}

self.onmessage = async ({ data: msg }) => {
  const { id, type } = msg;
  if (type !== 'find') return;
  try {
    const { model, processor, device } = await load(msg.model, id, msg.download);
    const tf = await tfP;
    const { data, width, height } = msg.image;
    const img = new tf.RawImage(new Uint8ClampedArray(data), width, height, 4).rgb();
    const inputs = await processor(img);
    // (Models name their input differently: as Transformers.js's own pipeline does, it's given under its name.)
    const { inputNames, outputNames } = model.sessions.model;
    if (!inputNames.includes('pixel_values')) inputs[inputNames[0]] = inputs.pixel_values;
    const out = await model(inputs);
    let alpha = out[outputNames[0]][0]; // [1, h, w]: 0–1, or before a sigmoid
    if (alpha.data.some((v) => v < -1e-5 || v > 1 + 1e-5)) alpha = alpha.sigmoid();
    const full = await (await tf.RawImage.fromTensor(alpha.mul(255).to('uint8'))).resize(width, height);
    const mask = new Uint8Array(full.data.length === width * height ? full.data : full.data.filter((_, i) => i % full.channels === 0));
    postMessage({ id, type: 'done', mask, device }, [mask.buffer]);
  } catch (e) {
    const message = String(e?.message ?? e);
    postMessage({ id, type: 'error', message, needsDownload: /Blocked: the model is on this phone|Failed to fetch|NetworkError/i.test(message) && !msg.download });
  }
};
