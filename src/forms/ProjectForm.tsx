import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { FarmProject, FarmType, ProjectStatus } from '../db/types';
import { PROJECT_COLORS, saveProject } from '../db/repo';
import { Sheet } from '../components/Sheet';
import { PhotoPicker } from '../components/Photos';
import { Button, Field, Input, Select, TextArea, cx } from '../components/ui';
import { FARM_TYPES, PROJECT_STATUSES } from '../lib/meta';
import { today } from '../lib/dates';
import { toast } from '../lib/events';

const NAME_IDEAS = ['My Backyard Garden', 'Chili Farming Project', 'Small Hydroponic Garden', 'My First Vegetable Farm'];

export function ProjectForm({ open, onClose, project, onCreated }: { open: boolean; onClose: () => void; project?: FarmProject | null; onCreated?: (id: string) => void }) {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [type, setType] = useState<FarmType>('pots');
  const [location, setLocation] = useState('');
  const [area, setArea] = useState('');
  const [areaUnit, setAreaUnit] = useState<FarmProject['areaUnit']>('m2');
  const [status, setStatus] = useState<ProjectStatus>('active');
  const [startDate, setStartDate] = useState(today());
  const [notes, setNotes] = useState('');
  const [color, setColor] = useState(PROJECT_COLORS[0]);
  const [cover, setCover] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(project?.name ?? '');
    setType(project?.type ?? 'pots');
    setLocation(project?.location ?? '');
    setArea(project?.area != null ? String(project.area) : '');
    setAreaUnit(project?.areaUnit ?? 'm2');
    setStatus(project?.status ?? 'active');
    setStartDate(project?.startDate ?? today());
    setNotes(project?.notes ?? '');
    setColor(project?.color ?? PROJECT_COLORS[Math.floor(Math.random() * PROJECT_COLORS.length)]);
    setCover(project?.coverPhotoId ? [project.coverPhotoId] : []);
    setError(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, project?.id]);

  async function submit() {
    setError(null);
    const areaNum = area.trim() ? Number(area.replace(',', '.')) : null;
    if (areaNum != null && (!Number.isFinite(areaNum) || areaNum < 0)) {
      setError('Area must be a positive number.');
      return;
    }
    setSaving(true);
    try {
      const id = await saveProject(
        { name, type, location: location.trim(), area: areaNum, areaUnit, status, startDate, notes: notes.trim(), color, coverPhotoId: cover[0] ?? null },
        project?.id,
      );
      toast(project ? 'Farm updated' : 'Farm created!', project ? undefined : 'Now add your first crop.');
      onClose();
      if (!project) {
        if (onCreated) onCreated(id);
        else navigate(`/farm/${id}`);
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
      title={project ? 'Edit farm project' : 'New farm project'}
      footer={
        <Button block onClick={submit} loading={saving}>
          {project ? 'Save changes' : 'Create farm'}
        </Button>
      }
    >
      <div className="space-y-5 pt-1">
        <Field label="Farm name" error={error}>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. My Backyard Garden" maxLength={60} />
        </Field>
        {!project && !name && (
          <div className="no-scrollbar -mx-5 -mt-3 flex gap-2 overflow-x-auto px-5">
            {NAME_IDEAS.map((n) => (
              <button key={n} type="button" onClick={() => setName(n)} className="press shrink-0 rounded-full bg-surface-3 px-3 py-1.5 text-xs font-medium text-ink-2">
                {n}
              </button>
            ))}
          </div>
        )}
        <Field label="Type of farming">
          <div className="grid grid-cols-2 gap-2">
            {FARM_TYPES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setType(t.id)}
                className={cx('press flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-left text-sm font-semibold', type === t.id ? 'border-primary bg-primary-soft text-on-primary-soft' : 'border-line bg-surface text-ink-2')}
                aria-pressed={type === t.id}
              >
                <span className="text-lg" aria-hidden>
                  {t.emoji}
                </span>
                <span className="truncate">{t.label}</span>
              </button>
            ))}
          </div>
        </Field>
        <Field label="Location" optional hint="A description only, e.g. “Rooftop, south side”. No GPS is used.">
          <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Where is this farm?" maxLength={80} />
        </Field>
        <div className="grid grid-cols-[1fr_auto] gap-3">
          <Field label="Farming area" optional>
            <Input inputMode="decimal" value={area} onChange={(e) => setArea(e.target.value)} placeholder="e.g. 4" />
          </Field>
          <Field label="Unit">
            <Select value={areaUnit} onChange={(e) => setAreaUnit(e.target.value as FarmProject['areaUnit'])}>
              <option value="m2">m²</option>
              <option value="ha">hectares</option>
              <option value="pots">pots</option>
            </Select>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Start date">
            <Input type="date" value={startDate} onChange={(e) => e.target.value && setStartDate(e.target.value)} />
          </Field>
          <Field label="Status">
            <Select value={status} onChange={(e) => setStatus(e.target.value as ProjectStatus)}>
              {PROJECT_STATUSES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Colour">
          <div className="flex flex-wrap gap-2.5">
            {PROJECT_COLORS.map((c) => (
              <button key={c} type="button" onClick={() => setColor(c)} aria-label={`Colour ${c}`} className={cx('press size-9 rounded-full ring-offset-2 ring-offset-bg', color === c && 'ring-2 ring-ink')} style={{ background: c }} />
            ))}
          </div>
        </Field>
        <Field label="Cover photo" optional>
          <PhotoPicker value={cover} onChange={setCover} single />
        </Field>
        <Field label="Notes" optional>
          <TextArea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Goals, ideas, what you want to learn…" rows={3} />
        </Field>
      </div>
    </Sheet>
  );
}
