export function rewatch(item, today) {
  const { title, type, season, episodes, runtime, platform, favorite } = item;
  return { title, type, season, episodes, runtime, platform, favorite,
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

export function nextSeason(item) {
  return {
    title:item.title, type:'SERIES', season:(item.season ?? 0) + 1, status:'WATCHLIST',
    platform:item.platform,
  };
}
