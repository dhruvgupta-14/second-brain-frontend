import test from 'node:test';
import assert from 'node:assert/strict';
import { advance, nextSeason } from '../src/lib/watch.js';

const series = { id:'1', title:'Test', type:'SERIES', season:2, episodes:8, progress:7,
  tmdb:{ kind:'tv', id:1, seasonPoster:'/old.jpg' } };
test('last episode completes on the local day and never exceeds total', () => {
  const patch = advance(series, '2026-01-02');
  assert.equal(patch.watchedOn, '2026-01-02');
  assert.equal(patch.status, 'WATCHED');
  assert.equal(advance({ ...series, progress:8 }, '2026-01-03').progress, 8);
  assert.equal(advance({}, '2026-01-01').status, 'WATCHING');
});
test('next season starts a new entry without stale episode counts or ratings', () => {
  const item = nextSeason(series, { seasons:[{season:3, episodes:5, poster:'/new.jpg'}] });
  assert.equal(item.id, undefined);
  assert.equal(item.season, 3);
  assert.equal(item.episodes, 5);
  assert.equal(item.tmdb.seasonPoster, '/new.jpg');
  assert.equal(nextSeason(series).tmdb.seasonPoster, null);
});
