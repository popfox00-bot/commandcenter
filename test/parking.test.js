// Parking's rules (web/apps/parking/parking-core.js): rates and kinds read from the map, the nearest five open to
// the public, walks, the searches and links.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placeUrl, placesOf, parkingQuery, parkingOf, rateOf, niceCharge, accessOf, kindOf, walkOf, metres, rateLinks, spotLinks } from '../web/apps/parking/parking-core.js';

test('rates as mapped: a charge, free, paid with no rate, nothing', () => {
  assert.deepEqual(rateOf({ fee: 'yes', charge: '2.00 USD/hour' }), { text: '$2.00/hour', known: true });
  assert.deepEqual(rateOf({ fee: 'no' }), { text: 'Free', known: true });
  assert.deepEqual(rateOf({ fee: 'yes' }), { text: 'Paid (rate not listed)', known: false });
  assert.deepEqual(rateOf({}), { text: 'Rate not listed', known: false });
  assert.equal(niceCharge('3 EUR / hour'), '€3/hour'); assert.equal(niceCharge('$15 event'), '$15 event');
});

test('kinds, who may park, walks', () => {
  assert.equal(kindOf({ parking: 'multi-storey' }), 'Garage'); assert.equal(kindOf({ parking: 'surface' }), 'Lot'); assert.equal(kindOf({ parking: 'street_side' }), 'Street parking'); assert.equal(kindOf({}), 'Parking');
  assert.equal(accessOf({ access: 'private' }), null); assert.equal(accessOf({ access: 'customers' }), 'Customers only'); assert.equal(accessOf({}), '');
  assert.equal(walkOf(100), '330 ft · 1 min walk'); assert.equal(walkOf(800), '0.5 mi · 10 min walk');
  assert.ok(Math.abs(metres({ lat: 39.75, lon: -105 }, { lat: 39.76, lon: -105 }) - 1112) < 5);
});

test('the nearest five open to the public, nearest first; a lot mapped twice kept once', () => {
  const at = { lat: 39.7559, lon: -104.9942 };
  const els = [
    { type: 'way', id: 1, center: { lat: 39.7570, lon: -104.9942 }, tags: { amenity: 'parking', name: 'Far Lot', parking: 'surface', fee: 'yes' } },
    { type: 'way', id: 2, center: { lat: 39.7561, lon: -104.9942 }, tags: { amenity: 'parking', name: 'Wynkoop Garage', parking: 'multi-storey', charge: '4 USD/hour', capacity: '300', opening_hours: '24/7' } },
    { type: 'node', id: 3, lat: 39.75612, lon: -104.99418, tags: { amenity: 'parking', name: 'Wynkoop Garage' } },
    { type: 'way', id: 4, center: { lat: 39.7560, lon: -104.9940 }, tags: { amenity: 'parking', access: 'private', name: 'Staff' } },
    { type: 'way', id: 5, center: { lat: 39.7565, lon: -104.9945 }, tags: { amenity: 'parking', fee: 'no', access: 'customers' } },
    { type: 'way', id: 6, center: { lat: 39.7580, lon: -104.9950 }, tags: { amenity: 'parking', parking: 'street_side' } },
    { type: 'way', id: 7, center: { lat: 39.7590, lon: -104.9960 }, tags: { amenity: 'parking' } },
    { type: 'way', id: 8, center: { lat: 39.7600, lon: -104.9970 }, tags: { amenity: 'parking' } },
    { type: 'way', id: 9 },
  ];
  const spots = parkingOf({ elements: els }, at);
  assert.equal(spots.length, 5);
  assert.deepEqual(spots.map((s) => s.id), ['way/2', 'way/5', 'way/1', 'way/6', 'way/7']);
  assert.equal(spots[0].rate.text, '$4/hour'); assert.equal(spots[0].hours, 'Open 24/7'); assert.equal(spots[0].spaces, 300); assert.equal(spots[0].kind, 'Garage');
  assert.equal(spots[1].name, 'Parking'); assert.equal(spots[1].access, 'Customers only'); assert.equal(spots[1].rate.text, 'Free');
});

test('the searches and links', () => {
  const u = new URL(placeUrl('Coors Field', { lat: 39.74, lon: -105.06 }));
  assert.equal(u.hostname, 'nominatim.openstreetmap.org'); assert.equal(u.searchParams.get('q'), 'Coors Field'); assert.equal(u.searchParams.get('limit'), '5'); assert.ok(u.searchParams.get('viewbox'));
  assert.deepEqual(placesOf([{ name: 'Coors Field', display_name: 'Coors Field, 2001, Blake Street, Denver, Colorado, USA', lat: '39.756', lon: '-104.994' }, { lat: 'x' }]), [{ name: 'Coors Field', detail: '2001, Blake Street, Denver', lat: 39.756, lon: -104.994 }]);
  assert.match(parkingQuery(39.7, -105, 800), /amenity"="parking"\]\(around:800,39.7,-105\)/);
  assert.deepEqual(rateLinks({ lat: 1, lon: 2, name: 'X' }).map((l) => l.label), ['SpotHero rates', 'ParkWhiz rates', 'Parking on Google Maps']);
  assert.match(spotLinks({ lat: 1, lon: 2 })[0].url, /destination=1,2/);
});
