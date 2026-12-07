// Mail's rules, apart from the screen: who a message is from ("Ana Ruiz <ana@x.com>" → Ana Ruiz), when (today's
// time, else the date), the search behind each filter, and links in a message's words.

export const FILTERS = [['inbox', 'Inbox', 'in:inbox'], ['unread', 'Unread', 'in:inbox is:unread'], ['starred', 'Starred', 'is:starred'], ['sent', 'Sent', 'in:sent'], ['all', 'All mail', '']];
/** The Gmail search for a filter and what's typed: "in:inbox invoice". */
export const queryFor = (filter, typed = '') => [FILTERS.find((f) => f[0] === filter)?.[2] ?? 'in:inbox', String(typed).trim()].filter(Boolean).join(' ') || 'in:anywhere';
/** A sender's name: "Ana Ruiz <ana@x.com>" → "Ana Ruiz"; "<ana@x.com>" or "ana@x.com" → "ana". Several (To:) → names joined. */
export function nameOf(from = '') {
  return String(from).split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((one) => {
    const m = one.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>/); const name = m?.[1]?.trim(); const addr = (m?.[2] ?? one).trim();
    return name || addr.split('@')[0];
  }).filter(Boolean).join(', ');
}
/** An address alone: "Ana <ana@x.com>" → "ana@x.com". */
export const addressOf = (from = '') => (String(from).match(/<([^>]+)>/)?.[1] ?? String(from)).trim();
/** When: today → "3:05 PM"; this year → "Dec 3"; before → "Dec 3, 2025". */
export function whenOf(ms, now = Date.now()) {
  const d = new Date(ms); const n = new Date(now); if (!ms) return '';
  if (d.toDateString() === n.toDateString()) return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return d.toLocaleDateString('en-US', d.getFullYear() === n.getFullYear() ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' });
}
/** An initial and a colour for a sender's circle (the same sender, the same colour). */
export function avatarOf(from = '') {
  const name = nameOf(from) || '?'; let h = 0; for (const c of addressOf(from).toLowerCase()) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const COLORS = ['#2563eb', '#059669', '#d97706', '#dc2626', '#7c3aed', '#db2777', '#0891b2', '#4d7c0f', '#9f1239', '#475569'];
  return { letter: name.replace(/[^\p{L}\p{N}]/gu, '').charAt(0).toUpperCase() || '?', color: COLORS[h % COLORS.length] };
}
/** A message's words in pieces, its web links apart: [{ text } | { link }] (only http(s) links). */
export function pieces(text = '') {
  const out = []; let last = 0; const re = /https?:\/\/[^\s<>"')\]]+/g; let m;
  while ((m = re.exec(text))) { if (m.index > last) out.push({ text: text.slice(last, m.index) }); const url = m[0].replace(/[.,;:!?]+$/, ''); out.push({ link: url }); last = m.index + url.length; }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}
/** A long quoted tail ("On … wrote:" and the ">" lines after it) set apart, to fold away: { body, quoted }. */
export function splitQuoted(text = '') {
  const m = text.match(/\n(On [^\n]{5,200}wrote:\s*\n|-{2,}\s*Original Message\s*-{2,}|>[^\n]*\n>)/i);
  return m ? { body: text.slice(0, m.index).trimEnd(), quoted: text.slice(m.index).trim() } : { body: text, quoted: '' };
}
