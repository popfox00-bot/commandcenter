// Sell (web/apps/sell): what you type narrowed to the exact item, the details it asks, and the listing written for
// eBay, Amazon, Facebook Marketplace and Etsy, all on the phone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, search, productById, variantOf, fieldsFor, prefill, listing, titleFor, tagsFor, missing, catalogSize, groupsOf } from '../web/apps/sell/sell-core.js';
import { MARKETS, MARKET_IDS } from '../web/apps/sell/markets.js';
import { CATEGORY } from '../web/apps/sell/data/categories.js';

const top = (q) => { const r = search(q)[0]; return r ? (r.variant ? `${r.product.id}/${r.variant.id}` : `${r.product.id}?`) : null; };

test('search: a product to narrow down, or the exact version when what you typed says which (typos too)', () => {
  assert.equal(top('Airpods'), 'airpods?', 'AirPods: asks which');
  assert.equal(top('airpods pro 2 usb-c'), 'airpods/pro-2-usb-c');
  assert.deepEqual(search('airpods pro 2').map((r) => r.variant?.short), ['Pro 2 (USB-C)', 'Pro 2 (Lightning)'], 'both Pro 2s, nothing else');
  assert.equal(top('iphone 15 pro'), 'iphone/15-pro'); assert.equal(top('iphne 13 mini'), 'iphone/13-mini', 'a typo');
  assert.equal(top('switch oled'), 'switch/switch-oled'); assert.equal(top('ps5 slim digital'), 'playstation/ps5-slim-digital');
  assert.equal(top('sony xm5'), 'sony-wh/wh-1000xm5', 'a model number\'s ending');
  assert.deepEqual(search('macbook air m2').map((r) => r.variant?.short).sort(), ['Air 13" M2', 'Air 15" M2'], 'no MacBook Pros for "air"');
  const j = search('jordan 1')[0]; assert.equal(j.product.id, 'jordan'); assert.deepEqual(j.narrow.map((v) => v.short), ['Jordan 1 High OG', 'Jordan 1 Mid', 'Jordan 1 Low'], 'the Jordan 1s first');
  assert.equal(top('shirt'), 'clothing/clothing', 'a general entry for anything'); assert.deepEqual(search('qwxz gizmo'), []);
  assert.ok(catalogSize() >= 450, `a large catalog (${catalogSize()})`);
});

test('the catalog: every product\'s kind exists, versions have unique ids and names, groups in order', () => {
  const ids = new Set();
  for (const p of CATALOG) {
    assert.ok(!ids.has(p.id), `${p.id} once`); ids.add(p.id);
    assert.ok(CATEGORY[p.cat], `${p.id}: kind ${p.cat}`);
    const vids = p.variants.map((v) => v.id); assert.equal(new Set(vids).size, vids.length, `${p.id}: versions unique`);
    for (const v of p.variants) { assert.ok(v.name && v.short, `${p.id}: named`); if (v.cat) assert.ok(CATEGORY[v.cat], `${p.id}/${v.id}: kind`); }
    assert.equal(groupsOf(p).reduce((n, g) => n + g.variants.length, 0), p.variants.length);
  }
});

test('the details: the version\'s own choices (storage, colours, case sizes); one choice filled in for you', () => {
  const ip = productById('iphone'); const v = variantOf(ip, '15-pro');
  const f = Object.fromEntries(fieldsFor(ip, v).map((x) => [x.k, x]));
  assert.deepEqual(f.storage.options, ['128 GB', '256 GB', '512 GB', '1 TB']);
  assert.deepEqual(f.color.options, ['Black Titanium', 'White Titanium', 'Blue Titanium', 'Natural Titanium', 'Other']);
  assert.ok(f.carrier.req && f.signedout.req, 'carrier and Activation Lock asked');
  const ultra = variantOf(productById('apple-watch'), 'ultra-2'); assert.deepEqual(prefill(productById('apple-watch'), ultra), { size: '49 mm', material: 'Titanium' });
  const gen = productById('clothing'); const gf = fieldsFor(gen, gen.variants[0]).map((x) => x.k); assert.ok(gf.includes('brand') && gf.includes('model'), 'a general entry asks brand and what it is');
  assert.deepEqual(missing(fieldsFor(ip, v), { condition: 'good' }).map((x) => x.k), ['storage', 'carrier', 'signedout']);
});

test('the listing: the title within each site\'s limit with what buyers search; disclosures; each site\'s condition words and warnings', () => {
  const p = productById('iphone'); const v = variantOf(p, '14-pro');
  const values = { condition: 'good', storage: '256 GB', color: 'Deep Purple', carrier: 'Unlocked', battery: '78', signedout: 'yes', imei: true, included: ['Original box'], tested: true, flaws: 'a small scratch on the back' };
  const e = listing({ product: p, variant: v, values, market: 'ebay' });
  assert.equal(e.title, 'Apple iPhone 14 Pro 256 GB Unlocked Deep Purple w/ Box'); assert.ok(e.title.length <= 80);
  assert.equal(e.condition, 'Used');
  for (const s of ['HIGHLIGHTS', 'Dynamic Island', 'A small scratch on the back.', 'IMEI is clean', 'Unlocked: works with any compatible carrier.', 'Battery health: 78% (below 80%: expect shorter battery life).', 'Activation Lock / Find My off']) assert.ok(e.description.includes(s), `eBay description: ${s}`);
  assert.deepEqual(e.specifics.slice(0, 2), [['Brand', 'Apple'], ['Model', 'iPhone 14 Pro']]); assert.ok(e.specifics.some(([k, x]) => k === 'Storage Capacity' && x === '256 GB'));
  const a = listing({ product: p, variant: v, values, market: 'amazon' }); assert.equal(a.condition, 'Used – Very Good'); assert.ok(a.description.length <= 1000 && !a.description.includes('HIGHLIGHTS'), 'Amazon: a short condition note');
  const f = listing({ product: p, variant: v, values, market: 'facebook' }); assert.equal(f.condition, 'Used – Good'); assert.match(f.description, /pickup/i);
  const t = listing({ product: p, variant: v, values, market: 'etsy' }); assert.ok(t.warnings.some((w) => /handmade/.test(w)), 'Etsy: not for an iPhone');
  assert.ok(listing({ product: p, variant: v, values: { ...values, condition: 'parts' }, market: 'amazon' }).warnings.some((w) => /parts/.test(w)), 'Amazon: no parts');
  assert.ok(listing({ product: p, variant: v, values: { condition: 'good' }, market: 'ebay' }).warnings[0].startsWith('Still needed: Storage'), 'what\'s still needed');
  // Tones and Rewrite: different words, same facts.
  const friendly = listing({ product: p, variant: v, values, market: 'ebay', tone: 'friendly' }); assert.match(friendly.description, /my Apple iPhone 14 Pro/);
  const again = listing({ product: p, variant: v, values, market: 'ebay', seed: 1 }); assert.notEqual(again.description, e.description); assert.ok(again.description.includes('IMEI is clean'));
  assert.ok(!listing({ product: p, variant: v, values, market: 'ebay', tone: 'brief' }).description.includes('HIGHLIGHTS'), 'brief: no headings');
});

test('earbuds, sneakers, trading cards, handmade: their own details and disclosures, Etsy tags', () => {
  const ap = productById('airpods'); const pro2 = variantOf(ap, 'pro-2-usb-c');
  const L = listing({ product: ap, variant: pro2, values: { condition: 'good', cleaned: true, newtips: true, both: 'Both earbuds and case' }, market: 'ebay' });
  assert.ok(L.disclosures.includes('Worn in the ear before: cleaned and disinfected, with new ear tips.'));
  const left = listing({ product: ap, variant: pro2, values: { condition: 'good', both: 'Left earbud only' }, market: 'ebay' }); assert.ok(left.disclosures.some((d) => /left earbud only: nothing else/.test(d)));
  const nk = productById('jordan'); const j1 = variantOf(nk, 'jordan-1-high-og');
  assert.equal(titleFor(nk, j1, { condition: 'new', size: '10', dept: 'Men\'s', colorway: 'Chicago', sku: 'DZ5485-612' }, 80), 'Jordan Air Jordan 1 Retro High OG New Sealed Men\'s Size 10 Chicago DZ5485-612');
  const card = productById('pokemon'); const single = card.variants[0];
  const c = listing({ product: card, variant: single, values: { game: 'Pokémon', card: 'Charizard', set: 'Base Set', number: '4/102', graded: 'PSA', grade: '9', cert: '12345678' }, market: 'ebay' });
  assert.match(c.title, /^Pokémon Charizard Base Set #4\/102 PSA 9/); assert.ok(c.disclosures.includes('Graded PSA 9, cert #12345678.'));
  const hm = productById('handmade'); const tags = tagsFor(hm, hm.variants[0], { what: 'Ceramic mug', madeby: 'me', material: 'Stoneware clay', color: 'Sage green' });
  assert.ok(tags.length && tags.length <= 13 && tags.every((t) => t.length <= 20 && !/ \S$/.test(t)), JSON.stringify(tags));
  const et = listing({ product: hm, variant: hm.variants[0], values: { condition: 'new', what: 'Ceramic mug', madeby: 'me' }, market: 'etsy' });
  assert.deepEqual(et.warnings, []); assert.match(et.description, /^Made by hand|^Handmade by me/);
});

test('every product, version and site: a listing that fits (title within the limit, a description, no errors)', () => {
  let n = 0;
  for (const p of CATALOG) for (const v of p.variants) {
    const values = { condition: 'likenew', ...prefill(p, v) };
    for (const f of fieldsFor(p, v)) if (f.req && values[f.k] == null) values[f.k] = f.type === 'select' ? (Array.isArray(f.options[0]) ? f.options[0][0] : f.options[0]) : f.type === 'checks' ? [f.options[0]] : 'Test value';
    for (const m of MARKET_IDS) {
      const L = listing({ product: p, variant: v, values, market: m });
      assert.ok(L.title && L.title.length <= MARKETS[m].titleMax, `${p.id}/${v.id} on ${m}: "${L.title}"`);
      assert.ok(L.description.length > 20, `${p.id}/${v.id} on ${m}: a description`);
      assert.ok(!/undefined|null|NaN|\[object/.test(L.title + L.description), `${p.id}/${v.id} on ${m}: no stray values`);
      n++;
    }
  }
  assert.ok(n > 1800, `${n} listings written`);
});
