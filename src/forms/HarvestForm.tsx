import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Trash2 } from 'lucide-react';
import { db } from '../db/db';
import type { HarvestQuality, HarvestRecord, HarvestUnit, PlantedCrop } from '../db/types';
import { deleteHarvest, saveHarvest } from '../db/repo';
import { ConfirmDialog, Sheet } from '../components/Sheet';
import { MoneyInput, moneyToInput, parseMoney } from '../components/MoneyInput';
import { Button, Field, Input, Notice, Segmented, Select, TextArea, Toggle } from '../components/ui';
import { QUALITIES, UNITS, unitLabel } from '../lib/meta';
import { harvestRevenue } from '../lib/finance';
import { currencyInfo, formatMoney } from '../lib/settings';
import { today } from '../lib/dates';
import { toast } from '../lib/events';

function num(s: string): number | null {
  if (!s.trim()) return null;
  const n = Number(s.replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
}

export function HarvestForm({
  open,
  onClose,
  harvest,
  projectId: defaultProject,
  plantingId: defaultPlanting,
}: {
  open: boolean;
  onClose: () => void;
  harvest?: HarvestRecord | null;
  projectId?: string;
  plantingId?: string;
}) {
  const projects = useLiveQuery(() => db.projects.toArray(), []);
  const [projectId, setProjectId] = useState('');
  const [plantingId, setPlantingId] = useState('');
  const [cropName, setCropName] = useState('');
  const [date, setDate] = useState(today());
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState<HarvestUnit>('kg');
  const [customUnit, setCustomUnit] = useState('');
  const [quality, setQuality] = useState<HarvestQuality>('good');
  const [sold, setSold] = useState(false);
  const [soldQty, setSoldQty] = useState('');
  const [price, setPrice] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const plantings = useLiveQuery(async (): Promise<PlantedCrop[]> => (projectId ? db.plantings.where('projectId').equals(projectId).toArray() : []), [projectId]);

  useEffect(() => {
    if (!open) return;
    const dec = currencyInfo().decimals;
    setProjectId(harvest?.projectId ?? defaultProject ?? '');
    setPlantingId(harvest?.plantingId ?? defaultPlanting ?? '');
    setCropName(harvest?.cropName ?? '');
    setDate(harvest?.date ?? today());
    setQuantity(harvest ? String(harvest.quantity) : '');
    setUnit(harvest?.unit ?? 'kg');
    setCustomUnit(harvest?.customUnit ?? '');
    setQuality(harvest?.quality ?? 'good');
    setSold(harvest?.soldQuantity != null && harvest.soldQuantity > 0);
    setSoldQty(harvest?.soldQuantity != null ? String(harvest.soldQuantity) : '');
    setPrice(moneyToInput(harvest?.pricePerUnit, dec));
    setNotes(harvest?.notes ?? '');
    setError(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, harvest?.id, defaultProject, defaultPlanting]);

  // Fill crop name from the chosen planting.
  useEffect(() => {
    if (!plantingId || !plantings) return;
    const p = plantings.find((x) => x.id === plantingId);
    if (p) setCropName(p.cropName);
  }, [plantingId, plantings]);

  const q = num(quantity);
  const sq = sold ? num(soldQty) : null;
  const pr = sold ? parseMoney(price, currencyInfo().decimals) : null;
  const preview = sold && sq != null && pr != null && !Number.isNaN(sq) ? harvestRevenue({ soldQuantity: sq, pricePerUnit: pr }) : 0;
  const u = unitLabel(unit, customUnit);

  async function submit() {
    setError(null);
    if (q == null || Number.isNaN(q) || q <= 0) return setError('Enter how much you harvested.');
    if (sold && (sq == null || Number.isNaN(sq) || sq <= 0)) return setError('Enter how much you sold, or turn off “I sold some”.');
    if (sold && (pr == null || pr <= 0)) return setError('Enter the selling price per unit.');
    setSaving(true);
    try {
      await saveHarvest(
        {
          projectId: projectId || null,
          plantingId: projectId && plantingId ? plantingId : null,
          cropName,
          date,
          quantity: q,
          unit,
          customUnit: customUnit.trim(),
          quality,
          soldQuantity: sold ? sq : null,
          pricePerUnit: sold ? pr : null,
          notes: notes.trim(),
        },
        harvest?.id,
        !harvest,
      );
      toast(harvest ? 'Harvest updated' : 'Harvest recorded! 🧺', preview > 0 ? `${formatMoney(preview)} added to your income.` : undefined);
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
      title={harvest ? 'Edit harvest' : 'Record a harvest'}
      footer={
        <div className="flex gap-3">
          {harvest && <Button variant="secondary" aria-label="Delete harvest" onClick={() => setConfirm(true)} icon={<Trash2 className="size-4 text-danger" />} />}
          <Button block onClick={submit} loading={saving}>
            {harvest ? 'Save changes' : 'Save harvest'}
          </Button>
        </div>
      }
    >
      <div className="space-y-5 pt-1">
        {error && <Notice tone="danger">{error}</Notice>}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Project">
            <Select
              value={projectId}
              onChange={(e) => {
                setProjectId(e.target.value);
                setPlantingId('');
              }}
            >
              <option value="">No project</option>
              {projects?.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="From crop">
            <Select value={plantingId} onChange={(e) => setPlantingId(e.target.value)} disabled={!projectId || !plantings?.length}>
              <option value="">Not linked</option>
              {plantings?.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.cropName}
                  {p.variety ? ` (${p.variety})` : ''}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Crop name">
          <Input value={cropName} onChange={(e) => setCropName(e.target.value)} placeholder="e.g. Chili" maxLength={60} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Quantity">
            <Input inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="e.g. 1.5" />
          </Field>
          <Field label="Unit">
            <Select value={unit} onChange={(e) => setUnit(e.target.value as HarvestUnit)}>
              {UNITS.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        {unit === 'custom' && (
          <Field label="Custom unit">
            <Input value={customUnit} onChange={(e) => setCustomUnit(e.target.value)} placeholder="e.g. ikat, sack, tray" maxLength={20} />
          </Field>
        )}
        <Field label="Harvest date">
          <Input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </Field>
        <div className="space-y-4 rounded-2xl bg-surface p-4 shadow-card">
          <Toggle checked={sold} onChange={setSold} label="I sold some of this harvest" description="The sale is added to your income automatically." />
          {sold && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Field label={`Sold (${u})`}>
                  <Input inputMode="decimal" value={soldQty} onChange={(e) => setSoldQty(e.target.value)} placeholder={quantity || '0'} />
                </Field>
                <Field label={`Price per ${u}`}>
                  <MoneyInput value={price} onChange={setPrice} />
                </Field>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-primary-soft px-3 py-2.5 text-on-primary-soft">
                <span className="text-sm font-medium">Total revenue</span>
                <span className="font-bold">{formatMoney(preview)}</span>
              </div>
            </>
          )}
        </div>
        <Field label="Quality">
          <Segmented<HarvestQuality> value={quality} onChange={setQuality} options={QUALITIES.map((x) => ({ value: x.id, label: x.label }))} />
        </Field>
        <Field label="Notes" optional>
          <TextArea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Taste, size, what went well…" />
        </Field>
      </div>
      <ConfirmDialog
        open={confirm}
        title="Delete this harvest?"
        message="Any income recorded from this harvest will also be removed so your finances stay consistent."
        confirmLabel="Delete"
        danger
        onCancel={() => setConfirm(false)}
        onConfirm={async () => {
          if (harvest) await deleteHarvest(harvest.id);
          setConfirm(false);
          toast('Harvest deleted');
          onClose();
        }}
      />
    </Sheet>
  );
}
