// Socials' Sports front → 📍 Area: one city's teams in every league.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AREAS, areaById, inArea, teamInArea, SPORTS_LEAGUES } from '../web/apps/socials/socials-sports-core.js';

const team = (abbr, name = '') => ({ abbr, name });
const game = (league, away, home) => ({ league, away, home });

test('Denver: the Broncos, Nuggets, Avalanche, Rockies and the CU Buffs (and Colorado State, Air Force); not other cities\' teams', () => {
  const d = areaById('denver'); assert.equal(d.name, 'Denver');
  assert.ok(inArea(game('nfl', team('KC', 'Kansas City Chiefs'), team('DEN', 'Denver Broncos')), d));
  assert.ok(inArea(game('nba', team('DEN', 'Denver Nuggets'), team('LAL', 'Los Angeles Lakers')), d));
  assert.ok(inArea(game('nhl', team('COL', 'Colorado Avalanche'), team('VGK', 'Vegas Golden Knights')), d));
  assert.ok(inArea(game('mlb', team('COL', 'Colorado Rockies'), team('SD', 'San Diego Padres')), d));
  assert.ok(inArea(game('ncaaf', team('COLO', 'Colorado Buffaloes'), team('UTAH', 'Utah Utes')), d));
  assert.ok(inArea(game('ncaaf', team('CSU', 'Colorado State Rams'), team('BSU', 'Boise State Broncos')), d));
  assert.equal(inArea(game('nhl', team('DAL', 'Dallas Stars'), team('MIN', 'Minnesota Wild')), d), false);
  // (An abbreviation means its own league only: DEN in hockey isn't Denver's team.)
  assert.equal(teamInArea(team('COL'), 'nfl', d), false);
});

test('every area: an id, a name, known leagues; all the big cities and Toronto; a team in several areas only where it should be', () => {
  const ids = new Set(); const leagues = new Set(SPORTS_LEAGUES.map(([id]) => id));
  for (const a of AREAS) {
    assert.ok(a.id && a.name && !ids.has(a.id), a.id); ids.add(a.id);
    for (const l of Object.keys(a.pro)) assert.ok(leagues.has(l) && l !== 'ncaaf', `${a.id}: ${l}`);
    assert.ok(Object.values(a.pro).flat().length > 0, `${a.id} has a pro team`);
  }
  for (const n of ['Denver', 'Toronto', 'New York', 'Los Angeles', 'Chicago', 'Boston', 'Dallas–Fort Worth', 'Phoenix', 'Seattle', 'Miami']) assert.ok(AREAS.some((a) => a.name === n), n);
  assert.deepEqual(Object.keys(areaById('toronto').pro).sort(), ['mlb', 'nba', 'nhl']);
  const ny = areaById('new-york'); assert.ok(inArea(game('nhl', team('NJ', 'New Jersey Devils'), team('BOS')), ny)); assert.ok(inArea(game('mlb', team('NYM'), team('ATL')), ny));
  // (College names match without accents or case.)
  assert.ok(inArea(game('ncaaf', team('SJSU', 'San Jose State Spartans'), team('X', 'Somewhere')), areaById('bay-area')));
  // (Each pro team belongs to one area.)
  const seen = new Map();
  for (const a of AREAS) for (const [l, abbrs] of Object.entries(a.pro)) for (const ab of abbrs) { const k = `${l}:${ab}`; assert.ok(!seen.has(k), `${k} in ${seen.get(k)} and ${a.id}`); seen.set(k, a.id); }
});
