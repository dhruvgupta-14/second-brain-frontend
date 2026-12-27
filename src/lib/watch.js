export function seasonArt(tmdb, row) {
  return tmdb ? {
    ...tmdb,
    seasonPoster:row?.poster ?? null,
    seasonYear:Number(row?.airDate?.slice(0, 4)) || null,
  } : null;
}

export function rewatch(item, today) {
  const { title, type, season, episodes, tmdb, runtime, platform, favorite } = item;
  return { title, type, season, episodes, tmdb, runtime, platform, favorite,
    status:'WATCHING', progress:0, startedOn:today, rewatch:true };
}

export function advance(item, today) {
  const progress = Math.min((item.progress ?? 0) + 1, item.episodes || 100000);
  const done = progress === item.episodes;
  return {
    progress, progressOn:today, startedOn:item.startedOn ?? (item.progress ? null : today),
    status:done ? 'WATCHED' : 'WATCHING', watchedOn:done ? today : null,
  };
}

export function nextSeason(item, details) {
  const season = (item.season ?? 0) + 1;
  const row = details?.seasons.find((s) => s.season === season);
  const tmdb = details?.tmdb ?? item.tmdb;
  return {
    title:item.title, type:'SERIES', season, status:'WATCHLIST',
    episodes:row?.episodes ?? null, runtime:details?.runtime ?? item.runtime,
    tmdb:seasonArt(tmdb, row),
    platform:item.platform,
  };
}
