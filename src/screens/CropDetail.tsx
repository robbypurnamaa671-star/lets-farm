import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Bug, CalendarDays, Coins, Droplets, FlaskConical, Heart, Lightbulb, MapPin, Mountain, Pencil, Ruler, Sprout, Sun, Trash2, TriangleAlert, Wheat } from 'lucide-react';
import { db } from '../db/db';
import { useCrop } from '../hooks/data';
import { CropArt } from '../components/CropArt';
import { PageHeader, goBack } from '../components/PageHeader';
import { Button, Card, IconButton, Loading, Notice, Pill, cx } from '../components/ui';
import { ConfirmDialog } from '../components/Sheet';
import { PlantingForm } from '../forms/PlantingForm';
import { CustomCropForm } from '../forms/CustomCropForm';
import { CROP_CATEGORIES } from '../content/crops';
import { DIFFICULTY } from '../lib/meta';
import { STAGE_EMOJI, STAGE_LABEL } from '../lib/stages';
import { deleteCustomCrop, markCropViewed, toggleFavorite } from '../db/repo';
import { toast } from '../lib/events';

function range([a, b]: [number, number], unit = 'days') {
  if (a === b) return `${a} ${unit}`;
  if (a >= 365 && unit === 'days') return `${(a / 365).toFixed(a % 365 ? 1 : 0)}–${(b / 365).toFixed(b % 365 ? 1 : 0)} years`;
  return `${a}–${b} ${unit}`;
}

function Section({ icon, title, children, color = 'var(--primary)' }: { icon: ReactNode; title: string; children: ReactNode; color?: string }) {
  return (
    <Card className="p-4">
      <div className="mb-2 flex items-center gap-2.5">
        <span className="flex size-8 items-center justify-center rounded-xl" style={{ color, background: `color-mix(in srgb, ${color} 14%, transparent)` }}>
          {icon}
        </span>
        <h2 className="font-bold text-ink">{title}</h2>
      </div>
      <div className="text-[15px] leading-relaxed text-ink-2">{children}</div>
    </Card>
  );
}

export default function CropDetail() {
  const { cropId } = useParams();
  const navigate = useNavigate();
  const crop = useCrop(cropId);
  const fav = useLiveQuery(async () => !!(cropId && (await db.favorites.get(cropId))), [cropId]);
  const plantedCount = useLiveQuery(() => (cropId ? db.plantings.where('cropId').equals(cropId).count() : 0), [cropId]);
  const [plantOpen, setPlantOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (crop) markCropViewed(crop.id);
  }, [crop]);

  if (crop === undefined) return <Loading />;
  if (crop === null) {
    return (
      <>
        <PageHeader title="Crop not found" fallback="/explore" />
        <div className="px-6 pt-10 text-center text-ink-2">This crop is no longer in your library.</div>
      </>
    );
  }

  const category = CROP_CATEGORIES.find((c) => c.id === crop.category);
  const facts = [
    { icon: <Sun className="size-4" />, label: 'Sunlight', value: crop.sunlight.split(/[.,]/)[0] || '—' },
    { icon: <Droplets className="size-4" />, label: 'Water', value: crop.watering.split('.')[0] || '—' },
    { icon: <Sprout className="size-4" />, label: 'Germination', value: crop.germinationDays ? range(crop.germinationDays) : 'From cuttings / plants' },
    { icon: <Wheat className="size-4" />, label: 'First harvest', value: range(crop.harvestDays) },
    { icon: <Ruler className="size-4" />, label: 'Spacing', value: crop.spacingCm ? `${crop.spacingCm[0]} × ${crop.spacingCm[1]} cm` : crop.spacing || '—' },
    { icon: <CalendarDays className="size-4" />, label: 'Season', value: crop.season.split('.')[0] || '—' },
  ];

  return (
    <div className="animate-fade">
      <PageHeader
        fallback="/explore"
        actions={
          <>
            {crop.isCustom && (
              <>
                <IconButton label="Edit crop" onClick={() => setEditOpen(true)}>
                  <Pencil className="size-5" />
                </IconButton>
                <IconButton label="Delete crop" onClick={() => setConfirmDelete(true)}>
                  <Trash2 className="size-5 text-danger" />
                </IconButton>
              </>
            )}
            <IconButton
              label={fav ? 'Remove from favorites' : 'Add to favorites'}
              onClick={async () => {
                const on = await toggleFavorite(crop.id);
                toast(on ? 'Added to favorites' : 'Removed from favorites');
              }}
            >
              <Heart className={cx('size-5', fav && 'fill-[#E63946] text-[#E63946]')} />
            </IconButton>
          </>
        }
      />
      <div className="px-4">
        <div className="overflow-hidden rounded-[28px] shadow-card">
          <CropArt art={crop.art} className="aspect-[16/10] w-full" rounded={false} label={crop.name} />
        </div>
        <div className="mt-4 px-1">
          <div className="flex flex-wrap gap-1.5">
            <Pill tone={DIFFICULTY[crop.difficulty].tone}>{DIFFICULTY[crop.difficulty].label}</Pill>
            {category && <Pill tone="gray">{category.name}</Pill>}
            {crop.isCustom && <Pill tone="earth">Added by you</Pill>}
          </div>
          <h1 className="mt-2 text-[28px] leading-tight font-extrabold tracking-tight text-ink">{crop.name}</h1>
          <p className="text-ink-2">
            {crop.localName}
            {crop.scientificName && <span className="text-ink-3 italic"> · {crop.scientificName}</span>}
          </p>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-2">{crop.description}</p>
        </div>

        <div className="mt-4 flex gap-3">
          <Button block size="lg" icon={<Sprout className="size-5" />} onClick={() => setPlantOpen(true)}>
            Plant this crop
          </Button>
        </div>
        {!!plantedCount && <p className="mt-2 text-center text-xs text-ink-3">You have planted this {plantedCount} time{plantedCount === 1 ? '' : 's'}.</p>}

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          {facts.map((f) => (
            <div key={f.label} className="rounded-2xl bg-surface p-3 shadow-card">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                {f.icon}
                {f.label}
              </div>
              <div className="mt-1 text-sm leading-snug font-semibold text-ink">{f.value}</div>
            </div>
          ))}
        </div>
        <p className="mt-2 px-1 text-xs text-ink-3">{crop.durationNote}</p>

        <div className="mt-5 space-y-3">
          {crop.environment && (
            <Section icon={<MapPin className="size-4" />} title="Where it grows best">
              {crop.environment}
            </Section>
          )}
          {crop.soil && (
            <Section icon={<Mountain className="size-4" />} title="Soil" color="#8B6848">
              {crop.soil}
            </Section>
          )}
          {(crop.sunlight || crop.watering) && (
            <Section icon={<Droplets className="size-4" />} title="Sun and water" color="#2B7BB9">
              {crop.sunlight && (
                <p>
                  <b className="text-ink">Sunlight:</b> {crop.sunlight}
                </p>
              )}
              {crop.watering && (
                <p className="mt-2">
                  <b className="text-ink">Watering:</b> {crop.watering}
                </p>
              )}
            </Section>
          )}
          {(crop.season || crop.spacing) && (
            <Section icon={<CalendarDays className="size-4" />} title="Season and spacing" color="#16A085">
              {crop.season && <p>{crop.season}</p>}
              {crop.spacing && <p className="mt-2">{crop.spacing}</p>}
            </Section>
          )}
          {crop.fertilizer && (
            <Section icon={<FlaskConical className="size-4" />} title="Fertilizer guidance" color="#6C5CE7">
              {crop.fertilizer}
            </Section>
          )}
          {!!crop.pests.length && (
            <Section icon={<Bug className="size-4" />} title="Common pests and diseases" color="#C0392B">
              <ul className="list-disc space-y-1 pl-5">
                {crop.pests.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </Section>
          )}
          {crop.harvesting && (
            <Section icon={<Wheat className="size-4" />} title="Harvesting" color="#D68910">
              {crop.harvesting}
            </Section>
          )}
          {!!crop.tips.length && (
            <Section icon={<Lightbulb className="size-4" />} title="Beginner tips" color="#E6A100">
              <ul className="space-y-2">
                {crop.tips.map((t) => (
                  <li key={t} className="flex gap-2">
                    <span className="text-primary">✓</span>
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {crop.costs && (
            <Section icon={<Coins className="size-4" />} title="Estimated costs" color="#8B6848">
              {crop.costs}
            </Section>
          )}
          <Card className="p-4">
            <h2 className="mb-3 font-bold text-ink">Typical growth stages</h2>
            <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
              {crop.stages.map((s, i) => (
                <div key={s} className="flex shrink-0 items-center gap-2">
                  <div className="flex w-20 flex-col items-center rounded-2xl bg-surface-3 px-1 py-2 text-center">
                    <span className="text-xl">{STAGE_EMOJI[s]}</span>
                    <span className="mt-1 text-[11px] leading-tight font-semibold text-ink-2">{STAGE_LABEL[s]}</span>
                  </div>
                  {i < crop.stages.length - 1 && <span className="text-ink-3">›</span>}
                </div>
              ))}
            </div>
          </Card>
          <Notice tone="warning" icon={<TriangleAlert className="size-4" />}>
            These are general estimates, not guarantees. Results depend on variety, altitude, weather, soil and care. When in doubt, ask local growers or your agricultural extension officer.
          </Notice>
        </div>
      </div>
      <PlantingForm open={plantOpen} onClose={() => setPlantOpen(false)} cropId={crop.id} />
      {crop.isCustom && <CustomCropForm open={editOpen} onClose={() => setEditOpen(false)} crop={crop} />}
      <ConfirmDialog
        open={confirmDelete}
        title={`Delete ${crop.name}?`}
        message="It will be removed from your library. Plantings that used it keep their name and history."
        confirmLabel="Delete"
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          await deleteCustomCrop(crop.id);
          setConfirmDelete(false);
          toast('Crop deleted');
          goBack(navigate, '/explore');
        }}
      />
    </div>
  );
}
