import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Trash2 } from 'lucide-react';
import { db } from '../db/db';
import type { GrowthStage, PlantedCrop } from '../db/types';
import { addPlanting, defaultExpectedHarvest, deletePlanting, updatePlanting } from '../db/repo';
import { CROP_CATEGORIES } from '../content/crops';
import { ConfirmDialog, Sheet } from '../components/Sheet';
import { Button, Field, Input, Notice, Select, TextArea } from '../components/ui';
import { addDays, formatDate, today } from '../lib/dates';
import { STAGE_LABEL, stagesFor } from '../lib/stages';
import { toast } from '../lib/events';
import { ProjectForm } from './ProjectForm';

const OTHER = '__other__';

export function PlantingForm({
  open,
  onClose,
  projectId: fixedProjectId,
  cropId: presetCropId,
  planting,
}: {
  open: boolean;
  onClose: () => void;
  projectId?: string;
  cropId?: string;
  planting?: PlantedCrop | null;
}) {
  const navigate = useNavigate();
  const crops = useLiveQuery(() => db.crops.orderBy('name').toArray(), []);
  const projects = useLiveQuery(() => db.projects.orderBy('createdAt').reverse().toArray(), []);
  const [projectId, setProjectId] = useState('');
  const [cropChoice, setCropChoice] = useState('');
  const [otherName, setOtherName] = useState('');
  const [variety, setVariety] = useState('');
  const [plantingDate, setPlantingDate] = useState(today());
  const [quantity, setQuantity] = useState('1');
  const [stage, setStage] = useState<GrowthStage>('seed_prep');
  const [harvest, setHarvest] = useState('');
  const [harvestTouched, setHarvestTouched] = useState(false);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [newProject, setNewProject] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const crop = useMemo(() => crops?.find((c) => c.id === cropChoice), [crops, cropChoice]);
  const stages = stagesFor(crop);

  useEffect(() => {
    if (!open) return;
    setProjectId(planting?.projectId ?? fixedProjectId ?? '');
    setCropChoice(planting ? planting.cropId ?? OTHER : presetCropId ?? '');
    setOtherName(planting && !planting.cropId ? planting.cropName : '');
    setVariety(planting?.variety ?? '');
    setPlantingDate(planting?.plantingDate ?? today());
    setQuantity(String(planting?.quantity ?? 1));
    setStage(planting?.stage ?? 'seed_prep');
    setHarvest(planting?.expectedHarvestDate ?? '');
    setHarvestTouched(!!planting);
    setNotes(planting?.notes ?? '');
    setError(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, planting?.id, fixedProjectId, presetCropId]);

  // Pick a project automatically when there is exactly one.
  useEffect(() => {
    if (open && !projectId && projects?.length === 1) setProjectId(projects[0].id);
  }, [open, projects, projectId]);

  // Keep the estimated harvest date in step with crop and planting date until the user edits it.
  useEffect(() => {
    if (!open || harvestTouched) return;
    setHarvest(crop ? defaultExpectedHarvest(crop.id, plantingDate, crop) ?? '' : '');
  }, [open, crop, plantingDate, harvestTouched]);

  useEffect(() => {
    if (!stages.includes(stage)) setStage(stages[0]);
  }, [stages, stage]);

  async function submit() {
    setError(null);
    const qty = Number(quantity);
    const name = cropChoice === OTHER ? otherName : crop?.name ?? '';
    if (!projectId) return setError('Choose which farm project this crop belongs to.');
    if (!name.trim()) return setError('Choose a crop or type its name.');
    if (!Number.isInteger(qty) || qty < 1) return setError('Number of plants must be a whole number, at least 1.');
    if (harvest && harvest < plantingDate) return setError('The estimated harvest date cannot be before the planting date.');
    setSaving(true);
    try {
      const input = {
        cropId: cropChoice === OTHER ? null : cropChoice,
        cropName: name,
        variety: variety.trim(),
        plantingDate,
        quantity: qty,
        stage,
        expectedHarvestDate: harvest || null,
        notes: notes.trim(),
      };
      if (planting) {
        const { stage: _ignored, ...rest } = input;
        void _ignored;
        await updatePlanting(planting.id, rest);
        toast('Crop updated');
        onClose();
      } else {
        const id = await addPlanting(projectId, input);
        toast(`${name} planted! 🌱`, 'Track its growth from here.');
        onClose();
        navigate(`/planting/${id}`);
      }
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
      title={planting ? 'Edit crop' : 'Add a crop'}
      footer={
        <div className="flex gap-3">
          {planting && <Button variant="secondary" aria-label="Delete crop" onClick={() => setConfirmDelete(true)} icon={<Trash2 className="size-4 text-danger" />} />}
          <Button block onClick={submit} loading={saving}>
            {planting ? 'Save changes' : 'Add to my farm'}
          </Button>
        </div>
      }
    >
      <div className="space-y-5 pt-1">
        {error && <Notice tone="danger">{error}</Notice>}
        {!fixedProjectId && !planting && (
          <Field label="Farm project">
            {projects && projects.length === 0 ? (
              <div className="rounded-2xl bg-surface-3 p-4 text-sm text-ink-2">
                You need a farm project first.
                <Button size="sm" className="mt-3" onClick={() => setNewProject(true)}>
                  Create a farm
                </Button>
              </div>
            ) : (
              <Select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                <option value="">Choose a farm…</option>
                {projects?.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        <Field label="Crop">
          <Select value={cropChoice} onChange={(e) => setCropChoice(e.target.value)} disabled={!!presetCropId && !planting}>
            <option value="">Choose a crop…</option>
            {CROP_CATEGORIES.map((cat) => {
              const list = crops?.filter((c) => c.category === cat.id) ?? [];
              if (!list.length) return null;
              return (
                <optgroup key={cat.id} label={cat.name}>
                  {list.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.localName})
                    </option>
                  ))}
                </optgroup>
              );
            })}
            <option value={OTHER}>Other (type a name)</option>
          </Select>
        </Field>
        {cropChoice === OTHER && (
          <Field label="Crop name">
            <Input value={otherName} onChange={(e) => setOtherName(e.target.value)} placeholder="e.g. Okra" maxLength={60} />
          </Field>
        )}
        <Field label="Variety" optional hint="From your seed packet, e.g. “Cabai rawit Dewata”.">
          <Input value={variety} onChange={(e) => setVariety(e.target.value)} maxLength={60} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Planting date">
            <Input type="date" value={plantingDate} max={addDays(today(), 365)} onChange={(e) => e.target.value && setPlantingDate(e.target.value)} />
          </Field>
          <Field label="Seeds / plants">
            <Input inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value.replace(/\D/g, ''))} />
          </Field>
        </div>
        {!planting && (
          <Field label="Current stage" hint="Already have seedlings? Start at Seedling.">
            <Select value={stage} onChange={(e) => setStage(e.target.value as GrowthStage)}>
              {stages
                .filter((s) => s !== 'completed')
                .map((s) => (
                  <option key={s} value={s}>
                    {STAGE_LABEL[s]}
                  </option>
                ))}
            </Select>
          </Field>
        )}
        <Field
          label="Estimated harvest date"
          optional
          hint={crop ? `Typical first harvest: ${crop.harvestDays[0]}–${crop.harvestDays[1]} days (${formatDate(addDays(plantingDate, crop.harvestDays[0]))} – ${formatDate(addDays(plantingDate, crop.harvestDays[1]))}). An estimate only; adjust anytime.` : 'Set your own estimate.'}
        >
          <Input
            type="date"
            value={harvest}
            min={plantingDate}
            onChange={(e) => {
              setHarvest(e.target.value);
              setHarvestTouched(true);
            }}
          />
        </Field>
        <Field label="Notes" optional>
          <TextArea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Seed source, pot size, anything to remember" />
        </Field>
      </div>
      <ProjectForm open={newProject} onClose={() => setNewProject(false)} onCreated={(id) => setProjectId(id)} />
      <ConfirmDialog
        open={confirmDelete}
        title="Delete this crop?"
        message="Its growth history and tasks will be deleted. Harvests, journal entries and money records are kept."
        confirmLabel="Delete"
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          if (!planting) return;
          const pid = planting.projectId;
          await deletePlanting(planting.id);
          setConfirmDelete(false);
          toast('Crop deleted');
          onClose();
          navigate(`/farm/${pid}`, { replace: true });
        }}
      />
    </Sheet>
  );
}
