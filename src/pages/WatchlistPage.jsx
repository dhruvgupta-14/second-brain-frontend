import { Check, Heart, Shuffle, LayoutGrid, List, Clapperboard, Film, Mic, Star, Tv, Video } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { api, errorText } from '@/api/client';
import { advance, nextSeason, rewatch, seasonArt } from '@/lib/watch';
import { useAction, useGet } from '@/api/hooks';
import { Catalog, Credits, Poster, useDetails } from '@/components/watch/Catalog';
import { CustomCover } from '@/components/watch/CustomCover';
import { AddEntry, EntrySearch, EntrySheet, useEntryEditor } from '@/components/editors/EntrySheet';
import { PageHeader } from '@/components/PageHeader';
import { Button, IconButton } from '@/components/ui/Button';
import { Card, Progress, Empty, ErrorState, Skeleton } from '@/components/ui/bits';
import { DateField, Field, FieldRow, Input, Segmented, Select, Textarea, Toggle } from '@/components/ui/Field';
import { fmtDay, localDay } from '@/lib/dates';

const TYPES = {
  MOVIE: { label: 'Movie', icon: Film },
  SERIES: { label: 'Series', icon: Tv },
  STANDUP: { label: 'Stand-up', icon: Mic },
  DOCUMENTARY: { label: 'Documentary', icon: Clapperboard },
  OTHER: { label: 'Other', icon: Video },
};
const TABS = [
  { value: 'WATCHLIST', label: 'To watch' },
  { value: 'WATCHING', label: 'Watching' },
  { value: 'WATCHED', label: 'Watched' },
];

function TypeSelect({ filter, value, onChange }) {
  return (
    <Select id={filter ? 'type-filter' : 'watch-type'} aria-label={filter ? 'Filter by type' : 'Type'}
      className={filter ? 'w-auto max-w-[52%] sm:max-w-44' : ''} value={value} onChange={(e) => onChange(e.target.value)}>
      {filter && <option value="">All types</option>}
      {Object.entries(TYPES).map(([key, type]) => <option key={key} value={key}>{type.label}</option>)}
    </Select>
  );
}

export function WatchlistPage() {
  const editor = useEntryEditor('/watchlist');
  const [favorites, setFavorites] = useState(false);
  const [list, setList] = useState(() => localStorage.getItem('watch-layout') === 'list');
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const status = TABS.find((tab) => tab.value === editor.params.get('status'))?.value ?? 'WATCHLIST';
  const watched = status === 'WATCHED';
  const setStatus = (status) => editor.setParams({ status }, { replace: true });
  const { data:rows = [], isPending, error, refetch } = useGet('/watchlist', { status, type, q });
  const data = favorites ? rows.filter((item) => item.favorite) : rows;
  const groups = new Map();
  for (const item of data) {
    const month = watched ? item.watchedOn.slice(0, 7) : 'planned';
    if (!groups.has(month)) groups.set(month, []);
    groups.get(month).push(item);
  }

  return (
    <div>
      <PageHeader title="Watchlist"
        actions={<AddEntry label={watched ? 'Log watched' : 'Add title'} onClick={() => editor.open({ status, type: type || 'MOVIE' })} />} />
      <Segmented size="sm" options={TABS} value={status} onChange={setStatus} className="mb-4 max-w-sm" />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto sm:flex-1">
          <EntrySearch label="Search titles" onChange={setQ} />
          <IconButton variant="secondary" label={list ? 'Poster grid' : 'List view'} icon={list ? LayoutGrid : List}
            onClick={() => { setList(!list); localStorage.setItem('watch-layout', list ? 'grid' : 'list'); }} />
        </div>
        <TypeSelect filter value={type} onChange={setType} />
        <Button size="sm" className="min-h-10" variant={favorites ? 'primary' : 'secondary'}
          aria-label="Favourites" aria-pressed={favorites} onClick={() => setFavorites(!favorites)}>
          <Heart size={15} className={favorites ? 'fill-current' : ''} /><span className="hidden min-[440px]:inline">Favourites</span>
        </Button>
        {status === 'WATCHLIST' && data.length > 0 && <Button variant="secondary" size="sm" className="min-h-10"
          aria-label="Pick for me" title="Pick for me" onClick={() => editor.open(data[Math.floor(Math.random() * data.length)])}>
          <Shuffle size={15} /><span className="hidden min-[440px]:inline">Pick for me</span>
        </Button>}
      </div>
      {isPending ? <Skeleton className="h-40" /> : error ? <ErrorState error={error} onRetry={refetch} /> : !data.length ? (
        <Empty icon={Film} title={q || type || favorites ? 'No matching titles' : watched ? 'No viewing history yet' : status === 'WATCHING' ? 'Nothing in progress' : 'Your watchlist is empty'}>
          {q || type || favorites ? 'Try another title or clear the filters.' : watched ? 'Log a title with the date you watched it to start your monthly history.' : 'Save a film, series, stand-up special or anything else you want to watch.'}
        </Empty>
      ) : (
        <div className="space-y-6">
          {[...groups].map(([key, items]) => (
            <section key={key}>
              <h2 className="mb-2 px-1 font-sans text-[13px] font-bold tracking-wide text-muted uppercase">
                {watched ? fmtDay(`${key}-01`, 'monthYear') : status === 'WATCHING' ? 'Continue watching' : 'To watch'} · {items.length}
              </h2>
              <div className={list ? 'space-y-2' : 'grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6'}>
                {items.map((item) => <WatchCard key={item.id} item={item} list={list} open={editor.open} />)}
              </div>
            </section>
          ))}
        </div>
      )}
      <Credits />
      {editor.entry && <WatchSheet item={{ status, type: type || 'MOVIE', ...editor.entry }} onClose={editor.close} onSaved={(item) => setStatus(item.status)} />}
    </div>
  );
}

function WatchCard({ item, list, open }) {
  const watched = item.status === 'WATCHED';
  const series = item.type === 'SERIES';
  const { label, icon:Icon } = TYPES[item.type];
  const [finding, setFinding] = useState(false);
  const change = useAction('/watchlist', (body) => api('/watchlist/' + item.id, { method:'PATCH', body }));
  const update = (patch) => change.mutate(patch, {
    onSuccess: (saved) => toast.success(saved.status === 'WATCHED' ? 'Moved to Watched' :
      item.status === 'WATCHLIST' ? 'Moved to Watching' : 'Episode ' + saved.progress + ' logged'),
    onError: (err) => toast.error(errorText(err)),
  });
  async function addSeason() {
    setFinding(true);
    let details;
    try {
      if (item.tmdb?.kind === 'tv') details = await api('/catalog/tv/' + item.tmdb.id);
    } catch {
      toast('Could not check TMDB. Enter the season manually.');
    } finally { setFinding(false); }
    if (details && !details.seasons.some((s) => s.season === item.season + 1))
      toast('Next season not listed on TMDB. Check the number before saving.');
    open(nextSeason(item, details));
  }
  return <Card className={'flex min-w-0 gap-2 rounded-2xl p-2 ' + (list ? 'flex-row flex-wrap items-center' : 'flex-col')}>
    <button type="button" onClick={() => open(item)}
      className={'flex min-w-0 flex-1 gap-2 text-left hover:text-accent ' + (list ? 'items-center' : 'flex-col')}>
      <Poster item={item} className={list ? 'h-24 w-16' : 'aspect-[2/3] w-full'} />
      <span className="block w-full min-w-0 space-y-1 px-1 pb-1">
        <strong className="line-clamp-2 text-[15px] leading-snug [overflow-wrap:anywhere]">{item.favorite && <Heart size={14} aria-label="Favourite" className="mr-1 inline fill-accent text-accent" />}{item.title}</strong>
        {(item.platform || item.rewatch) && <span className="block truncate text-xs font-medium text-muted">
          {[item.platform, item.rewatch && 'Rewatch'].filter(Boolean).join(' · ')}
        </span>}
        <span className="flex flex-wrap items-center gap-1 text-xs font-medium text-muted">
          <Icon size={13} />{series ? seasonName(item.season) : label}
          {(item.tmdb?.seasonYear || item.tmdb?.year) && ' · ' + (item.tmdb.seasonYear || item.tmdb.year)}
        </span>
        {series && item.status === 'WATCHING' && <span className="block text-xs text-accent-ink">
          Episode {item.progress ?? 0}{item.episodes ? ' of ' + item.episodes : ''}
          {item.episodes && <Progress className="mt-2 h-1.5" label="Season progress" value={100 * item.progress / item.episodes} />}
        </span>}
        {watched && <span className="flex flex-wrap items-center gap-1 text-xs text-muted">
          {fmtDay(item.watchedOn,'month')}
          {item.rating && <><Star className="ml-1 fill-warn text-warn" size={13} />{item.rating}/5</>}
        </span>}
        {list && item.notes && <span className="line-clamp-2 text-xs text-muted [overflow-wrap:anywhere]">{item.notes}</span>}
      </span>
    </button>
    <div className={list ? 'flex w-full flex-wrap justify-end gap-1 sm:w-auto' : 'grid gap-1'}>
    {watched && <Button size="sm" className="min-h-10" variant="secondary"
      onClick={() => open(rewatch(item,localDay()))}>Rewatch</Button>}
    {item.status === 'WATCHLIST' && <Button size="sm" className="min-h-10" loading={change.isPending}
      onClick={() => update({ status:'WATCHING', startedOn:localDay() })}>Start</Button>}
    {item.status === 'WATCHING' && series && (!item.episodes || item.progress < item.episodes) &&
      <Button size="sm" className="min-h-10" loading={change.isPending}
        onClick={() => update(advance(item, localDay()))}>+ Episode</Button>}
    {watched && series && item.season != null && item.season < 9999 &&
      <Button size="sm" className="min-h-10" variant="soft" loading={finding} onClick={addSeason}>Next season</Button>}
    {!watched && <Button size="sm" disabled={change.isPending} className="min-h-10" variant="soft" aria-label={'Mark ' + item.title + ' watched'}
      onClick={() => open({ ...item, status:'WATCHED', watchedOn:localDay() })}>
      <Check size={15} /> Watched
    </Button>}
    </div>
  </Card>;
}

function seasonName(value) {
  return value == null || value === '' ? 'Series · Unspecified season' : Number(value) === 0 ? 'Specials' : 'Season ' + value;
}

function SeasonHistory({ id }) {
  const { data, error } = useGet('/watchlist/' + id + '/seasons');
  if (error || !data?.length) return null;
  return <details className="rounded-xl bg-sunken px-3 text-sm">
    <summary className="cursor-pointer py-3 font-semibold">Your seasons · {data.length}</summary>
    {data.map((row, i) => <div key={i} className="flex flex-wrap justify-between gap-1 border-t border-line py-2">
      <strong>{seasonName(row.season)}{row.rewatch && ' · Rewatch'}</strong>
      <span>{TABS.find((tab) => tab.value === row.status)?.label}
        {row.status === 'WATCHING' && ' · ' + row.progress + '/' + (row.episodes || '?')}
        {row.watchedOn && ' · ' + fmtDay(row.watchedOn)}
        {row.rating && ' · ' + row.rating + '/5'}
      </span>
    </div>)}
  </details>;
}

function WatchSheet({ item, onClose, onSaved }) {
  const [title, setTitle] = useState(item.title ?? '');
  const [type, setType] = useState(item.type ?? 'MOVIE');
  const [status, setStatus] = useState(item.status ?? 'WATCHLIST');
  const [watchedOn, setWatchedOn] = useState(item.watchedOn ?? localDay());
  const [rating, setRating] = useState(item.rating ?? '');
  const [platform, setPlatform] = useState(item.platform ?? '');
  const [review, setReview] = useState(item.review ?? '');
  const [favorite, setFavorite] = useState(item.favorite ?? false);
  const [notes, setNotes] = useState(item.notes ?? '');
  const [tmdb, setTmdb] = useState(item.tmdb ?? null);
  const [cover, setCover] = useState();
  const [converting, setConverting] = useState(false);
  const [runtime, setRuntime] = useState(item.runtime ?? '');
  const [season, setSeason] = useState(item.season ?? '');
  const [episodes, setEpisodes] = useState(item.episodes ?? '');
  const [progress, setProgress] = useState(item.progress ?? 0);
  const [started, setStarted] = useState(item.startedOn ?? '');
  const series = type === 'SERIES';
  const details = useDetails(tmdb?.kind === 'tv' && series ? tmdb : null);
  const seasons = details.data?.seasons ?? [];
  function pickSeason(number) {
    const row = seasons.find((s) => s.season === number);
    setSeason(number);
    setEpisodes(row?.episodes ?? '');
    if (tmdb) setTmdb(seasonArt(tmdb, row));
  }
  function choose(match) {
    setTmdb(match?.tmdb ?? null);
    if (!match) return;
    setRuntime(match.runtime ?? runtime);
    if (match.tmdb.kind === 'tv') {
      const selected = season !== '' ? Number(season) : item.id ? null : 1;
      const chosen = match.seasons.find((s) => s.season === selected);
      if (chosen) {
        setSeason(chosen.season);
        setEpisodes(chosen.episodes ?? episodes);
        setTmdb(seasonArt(match.tmdb, chosen));
      }
    }
    if (!item.id) setTitle(match.title);
    if (['MOVIE','SERIES'].includes(type)) setType(match.tmdb.kind === 'tv' ? 'SERIES' : 'MOVIE');
  }
  const watched = status === 'WATCHED';
  const tracking = status !== 'WATCHLIST';
  const body = { title, type, status, notes, tmdb, platform, review, favorite, rewatch:Boolean(item.rewatch), runtime:Number(runtime) || null,
    season:series && season !== '' ? Number(season) : null,
    episodes:series && episodes ? Number(episodes) : null,
    progress:series && tracking ? Number(watched && episodes ? episodes : progress) : 0,
    progressOn:localDay(), startedOn:tracking && started ? started : null, cover,
    watchedOn: watched ? watchedOn : null, rating: watched && rating ? Number(rating) : null };

  return (
    <EntrySheet title={item.id ? 'Edit title' : item.rewatch ? 'Rewatch' : 'Add title'} id={item.id} path="/watchlist" body={body} onClose={onClose}
      onSaved={onSaved} disabled={converting || !title.trim() || (watched && !watchedOn)}>
      <Field label="Title" htmlFor="watch-title">
        <Input id="watch-title" required value={title} onChange={(e) => setTitle(e.target.value)} maxLength={240} />
      </Field>
      {series && item.id && item.type === 'SERIES' && <SeasonHistory id={item.id} />}
      <Catalog title={title} tmdb={tmdb} select={choose} />
      <CustomCover item={item} cover={cover} setCover={setCover} busy={converting} setBusy={setConverting} />
      <FieldRow>
        <Field label="Type" htmlFor="watch-type"><TypeSelect value={type} onChange={setType} /></Field>
        <Field label={type === 'SERIES' ? 'Minutes per episode' : 'Runtime (min)'} htmlFor="watch-runtime">
          <Input id="watch-runtime" type="number" min="1" max="10080" value={runtime} onChange={(e) => setRuntime(e.target.value)} />
        </Field>
      </FieldRow>
      {series && season !== '' && seasons.some((s) => s.season > Number(season)) &&
        <p className="text-sm font-medium text-accent-ink">TMDB lists a later season. {seasons.some((s) => s.season > Number(season) && s.airDate && s.airDate <= localDay())
          ? 'A newer season has aired.' : 'Release date upcoming or unknown.'}</p>}
      {series && <FieldRow>
        <Field label="Season" htmlFor="watch-season" hint="Use 0 for specials.">
          <Input type="number" id="watch-season" min="0" max="9999" placeholder="Unspecified" value={season}
            onChange={(e) => pickSeason(e.target.value === '' ? '' : Number(e.target.value))} />
          {seasons.length > 0 && <Select aria-label="Available seasons" value={season} onChange={(e) => pickSeason(e.target.value === '' ? '' : Number(e.target.value))}>
            <option value="">Choose from TMDB</option>
            {seasons.map((s) => <option key={s.season} value={s.season}>{seasonName(s.season)} · {s.episodes ?? '?'} ep</option>)}
          </Select>}
        </Field>
        <Field label="Total episodes" htmlFor="watch-episodes">
          <Input id="watch-episodes" type="number" min="1" max="100000" placeholder="Unknown" value={episodes} onChange={(e) => setEpisodes(e.target.value)} />
        </Field>
      </FieldRow>}
      <Segmented size="sm" value={status} options={TABS} onChange={setStatus} />
      {tracking && <FieldRow>
        <DateField id="watch-start" label="Started on (optional)" max={watched ? watchedOn : localDay()} value={started} onChange={setStarted} />
        {series && <Field label="Episodes watched" htmlFor="watch-progress">
          <Input type="number" id="watch-progress" min="0" max={episodes || 100000} disabled={Boolean(watched && episodes)}
            value={watched && episodes ? episodes : progress} onChange={(e) => setProgress(e.target.value)} />
        </Field>}
      </FieldRow>}
      {!tracking && item.progress > 0 && <p className="text-sm text-muted">Moving back to To watch clears episode progress.</p>}
      {watched && (
        <FieldRow>
          <DateField label="Watched on" id="watched-on" required max={localDay()} value={watchedOn} onChange={setWatchedOn} />
          <Field label="Rating (optional)" htmlFor="watch-rating">
            <Select id="watch-rating" value={rating} onChange={(e) => setRating(e.target.value)}>
              <option value="">Unrated</option>
              {[5, 4, 3, 2, 1].map((n) => <option value={n} key={n}>{n} / 5</option>)}
            </Select>
          </Field>
        </FieldRow>
      )}
      {!watched && item.watchedOn && <p className="text-sm text-muted">Saving clears the watched date and rating.</p>}
      <Field label="Platform" htmlFor="watch-platform">
        <Input id="watch-platform" placeholder="Netflix, Prime Video, cinema…" maxLength={80}
          value={platform} onChange={(e) => setPlatform(e.target.value)} />
      </Field>
      <Toggle label="Favourite" checked={favorite} onChange={setFavorite} />
      {(watched || review) && <Field label="My review" htmlFor="watch-review">
        <Textarea id="watch-review" value={review} maxLength={4000} onChange={(e) => setReview(e.target.value)} />
      </Field>}
      <Field label="Notes (optional)" htmlFor="watch-notes">
        <Textarea id="watch-notes" value={notes} maxLength={10000} onChange={(e) => setNotes(e.target.value)} />
      </Field>
    </EntrySheet>
  );
}
