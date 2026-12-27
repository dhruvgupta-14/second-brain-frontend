import { Check, Clapperboard, Film, Mic, Star, Tv, Video } from 'lucide-react';
import { useState } from 'react';
import { useGet } from '@/api/hooks';
import { Catalog, Credits, Poster, useDetails } from '@/components/watch/Catalog';
import { AddEntry, EntrySearch, EntrySheet, useEntryEditor } from '@/components/editors/EntrySheet';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card, Empty, ErrorState, Skeleton } from '@/components/ui/bits';
import { DateField, Field, FieldRow, Input, Segmented, Select, Textarea } from '@/components/ui/Field';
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
      className={filter ? 'w-auto max-w-[45%]' : ''} value={value} onChange={(e) => onChange(e.target.value)}>
      {filter && <option value="">All types</option>}
      {Object.entries(TYPES).map(([key, type]) => <option key={key} value={key}>{type.label}</option>)}
    </Select>
  );
}

export function WatchlistPage() {
  const editor = useEntryEditor('/watchlist');
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const status = TABS.find((tab) => tab.value === editor.params.get('status'))?.value ?? 'WATCHLIST';
  const watched = status === 'WATCHED';
  const setStatus = (status) => editor.setParams({ status }, { replace: true });
  const { data = [], isPending, error, refetch } = useGet('/watchlist', { status, type, q });
  const groups = new Map();
  for (const item of data) {
    const month = watched ? item.watchedOn.slice(0, 7) : 'planned';
    if (!groups.has(month)) groups.set(month, []);
    groups.get(month).push(item);
  }

  return (
    <div>
      <PageHeader title="Watchlist" subtitle="What’s next and what you’ve seen."
        actions={<AddEntry label={watched ? 'Log watched' : 'Add title'} onClick={() => editor.open({ status, type: type || 'MOVIE' })} />} />
      <Segmented size="sm" options={TABS} value={status} onChange={setStatus} className="mb-4 max-w-sm" />
      <div className="mb-5 flex items-center gap-2">
        <EntrySearch label="Search titles and notes" onChange={setQ} />
        <TypeSelect filter value={type} onChange={setType} />
      </div>
      {isPending ? <Skeleton className="h-40" /> : error ? <ErrorState error={error} onRetry={refetch} /> : !data.length ? (
        <Empty icon={Film} title={q || type ? 'No matching titles' : watched ? 'No viewing history yet' : 'Your watchlist is empty'}>
          {q || type ? 'Try another title or type.' : watched ? 'Log a title with the date you watched it to start your monthly history.' : 'Save a film, series, stand-up special or anything else you want to watch.'}
        </Empty>
      ) : (
        <div className="space-y-6">
          {[...groups].map(([key, items]) => (
            <section key={key}>
              <h2 className="mb-2 px-1 font-sans text-[13px] font-bold tracking-wide text-muted uppercase">
                {watched ? fmtDay(`${key}-01`, 'monthYear') : status === 'WATCHING' ? 'Continue watching' : 'To watch'} · {items.length}
              </h2>
              <Card className="divide-y divide-line/70 px-4">
                {items.map((item) => {
                  const { label } = TYPES[item.type];
                  return (
                    <div key={item.id} className="flex items-center gap-2 py-3">
                      <button type="button" onClick={() => editor.open(item)} className="flex min-w-0 flex-1 items-center gap-3 text-left hover:text-accent">
                        <Poster item={item} className="h-20 w-14" />
                        <span className="min-w-0">
                          <span className="block font-bold">{item.title}</span>
                          <span className="flex flex-wrap items-center gap-x-2 text-[13px] text-muted">
                            {item.type === 'SERIES' ? seasonName(item.season) : label}
                            {item.type === 'SERIES' && status === 'WATCHING' && ' · Ep ' + item.progress + '/' + (item.episodes || '?')}
                            {watched && <span>· {fmtDay(item.watchedOn, 'month')}</span>}
                            {item.rating && <span className="inline-flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-warn text-warn" />{item.rating}/5</span>}
                          </span>
                          {item.notes && <span className="mt-1 line-clamp-2 text-sm text-muted">{item.notes}</span>}
                        </span>
                      </button>
                      {!watched && (
                        <Button size="sm" variant="soft" aria-label={`Mark ${item.title} watched`}
                          onClick={() => editor.open({ ...item, status: 'WATCHED', watchedOn: localDay() })}>
                          <Check className="h-4 w-4" /> Watched
                        </Button>
                      )}
                    </div>
                  );
                })}
              </Card>
            </section>
          ))}
        </div>
      )}
      <Credits />
      {editor.entry && <WatchSheet item={{ status, type: type || 'MOVIE', ...editor.entry }} onClose={editor.close} onSaved={(item) => setStatus(item.status)} />}
    </div>
  );
}

function seasonName(value) {
  return value == null || value === '' ? 'Series · Unspecified season' : Number(value) === 0 ? 'Specials' : 'Season ' + value;
}

function WatchSheet({ item, onClose, onSaved }) {
  const [title, setTitle] = useState(item.title ?? '');
  const [type, setType] = useState(item.type ?? 'MOVIE');
  const [status, setStatus] = useState(item.status ?? 'WATCHLIST');
  const [watchedOn, setWatchedOn] = useState(item.watchedOn ?? localDay());
  const [rating, setRating] = useState(item.rating ?? '');
  const [notes, setNotes] = useState(item.notes ?? '');
  const [tmdb, setTmdb] = useState(item.tmdb ?? null);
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
    if (tmdb) setTmdb({ ...tmdb, seasonPoster:row?.poster ?? null });
  }
  function choose(match) {
    setTmdb(match?.tmdb ?? null);
    if (!match) return;
    setRuntime(match.runtime ?? runtime);
    if (match.tmdb.kind === 'tv') {
      const chosen = match.seasons.find((s) => s.season === (season === '' && !item.id ? 1 : season === '' ? -1 : Number(season)));
      if (chosen) {
        setSeason(chosen.season);
        setEpisodes(chosen.episodes ?? episodes);
        setTmdb({ ...match.tmdb, seasonPoster:chosen.poster });
      }
    }
    if (!item.id) setTitle(match.title);
    if (['MOVIE','SERIES'].includes(type)) setType(match.tmdb.kind === 'tv' ? 'SERIES' : 'MOVIE');
  }
  const watched = status === 'WATCHED';
  const tracking = status !== 'WATCHLIST';
  const body = { title, type, status, notes, tmdb, runtime:Number(runtime) || null,
    season:series && season !== '' ? Number(season) : null,
    episodes:series && episodes ? Number(episodes) : null,
    progress:series && tracking ? Number(watched && episodes ? episodes : progress) : 0,
    progressOn:localDay(), startedOn:tracking && started ? started : null,
    watchedOn: watched ? watchedOn : null, rating: watched && rating ? Number(rating) : null };

  return (
    <EntrySheet title={item.id ? 'Edit title' : 'Add title'} id={item.id} path="/watchlist" body={body} onClose={onClose}
      onSaved={onSaved} disabled={!title.trim() || (watched && !watchedOn)}>
      <Field label="Title" htmlFor="watch-title">
        <Input id="watch-title" required value={title} onChange={(e) => setTitle(e.target.value)} maxLength={240} />
      </Field>
      <Catalog title={title} tmdb={tmdb} select={choose} />
      <FieldRow>
        <Field label="Type" htmlFor="watch-type"><TypeSelect value={type} onChange={setType} /></Field>
        <Field label={type === 'SERIES' ? 'Minutes per episode' : 'Runtime (min)'} htmlFor="watch-runtime">
          <Input id="watch-runtime" type="number" min="1" max="10080" value={runtime} onChange={(e) => setRuntime(e.target.value)} />
        </Field>
      </FieldRow>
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
      {!watched && item.watchedOn && <p className="text-sm text-muted">Saving as “To watch” clears the watched date and rating.</p>}
      <Field label="Notes (optional)" htmlFor="watch-notes">
        <Textarea id="watch-notes" value={notes} maxLength={10000} onChange={(e) => setNotes(e.target.value)} />
      </Field>
    </EntrySheet>
  );
}
