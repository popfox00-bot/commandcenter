// Wide windows (a computer, an iPad in landscape, a phone app beside another on a big screen): an app whose page is a
// stack of cards gets them two across, in reading order (left, right, then the next row; a card that opens only makes its
// own row taller, so nothing moves between columns). Anything in that
// stack that isn't a card (tabs, a heading, a toolbar, a form row) spans both columns. Apps with their own wide layout
// are left alone: an element that's already laid out across (a grid of more than one column, a row) is never marked.
// An app can opt a stack out with data-cc-single. Narrow windows keep the one column, unchanged.

export const WIDE = '(min-width: 960px)';
const ATTR = 'data-cc-cols';

/** Whether `node` is a stack of cards worth two columns: 3+ direct `.card` children, most of what it holds. */
export function isCardStack(node, style = (n) => getComputedStyle(n)) {
  if (!node || node.nodeType !== 1 || node.hasAttribute('data-cc-single') || node.closest('[data-cc-single]')) return false;
  const kids = [...node.children].filter((k) => !k.hidden && k.tagName !== 'TEMPLATE' && k.tagName !== 'SCRIPT' && k.tagName !== 'DIALOG');
  const cards = kids.filter((k) => k.classList.contains('card'));
  if (cards.length < 3 || cards.length / kids.length < 0.6) return false;
  if (node.hasAttribute(ATTR)) return true;
  const s = style(node);
  if (s.display.includes('flex') && !s.flexDirection.startsWith('column')) return false;
  if (s.display.includes('grid') && s.gridTemplateColumns.trim().split(/\s+/).length > 1) return false;
  return true;
}

/** The card stacks to put in two columns under `root`: the first one on each path down, at most 4 levels deep. */
export function cardStacks(root, style) {
  const out = []; const walk = (n, depth) => {
    for (const k of n.children) {
      if (k.classList.contains('card')) continue;
      if (isCardStack(k, style)) { out.push(k); continue; }
      if (depth < 4) walk(k, depth + 1);
    }
  };
  if (root) walk(root, 1);
  return out;
}

/** Keep `host`'s card stacks marked while the window is wide (and unmarked when it's not). */
export function startWide(host, win = window) {
  if (!host || !win.matchMedia) return () => {};
  const mq = win.matchMedia(WIDE); let queued = false;
  const apply = () => {
    queued = false;
    const want = mq.matches && !document.body.classList.contains('desk-on') ? new Set(cardStacks(host)) : new Set();
    // (A stack's own box and those around it, up to the app's page, made as wide as the page: an app sized for a phone
    // keeps the width of one column otherwise.)
    const open = new Set(); for (const n of want) for (let p = n; p && p !== host; p = p.parentElement) open.add(p);
    for (const n of host.querySelectorAll(`[${ATTR}]`)) if (!want.has(n)) n.removeAttribute(ATTR);
    for (const n of host.querySelectorAll('[data-cc-wide]')) if (!open.has(n)) n.removeAttribute('data-cc-wide');
    for (const n of want) if (!n.hasAttribute(ATTR)) n.setAttribute(ATTR, '');
    for (const n of open) if (!n.hasAttribute('data-cc-wide')) n.setAttribute('data-cc-wide', '');
    host.classList.toggle('cc-wide-cols', want.size > 0);
  };
  const soon = () => { if (!queued) { queued = true; win.requestAnimationFrame(apply); } };
  const mo = new MutationObserver((list) => { if (list.some((m) => m.type === 'childList')) soon(); });
  mo.observe(host, { childList: true, subtree: true });
  mq.addEventListener?.('change', soon); soon();
  return () => { mo.disconnect(); mq.removeEventListener?.('change', soon); };
}
