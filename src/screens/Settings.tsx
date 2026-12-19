import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { Bell, DatabaseBackup, Download, FileSpreadsheet, Info, Moon, Palette, ShieldCheck, Trash2, Upload, Wallet } from 'lucide-react';
import { db, USER_TABLES } from '../db/db';
import { PageHeader } from '../components/PageHeader';
import { ConfirmDialog, Sheet } from '../components/Sheet';
import { Button, Card, Field, Input, Notice, Segmented, Select, Toggle, cx } from '../components/ui';
import { CURRENCIES, DEFAULT_SETTINGS, updateSettings, useSettings, type ThemePref } from '../lib/settings';
import { backupFileName, createBackup, parseBackup, restoreBackup, BackupError, type BackupFile, type BackupSummary, type ImportMode } from '../lib/backup';
import { exportTextFile, readFileAsText } from '../lib/files';
import { ensureNotificationPermission, notificationPermission, rescheduleAllReminders, type PermissionState } from '../lib/notifications';
import { evaluateProgress } from '../lib/progress';
import { formatTimestamp } from '../lib/dates';
import { toast } from '../lib/events';
import { isNative } from '../lib/platform';

const TABLE_LABELS: Record<string, string> = {
  projects: 'Farm projects',
  plantings: 'Crops planted',
  growth: 'Growth records',
  tasks: 'Tasks',
  journal: 'Journal entries',
  expenses: 'Expenses',
  revenues: 'Revenue records',
  harvests: 'Harvests',
  watering: 'Waterings',
  photos: 'Photos',
  lessonProgress: 'Lesson progress',
  achievements: 'Badges',
  customCrops: 'Custom crops',
};

function Group({ icon, title, children, id }: { icon: ReactNode; title: string; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="scroll-mt-20">
      <h2 className="mb-2 flex items-center gap-2 px-1 text-sm font-bold tracking-wide text-ink-2 uppercase">
        {icon}
        {title}
      </h2>
      <Card className="space-y-4 p-4">{children}</Card>
    </section>
  );
}

export default function Settings() {
  const settings = useSettings();
  const location = useLocation();
  const fileInput = useRef<HTMLInputElement>(null);
  const [perm, setPerm] = useState<PermissionState | null>(null);
  const [exporting, setExporting] = useState(false);
  const [pending, setPending] = useState<{ backup: BackupFile; summary: BackupSummary } | null>(null);
  const [mode, setMode] = useState<ImportMode>('merge');
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [importing, setImporting] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetText, setResetText] = useState('');

  useEffect(() => {
    notificationPermission().then(setPerm);
  }, []);

  useEffect(() => {
    if (location.hash === '#backup') setTimeout(() => document.getElementById('backup')?.scrollIntoView({ behavior: 'smooth' }), 150);
  }, [location.hash]);

  async function exportBackup() {
    setExporting(true);
    try {
      const backup = await createBackup();
      const how = await exportTextFile(backupFileName(), JSON.stringify(backup), 'application/json');
      updateSettings({ lastBackupAt: Date.now() });
      toast(how === 'downloaded' ? 'Backup downloaded' : 'Backup ready', 'Keep it somewhere safe, like Google Drive or your computer.');
    } catch (e) {
      toast('Backup failed', (e as Error).message, 'error');
    } finally {
      setExporting(false);
    }
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    try {
      const text = await readFileAsText(file);
      const parsed = parseBackup(text);
      setMode('merge');
      setPending(parsed);
    } catch (e) {
      toast('Cannot import this file', e instanceof BackupError ? e.message : 'The file could not be read.', 'error');
    } finally {
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  async function doImport() {
    if (!pending) return;
    setImporting(true);
    try {
      const added = await restoreBackup(pending.backup, mode);
      await evaluateProgress(true);
      await rescheduleAllReminders();
      toast('Backup restored', mode === 'replace' ? 'Your data was replaced with the backup.' : `${added} records added.`);
      setPending(null);
      setConfirmReplace(false);
    } catch (e) {
      toast('Import failed. Nothing was changed.', (e as Error).message, 'error');
    } finally {
      setImporting(false);
    }
  }

  async function resetAll() {
    await db.transaction('rw', [...USER_TABLES.map((t) => db.table(t)), db.crops], async () => {
      for (const t of USER_TABLES) await db.table(t).clear();
      const custom = (await db.crops.filter((c) => !!c.isCustom).primaryKeys()) as string[];
      await db.crops.bulkDelete(custom);
    });
    await rescheduleAllReminders();
    updateSettings({ ...DEFAULT_SETTINGS });
    toast('All data deleted');
  }

  return (
    <div className="animate-fade">
      <PageHeader title="Settings" fallback="/profile" />
      <div className="space-y-6 px-4">
        <Group icon={<Palette className="size-4" />} title="Appearance">
          <Field label="Theme">
            <Segmented<ThemePref>
              value={settings.theme}
              onChange={(theme) => updateSettings({ theme })}
              options={[
                { value: 'system', label: 'System' },
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
              ]}
            />
          </Field>
          <Toggle checked={settings.showInspiration} onChange={(v) => updateSettings({ showInspiration: v })} label="Daily inspiration" description="Show a motivational line on the Home screen." />
        </Group>

        <Group icon={<Wallet className="size-4" />} title="Currency">
          <Field label="Currency for money records" hint="Changing the currency only changes how amounts are shown. It does not convert existing amounts.">
            <Select value={settings.currency} onChange={(e) => updateSettings({ currency: e.target.value })}>
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>
        </Group>

        <Group icon={<Bell className="size-4" />} title="Reminders">
          <Toggle
            checked={settings.notificationsEnabled}
            onChange={async (v) => {
              updateSettings({ notificationsEnabled: v });
              if (v) setPerm(await ensureNotificationPermission());
              const n = await rescheduleAllReminders();
              toast(v ? 'Reminders on' : 'Reminders off', v && n ? `${n} reminder${n === 1 ? '' : 's'} scheduled.` : undefined);
            }}
            label="Task reminders"
            description="Local notifications for tasks where you turned on “Remind me”."
          />
          <Field label="Default reminder time">
            <Input type="time" value={settings.defaultReminderTime} onChange={(e) => e.target.value && updateSettings({ defaultReminderTime: e.target.value })} />
          </Field>
          {perm === 'denied' && <Notice tone="warning">Notifications are blocked for Lets Farm. Allow them in Android Settings → Apps → Lets Farm → Notifications.</Notice>}
          {perm === 'prompt' && settings.notificationsEnabled && (
            <Button variant="soft" size="sm" onClick={async () => setPerm(await ensureNotificationPermission())}>
              Allow notifications
            </Button>
          )}
          {perm === 'unsupported' && <Notice tone="info">Reminders are delivered by the installed Android app. They are not available in this browser preview.</Notice>}
        </Group>

        <Group icon={<DatabaseBackup className="size-4" />} title="Backup & restore" id="backup">
          <p className="text-sm leading-relaxed text-ink-2">
            Your data lives only on this phone. Export a backup regularly and keep it somewhere safe so you never lose your farming journey.
          </p>
          <div className="text-xs text-ink-3">{settings.lastBackupAt ? `Last backup: ${formatTimestamp(settings.lastBackupAt)}` : 'No backup exported yet.'}</div>
          <Button block loading={exporting} icon={<Download className="size-4" />} onClick={exportBackup}>
            Export backup (JSON)
          </Button>
          <Button block variant="secondary" icon={<Upload className="size-4" />} onClick={() => fileInput.current?.click()}>
            Import a backup
          </Button>
          <input ref={fileInput} type="file" accept="application/json,.json" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          <a href="#/finance" className="flex items-center gap-2 text-sm font-semibold text-primary">
            <FileSpreadsheet className="size-4" /> Export finance records as CSV from Farm finance
          </a>
        </Group>

        <Group icon={<ShieldCheck className="size-4" />} title="Privacy">
          <ul className="space-y-1.5 text-sm text-ink-2">
            <li>✓ Works fully offline, no account needed</li>
            <li>✓ No ads, analytics or tracking</li>
            <li>✓ No location access; photos only when you pick them</li>
            <li>✓ Notifications only if you turn on a reminder</li>
          </ul>
        </Group>

        <Group icon={<Trash2 className="size-4" />} title="Danger zone">
          <p className="text-sm text-ink-2">Permanently delete all projects, crops, tasks, journal entries, money records, photos and progress from this device.</p>
          <Button
            variant="secondary"
            className="text-danger"
            block
            onClick={() => {
              setResetText('');
              setResetOpen(true);
            }}
          >
            Delete all my data
          </Button>
        </Group>

        <Group icon={<Info className="size-4" />} title="About">
          <div className="flex items-center gap-3">
            <img src="./icon.svg" alt="" className="size-12 rounded-2xl" />
            <div>
              <div className="font-bold text-ink">Lets Farm</div>
              <div className="text-sm text-ink-3">Version {__APP_VERSION__} · {isNative() ? 'Android app' : 'Web preview'}</div>
            </div>
          </div>
          <p className="text-sm leading-relaxed text-ink-2">
            An offline companion for young growers. Crop and lesson information is general guidance; always adapt it to your local conditions and ask experienced farmers or agricultural extension officers when unsure.
          </p>
          <p className="flex items-center gap-1 text-xs text-ink-3">
            <Moon className="size-3" /> Built to work in light and dark mode.
          </p>
        </Group>
      </div>

      {/* Import preview */}
      <Sheet
        open={!!pending}
        onClose={() => setPending(null)}
        title="Import backup"
        footer={
          <Button block loading={importing} variant={mode === 'replace' ? 'danger' : 'primary'} onClick={() => (mode === 'replace' ? setConfirmReplace(true) : doImport())}>
            {mode === 'replace' ? 'Replace my data…' : 'Add to my data'}
          </Button>
        }
      >
        {pending && (
          <div className="space-y-4 pt-1">
            <Notice tone="success">The file is a valid Lets Farm backup{pending.summary.exportedAt ? ` from ${formatTimestamp(Date.parse(pending.summary.exportedAt))}` : ''}.</Notice>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(pending.summary.counts)
                .filter(([k, v]) => v > 0 && TABLE_LABELS[k])
                .map(([k, v]) => (
                  <div key={k} className="flex justify-between rounded-xl bg-surface-3 px-3 py-2 text-sm">
                    <span className="text-ink-2">{TABLE_LABELS[k]}</span>
                    <span className="font-bold text-ink">{v}</span>
                  </div>
                ))}
            </div>
            {pending.summary.warnings.map((w) => (
              <Notice key={w} tone="warning">
                {w}
              </Notice>
            ))}
            <Field label="How should it be imported?">
              <div className="space-y-2">
                {(
                  [
                    ['merge', 'Merge (recommended)', 'Keeps everything on this phone and adds records from the backup that are not here yet.'],
                    ['replace', 'Replace everything', 'Deletes all current data on this phone, then restores the backup exactly.'],
                  ] as const
                ).map(([id, title, text]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setMode(id)}
                    aria-pressed={mode === id}
                    className={cx('press w-full rounded-2xl border p-3 text-left', mode === id ? (id === 'replace' ? 'border-danger bg-danger-soft' : 'border-primary bg-primary-soft') : 'border-line bg-surface')}
                  >
                    <div className="font-semibold text-ink">{title}</div>
                    <div className="text-sm text-ink-2">{text}</div>
                  </button>
                ))}
              </div>
            </Field>
          </div>
        )}
      </Sheet>
      <ConfirmDialog
        open={confirmReplace}
        title="Replace all your data?"
        message="Everything currently on this phone will be deleted and replaced by the backup. If you are not sure, cancel and export a backup of your current data first."
        confirmLabel="Replace"
        danger
        busy={importing}
        onCancel={() => setConfirmReplace(false)}
        onConfirm={doImport}
      />
      <ConfirmDialog
        open={resetOpen}
        title="Delete all data?"
        message="This cannot be undone. Type DELETE to confirm."
        confirmLabel="Delete everything"
        danger
        onCancel={() => setResetOpen(false)}
        onConfirm={async () => {
          if (resetText.trim().toUpperCase() !== 'DELETE') {
            toast('Type DELETE to confirm', undefined, 'info');
            return;
          }
          setResetOpen(false);
          await resetAll();
        }}
      >
        <Input value={resetText} onChange={(e) => setResetText(e.target.value)} placeholder="DELETE" aria-label="Type DELETE to confirm" autoCapitalize="characters" />
      </ConfirmDialog>
    </div>
  );
}
