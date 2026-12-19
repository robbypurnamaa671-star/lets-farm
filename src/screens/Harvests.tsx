import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, Wheat } from 'lucide-react';
import { db } from '../db/db';
import type { HarvestRecord } from '../db/types';
import { PageHeader } from '../components/PageHeader';
import { Button, Card, EmptyState, Loading, Pill, SectionHeader, Select, Stat } from '../components/ui';
import { HarvestForm } from '../forms/HarvestForm';
import { QUALITIES, unitLabel } from '../lib/meta';
import { harvestRevenue, sumMoney } from '../lib/finance';
import { formatMoney, formatNumber } from '../lib/settings';
import { formatDate, parseISODate } from '../lib/dates';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function Harvests() {
  const [project, setProject] = useState('');
  const [form, setForm] = useState<{ h?: HarvestRecord | null } | null>(null);
  const data = useLiveQuery(async () => {
    const [harvests, projects] = await Promise.all([db.harvests.orderBy('date').reverse().toArray(), db.projects.toArray()]);
    return { harvests, projects, names: new Map(projects.map((p) => [p.id, p.name])) };
  }, []);

  if (!data) return <Loading />;
  const list = data.harvests.filter((h) => !project || h.projectId === project);

  // Productivity: totals per crop and unit (units are never mixed).
  const byCrop = new Map<string, { crop: string; unit: string; total: number; count: number; sold: number }>();
  for (const h of list) {
    const u = unitLabel(h.unit, h.customUnit);
    const key = `${h.cropName.toLowerCase()}|${u}`;
    const row = byCrop.get(key) ?? { crop: h.cropName, unit: u, total: 0, count: 0, sold: 0 };
    row.total += h.quantity;
    row.count += 1;
    row.sold += h.soldQuantity ?? 0;
    byCrop.set(key, row);
  }
  const cropRows = [...byCrop.values()].sort((a, b) => b.count - a.count);
  const revenue = sumMoney(list.map(harvestRevenue));
  const goodShare = list.length ? list.filter((h) => h.quality === 'excellent' || h.quality === 'good').length / list.length : 0;

  // Harvests per month over the last 6 months.
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    return { y: d.getFullYear(), m: d.getMonth(), n: 0 };
  });
  for (const h of list) {
    const d = parseISODate(h.date);
    const slot = months.find((x) => x.y === d.getFullYear() && x.m === d.getMonth());
    if (slot) slot.n++;
  }
  const maxN = Math.max(1, ...months.map((m) => m.n));

  return (
    <div className="animate-fade">
      <PageHeader
        title="Harvest tracker"
        fallback="/farm"
        actions={
          <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setForm({})}>
            Add
          </Button>
        }
      />
      <div className="space-y-5 px-4">
        {data.projects.length > 0 && (
          <Select value={project} onChange={(e) => setProject(e.target.value)} aria-label="Filter by project">
            <option value="">All farms</option>
            {data.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        )}
        {list.length === 0 ? (
          <EmptyState icon={<Wheat className="size-8" />} title="No harvests yet" message="Every harvest is worth celebrating, even a handful of chilies. Record it here to track your productivity." action={<Button onClick={() => setForm({})}>Record a harvest</Button>} />
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2.5">
              <Stat label="Harvests" value={list.length} />
              <Stat label="Good quality" value={`${Math.round(goodShare * 100)}%`} />
              <Stat label="Sales" value={<span className="text-base">{formatMoney(revenue)}</span>} />
            </div>

            <Card className="p-4">
              <h2 className="mb-3 font-bold text-ink">Harvests per month</h2>
              <div className="flex h-28 items-end gap-2">
                {months.map((m) => (
                  <div key={`${m.y}-${m.m}`} className="flex flex-1 flex-col items-center gap-1">
                    <span className="text-[11px] font-semibold text-ink-2">{m.n || ''}</span>
                    <div className="w-full rounded-t-lg bg-primary" style={{ height: `${(m.n / maxN) * 72 + (m.n ? 6 : 2)}px`, opacity: m.n ? 1 : 0.2 }} />
                    <span className="text-[11px] text-ink-3">{MONTHS[m.m]}</span>
                  </div>
                ))}
              </div>
            </Card>

            <section>
              <SectionHeader title="Productivity by crop" />
              <Card className="divide-y divide-line">
                {cropRows.map((r) => (
                  <div key={`${r.crop}|${r.unit}`} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold text-ink">{r.crop}</div>
                      <div className="text-xs text-ink-3">
                        {r.count} harvest{r.count === 1 ? '' : 's'} · avg {formatNumber(r.total / r.count)} {r.unit}
                        {r.sold > 0 && ` · sold ${formatNumber(r.sold)} ${r.unit}`}
                      </div>
                    </div>
                    <span className="font-bold text-ink">
                      {formatNumber(r.total)} {r.unit}
                    </span>
                  </div>
                ))}
              </Card>
            </section>

            <section>
              <SectionHeader title="Harvest history" />
              <div className="space-y-2.5">
                {list.map((h) => {
                  const q = QUALITIES.find((x) => x.id === h.quality)!;
                  const rev = harvestRevenue(h);
                  return (
                    <button key={h.id} type="button" onClick={() => setForm({ h })} className="press flex w-full items-center gap-3 rounded-[var(--radius-card)] bg-surface p-4 text-left shadow-card">
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[#D68910]/15 text-xl">🧺</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-bold text-ink">{h.cropName}</span>
                          <Pill tone={q.tone}>{q.label}</Pill>
                        </div>
                        <div className="truncate text-xs text-ink-3">
                          {formatDate(h.date)}
                          {h.projectId && ` · ${data.names.get(h.projectId) ?? ''}`}
                        </div>
                        {rev > 0 && <div className="text-xs font-semibold text-primary">Sold for {formatMoney(rev)}</div>}
                      </div>
                      <span className="shrink-0 text-right font-extrabold text-ink">
                        {formatNumber(h.quantity)}
                        <span className="block text-xs font-medium text-ink-3">{unitLabel(h.unit, h.customUnit)}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </div>
      <HarvestForm open={!!form} onClose={() => setForm(null)} harvest={form?.h} projectId={project || undefined} />
    </div>
  );
}
