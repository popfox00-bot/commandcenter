// The computer's games and tools: plain values in and out (no Minecraft imports), so they're tested in Node. Each takes
// a random function (0 ≤ r < 1) where chance comes in, so a test can fix it.

// ---------- 2048 ----------
/** A 4 × 4 board (0 = empty) with two tiles. */
export function newBoard2048(rand = Math.random) { let b = Array(16).fill(0); b = addTile(b, rand); return addTile(b, rand); }
/** A 2 (or one time in ten a 4) in a random empty square. */
export function addTile(b, rand = Math.random) {
  const empty = b.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0); if (!empty.length) return b;
  const out = [...b]; out[empty[Math.floor(rand() * empty.length)]] = rand() < 0.9 ? 2 : 4; return out;
}
/** A move: 'up' | 'down' | 'left' | 'right' → { board, gained, moved }. Tiles slide and equal ones join once. */
export function move2048(b, dir) {
  const lines = []; const at = (r, c) => r * 4 + c;
  for (let k = 0; k < 4; k++) {
    if (dir === 'left') lines.push([0, 1, 2, 3].map((c) => at(k, c)));
    if (dir === 'right') lines.push([3, 2, 1, 0].map((c) => at(k, c)));
    if (dir === 'up') lines.push([0, 1, 2, 3].map((r) => at(r, k)));
    if (dir === 'down') lines.push([3, 2, 1, 0].map((r) => at(r, k)));
  }
  const out = [...b]; let gained = 0;
  for (const line of lines) {
    const vals = line.map((i) => b[i]).filter(Boolean); const merged = [];
    for (let i = 0; i < vals.length; i++) { if (vals[i] === vals[i + 1]) { merged.push(vals[i] * 2); gained += vals[i] * 2; i++; } else merged.push(vals[i]); }
    line.forEach((i, k) => { out[i] = merged[k] ?? 0; });
  }
  return { board: out, gained, moved: out.some((v, i) => v !== b[i]) };
}
export const canMove2048 = (b) => ['up', 'down', 'left', 'right'].some((d) => move2048(b, d).moved);
export const render2048 = (b) => [0, 1, 2, 3].map((r) => b.slice(r * 4, r * 4 + 4).map((v) => (v ? `${tileColour(v)}${String(v).padStart(4, ' ')}§r` : '§8   ·§r')).join(' ')).join('\n');
const tileColour = (v) => ({ 2: '§f', 4: '§e', 8: '§6', 16: '§c', 32: '§4', 64: '§d', 128: '§b', 256: '§3', 512: '§a', 1024: '§2', 2048: '§9' }[v] ?? '§5');

// ---------- tic-tac-toe (you X, the computer O) ----------
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
/** 'X' | 'O' | 'draw' | null. */
export function tttWinner(b) {
  for (const [a, c, d] of LINES) if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a];
  return b.every(Boolean) ? 'draw' : null;
}
/** The computer's move. 'easy' plays at random half the time; 'hard' never loses (minimax). */
export function tttMove(b, level = 'hard', rand = Math.random) {
  const free = b.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0); if (!free.length) return -1;
  if (level === 'easy' && rand() < 0.5) return free[Math.floor(rand() * free.length)];
  const score = (bd, turn, depth) => {
    const w = tttWinner(bd); if (w === 'O') return 10 - depth; if (w === 'X') return depth - 10; if (w === 'draw') return 0;
    const opts = bd.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0).map((i) => { const n = [...bd]; n[i] = turn; return score(n, turn === 'O' ? 'X' : 'O', depth + 1); });
    return turn === 'O' ? Math.max(...opts) : Math.min(...opts);
  };
  let best = free[0]; let bestS = -Infinity;
  for (const i of free) { const n = [...b]; n[i] = 'O'; const s = score(n, 'X', 1); if (s > bestS) { bestS = s; best = i; } }
  return best;
}

// ---------- minesweeper ----------
/** A field: w × h, `mines` mines, none on or round `safe` (the first square opened). */
export function newField(w, h, mines, safe, rand = Math.random) {
  const n = w * h; const near = (i) => { const x = i % w; const y = Math.floor(i / w); const out = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx; const Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h) out.push(Y * w + X); } return out; };
  const banned = new Set(near(safe)); const spots = [...Array(n).keys()].filter((i) => !banned.has(i));
  for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
  const mine = new Set(spots.slice(0, Math.min(mines, spots.length)));
  const cells = [...Array(n).keys()].map((i) => ({ mine: mine.has(i), open: false, flag: false, count: near(i).filter((j) => mine.has(j)).length }));
  return { w, h, mines: mine.size, cells, near, over: false, won: false };
}
/** Open a square (empty ones open their neighbours); a mine ends it. */
export function openCell(f, i) {
  const c = f.cells[i]; if (!c || c.open || c.flag || f.over) return f;
  if (c.mine) { c.open = true; f.over = true; for (const x of f.cells) if (x.mine) x.open = true; return f; }
  const todo = [i];
  while (todo.length) { const k = todo.pop(); const x = f.cells[k]; if (x.open || x.flag) continue; x.open = true; if (!x.count) for (const j of f.near(k)) if (!f.cells[j].open && !f.cells[j].mine) todo.push(j); }
  if (f.cells.every((x) => x.mine || x.open)) { f.won = true; f.over = true; }
  return f;
}
export const renderField = (f) => {
  const head = `§7   ${[...Array(f.w).keys()].map((x) => String.fromCharCode(65 + x)).join('  ')}`;
  const rows = [...Array(f.h).keys()].map((y) => `§7${String(y + 1).padStart(2, ' ')} ${f.cells.slice(y * f.w, y * f.w + f.w).map((c) => (c.flag && !c.open ? '§c⚑' : !c.open ? '§8■' : c.mine ? '§4✹' : c.count ? `${['', '§9', '§2', '§c', '§1', '§4', '§3', '§0', '§8'][c.count]}${c.count}` : '§7·')).join('§r  ')}`);
  return [head, ...rows].join('\n');
};

// ---------- blackjack ----------
const SUITS = ['♠', '♥', '♦', '♣']; const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export function newDeck(rand = Math.random) {
  const d = SUITS.flatMap((s) => RANKS.map((r) => ({ r, s })));
  for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}
/** A hand's best total (aces 11 or 1). */
export function handValue(hand) {
  let total = 0; let aces = 0;
  for (const { r } of hand) { if (r === 'A') { aces++; total += 11; } else total += ['J', 'Q', 'K'].includes(r) ? 10 : Number(r); }
  while (total > 21 && aces) { total -= 10; aces--; }
  return total;
}
export const showHand = (hand, hideSecond = false) => hand.map((c, i) => (hideSecond && i === 1 ? '§8[?]§r' : `${c.s === '♥' || c.s === '♦' ? '§c' : '§f'}[${c.r}${c.s}]§r`)).join(' ');
/** The dealer draws to 17. */
export function dealerPlays(hand, deck) { const h = [...hand]; while (handValue(h) < 17 && deck.length) h.push(deck.pop()); return h; }
/** 'win' | 'lose' | 'push' | 'blackjack'. */
export function blackjackResult(player, dealer) {
  const p = handValue(player); const d = handValue(dealer);
  if (p > 21) return 'lose'; if (p === 21 && player.length === 2 && !(d === 21 && dealer.length === 2)) return 'blackjack';
  if (d > 21 || p > d) return 'win'; if (p < d) return 'lose'; return 'push';
}

// ---------- hangman ----------
export const HANGMAN_WORDS = ['creeper', 'diamond', 'netherite', 'enderman', 'redstone', 'obsidian', 'beacon', 'elytra', 'trident', 'villager', 'pillager', 'stronghold', 'shulker', 'blaze', 'ghast', 'axolotl', 'sniffer', 'warden', 'lantern', 'cauldron', 'enchanting', 'potion', 'emerald', 'bamboo', 'terracotta', 'observer', 'comparator', 'repeater', 'piston', 'hopper', 'minecart', 'portal', 'bedrock', 'deepslate', 'amethyst', 'campfire', 'composter', 'lodestone', 'spyglass', 'mangrove', 'cherry', 'armadillo', 'breeze', 'mace', 'crafter', 'generator', 'quarry', 'printer'];
export const hangmanMask = (word, guessed) => [...word].map((ch) => (guessed.includes(ch) ? ch.toUpperCase() : '_')).join(' ');
export const hangmanLost = (word, guessed, lives = 7) => guessed.filter((g) => !word.includes(g)).length >= lives;
export const hangmanWon = (word, guessed) => [...word].every((ch) => guessed.includes(ch));
export const GALLOWS = ['', '  O', '  O\n  |', '  O\n /|', '  O\n /|\\', '  O\n /|\\\n /', '  O\n /|\\\n / \\', '  §4X§r\n /|\\\n / \\'];

// ---------- trivia ----------
/** [question, right answer, three wrong ones] */
export const TRIVIA = [
  ['What do you need to light a Nether portal?', 'Flint and steel (or fire)', 'A blaze rod', 'An ender pearl', 'Redstone'],
  ['How many blocks of obsidian does the smallest Nether portal frame use (corners left out)?', '10', '14', '8', '12'],
  ['Which mob drops ender pearls?', 'Enderman', 'Blaze', 'Ghast', 'Shulker'],
  ['What is the highest level of Sharpness?', 'V', 'III', 'IV', 'X'],
  ['Which ore is only found in the Nether (besides quartz and gold)?', 'Ancient debris', 'Emerald ore', 'Lapis ore', 'Copper ore'],
  ['How many eyes of ender fill an End portal frame?', '12', '8', '10', '16'],
  ['What does a Totem of Undying do?', 'Saves you from death once', 'Doubles your health', 'Makes you fly', 'Summons a golem'],
  ['Which mob only spawns in the Deep Dark?', 'Warden', 'Ravager', 'Vex', 'Phantom'],
  ['What do you feed a turtle to breed it?', 'Seagrass', 'Kelp', 'Fish', 'Wheat'],
  ['How many hearts does the Wither have in Java (health 300)?', '150', '100', '200', '75'],
  ['What item do you use to tame a wolf?', 'A bone', 'Raw beef', 'A fish', 'Wheat'],
  ['What block makes a Beacon work?', 'A pyramid of iron, gold, emerald, diamond or netherite blocks', 'Glowstone', 'Obsidian', 'Lapis blocks'],
  ['Which biome has the most emerald ore?', 'Mountains (windswept hills and peaks)', 'Deserts', 'Swamps', 'Oceans'],
  ['What is a group of villagers looking for work called when they have no job block?', 'Unemployed', 'Nitwits', 'Wanderers', 'Traders'],
  ['What happens when lightning hits a pig?', 'It turns into a zombified piglin', 'It explodes', 'It becomes a hoglin', 'Nothing'],
  ['Which potion ingredient makes a potion splash?', 'Gunpowder', 'Redstone', 'Glowstone', 'Dragon\'s breath'],
  ['What does Glowstone do to a potion?', 'Makes it stronger', 'Makes it last longer', 'Makes it splash', 'Corrupts it'],
  ['What is the rarest naturally generated ore in the Overworld?', 'Emerald ore', 'Diamond ore', 'Gold ore', 'Lapis ore'],
  ['How many items fit in a single chest?', '27 stacks', '54 stacks', '9 stacks', '36 stacks'],
  ['What do you need to make an enchanting table?', 'A book, 2 diamonds and 4 obsidian', 'A book and 4 diamonds', '3 obsidian and a book', 'Lapis and a book'],
  ['What is the name of the boss in the End?', 'The Ender Dragon', 'The Wither', 'The Warden', 'The Elder Guardian'],
  ['Which tool mines obsidian?', 'A diamond or netherite pickaxe', 'An iron pickaxe', 'Any pickaxe', 'A shovel'],
  ['What does a Conduit give you?', 'Water breathing, night vision and faster mining underwater', 'Fire resistance', 'Flight', 'Extra hearts'],
  ['How long is a full Minecraft day?', '20 minutes', '10 minutes', '24 minutes', '60 minutes'],
  ['Which mob can open doors in Hard mode?', 'Zombies (and vindicators)', 'Skeletons', 'Creepers', 'Spiders'],
  ['What is crafted from 9 iron nuggets?', 'An iron ingot', 'A chain', 'An anvil', 'A bucket'],
  ['What dye do you get from a cactus?', 'Green dye (by smelting)', 'Lime dye (by crafting)', 'Cyan dye', 'Yellow dye'],
  ['What do you use to put a saddle on a pig and steer it?', 'A carrot on a stick', 'A fishing rod', 'A lead', 'A stick'],
  ['Which Machines block can only be placed on a Desk?', 'The Computer', 'The Generator', 'The Quarry', 'The Battery'],
  ['What powers a 3D Printer in the Machines pack?', 'A Generator with a charged Battery', 'A redstone block', 'A lever', 'Solar panels alone'],
];
/** A round: `n` questions, the answers shuffled. → [{ q, answers, right }] */
export function triviaRound(n = 10, rand = Math.random) {
  const qs = [...TRIVIA]; for (let i = qs.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [qs[i], qs[j]] = [qs[j], qs[i]]; }
  return qs.slice(0, n).map(([q, ok, ...bad]) => { const answers = [ok, ...bad]; for (let i = answers.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [answers[i], answers[j]] = [answers[j], answers[i]]; } return { q, answers, right: answers.indexOf(ok) }; });
}

// ---------- rock, paper, scissors (and higher or lower) ----------
export const RPS = ['Rock', 'Paper', 'Scissors'];
/** 'win' | 'lose' | 'draw' for you. */
export const rpsResult = (you, it) => (you === it ? 'draw' : (you - it + 3) % 3 === 1 ? 'win' : 'lose');
/** Higher or lower: whether the guess was right (a tie counts as right). */
export const higherRight = (was, now, guess) => (guess === 'higher' ? now >= was : now <= was);

// ---------- the calculator: + − × ÷ ^ %, brackets, and a few functions (no eval) ----------
const FUNCS = { sqrt: Math.sqrt, abs: Math.abs, round: Math.round, floor: Math.floor, ceil: Math.ceil, sin: (x) => Math.sin((x * Math.PI) / 180), cos: (x) => Math.cos((x * Math.PI) / 180), tan: (x) => Math.tan((x * Math.PI) / 180), log: Math.log10, ln: Math.log };
/** → a number, or throws with why. */
export function calculate(text) {
  const src = String(text).toLowerCase().replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, '');
  if (!src) throw new Error('Nothing to work out');
  let i = 0;
  const peek = () => src[i]; const eat = (c) => { if (src[i] === c) { i++; return true; } return false; };
  const expr = () => { let v = term(); for (;;) { if (eat('+')) v += term(); else if (eat('-')) v -= term(); else return v; } };
  const term = () => { let v = power(); for (;;) { if (eat('*')) v *= power(); else if (eat('/')) { const d = power(); if (d === 0) throw new Error('Can\'t divide by zero'); v /= d; } else if (eat('%')) v %= power(); else return v; } };
  const power = () => { const b = unary(); return eat('^') ? b ** power() : b; };
  const unary = () => (eat('-') ? -unary() : eat('+') ? unary() : atom());
  const atom = () => {
    if (eat('(')) { const v = expr(); if (!eat(')')) throw new Error('A bracket isn\'t closed'); return v; }
    const num = src.slice(i).match(/^\d+(\.\d+)?|^\.\d+/); if (num) { i += num[0].length; return Number(num[0]); }
    const word = src.slice(i).match(/^[a-z]+/);
    if (word) {
      i += word[0].length; if (word[0] === 'pi') return Math.PI; if (word[0] === 'e') return Math.E;
      const f = FUNCS[word[0]]; if (!f) throw new Error(`Don't know "${word[0]}"`);
      if (!eat('(')) throw new Error(`${word[0]} needs brackets`); const v = expr(); if (!eat(')')) throw new Error('A bracket isn\'t closed'); return f(v);
    }
    throw new Error(peek() ? `Didn't expect "${peek()}"` : 'It ends too soon');
  };
  const v = expr(); if (i < src.length) throw new Error(`Didn't expect "${src[i]}"`);
  if (!Number.isFinite(v)) throw new Error('Too big to show'); return Math.round(v * 1e10) / 1e10;
}

// ---------- waypoints: how far, and which way ----------
const DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
/** From one spot to another: blocks away and the compass way (−z is north). */
export function bearing(from, to) {
  const dx = to.x - from.x; const dz = to.z - from.z; const dist = Math.round(Math.hypot(dx, dz, (to.y ?? 0) - (from.y ?? 0)));
  const ang = (Math.atan2(dx, -dz) * 180) / Math.PI; return { dist, dir: DIRS[((Math.round(ang / 45) % 8) + 8) % 8] };
}
/** The Nether ↔ Overworld spot (8 to 1). */
export const netherSpot = (at, toNether) => ({ x: Math.floor(toNether ? at.x / 8 : at.x * 8), y: at.y, z: Math.floor(toNether ? at.z / 8 : at.z * 8) });

// ---------- the clock ----------
export const MOON = ['Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent', 'New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous'];
/** Time of day (0–24000, 0 = 6:00) as a clock time, and the part of the day. */
export function clockTime(t) {
  const m = Math.floor(((((t % 24000) + 24000) % 24000) / 1000) * 60) + 6 * 60; const h = Math.floor(m / 60) % 24; const min = m % 60;
  const part = h >= 6 && h < 12 ? 'Morning' : h >= 12 && h < 18 ? 'Afternoon' : h >= 18 && h < 21 ? 'Evening' : 'Night';
  return { text: `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`, part, canSleep: t >= 12542 && t <= 23459 };
}
