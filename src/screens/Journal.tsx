import { useDeferredValue, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { NotebookPen, Plus, Search } from 'lucide-react';
import { db } from '../db/db';
import type { JournalEntry, JournalKind } from '../db/types';
import { PageHeader } from '../components/PageHeader';
import { PhotoThumb } from '../components/Photos';
import { Button, Chips, EmptyState, Loading, Pill } from '../components/ui';
import { JournalForm } from '../forms/JournalForm';
import { JOURNAL_KINDS, journalKind } from '../lib/meta';
import { formatDate, parseISODate } from '../lib/dates';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export default function Journal() {
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<'all' | JournalKind>('all');
  const [form, setForm] = useState<{ entry?: JournalEntry | null } | null>(null);
  const query = useDeferredValue(q.trim().toLowerCase());

  const data = useLiveQuery(async () => {
    const [entries, projects, plantings] = await Promise.all([db.journal.orderBy('date').reverse().toArray(), db.projects.toArray(), db.plantings.toArray()]);
    return { entries, projectNames: new Map(projects.map((p) => [p.id, p.name])), plantingNames: new Map(plantings.map((p) => [p.id, p.cropName])) };
  }, []);

  if (!data) return <Loading />;
  const list = data.entries
    .filter((e) => kind === 'all' || e.kind === kind)
    .filter((e) => !query || [e.title, e.body, e.weather, e.projectId ? data.projectNames.get(e.projectId) : '', e.plantingId ? data.plantingNames.get(e.plantingId) : ''].some((s) => s?.toLowerCase().includes(query)))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);

  const groups: { key: string; label: string; items: JournalEntry[] }[] = [];
  for (const e of list) {
    const d = parseISODate(e.date);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const g = groups.find((x) => x.key === key);
    if (g) g.items.push(e);
    else groups.push({ key, label: `${MONTHS[d.getMonth()]} ${d.getFullYear()}`, items: [e] });
  }

  return (
    <div className="animate-fade">
      <PageHeader
        title="Farming journal"
        subtitle={`${data.entries.length} entr${data.entries.length === 1 ? 'y' : 'ies'}`}
        fallback="/farm"
        actions={
          <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setForm({})}>
            Write
          </Button>
        }
      />
      <div className="space-y-4 px-4">
        {data.entries.length > 0 && (
          <>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink-3" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                type="search"
                placeholder="Search your journal"
                aria-label="Search journal"
                className="w-full rounded-2xl border border-line bg-surface py-3 pr-4 pl-12 text-ink outline-none placeholder:text-ink-3 focus:border-primary"
              />
            </div>
            <Chips value={kind} onChange={setKind} options={[{ value: 'all', label: 'All' }, ...JOURNAL_KINDS.map((k) => ({ value: k.id, label: `${k.emoji} ${k.label}` }))]} />
          </>
        )}
        {data.entries.length === 0 ? (
          <EmptyState
            icon={<NotebookPen className="size-8" />}
            title="Your farming story starts here"
            message="Write down what you notice: new leaves, weather, problems, lessons. Your notes become your best farming teacher."
            action={<Button onClick={() => setForm({})}>Write the first entry</Button>}
          />
        ) : list.length === 0 ? (
          <p className="py-10 text-center text-sm text-ink-3">No entries match your search.</p>
        ) : (
          groups.map((g) => (
            <section key={g.key}>
              <h3 className="mb-3 px-1 text-sm font-bold text-ink-2">{g.label}</h3>
              <ol className="relative ml-3 space-y-3 border-l-2 border-line pl-5">
                {g.items.map((e) => {
                  const k = journalKind(e.kind);
                  return (
                    <li key={e.id} className="relative">
                      <span className="absolute top-3 -left-[33px] flex size-7 items-center justify-center rounded-full bg-surface text-sm shadow-card">{k.emoji}</span>
                      <button type="button" onClick={() => setForm({ entry: e })} className="press w-full rounded-[var(--radius-card)] bg-surface p-4 text-left shadow-card">
                        <div className="flex items-center justify-between gap-2 text-xs text-ink-3">
                          <span>{formatDate(e.date, { weekday: true })}</span>
                          {e.weather && <span>{e.weather}</span>}
                        </div>
                        <div className="mt-1 font-bold text-ink">{e.title}</div>
                        {e.body && <p className="mt-1 line-clamp-3 text-sm whitespace-pre-wrap text-ink-2">{e.body}</p>}
                        {!!e.photoIds.length && (
                          <div className="mt-3 flex gap-2">
                            {e.photoIds.slice(0, 3).map((id) => (
                              <PhotoThumb key={id} id={id} className="size-16 rounded-xl" />
                            ))}
                            {e.photoIds.length > 3 && <span className="self-center text-sm text-ink-3">+{e.photoIds.length - 3}</span>}
                          </div>
                        )}
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          <Pill tone="gray">{k.label}</Pill>
                          {e.projectId && data.projectNames.get(e.projectId) && <Pill tone="green">{data.projectNames.get(e.projectId)}</Pill>}
                          {e.plantingId && data.plantingNames.get(e.plantingId) && <Pill tone="earth">{data.plantingNames.get(e.plantingId)}</Pill>}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))
        )}
      </div>
      <JournalForm open={!!form} onClose={() => setForm(null)} entry={form?.entry} />
    </div>
  );
}
