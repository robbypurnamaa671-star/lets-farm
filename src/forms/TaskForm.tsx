import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { BellRing, Trash2 } from 'lucide-react';
import { db } from '../db/db';
import type { FarmingTask, PlantedCrop, Priority, Repeat, TaskType } from '../db/types';
import { deleteTask, saveTask } from '../db/repo';
import { Sheet, ConfirmDialog } from '../components/Sheet';
import { Button, Field, Input, Notice, Segmented, Select, TextArea, Toggle, cx } from '../components/ui';
import { PRIORITIES, REPEATS, TASK_TYPES, taskType } from '../lib/meta';
import { today } from '../lib/dates';
import { getSettings, useSettings } from '../lib/settings';
import { ensureNotificationPermission, type PermissionState } from '../lib/notifications';
import { toast } from '../lib/events';

export interface TaskDefaults {
  projectId?: string | null;
  plantingId?: string | null;
  type?: TaskType;
  dueDate?: string;
}

export function TaskForm({ open, onClose, task, defaults }: { open: boolean; onClose: () => void; task?: FarmingTask | null; defaults?: TaskDefaults }) {
  const settings = useSettings();
  const projects = useLiveQuery(() => db.projects.toArray(), []);
  const [type, setType] = useState<TaskType>('water');
  const [title, setTitle] = useState('');
  const [titleTouched, setTitleTouched] = useState(false);
  const [description, setDescription] = useState('');
  const [projectId, setProjectId] = useState<string>('');
  const [plantingId, setPlantingId] = useState<string>('');
  const [dueDate, setDueDate] = useState(today());
  const [priority, setPriority] = useState<Priority>('normal');
  const [repeat, setRepeat] = useState<Repeat>('none');
  const [reminder, setReminder] = useState(false);
  const [reminderTime, setReminderTime] = useState(getSettings().defaultReminderTime);
  const [perm, setPerm] = useState<PermissionState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const plantings = useLiveQuery(async (): Promise<PlantedCrop[]> => (projectId ? db.plantings.where('projectId').equals(projectId).toArray() : []), [projectId]);

  useEffect(() => {
    if (!open) return;
    const t = task;
    const ty = t?.type ?? defaults?.type ?? 'water';
    setType(ty);
    setTitle(t?.title ?? taskType(ty).defaultTitle);
    setTitleTouched(!!t);
    setDescription(t?.description ?? '');
    setProjectId(t?.projectId ?? defaults?.projectId ?? '');
    setPlantingId(t?.plantingId ?? defaults?.plantingId ?? '');
    setDueDate(t?.dueDate ?? defaults?.dueDate ?? today());
    setPriority(t?.priority ?? 'normal');
    setRepeat(t?.repeat ?? 'none');
    setReminder(t?.reminder ?? false);
    setReminderTime(t?.reminderTime ?? getSettings().defaultReminderTime);
    setPerm(null);
    setError(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, task?.id]);

  function pickType(ty: TaskType) {
    setType(ty);
    if (!titleTouched) setTitle(taskType(ty).defaultTitle);
  }

  async function toggleReminder(v: boolean) {
    setReminder(v);
    if (v) setPerm(await ensureNotificationPermission());
  }

  async function submit() {
    setError(null);
    setSaving(true);
    try {
      await saveTask(
        {
          title,
          description: description.trim(),
          type,
          projectId: projectId || null,
          plantingId: projectId && plantingId ? plantingId : null,
          dueDate,
          priority,
          repeat,
          reminder,
          reminderTime: reminder ? reminderTime : null,
        },
        task?.id,
      );
      toast(task ? 'Task updated' : 'Task added');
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
      title={task ? 'Edit task' : 'New farming task'}
      footer={
        <div className="flex gap-3">
          {task && (
            <Button variant="secondary" onClick={() => setConfirmDelete(true)} aria-label="Delete task" icon={<Trash2 className="size-4 text-danger" />} />
          )}
          <Button block onClick={submit} loading={saving}>
            {task ? 'Save changes' : 'Add task'}
          </Button>
        </div>
      }
    >
      <div className="space-y-5 pt-1">
        <div className="grid grid-cols-5 gap-2">
          {TASK_TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => pickType(t.id)}
              className={cx('press flex flex-col items-center gap-1 rounded-2xl border px-1 py-2 text-[11px] font-semibold', type === t.id ? 'border-primary bg-primary-soft text-on-primary-soft' : 'border-line bg-surface text-ink-2')}
              aria-pressed={type === t.id}
            >
              <span className="text-xl" aria-hidden>
                {t.emoji}
              </span>
              <span className="w-full truncate text-center">{t.label}</span>
            </button>
          ))}
        </div>
        <Field label="Task title" error={error}>
          <Input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setTitleTouched(true);
            }}
            placeholder="e.g. Water the chili plants"
            maxLength={80}
          />
        </Field>
        <Field label="Description" optional>
          <TextArea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Any details, amounts or reminders for yourself" rows={2} />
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
              <option value="">{projectId ? 'All crops' : 'Pick a project'}</option>
              {plantings?.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.cropName}
                  {p.variety ? ` (${p.variety})` : ''}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date">
            <Input type="date" value={dueDate} onChange={(e) => e.target.value && setDueDate(e.target.value)} required />
          </Field>
          <Field label="Repeat">
            <Select value={repeat} onChange={(e) => setRepeat(e.target.value as Repeat)}>
              {REPEATS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Priority">
          <Segmented options={PRIORITIES.map((p) => ({ value: p.id, label: p.label }))} value={priority} onChange={setPriority} />
        </Field>
        <div className="space-y-3 rounded-2xl bg-surface p-4 shadow-card">
          <Toggle checked={reminder} onChange={toggleReminder} label="Remind me" description="A notification on this device at the chosen time." />
          {reminder && (
            <Input type="time" value={reminderTime} onChange={(e) => e.target.value && setReminderTime(e.target.value)} aria-label="Reminder time" />
          )}
          {reminder && !settings.notificationsEnabled && <Notice tone="warning">Reminders are turned off in Settings. Turn them on to receive this reminder.</Notice>}
          {reminder && perm === 'denied' && <Notice tone="warning">Notifications are blocked for Lets Farm. You can allow them in your phone’s app settings.</Notice>}
          {reminder && perm === 'unsupported' && (
            <Notice tone="info" icon={<BellRing className="size-4" />}>
              Reminders are delivered by the Android app. In a browser preview the task is still saved.
            </Notice>
          )}
        </div>
      </div>
      <ConfirmDialog
        open={confirmDelete}
        title="Delete this task?"
        message="The task and its reminder will be removed. Your past progress is kept."
        confirmLabel="Delete"
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          if (task) await deleteTask(task.id);
          setConfirmDelete(false);
          toast('Task deleted');
          onClose();
        }}
      />
    </Sheet>
  );
}
