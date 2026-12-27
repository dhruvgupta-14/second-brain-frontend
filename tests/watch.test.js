import test from 'node:test';
import assert from 'node:assert/strict';
import { advance, nextSeason, rewatch } from '../src/lib/watch.js';

const series = { id:'1', title:'Test', type:'SERIES', season:2, episodes:8, progress:7 };
test('last episode completes on the local day and never exceeds total', () => {
  const patch = advance(series, '2026-01-02');
  assert.equal(patch.watchedOn, '2026-01-02');
  assert.equal(patch.status, 'WATCHED');
  assert.equal(advance({ ...series, progress:8 }, '2026-01-03').progress, 8);
  assert.equal(advance({}, '2026-01-01').status, 'WATCHING');
});
test('next season starts a new entry without stale episode counts or ratings', () => {
  const item = nextSeason({ ...series, rating:4, runtime:45 });
  assert.equal(item.id, undefined);
  assert.equal(item.season, 3);
  for (const field of ['episodes', 'rating', 'progress', 'runtime']) assert.equal(item[field], undefined);
  assert.equal(item.title, series.title);
  assert.equal(item.status, 'WATCHLIST');
});
test('a rewatch never writes over an earlier viewing', () => {
  const again = rewatch({ ...series, watchedOn:'2025-12-01', review:'first', rating:3 }, '2026-01-02');
  assert.equal(again.season, 2);
  assert.equal(again.progress, 0);
  assert.equal(again.rewatch, true);
  for (const field of ['id','rating','review','watchedOn']) assert.equal(again[field], undefined);
});
