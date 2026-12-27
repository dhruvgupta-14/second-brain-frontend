import { useState } from 'react';
import { Film, Search, X } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { api, errorText } from '@/api/client';
import { Button, IconButton } from '@/components/ui/Button';
import { cn } from '@/lib/cn';

export function Poster({ item, className }) {
  const [failed, setFailed] = useState([]);
  const paths = [item.tmdb?.seasonPoster, item.tmdb?.poster];
  const custom = item.cover ? 'data:image/jpeg;base64,' + item.cover :
    item.hasCover && item.id ? '/api/watchlist/' + item.id + '/cover?v=' + encodeURIComponent(item.updatedAt) : null;
  const src = [custom, ...paths.filter(Boolean).map((p) => 'https://image.tmdb.org/t/p/w342' + p)]
    .find((url) => url && !failed.includes(url));
  return <span className={cn('relative grid shrink-0 place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-accent-soft to-sunken text-accent-ink', className)}>
    {src ? <img className="absolute inset-0 h-full w-full object-cover" src={src} loading="lazy" decoding="async"
      referrerPolicy="no-referrer" alt="" onError={() => setFailed((old) => [...old, src])} /> : <Film aria-hidden size={22} />}
  </span>;
}

export function Credits() {
  return <section aria-label="Credits" className="mt-7 space-y-2 border-t border-line pt-4 text-xs text-muted">
    <a href="https://www.themoviedb.org/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2">
      Credits <img src="/tmdb.svg" width="94" height="13" alt="TMDB" />
    </a>
    <p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
  </section>;
}

export function useDetails(tmdb) {
  const path = tmdb && '/catalog/' + tmdb.kind + '/' + tmdb.id;
  return useQuery({ queryKey:['data','/catalog',path], enabled:Boolean(path), retry:false,
    staleTime:1000 * 60 * 30, queryFn:({ signal }) => api(path, { signal }) });
}

export function Catalog({ title, tmdb, select }) {
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState(null);
  const details = useDetails(picked?.tmdb);
  const matches = useQuery({ queryKey:['data','/catalog','search',query], enabled:!!query, retry:false,
    staleTime:300000, queryFn:({ signal }) => api('/catalog/search', { query:{ q:query }, signal }) });
  function close() { setQuery(''); setPicked(null); }
  return <div className="space-y-3 text-sm">
    <div className="flex items-center gap-1">
      <Button variant="soft" disabled={!title.trim()} className="flex-1" onClick={() => {
        setPicked(null); setQuery(title.trim().slice(0,120));
        if (query === title.trim().slice(0,120)) matches.refetch();
      }}><Search size={15} />Find poster</Button>
      {query && <IconButton icon={X} label="Close matches" onClick={close} />}
    </div>
    {query && <div className="space-y-1 rounded-xl bg-sunken p-2" aria-live="polite">
      {matches.isFetching ? <p>Searching TMDB…</p> : matches.error ? <p>{errorText(matches.error)}</p> :
        !matches.data?.length ? <p>No matches. Try a different title or save manually.</p> :
          picked ? <>
            <button type="button" className="p-2 text-accent-ink" onClick={() => setPicked(null)}>← All matches</button>
            {details.isPending ? <p>Loading details…</p> : details.error ? <p>{errorText(details.error)}</p> :
              <div className="space-y-2 p-1">
                <p className="font-bold">{details.data.title} · {details.data.tmdb.year}</p>
                <p className="line-clamp-3 text-muted">{details.data.tmdb.overview}</p>
                <Button className="w-full" onClick={() => { select(details.data); close(); }}>Use this match</Button>
              </div>}
          </> : matches.data.map((match) =>
            <button key={match.tmdb.kind + match.tmdb.id} type="button" onClick={() => setPicked(match)}
              className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-card">
              <Poster item={match} className="h-16 w-11" />
              <span><strong>{match.title}</strong><br />{[match.tmdb.year,match.tmdb.kind === 'tv' ? 'Series' : 'Movie',
                match.tmdb.language?.toUpperCase()].filter(Boolean).join(' · ')}</span>
            </button>)}
    </div>}
    {tmdb && <div className="flex items-start gap-3">
      <Poster item={{ tmdb }} className="h-24 w-16" />
      <div className="min-w-0">
        <p className="font-bold">{[tmdb.year,tmdb.language?.toUpperCase(),tmdb.score && 'TMDB ' + tmdb.score + '/10'].filter(Boolean).join(' · ')}</p>
        <p className="text-muted">{tmdb.genres?.join(' · ')}</p>
        {tmdb.overview && <details><summary className="cursor-pointer">Overview</summary>{tmdb.overview}</details>}
        <button type="button" className="py-2 text-accent-ink" onClick={() => { select(null); close(); }}>Unlink TMDB</button>
      </div>
    </div>}
  </div>;
}
