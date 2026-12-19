import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { CheckCircle2, ClipboardList, Eye, HeartCrack, Lightbulb, Pencil, Ruler, Sprout, Trash2, Wheat } from 'lucide-react';
import { db } from '../db/db';
import type { GrowthRecord } from '../db/types';
import { deleteGrowthRecord, updatePlanting } from '../db/repo';
import { PageHeader } from '../components/PageHeader';
import { CropArt, DEFAULT_ART } from '../components/CropArt';
import { PhotoStrip } from '../components/Photos';
import { ConfirmDialog } from '../components/Sheet';
import { Button, Card, IconButton, Loading, Notice, Pill, cx } from '../components/ui';
import { GrowthForm, type GrowthMode } from '../forms/GrowthForm';
import { PlantingForm } from '../forms/PlantingForm';
import { HarvestForm } from '../forms/HarvestForm';
import { TaskForm } from '../forms/TaskForm';
import { STAGE_EMOJI, STAGE_HINT, STAGE_LABEL, stagesFor, suggestedStage } from '../lib/stages';
import { addDays, daysBetween, formatDate, today } from '../lib/dates';
import { formatNumber } from '../lib/settings';
import { unitLabel } from '../lib/meta';
import { toast } from '../lib/events';

function HeightChart({ records }: { records: GrowthRecord[] }) {
  const pts = records.filter((r) => r.heightCm != null).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
  if (pts.length < 2) return null;
  const W = 300;
  const H = 110;
  const pad = 16;
  const d0 = pts[0].date;
  const span = Math.max(1, daysBetween(d0, pts[pts.length - 1].date));
  const maxH = Math.max(...pts.map((p) => p.heightCm!)) || 1;
  const xy = pts.map((p) => [pad + (daysBetween(d0, p.date) / span) * (W - pad * 2), H - pad - (p.heightCm! / maxH) * (H - pad * 2)] as const);
  const path = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  return (
    <Card className="p-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-bold text-ink">
          <Ruler className="size-4 text-primary" /> Height over time
        </h2>
        <span className="text-sm font-semibold text-ink-2">{formatNumber(pts[pts.length - 1].heightCm!)} cm now</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Plant height chart">
        <path d={`${path} L${xy[xy.length - 1][0]} ${H - pad} L${xy[0][0]} ${H - pad} Z`} fill="var(--primary)" opacity="0.12" />
        <path d={path} fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {xy.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="3.5" fill="var(--surface)" stroke="var(--primary)" strokeWidth="2" />
        ))}
      </svg>
      <div className="flex justify-between text-[11px] text-ink-3">
        <span>{formatDate(pts[0].date)}</span>
        <span>{formatDate(pts[pts.length - 1].date)}</span>
      </div>
    </Card>
  );
}

const KIND_META: Record<GrowthRecord['kind'], { label: string; icon: string }> = {
  stage: { label: 'Stage', icon: '🌱' },
  observation: { label: 'Observation', icon: '👀' },
  measurement: { label: 'Measurement', icon: '📏' },
  loss: { label: 'Loss', icon: '🥀' },
  photo: { label: 'Photo', icon: '📷' },
};

export default function PlantingDetail() {
  const { plantingId = '' } = useParams();
  const [mode, setMode] = useState<GrowthMode | null>(null);
  const [edit, setEdit] = useState(false);
  const [harvestOpen, setHarvestOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [toDelete, setToDelete] = useState<GrowthRecord | null>(null);

  const data = useLiveQuery(async () => {
    const planting = await db.plantings.get(plantingId);
    if (!planting) return null;
    const [project, crop, records, harvests] = await Promise.all([
      db.projects.get(planting.projectId),
      planting.cropId ? db.crops.get(planting.cropId) : Promise.resolve(undefined),
      db.growth.where('plantingId').equals(plantingId).toArray(),
      db.harvests.where('plantingId').equals(plantingId).toArray(),
    ]);
    records.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
    return { planting, project, crop, records, harvests };
  }, [plantingId]);

  if (data === undefined) return <Loading />;
  if (data === null) {
    return (
      <>
        <PageHeader title="Crop not found" fallback="/farm" />
        <div className="px-6 pt-10 text-center text-ink-2">This crop has been deleted.</div>
      </>
    );
  }

  const { planting, project, crop, records, harvests } = data;
  const t = today();
  const stages = stagesFor(crop);
  const curIdx = stages.indexOf(planting.stage);
  const stageDates = new Map<string, string>();
  [...records].reverse().forEach((r) => r.kind === 'stage' && r.stage && !stageDates.has(r.stage) && stageDates.set(r.stage, r.date));
  const day = daysBetween(planting.plantingDate, t);
  const alive = Math.max(0, planting.quantity - planting.lost);
  const harvestIn = planting.expectedHarvestDate ? daysBetween(t, planting.expectedHarvestDate) : null;
  const suggestion = planting.status === 'growing' ? suggestedStage(crop, planting.plantingDate, t) : null;
  const showSuggestion = suggestion && suggestion !== planting.stage && stages.indexOf(suggestion) > curIdx;
  const totalHarvest = harvests.reduce((s, h) => s + h.quantity, 0);
  const sameUnit = harvests.every((h) => h.unit === harvests[0]?.unit && h.customUnit === harvests[0]?.customUnit);

  return (
    <div className="animate-fade">
      <PageHeader
        title={planting.cropName}
        subtitle={project?.name}
        fallback={project ? `/farm/${project.id}` : '/farm'}
        actions={
          <IconButton label="Edit crop" onClick={() => setEdit(true)}>
            <Pencil className="size-5" />
          </IconButton>
        }
      />
      <div className="space-y-5 px-4">
        <Card className="flex items-center gap-4 p-4">
          <CropArt art={crop?.art ?? DEFAULT_ART} className="size-24 shrink-0" label={planting.cropName} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Pill tone={planting.status === 'failed' ? 'red' : planting.status === 'growing' ? 'green' : 'gray'}>
                {planting.status === 'growing' ? 'Growing' : planting.status === 'failed' ? 'Lost' : planting.status === 'harvested' ? 'Harvested' : 'Completed'}
              </Pill>
              {planting.variety && <Pill tone="gray">{planting.variety}</Pill>}
            </div>
            <div className="mt-1.5 text-xl font-extrabold text-ink">
              {STAGE_EMOJI[planting.stage]} {STAGE_LABEL[planting.stage]}
            </div>
            <div className="text-sm text-ink-3">
              Planted {formatDate(planting.plantingDate)} · {day >= 0 ? `Day ${day}` : `in ${-day} days`}
            </div>
            {crop && (
              <Link to={`/explore/${crop.id}`} className="mt-1 inline-block text-sm font-semibold text-primary">
                Growing guide →
              </Link>
            )}
          </div>
        </Card>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl bg-surface p-3 text-center shadow-card">
            <div className="text-xl font-extrabold text-ink">{alive}</div>
            <div className="text-[11px] text-ink-3">of {planting.quantity} growing</div>
          </div>
          <div className="rounded-2xl bg-surface p-3 text-center shadow-card">
            <div className={cx('text-xl font-extrabold', planting.lost ? 'text-danger' : 'text-ink')}>{planting.lost}</div>
            <div className="text-[11px] text-ink-3">lost</div>
          </div>
          <div className="rounded-2xl bg-surface p-3 text-center shadow-card">
            <div className="text-xl font-extrabold text-ink">{harvestIn == null ? '—' : harvestIn > 0 ? harvestIn : harvestIn === 0 ? 'Today' : 'Due'}</div>
            <div className="text-[11px] text-ink-3">{harvestIn == null ? 'no harvest estimate' : harvestIn > 0 ? 'days to est. harvest' : 'est. harvest window'}</div>
          </div>
        </div>

        {showSuggestion && (
          <Notice tone="info" icon={<Lightbulb className="size-4" />}>
            Based on typical timing for {crop?.name.toLowerCase()}, it might be reaching <b>{STAGE_LABEL[suggestion!]}</b> around now. Every garden is different, so look at your plants and update the stage when it is true.
          </Notice>
        )}

        {/* Actions */}
        {planting.status === 'growing' && (
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="primary" icon={<Sprout className="size-4" />} onClick={() => setMode('stage')}>
              Update stage
            </Button>
            <Button variant="soft" icon={<Eye className="size-4" />} onClick={() => setMode('observation')}>
              Observation
            </Button>
            <Button variant="secondary" icon={<Wheat className="size-4" />} onClick={() => setHarvestOpen(true)}>
              Record harvest
            </Button>
            <Button variant="secondary" icon={<ClipboardList className="size-4" />} onClick={() => setTaskOpen(true)}>
              Add task
            </Button>
            <Button variant="secondary" icon={<HeartCrack className="size-4" />} onClick={() => setMode('loss')}>
              Record loss
            </Button>
            <Button
              variant="secondary"
              icon={<CheckCircle2 className="size-4" />}
              onClick={async () => {
                await updatePlanting(planting.id, { status: harvests.length ? 'harvested' : 'completed' });
                toast('Marked as finished', 'Great job seeing it through!');
              }}
            >
              Finish crop
            </Button>
          </div>
        )}
        {planting.status !== 'growing' && (
          <Button
            variant="secondary"
            block
            onClick={async () => {
              if (alive < 1) {
                toast('No plants left', 'Delete a loss record first if this was a mistake.', 'info');
                return;
              }
              await updatePlanting(planting.id, { status: 'growing' });
              toast('Crop re-opened');
            }}
          >
            Re-open this crop
          </Button>
        )}

        {/* Timeline */}
        <Card className="p-4">
          <h2 className="mb-4 font-bold text-ink">Growth timeline</h2>
          <ol className="relative">
            {stages.map((s, i) => {
              const done = i < curIdx || (planting.stage === 'completed' && s === 'completed');
              const current = i === curIdx && planting.stage !== 'completed';
              const reached = stageDates.get(s);
              let typical: string | null = null;
              if (crop && !done && !current && planting.status === 'growing') {
                if (s === 'harvesting') typical = `typically from ${formatDate(addDays(planting.plantingDate, crop.harvestDays[0]))}`;
                if (s === 'germination' && crop.germinationDays) typical = `sprouts in about ${crop.germinationDays[0]}–${crop.germinationDays[1]} days`;
              }
              return (
                <li key={s} className="relative flex gap-3 pb-5 last:pb-0">
                  {i < stages.length - 1 && <span className={cx('absolute top-9 left-[17px] h-[calc(100%-28px)] w-0.5', done ? 'bg-primary' : 'bg-line')} />}
                  <span
                    className={cx(
                      'relative z-10 flex size-9 shrink-0 items-center justify-center rounded-full text-base',
                      done ? 'bg-primary text-white' : current ? 'bg-primary-soft ring-2 ring-primary' : 'bg-surface-3 grayscale',
                    )}
                  >
                    {done ? '✓' : STAGE_EMOJI[s]}
                  </span>
                  <div className="min-w-0 pt-1">
                    <div className={cx('font-semibold', current ? 'text-primary' : done ? 'text-ink' : 'text-ink-3')}>
                      {STAGE_LABEL[s]}
                      {current && <span className="ml-2 text-xs font-bold tracking-wide uppercase">Now</span>}
                    </div>
                    {reached && <div className="text-xs text-ink-3">Reached {formatDate(reached)}</div>}
                    {current && <div className="mt-0.5 text-sm text-ink-2">{STAGE_HINT[s]}</div>}
                    {typical && <div className="text-xs text-ink-3 italic">Guide: {typical}</div>}
                  </div>
                </li>
              );
            })}
          </ol>
        </Card>

        <HeightChart records={records} />

        {harvests.length > 0 && (
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-ink">Harvests</h2>
              {sameUnit && (
                <span className="text-sm font-semibold text-primary">
                  {formatNumber(totalHarvest)} {unitLabel(harvests[0].unit, harvests[0].customUnit)} total
                </span>
              )}
            </div>
            <div className="mt-2 space-y-1 text-sm text-ink-2">
              {harvests.map((h) => (
                <div key={h.id} className="flex justify-between">
                  <span>{formatDate(h.date)}</span>
                  <span className="font-semibold text-ink">
                    {formatNumber(h.quantity)} {unitLabel(h.unit, h.customUnit)}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* History */}
        <section>
          <h2 className="mb-3 px-1 text-[17px] font-bold text-ink">Growth history</h2>
          <div className="space-y-2.5">
            {records.map((r) => (
              <Card key={r.id} className="p-3.5">
                <div className="flex items-start gap-3">
                  <span className="text-xl">{r.kind === 'stage' && r.stage ? STAGE_EMOJI[r.stage] : KIND_META[r.kind].icon}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-semibold text-ink">
                        {r.kind === 'stage' && r.stage ? STAGE_LABEL[r.stage] : r.kind === 'loss' ? `${r.lostCount} plant${r.lostCount === 1 ? '' : 's'} lost` : KIND_META[r.kind].label}
                      </div>
                      <span className="shrink-0 text-xs text-ink-3">{formatDate(r.date)}</span>
                    </div>
                    {r.heightCm != null && <div className="text-sm text-ink-2">Height: {formatNumber(r.heightCm)} cm</div>}
                    {r.note && <p className="mt-0.5 text-sm whitespace-pre-wrap text-ink-2">{r.note}</p>}
                    {!!r.photoIds.length && (
                      <div className="mt-2">
                        <PhotoStrip ids={r.photoIds} />
                      </div>
                    )}
                  </div>
                  {records.length > 1 && (
                    <IconButton label="Delete record" className="-mt-1 -mr-1 size-8" onClick={() => setToDelete(r)}>
                      <Trash2 className="size-4 text-ink-3" />
                    </IconButton>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </section>
        {planting.notes && <Card className="p-4 text-sm whitespace-pre-wrap text-ink-2">📝 {planting.notes}</Card>}
      </div>

      {mode && <GrowthForm open={!!mode} onClose={() => setMode(null)} mode={mode} planting={planting} crop={crop} />}
      <PlantingForm open={edit} onClose={() => setEdit(false)} planting={planting} />
      <HarvestForm open={harvestOpen} onClose={() => setHarvestOpen(false)} projectId={planting.projectId} plantingId={planting.id} />
      <TaskForm open={taskOpen} onClose={() => setTaskOpen(false)} defaults={{ projectId: planting.projectId, plantingId: planting.id }} />
      <ConfirmDialog
        open={!!toDelete}
        title="Delete this record?"
        message={toDelete?.kind === 'loss' ? 'The lost plants will be counted as growing again.' : 'This entry and its photos will be removed.'}
        confirmLabel="Delete"
        danger
        onCancel={() => setToDelete(null)}
        onConfirm={async () => {
          if (toDelete) await deleteGrowthRecord(toDelete.id);
          setToDelete(null);
          toast('Record deleted');
        }}
      />
    </div>
  );
}
