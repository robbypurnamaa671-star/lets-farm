import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Trash2 } from 'lucide-react';
import { db } from '../db/db';
import type { JournalEntry, JournalKind, PlantedCrop } from '../db/types';
import { deleteJournal, saveJournal } from '../db/repo';
import { ConfirmDialog, Sheet } from '../components/Sheet';
import { PhotoPicker } from '../components/Photos';
import { Button, Field, Input, Select, TextArea, cx } from '../components/ui';
import { JOURNAL_KINDS, WEATHER_OPTIONS } from '../lib/meta';
import { today } from '../lib/dates';
import { toast } from '../lib/events';

export function JournalForm({ open, onClose, entry }: { open: boolean; onClose: () => void; entry?: JournalEntry | null }) {
  const projects = useLiveQuery(() => db.projects.toArray(), []);
  const [date, setDate] = useState(today());
  const [kind, setKind] = useState<JournalKind>('observation');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [weather, setWeather] = useState('');
  const [projectId, setProjectId] = useState('');
  const [plantingId, setPlantingId] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const plantings = useLiveQuery(async (): Promise<PlantedCrop[]> => (projectId ? db.plantings.where('projectId').equals(projectId).toArray() : []), [projectId]);

  useEffect(() => {
    if (!open) return;
    setDate(entry?.date ?? today());
    setKind(entry?.kind ?? 'observation');
    setTitle(entry?.title ?? '');
    setBody(entry?.body ?? '');
    setWeather(entry?.weather ?? '');
    setProjectId(entry?.projectId ?? '');
    setPlantingId(entry?.plantingId ?? '');
    setPhotos(entry?.photoIds ?? []);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, entry?.id]);

  async function submit() {
    setError(null);
    setSaving(true);
    try {
      await saveJournal({ date, kind, title, body: body.trim(), weather, projectId: projectId || null, plantingId: projectId && plantingId ? plantingId : null, photoIds: photos }, entry?.id);
      toast(entry ? 'Entry updated' : 'Journal entry saved ✍️');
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
      size="full"
      title={entry ? 'Journal entry' : 'New journal entry'}
      footer={
        <div className="flex gap-3">
          {entry && <Button variant="secondary" aria-label="Delete entry" onClick={() => setConfirm(true)} icon={<Trash2 className="size-4 text-danger" />} />}
          <Button block onClick={submit} loading={saving}>
            {entry ? 'Save changes' : 'Save entry'}
          </Button>
        </div>
      }
    >
      <div className="space-y-5 pt-1">
        <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
          {JOURNAL_KINDS.map((k) => (
            <button
              key={k.id}
              type="button"
              onClick={() => setKind(k.id)}
              aria-pressed={kind === k.id}
              className={cx('press flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold', kind === k.id ? 'border-primary bg-primary-soft text-on-primary-soft' : 'border-line bg-surface text-ink-2')}
            >
              <span aria-hidden>{k.emoji}</span>
              {k.label}
            </button>
          ))}
        </div>
        <Field label="Title" error={error}>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. First flowers on the chili!" maxLength={100} />
        </Field>
        <Field label="Date">
          <Input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </Field>
        <Field label="What happened?" optional>
          <TextArea value={body} onChange={(e) => setBody(e.target.value)} rows={6} placeholder="Observations, problems, what you tried, what you learned…" />
        </Field>
        <Field label="Weather" optional hint="Your own observation. The app does not use the internet for weather.">
          <div className="flex flex-wrap gap-2">
            {WEATHER_OPTIONS.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setWeather(weather === w ? '' : w)}
                aria-pressed={weather === w}
                className={cx('press rounded-full border px-3 py-1.5 text-sm', weather === w ? 'border-primary bg-primary-soft font-semibold text-on-primary-soft' : 'border-line bg-surface text-ink-2')}
              >
                {w}
              </button>
            ))}
          </div>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Farm project" optional>
            <Select
              value={projectId}
              onChange={(e) => {
                setProjectId(e.target.value);
                setPlantingId('');
              }}
            >
              <option value="">None</option>
              {projects?.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Crop" optional>
            <Select value={plantingId} onChange={(e) => setPlantingId(e.target.value)} disabled={!projectId || !plantings?.length}>
              <option value="">None</option>
              {plantings?.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.cropName}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Photos" optional>
          <PhotoPicker value={photos} onChange={setPhotos} />
        </Field>
      </div>
      <ConfirmDialog
        open={confirm}
        title="Delete this entry?"
        message="The entry and its photos will be removed."
        confirmLabel="Delete"
        danger
        onCancel={() => setConfirm(false)}
        onConfirm={async () => {
          if (entry) await deleteJournal(entry.id);
          setConfirm(false);
          toast('Entry deleted');
          onClose();
        }}
      />
    </Sheet>
  );
}
