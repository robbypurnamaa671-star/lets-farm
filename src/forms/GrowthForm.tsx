import { useEffect, useState } from 'react';
import type { Crop, GrowthRecordKind, GrowthStage, PlantedCrop } from '../db/types';
import { addGrowthRecord } from '../db/repo';
import { Sheet } from '../components/Sheet';
import { PhotoPicker } from '../components/Photos';
import { Button, Field, Input, Notice, TextArea, cx } from '../components/ui';
import { STAGE_EMOJI, STAGE_HINT, STAGE_LABEL, stagesFor } from '../lib/stages';
import { today } from '../lib/dates';
import { toast } from '../lib/events';

export type GrowthMode = Extract<GrowthRecordKind, 'stage' | 'observation' | 'loss'>;

const TITLES: Record<GrowthMode, string> = { stage: 'Update growth stage', observation: 'Add an observation', loss: 'Record plant losses' };

export function GrowthForm({ open, onClose, mode, planting, crop }: { open: boolean; onClose: () => void; mode: GrowthMode; planting: PlantedCrop; crop?: Crop }) {
  const [date, setDate] = useState(today());
  const [stage, setStage] = useState<GrowthStage>(planting.stage);
  const [height, setHeight] = useState('');
  const [lost, setLost] = useState('');
  const [note, setNote] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const stages = stagesFor(crop);
  const alive = planting.quantity - planting.lost;

  useEffect(() => {
    if (!open) return;
    setDate(today());
    const idx = stages.indexOf(planting.stage);
    setStage(mode === 'stage' && idx >= 0 && idx < stages.length - 1 ? stages[idx + 1] : planting.stage);
    setHeight('');
    setLost('');
    setNote('');
    setPhotos([]);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode]);

  async function submit() {
    setError(null);
    const h = height.trim() ? Number(height.replace(',', '.')) : null;
    if (h != null && (!Number.isFinite(h) || h < 0)) return setError('Height must be a positive number.');
    if (date < planting.plantingDate) return setError('The date cannot be before the planting date.');
    setSaving(true);
    try {
      await addGrowthRecord(planting.id, {
        date,
        kind: mode === 'observation' && h != null && !note.trim() && !photos.length ? 'measurement' : mode,
        stage: mode === 'stage' ? stage : null,
        heightCm: h,
        lostCount: mode === 'loss' ? Number(lost) : null,
        note,
        photoIds: photos,
      });
      toast(mode === 'stage' ? `Now at ${STAGE_LABEL[stage]} ${STAGE_EMOJI[stage]}` : mode === 'loss' ? 'Loss recorded' : 'Observation saved', mode === 'loss' ? 'Losses are part of farming. Note what happened to learn from it.' : undefined);
      onClose();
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
      title={TITLES[mode]}
      footer={
        <Button block onClick={submit} loading={saving}>
          Save
        </Button>
      }
    >
      <div className="space-y-5 pt-1">
        {error && <Notice tone="danger">{error}</Notice>}
        {mode === 'stage' && (
          <Field label="New stage">
            <div className="space-y-2">
              {stages.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStage(s)}
                  aria-pressed={stage === s}
                  className={cx('press flex w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-left', stage === s ? 'border-primary bg-primary-soft' : 'border-line bg-surface')}
                >
                  <span className="text-xl">{STAGE_EMOJI[s]}</span>
                  <span className="min-w-0 flex-1">
                    <span className={cx('block font-semibold', stage === s ? 'text-on-primary-soft' : 'text-ink')}>
                      {STAGE_LABEL[s]}
                      {s === planting.stage && <span className="ml-1.5 text-xs font-medium text-ink-3">(current)</span>}
                    </span>
                    {stage === s && <span className="block text-xs text-ink-2">{STAGE_HINT[s]}</span>}
                  </span>
                </button>
              ))}
            </div>
          </Field>
        )}
        {mode === 'loss' && (
          <Field label="Plants lost" hint={`${alive} plant${alive === 1 ? ' is' : 's are'} currently growing.`}>
            <Input inputMode="numeric" value={lost} onChange={(e) => setLost(e.target.value.replace(/\D/g, ''))} placeholder="e.g. 2" />
          </Field>
        )}
        <Field label="Date">
          <Input type="date" value={date} min={planting.plantingDate} max={today()} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </Field>
        {mode !== 'loss' && (
          <Field label="Plant height" optional>
            <Input inputMode="decimal" value={height} onChange={(e) => setHeight(e.target.value)} suffix="cm" placeholder="e.g. 12" />
          </Field>
        )}
        <Field label={mode === 'loss' ? 'What happened?' : 'Notes'} optional>
          <TextArea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            placeholder={mode === 'loss' ? 'e.g. Wilted after heavy rain, possible root rot' : 'Leaf colour, new flowers, pests spotted…'}
          />
        </Field>
        {mode !== 'loss' && (
          <Field label="Photos" optional>
            <PhotoPicker value={photos} onChange={setPhotos} />
          </Field>
        )}
      </div>
    </Sheet>
  );
}
