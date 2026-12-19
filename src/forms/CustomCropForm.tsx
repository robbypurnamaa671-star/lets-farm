import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ArtKind, Crop, CropCategoryId, Difficulty } from '../db/types';
import { CROP_CATEGORIES } from '../content/crops';
import { saveCustomCrop } from '../db/repo';
import { Sheet } from '../components/Sheet';
import { CropArt } from '../components/CropArt';
import { Button, Field, Input, Segmented, Select, TextArea, cx } from '../components/ui';
import { ALL_STAGES } from '../lib/stages';
import { toast } from '../lib/events';

const KINDS: { kind: ArtKind; label: string }[] = [
  { kind: 'leafy', label: 'Leafy' },
  { kind: 'herb', label: 'Herb' },
  { kind: 'fruit', label: 'Fruit' },
  { kind: 'chili', label: 'Pepper' },
  { kind: 'vine', label: 'Vine' },
  { kind: 'root', label: 'Root' },
  { kind: 'tree', label: 'Tree' },
  { kind: 'flower', label: 'Flower' },
];
const COLORS = ['#72B85A', '#E63946', '#F39C12', '#F4D03F', '#5B2A86', '#C2577A', '#2E4BC6', '#A0714B'];

function num(s: string): number | null {
  if (!s.trim()) return null;
  const n = Number(s.replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
}

export function CustomCropForm({ open, onClose, crop }: { open: boolean; onClose: () => void; crop?: Crop | null }) {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [localName, setLocalName] = useState('');
  const [category, setCategory] = useState<CropCategoryId>('vegetables');
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [hMin, setHMin] = useState('');
  const [hMax, setHMax] = useState('');
  const [gMin, setGMin] = useState('');
  const [gMax, setGMax] = useState('');
  const [spacing, setSpacing] = useState('');
  const [sunlight, setSunlight] = useState('');
  const [watering, setWatering] = useState('');
  const [description, setDescription] = useState('');
  const [kind, setKind] = useState<ArtKind>('leafy');
  const [color, setColor] = useState(COLORS[0]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(crop?.name ?? '');
    setLocalName(crop?.localName ?? '');
    setCategory(crop?.category ?? 'vegetables');
    setDifficulty(crop?.difficulty ?? 'easy');
    setHMin(crop ? String(crop.harvestDays[0]) : '');
    setHMax(crop ? String(crop.harvestDays[1]) : '');
    setGMin(crop?.germinationDays ? String(crop.germinationDays[0]) : '');
    setGMax(crop?.germinationDays ? String(crop.germinationDays[1]) : '');
    setSpacing(crop?.spacingCm ? String(crop.spacingCm[0]) : '');
    setSunlight(crop?.sunlight ?? '');
    setWatering(crop?.watering ?? '');
    setDescription(crop?.description ?? '');
    setKind(crop?.art.kind ?? 'leafy');
    setColor(crop?.art.color ?? COLORS[0]);
    setError(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, crop?.id]);

  async function submit() {
    setError(null);
    const a = num(hMin);
    const b = num(hMax) ?? a;
    const g1 = num(gMin);
    const g2 = num(gMax) ?? g1;
    const sp = num(spacing);
    if (!name.trim()) return setError('Crop name is required.');
    if (a == null || Number.isNaN(a) || b == null || Number.isNaN(b) || a < 1) return setError('Enter the typical days to first harvest (at least 1).');
    if ([g1, g2, sp].some((x) => Number.isNaN(x as number))) return setError('Please use numbers for days and spacing.');
    setSaving(true);
    try {
      const id = await saveCustomCrop({
        id: crop?.id ?? '',
        name: name.trim(),
        localName: localName.trim(),
        scientificName: crop?.scientificName ?? '',
        category,
        difficulty,
        art: { kind, color, leaf: '#4E9A44', bg: ['#EAF5E8', '#F8F7EF'] },
        description: description.trim() || 'A crop you added yourself.',
        environment: crop?.environment ?? '',
        soil: crop?.soil ?? '',
        sunlight: sunlight.trim(),
        watering: watering.trim(),
        germinationDays: g1 != null && g2 != null ? [Math.min(g1, g2), Math.max(g1, g2)] : null,
        harvestDays: [Math.round(Math.min(a, b)), Math.round(Math.max(a, b))],
        durationNote: 'Your own estimate, counted from planting.',
        season: crop?.season ?? '',
        spacing: sp != null ? `About ${sp} cm between plants.` : '',
        spacingCm: sp != null ? [sp, sp] : null,
        fertilizer: crop?.fertilizer ?? '',
        pests: crop?.pests ?? [],
        harvesting: crop?.harvesting ?? '',
        tips: crop?.tips ?? [],
        costs: crop?.costs ?? '',
        stages: ALL_STAGES,
        isCustom: true,
        tags: ['custom'],
      });
      toast(crop ? 'Crop updated' : 'Crop added to your library');
      onClose();
      if (!crop) navigate(`/explore/${id}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={crop ? 'Edit your crop' : 'Add your own crop'}
      footer={
        <Button block onClick={submit} loading={saving}>
          {crop ? 'Save changes' : 'Add crop'}
        </Button>
      }
    >
      <div className="space-y-5 pt-1">
        <p className="text-sm text-ink-2">Growing something that is not in the library? Add it with your own notes. Use numbers from your seed packet or local growers.</p>
        <div className="flex items-center gap-4">
          <CropArt art={{ kind, color, leaf: '#4E9A44', bg: ['#EAF5E8', '#F8F7EF'] }} className="size-20 shrink-0" />
          <div className="flex flex-wrap gap-1.5">
            {KINDS.map((k) => (
              <button key={k.kind} type="button" onClick={() => setKind(k.kind)} className={cx('press rounded-full px-2.5 py-1 text-xs font-semibold', kind === k.kind ? 'bg-ink text-bg' : 'bg-surface-3 text-ink-2')}>
                {k.label}
              </button>
            ))}
            <div className="mt-1 flex w-full gap-1.5">
              {COLORS.map((c) => (
                <button key={c} type="button" onClick={() => setColor(c)} aria-label={`Colour ${c}`} className={cx('size-6 rounded-full', color === c && 'ring-2 ring-ink ring-offset-1 ring-offset-bg')} style={{ background: c }} />
              ))}
            </div>
          </div>
        </div>
        <Field label="Crop name" error={error}>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Okra" maxLength={60} />
        </Field>
        <Field label="Local name" optional>
          <Input value={localName} onChange={(e) => setLocalName(e.target.value)} placeholder="e.g. Bendi" maxLength={60} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category">
            <Select value={category} onChange={(e) => setCategory(e.target.value as CropCategoryId)}>
              {CROP_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Spacing" optional>
            <Input inputMode="decimal" value={spacing} onChange={(e) => setSpacing(e.target.value)} suffix="cm" />
          </Field>
        </div>
        <Field label="Difficulty">
          <Segmented<Difficulty> value={difficulty} onChange={setDifficulty} options={[{ value: 'easy', label: 'Easy' }, { value: 'medium', label: 'Medium' }, { value: 'hard', label: 'Challenging' }]} />
        </Field>
        <Field label="Days from planting to first harvest" hint="A typical range, e.g. 60 to 80.">
          <div className="grid grid-cols-2 gap-3">
            <Input inputMode="numeric" value={hMin} onChange={(e) => setHMin(e.target.value)} placeholder="Min" suffix="days" />
            <Input inputMode="numeric" value={hMax} onChange={(e) => setHMax(e.target.value)} placeholder="Max" suffix="days" />
          </div>
        </Field>
        <Field label="Days to germinate" optional>
          <div className="grid grid-cols-2 gap-3">
            <Input inputMode="numeric" value={gMin} onChange={(e) => setGMin(e.target.value)} placeholder="Min" suffix="days" />
            <Input inputMode="numeric" value={gMax} onChange={(e) => setGMax(e.target.value)} placeholder="Max" suffix="days" />
          </div>
        </Field>
        <Field label="Sunlight" optional>
          <Input value={sunlight} onChange={(e) => setSunlight(e.target.value)} placeholder="e.g. Full sun, 6 hours" />
        </Field>
        <Field label="Watering" optional>
          <Input value={watering} onChange={(e) => setWatering(e.target.value)} placeholder="e.g. Keep soil moist" />
        </Field>
        <Field label="Description and notes" optional>
          <TextArea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
        </Field>
      </div>
    </Sheet>
  );
}
