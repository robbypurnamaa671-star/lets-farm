import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Droplets, Trash2 } from 'lucide-react';
import { db } from '../db/db';
import type { PlantedCrop } from '../db/types';
import { addWatering, deleteWatering } from '../db/repo';
import { PageHeader } from '../components/PageHeader';
import { Button, Card, Field, IconButton, Input, Loading, Select, Stat, cx } from '../components/ui';
import { addDays, daysBetween, formatDate, parseISODate, today } from '../lib/dates';
import { formatNumber } from '../lib/settings';
import { toast } from '../lib/events';

const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export default function Watering() {
  const t = today();
  const [projectId, setProjectId] = useState('');
  const [plantingId, setPlantingId] = useState('');
  const [date, setDate] = useState(t);
  const [liters, setLiters] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const data = useLiveQuery(async () => {
    const [logs, projects] = await Promise.all([db.watering.orderBy('date').reverse().toArray(), db.projects.toArray()]);
    return { logs, projects, names: new Map(projects.map((p) => [p.id, p.name])) };
  }, []);
  const plantings = useLiveQuery(async (): Promise<PlantedCrop[]> => (projectId ? db.plantings.where('projectId').equals(projectId).toArray() : []), [projectId]);
  const plantingNames = useLiveQuery(async () => new Map((await db.plantings.toArray()).map((p) => [p.id, p.cropName])), []);

  if (!data) return <Loading />;
  const logs = data.logs;
  const days = new Set(logs.map((l) => l.date));
  const last28 = Array.from({ length: 28 }, (_, i) => addDays(t, i - 27));
  const wateredLast28 = last28.filter((d) => days.has(d)).length;
  const sortedDays = [...days].sort();
  let avgGap: number | null = null;
  if (sortedDays.length >= 2) {
    const recent = sortedDays.slice(-10);
    avgGap = daysBetween(recent[0], recent[recent.length - 1]) / (recent.length - 1);
  }
  const lastDate = sortedDays[sortedDays.length - 1];
  // Align the calendar grid to Monday.
  const firstDow = (parseISODate(last28[0]).getDay() + 6) % 7;

  async function save() {
    const l = liters.trim() ? Number(liters.replace(',', '.')) : null;
    if (l != null && (!Number.isFinite(l) || l < 0)) {
      toast('Check the amount', 'Liters must be a positive number.', 'error');
      return;
    }
    setBusy(true);
    try {
      await addWatering({ projectId: projectId || null, plantingId: projectId && plantingId ? plantingId : null, date, liters: l, note });
      toast('Watering recorded 💧');
      setLiters('');
      setNote('');
    } catch (e) {
      toast('Could not save', (e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="animate-fade">
      <PageHeader title="Watering record" fallback="/tools" />
      <div className="space-y-5 px-4">
        <Card className="space-y-4 p-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Farm">
              <Select
                value={projectId}
                onChange={(e) => {
                  setProjectId(e.target.value);
                  setPlantingId('');
                }}
              >
                <option value="">All / general</option>
                {data.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Crop">
              <Select value={plantingId} onChange={(e) => setPlantingId(e.target.value)} disabled={!projectId || !plantings?.length}>
                <option value="">All crops</option>
                {plantings?.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.cropName}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Date">
              <Input type="date" value={date} max={t} onChange={(e) => e.target.value && setDate(e.target.value)} />
            </Field>
            <Field label="Amount" optional>
              <Input inputMode="decimal" value={liters} onChange={(e) => setLiters(e.target.value)} suffix="L" />
            </Field>
          </div>
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" maxLength={120} />
          <Button block loading={busy} icon={<Droplets className="size-4" />} onClick={save}>
            I watered my plants
          </Button>
        </Card>

        <div className="grid grid-cols-3 gap-2.5">
          <Stat label="Last 28 days" value={`${wateredLast28} days`} />
          <Stat label="Avg. gap" value={avgGap == null ? '—' : `${formatNumber(avgGap, 1)} d`} />
          <Stat label="Last watered" value={<span className="text-base">{lastDate ? formatDate(lastDate) : '—'}</span>} />
        </div>

        <Card className="p-4">
          <h2 className="mb-3 font-bold text-ink">Last 4 weeks</h2>
          <div className="grid grid-cols-7 gap-1.5 text-center">
            {DAYS.map((d, i) => (
              <span key={i} className="text-[11px] font-semibold text-ink-3">
                {d}
              </span>
            ))}
            {Array.from({ length: firstDow }).map((_, i) => (
              <span key={`pad${i}`} />
            ))}
            {last28.map((d) => (
              <span
                key={d}
                title={formatDate(d)}
                className={cx('flex aspect-square items-center justify-center rounded-lg text-[11px] font-semibold', days.has(d) ? 'bg-info text-white dark:text-night' : 'bg-surface-3 text-ink-3', d === t && 'ring-2 ring-primary')}
              >
                {parseISODate(d).getDate()}
              </span>
            ))}
          </div>
          <p className="mt-3 text-xs text-ink-3">Blue days have at least one watering. How often to water depends on the crop, weather and container: check the soil first.</p>
        </Card>

        <section>
          <h2 className="mb-3 px-1 text-[17px] font-bold text-ink">History</h2>
          {logs.length === 0 ? (
            <Card className="p-4 text-sm text-ink-3">No waterings recorded yet. Completing a “Water” task also records one here.</Card>
          ) : (
            <Card className="divide-y divide-line">
              {logs.slice(0, 60).map((l) => (
                <div key={l.id} className="flex items-center gap-3 px-4 py-3">
                  <Droplets className="size-5 shrink-0 text-info" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-ink">
                      {formatDate(l.date, { weekday: true })}
                      {l.liters != null && ` · ${formatNumber(l.liters)} L`}
                    </div>
                    <div className="truncate text-xs text-ink-3">
                      {[l.projectId && data.names.get(l.projectId), l.plantingId && plantingNames?.get(l.plantingId), l.note].filter(Boolean).join(' · ') || 'General'}
                    </div>
                  </div>
                  <IconButton
                    label="Delete watering"
                    className="size-8"
                    onClick={async () => {
                      await deleteWatering(l.id);
                      toast('Watering removed');
                    }}
                  >
                    <Trash2 className="size-4 text-ink-3" />
                  </IconButton>
                </div>
              ))}
            </Card>
          )}
        </section>
      </div>
    </div>
  );
}
