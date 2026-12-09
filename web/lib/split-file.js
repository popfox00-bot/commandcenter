// Files too big for Saved Files (25 MB a file at most), split into parts that each fit, kept together in one folder:
// a video into equal-length clips that each play on their own (re-made on the phone with Mediabunny, as Video
// Editor does), anything else (or a video this phone can't read) into equal parts of its bytes, in order.

/** The most a part may be (plain bytes): under Saved Files' 25 MB, with room for encryption's few extra bytes. */
export const PART_MAX = 22 * 1024 * 1024;
/** Whether a file is too big to save in one piece (`limit`: Saved Files' 25 MB less a little for encryption). */
export const tooBig = (size, limit = 25 * 1024 * 1024 - 64 * 1024) => size > limit;
/** How many equal parts a file of `size` bytes needs, each at most `max`. */
export const partsNeeded = (size, max = PART_MAX) => Math.max(1, Math.ceil(size / max));
/** Equal parts of a file's bytes, in order (each at most `max`). → [Blob]. */
export function byteParts(blob, max = PART_MAX) {
  const n = partsNeeded(blob.size, max); const each = Math.ceil(blob.size / n); const out = [];
  for (let i = 0; i < n; i++) out.push(blob.slice(i * each, Math.min(blob.size, (i + 1) * each), blob.type));
  return out;
}
/** Parts joined back into the one file. */
export const joinParts = (parts, type = '') => new Blob(parts, { type: type || parts[0]?.type || '' });
const stemOf = (name) => String(name).replace(/\.[^./]+$/, '') || 'file';
const extOf = (name) => (/\.[^./]+$/.exec(String(name))?.[0] ?? '');
/** The folder the parts go in: "<name> (parts)". */
export const partsFolder = (name) => `${stemOf(name)} (parts)`;
/** A part's name: "<name> (part 2 of 5).mp4" (a video clip) or "<name>.part2of5" (bytes: put back together in order). */
export const partName = (name, i, n, { playable = false, ext = '' } = {}) => (playable ? `${stemOf(name)} (part ${i + 1} of ${n})${ext || extOf(name)}` : `${name}.part${i + 1}of${n}`);
const isVideo = (f) => /^video\//.test(f.type ?? '') || /\.(mov|mp4|m4v|webm)$/i.test(f.name ?? '');

/**
 * A file as parts that each fit, with their names: { parts: [{ name, blob }], playable (each a video that plays on
 * its own), folder }. A video is cut by time into equal clips (more of them if one comes out too big); else, or if it
 * can't be read here, by bytes. `onProgress(0..1)`.
 */
export async function splitFile(file, { max = PART_MAX, onProgress = () => {}, signal } = {}) {
  const folder = partsFolder(file.name);
  if (isVideo(file)) {
    try {
      const { openVideo, editVideo } = await import('../tools/video/video-ops.js');
      const opened = await openVideo(file); const dur = opened.info.duration;
      for (let n = partsNeeded(file.size, max); n <= partsNeeded(file.size, max) * 3; n++) {
        const clips = []; let fits = true;
        for (let i = 0; i < n; i++) {
          const { blob } = await editVideo(opened, { trim: { start: (dur * i) / n, end: (dur * (i + 1)) / n }, signal, onProgress: (p) => onProgress((i + p) / n) });
          if (blob.size > max) { fits = false; break; } // (a busier stretch came out bigger: cut into more, shorter clips)
          clips.push(blob);
        }
        if (fits) return { folder, playable: true, parts: clips.map((blob, i) => ({ name: partName(file.name, i, n, { playable: true, ext: '.mp4' }), blob })) };
      }
    } catch (e) { if (e?.name === 'AbortError') throw e; /* not readable here: by bytes */ }
  }
  const parts = byteParts(file, max); onProgress(1);
  return { folder, playable: false, parts: parts.map((blob, i) => ({ name: partName(file.name, i, parts.length), blob })) };
}
