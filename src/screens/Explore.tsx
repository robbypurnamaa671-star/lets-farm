import { useDeferredValue, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Heart, Plus, Search, SearchX, X } from 'lucide-react';
import { db } from '../db/db';
import type { CropCategoryId, Difficulty } from '../db/types';
import { CROP_CATEGORIES } from '../content/crops';
import { CropArt } from '../components/CropArt';
import { TabHeader } from '../components/PageHeader';
import { Chips, EmptyState, IconButton, Loading, Pill, cx } from '../components/ui';
import { CustomCropForm } from '../forms/CustomCropForm';
import { DIFFICULTY } from '../lib/meta';
import { toggleFavorite } from '../db/repo';

type CatFilter = 'all' | 'favorites' | CropCategoryId;
type DiffFilter = 'any' | Difficulty;

const SESSION_KEY = 'letsfarm.explore.filters';

function loadFilters(): { cat: CatFilter; diff: DiffFilter; q: string } {
  try {
    return { cat: 'all', diff: 'any', q: '', ...JSON.parse(sessionStorage.getItem(SESSION_KEY) || '{}') };
  } catch {
    return { cat: 'all', diff: 'any', q: '' };
  }
}

export default function Explore() {
  const initial = useMemo(loadFilters, []);
  const [q, setQ] = useState(initial.q);
  const [cat, setCat] = useState<CatFilter>(initial.cat);
  const [diff, setDiff] = useState<DiffFilter>(initial.diff);
  const [customOpen, setCustomOpen] = useState(false);
  const query = useDeferredValue(q.trim().toLowerCase());

  const crops = useLiveQuery(() => db.crops.orderBy('name').toArray(), []);
  const favorites = useLiveQuery(async () => new Set((await db.favorites.toArray()).map((f) => f.cropId)), []);

  const results = useMemo(() => {
    if (!crops) return undefined;
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ cat, diff, q }));
    return crops.filter((c) => {
      if (cat === 'favorites' && !favorites?.has(c.id)) return false;
      if (cat !== 'all' && cat !== 'favorites' && c.category !== cat) return false;
      if (diff !== 'any' && c.difficulty !== diff) return false;
      if (!query) return true;
      return [c.name, c.localName, c.scientificName, ...(c.tags ?? [])].some((s) => s.toLowerCase().includes(query));
    });
  }, [crops, favorites, cat, diff, query, q]);

  return (
    <div className="animate-fade">
      <TabHeader
        title="Explore crops"
        subtitle={crops ? `${crops.length} crop guides, all available offline` : undefined}
        actions={
          <IconButton label="Add your own crop" onClick={() => setCustomOpen(true)} className="bg-surface shadow-card">
            <Plus className="size-5" />
          </IconButton>
        }
      />
      <div className="sticky z-20 space-y-3 bg-bg/95 px-4 pt-1 pb-3 backdrop-blur-md" style={{ top: 'var(--safe-top)' }}>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink-3" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            type="search"
            placeholder="Search chili, kangkung, rice…"
            className="w-full rounded-2xl border border-line bg-surface py-3 pr-10 pl-12 text-ink shadow-card outline-none placeholder:text-ink-3 focus:border-primary"
            aria-label="Search crops"
          />
          {q && (
            <button type="button" onClick={() => setQ('')} className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1 text-ink-3" aria-label="Clear search">
              <X className="size-4" />
            </button>
          )}
        </div>
        <Chips<CatFilter>
          value={cat}
          onChange={setCat}
          options={[
            { value: 'all', label: 'All' },
            { value: 'favorites', label: 'Favorites', icon: <Heart className="size-3.5" /> },
            ...CROP_CATEGORIES.map((c) => ({ value: c.id as CatFilter, label: c.name })),
          ]}
        />
        <div className="flex gap-2">
          {(['any', 'easy', 'medium', 'hard'] as DiffFilter[]).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDiff(d)}
              aria-pressed={diff === d}
              className={cx('press rounded-xl px-3 py-1.5 text-xs font-semibold', diff === d ? 'bg-ink text-bg' : 'bg-surface-3 text-ink-2')}
            >
              {d === 'any' ? 'Any level' : DIFFICULTY[d].label}
            </button>
          ))}
        </div>
      </div>

      <div className="px-4">
        {!results ? (
          <Loading />
        ) : results.length === 0 ? (
          cat === 'favorites' && !query ? (
            <EmptyState icon={<Heart className="size-8" />} title="No favorites yet" message="Tap the heart on any crop to save it here for quick access." />
          ) : (
            <EmptyState
              icon={<SearchX className="size-8" />}
              title="No crops found"
              message="Try another search or filter. You can also add your own crop."
              action={
                <button type="button" className="press rounded-2xl bg-primary px-4 py-2.5 font-semibold text-white dark:text-night" onClick={() => setCustomOpen(true)}>
                  Add a custom crop
                </button>
              }
            />
          )
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {results.map((c) => {
              const fav = favorites?.has(c.id);
              return (
                <div key={c.id} className="relative" style={{ contentVisibility: 'auto', containIntrinsicSize: '230px' }}>
                  <Link to={`/explore/${c.id}`} className="press block overflow-hidden rounded-[var(--radius-card)] bg-surface shadow-card">
                    <CropArt art={c.art} className="aspect-[4/3] w-full" rounded={false} label={c.name} />
                    <div className="p-3">
                      <div className="truncate font-bold text-ink">{c.name}</div>
                      <div className="truncate text-xs text-ink-3">{c.localName}</div>
                      <div className="mt-2 flex items-center gap-1.5">
                        <Pill tone={DIFFICULTY[c.difficulty].tone}>{DIFFICULTY[c.difficulty].label}</Pill>
                        {c.isCustom && <Pill tone="earth">Mine</Pill>}
                      </div>
                    </div>
                  </Link>
                  <button
                    type="button"
                    onClick={() => toggleFavorite(c.id)}
                    aria-label={fav ? `Remove ${c.name} from favorites` : `Add ${c.name} to favorites`}
                    aria-pressed={fav}
                    className="press absolute top-2 right-2 flex size-9 items-center justify-center rounded-full bg-white/85 shadow-sm backdrop-blur dark:bg-black/40"
                  >
                    <Heart className={cx('size-[18px]', fav ? 'fill-[#E63946] text-[#E63946]' : 'text-[#4F6158] dark:text-white')} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
        <p className="mt-6 px-2 text-center text-xs leading-relaxed text-ink-3">
          Crop information is general guidance for small-scale growing in Indonesia. Timings and results vary with variety, location, weather and care.
        </p>
      </div>
      <CustomCropForm open={customOpen} onClose={() => setCustomOpen(false)} />
    </div>
  );
}
