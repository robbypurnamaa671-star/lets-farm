import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronRight, DatabaseBackup, Pencil, Rocket, Settings as SettingsIcon, Trophy } from 'lucide-react';
import { db } from '../db/db';
import { setDisplayName } from '../db/repo';
import { ACHIEVEMENTS, levelFromXp } from '../lib/progress';
import { Icon } from '../components/Icon';
import { TabHeader } from '../components/PageHeader';
import { Sheet } from '../components/Sheet';
import { Button, Card, Field, IconButton, Input, Loading, ProgressBar, SectionHeader } from '../components/ui';
import { formatDate, formatTimestamp, toISODate } from '../lib/dates';
import { toast } from '../lib/events';

export default function Profile() {
  const [editName, setEditName] = useState(false);
  const [name, setName] = useState('');
  const [showAll, setShowAll] = useState(false);

  const data = useLiveQuery(async () => {
    const [profile, projects, plantings, harvests, lessons, journal, badges, acts, lessonTotal] = await Promise.all([
      db.profile.get('me'),
      db.projects.count(),
      db.plantings.count(),
      db.harvests.count(),
      db.lessonProgress.where('status').equals('completed').count(),
      db.journal.count(),
      db.achievements.toArray(),
      db.activities.orderBy('at').reverse().toArray(),
      db.lessons.count(),
    ]);
    const xp = acts.reduce((s, a) => s + a.xp, 0);
    return { profile, projects, plantings, harvests, lessons, journal, badges, acts, level: levelFromXp(xp), lessonTotal };
  }, []);

  if (!data) return <Loading />;
  const display = data.profile?.displayName?.trim() || 'Young Farmer';
  const initials = display
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const earned = data.badges.map((b) => ({ b, def: ACHIEVEMENTS.find((a) => a.id === b.achievementId) })).filter((x) => x.def);
  const since = data.profile?.createdAt ?? data.acts[data.acts.length - 1]?.at;
  const acts = showAll ? data.acts.slice(0, 200) : data.acts.slice(0, 8);

  return (
    <div className="animate-fade">
      <TabHeader
        title="Profile"
        actions={
          <Link to="/settings" aria-label="Settings" className="press inline-flex size-10 items-center justify-center rounded-full bg-surface text-ink shadow-card">
            <SettingsIcon className="size-5" />
          </Link>
        }
      />
      <div className="space-y-6 px-4">
        <Card className="p-5">
          <div className="flex items-center gap-4">
            <div className="flex size-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#2E8B57] to-[#72B85A] text-xl font-extrabold text-white">{initials || '🌱'}</div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1">
                <h2 className="truncate text-xl font-extrabold text-ink">{display}</h2>
                <IconButton
                  label="Edit name"
                  className="size-8"
                  onClick={() => {
                    setName(data.profile?.displayName ?? '');
                    setEditName(true);
                  }}
                >
                  <Pencil className="size-4 text-ink-3" />
                </IconButton>
              </div>
              <div className="text-sm font-semibold text-primary">
                Level {data.level.level} · {data.level.title}
              </div>
              {since && <div className="text-xs text-ink-3">Farming since {formatDate(toISODate(new Date(since)), { year: true })}</div>}
            </div>
          </div>
          <div className="mt-4">
            <div className="mb-1 flex justify-between text-xs text-ink-3">
              <span>{data.level.xp} XP</span>
              <span>Level {data.level.level + 1} at {data.level.nextLevelXp} XP</span>
            </div>
            <ProgressBar value={data.level.progress} />
          </div>
        </Card>

        <section>
          <SectionHeader title="Overall progress" />
          <div className="grid grid-cols-3 gap-2.5">
            {[
              { v: data.projects, l: 'Farm projects' },
              { v: data.plantings, l: 'Crops planted' },
              { v: data.harvests, l: 'Harvest records' },
              { v: `${data.lessons}/${data.lessonTotal}`, l: 'Lessons done' },
              { v: data.journal, l: 'Journal entries' },
              { v: `${data.badges.length}/${ACHIEVEMENTS.length}`, l: 'Badges' },
            ].map((s) => (
              <div key={s.l} className="rounded-2xl bg-surface p-3 text-center shadow-card">
                <div className="text-xl font-extrabold text-ink">{s.v}</div>
                <div className="text-[11px] leading-tight text-ink-3">{s.l}</div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <SectionHeader title="Earned achievements" action="All" to="/achievements" />
          {earned.length === 0 ? (
            <Card className="p-4 text-sm text-ink-3">Your first badge is close: create a farm project to earn “First Seed”.</Card>
          ) : (
            <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
              {earned.map(({ b, def }) => (
                <div key={b.achievementId} className="flex w-24 shrink-0 flex-col items-center rounded-2xl bg-surface p-3 text-center shadow-card">
                  <span className="flex size-12 items-center justify-center rounded-full text-white" style={{ background: def!.color }}>
                    <Icon name={def!.icon} className="size-6" />
                  </span>
                  <span className="mt-1.5 text-[11.5px] leading-tight font-bold text-ink">{def!.title}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <Card className="divide-y divide-line overflow-hidden">
          {[
            { to: '/achievements', icon: <Trophy className="size-5 text-[#E6A100]" />, label: 'Challenges & achievements' },
            { to: '/inspiration', icon: <Rocket className="size-5 text-earth" />, label: 'Farming inspiration' },
            { to: '/settings#backup', icon: <DatabaseBackup className="size-5 text-info" />, label: 'Backup & restore' },
            { to: '/settings', icon: <SettingsIcon className="size-5 text-ink-2" />, label: 'Settings' },
          ].map((l) => (
            <Link key={l.label} to={l.to} className="flex items-center gap-3 px-4 py-3.5 active:bg-surface-3">
              {l.icon}
              <span className="flex-1 font-semibold text-ink">{l.label}</span>
              <ChevronRight className="size-5 text-ink-3" />
            </Link>
          ))}
        </Card>

        <section>
          <SectionHeader title="Farming activity history" />
          {data.acts.length === 0 ? (
            <Card className="p-4 text-sm text-ink-3">Your farming activities will be listed here.</Card>
          ) : (
            <Card className="divide-y divide-line">
              {acts.map((a) => (
                <div key={a.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-ink">{a.label}</div>
                    <div className="text-xs text-ink-3">{formatTimestamp(a.at)}</div>
                  </div>
                  {a.xp > 0 && <span className="text-xs font-bold text-primary">+{a.xp} XP</span>}
                </div>
              ))}
              {data.acts.length > 8 && (
                <button type="button" onClick={() => setShowAll(!showAll)} className="w-full px-4 py-3 text-sm font-semibold text-primary">
                  {showAll ? 'Show less' : `Show more (${data.acts.length})`}
                </button>
              )}
            </Card>
          )}
        </section>
        <p className="pb-2 text-center text-xs text-ink-3">Everything stays on this device. No account, no tracking.</p>
      </div>

      <Sheet
        open={editName}
        onClose={() => setEditName(false)}
        title="Display name"
        footer={
          <Button
            block
            onClick={async () => {
              await setDisplayName(name);
              setEditName(false);
              toast('Name updated');
            }}
          >
            Save
          </Button>
        }
      >
        <Field label="What should we call you?" hint="Used only for greetings on this device.">
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoFocus />
        </Field>
      </Sheet>
    </div>
  );
}
