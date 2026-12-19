import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Calculator, ChevronRight, ClipboardList, Lightbulb, NotebookPen, Plus, Settings as SettingsIcon, Sprout, Trophy, Wallet, Wheat } from 'lucide-react';
import { db } from '../db/db';
import { CropArt } from '../components/CropArt';
import { TaskRow } from '../components/TaskRow';
import { Card, CardLink, EmptyState, Pill, ProgressBar, ProgressRing, SectionHeader } from '../components/ui';
import { TaskForm } from '../forms/TaskForm';
import { ProjectForm } from '../forms/ProjectForm';
import { useProfile, useXp } from '../hooks/data';
import { DAILY_INSPIRATION } from '../content/inspiration';
import { addDays, dayIndex, daysBetween, formatDate, formatTimestamp, greeting, today } from '../lib/dates';
import { CHALLENGES, buildContext, periodKey } from '../lib/progress';
import { DIFFICULTY } from '../lib/meta';
import { useSettings } from '../lib/settings';
import { STAGE_EMOJI, STAGE_LABEL } from '../lib/stages';

export function Home() {
  const profile = useProfile();
  const level = useXp();
  const settings = useSettings();
  const [taskOpen, setTaskOpen] = useState(false);
  const [projectOpen, setProjectOpen] = useState(false);
  const t = today();

  const data = useLiveQuery(async () => {
    const [projects, plantings, tasks, activities, lessonsDone, harvests] = await Promise.all([
      db.projects.toArray(),
      db.plantings.toArray(),
      db.tasks.toArray(),
      db.activities.orderBy('at').reverse().filter((a) => a.type !== 'challenge_completed' && a.type !== 'achievement_unlocked').limit(5).toArray(),
      db.lessonProgress.where('status').equals('completed').count(),
      db.harvests.count(),
    ]);
    const growth = await db.growth.toArray();
    const lastUpdate = new Map<string, string>();
    for (const g of growth) if ((lastUpdate.get(g.plantingId) ?? '') < g.date) lastUpdate.set(g.plantingId, g.date);
    const growing = plantings.filter((p) => p.status === 'growing');
    const attention = growing
      .map((p) => {
        const last = lastUpdate.get(p.id) ?? p.plantingDate;
        const since = daysBetween(last, t);
        const harvestIn = p.expectedHarvestDate ? daysBetween(t, p.expectedHarvestDate) : null;
        let reason = '';
        if (harvestIn !== null && harvestIn <= 7 && p.stage !== 'harvesting') reason = harvestIn < 0 ? 'Past its estimated harvest window: check if it is ready' : `Estimated harvest in ${harvestIn} day${harvestIn === 1 ? '' : 's'}`;
        else if (since >= 7) reason = `No update for ${since} days: take a look`;
        return { p, reason, since };
      })
      .filter((x) => x.reason)
      .slice(0, 4);
    const open = tasks.filter((x) => !x.completedAt);
    const todays = open.filter((x) => x.dueDate <= t).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const upcoming = open.filter((x) => x.dueDate > t && x.dueDate <= addDays(t, 7)).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const projectNames = new Map(projects.map((p) => [p.id, p.name]));
    const ctx = await buildContext();
    const done = new Set((await db.challengeCompletions.toArray()).map((c) => c.id));
    const daily = CHALLENGES.filter((c) => c.period === 'daily').map((c) => {
      const [cur, target] = c.progress(ctx);
      return { c, cur: Math.min(cur, target), target, done: done.has(`${c.id}:${periodKey(c, ctx)}`) };
    });
    return {
      activeProjects: projects.filter((p) => p.status === 'active' || p.status === 'planning').length,
      totalProjects: projects.length,
      plantsGrowing: growing.reduce((s, p) => s + Math.max(0, p.quantity - p.lost), 0),
      cropsGrowing: growing.length,
      todays,
      upcoming,
      attention,
      activities,
      lessonsDone,
      harvests,
      projectNames,
      daily,
    };
  }, [t]);

  const crops = useLiveQuery(() => db.crops.filter((c) => !c.isCustom).toArray(), []);
  const featured = useMemo(() => (crops?.length ? crops[dayIndex() % crops.length] : null), [crops]);
  const quote = DAILY_INSPIRATION[dayIndex() % DAILY_INSPIRATION.length];
  const name = profile?.displayName?.trim();
  const isNew = data && data.totalProjects === 0;

  return (
    <div className="animate-fade">
      <header className="safe-top px-5 pt-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-medium text-ink-3">{formatDate(t, { weekday: true, year: false })}</p>
            <h1 className="mt-0.5 text-[26px] leading-tight font-extrabold tracking-tight text-ink">
              {greeting()}
              {name ? `, ${name}` : ''} 🌱
            </h1>
          </div>
          <Link to="/settings" aria-label="Settings" className="press inline-flex size-10 items-center justify-center rounded-full bg-surface text-ink shadow-card">
            <SettingsIcon className="size-5" />
          </Link>
        </div>
      </header>

      <div className="space-y-7 px-4 pt-4">
        {settings.showInspiration && (
          <div className="relative overflow-hidden rounded-[var(--radius-card)] bg-gradient-to-br from-[#174D32] to-[#2E8B57] p-5 text-white shadow-card">
            <div className="absolute -top-8 -right-8 size-32 rounded-full bg-white/10" />
            <div className="absolute right-6 -bottom-10 size-20 rounded-full bg-[#72B85A]/30" />
            <div className="relative flex items-center gap-2 text-xs font-bold tracking-wider text-white/75 uppercase">
              <Lightbulb className="size-4" /> Today’s inspiration
            </div>
            <p className="relative mt-2 text-lg leading-snug font-bold">“{quote}”</p>
          </div>
        )}

        {/* Your Farming Journey */}
        <section>
          <SectionHeader title="Your Farming Journey" action="Achievements" to="/achievements" />
          <CardLink to="/achievements" className="p-4">
            <div className="flex items-center gap-4">
              <ProgressRing value={level?.progress ?? 0} size={76} stroke={8}>
                <div className="text-center leading-none">
                  <div className="text-[10px] font-semibold text-ink-3">LEVEL</div>
                  <div className="text-2xl font-extrabold text-ink">{level?.level ?? 1}</div>
                </div>
              </ProgressRing>
              <div className="min-w-0 flex-1">
                <div className="text-lg font-bold text-ink">{level?.title ?? 'Seed'}</div>
                <div className="text-sm text-ink-3">
                  {level ? `${level.xp - level.currentLevelXp} / ${level.nextLevelXp - level.currentLevelXp} XP to level ${level.level + 1}` : '…'}
                </div>
                <ProgressBar className="mt-2" value={level?.progress ?? 0} />
              </div>
            </div>
            <div className="mt-4 grid grid-cols-4 gap-2 text-center">
              {[
                { v: data?.activeProjects ?? 0, l: 'Active farms' },
                { v: data?.plantsGrowing ?? 0, l: 'Plants growing' },
                { v: data?.harvests ?? 0, l: 'Harvests' },
                { v: data?.lessonsDone ?? 0, l: 'Lessons' },
              ].map((s) => (
                <div key={s.l} className="rounded-2xl bg-surface-3 px-1 py-2.5">
                  <div className="text-lg font-extrabold text-ink">{s.v}</div>
                  <div className="text-[10.5px] leading-tight font-medium text-ink-3">{s.l}</div>
                </div>
              ))}
            </div>
          </CardLink>
        </section>

        {isNew && (
          <EmptyState
            icon={<Sprout className="size-8" />}
            title="Start your first farm"
            message="One pot on a windowsill counts. Create a project, add a crop, and we will help you track it from seed to harvest."
            action={
              <button type="button" onClick={() => setProjectOpen(true)} className="press rounded-2xl bg-primary px-5 py-3 font-semibold text-white dark:text-night">
                Create my first farm
              </button>
            }
          />
        )}

        {/* Quick actions */}
        <section>
          <SectionHeader title="Quick actions" />
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'New farm', icon: Plus, onClick: () => setProjectOpen(true), color: '#2E8B57' },
              { label: 'Add task', icon: ClipboardList, onClick: () => setTaskOpen(true), color: '#2B7BB9' },
              { label: 'Journal', icon: NotebookPen, to: '/journal', color: '#8B6848' },
              { label: 'Harvests', icon: Wheat, to: '/harvests', color: '#D68910' },
              { label: 'Finance', icon: Wallet, to: '/finance', color: '#C0392B' },
              { label: 'Tools', icon: Calculator, to: '/tools', color: '#6C5CE7' },
            ].map((a) => {
              const inner = (
                <>
                  <span className="flex size-11 items-center justify-center rounded-2xl" style={{ color: a.color, background: `color-mix(in srgb, ${a.color} 14%, transparent)` }}>
                    <a.icon className="size-5" />
                  </span>
                  <span className="text-[13px] font-semibold text-ink">{a.label}</span>
                </>
              );
              const cls = 'press flex flex-col items-center gap-2 rounded-[var(--radius-card)] bg-surface py-4 shadow-card';
              return a.to ? (
                <Link key={a.label} to={a.to} className={cls}>
                  {inner}
                </Link>
              ) : (
                <button key={a.label} type="button" onClick={a.onClick} className={cls}>
                  {inner}
                </button>
              );
            })}
          </div>
        </section>

        {/* Tasks */}
        <section>
          <SectionHeader title="Today’s farm care" action="All tasks" to="/tasks" />
          {data && data.todays.length + data.upcoming.length === 0 ? (
            <Card className="flex items-center gap-3 p-4">
              <span className="text-2xl">☀️</span>
              <div className="flex-1 text-sm text-ink-2">Nothing scheduled. Add a task like watering or checking leaves to build a gentle routine.</div>
              <button type="button" onClick={() => setTaskOpen(true)} className="press rounded-xl bg-primary-soft px-3 py-2 text-sm font-semibold text-on-primary-soft">
                Add
              </button>
            </Card>
          ) : (
            <Card className="divide-y divide-line overflow-hidden">
              {data?.todays.slice(0, 4).map((task) => <TaskRow key={task.id} task={task} context={task.projectId ? data.projectNames.get(task.projectId) : undefined} />)}
              {data && data.todays.length === 0 && <div className="px-4 py-3 text-sm text-ink-3">All done for today. Here is what is coming up:</div>}
              {data?.upcoming.slice(0, data.todays.length ? 2 : 4).map((task) => <TaskRow key={task.id} task={task} context={task.projectId ? data.projectNames.get(task.projectId) : undefined} />)}
            </Card>
          )}
        </section>

        {/* Plants needing attention */}
        {!!data?.attention.length && (
          <section>
            <SectionHeader title="Plants to check on" subtitle="Based on your records and typical timing" />
            <div className="space-y-2.5">
              {data.attention.map(({ p, reason }) => (
                <CardLink key={p.id} to={`/planting/${p.id}`} className="flex items-center gap-3 p-3.5">
                  <span className="flex size-11 items-center justify-center rounded-2xl bg-primary-soft text-xl">{STAGE_EMOJI[p.stage]}</span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold text-ink">
                      {p.cropName} <span className="font-normal text-ink-3">· {STAGE_LABEL[p.stage]}</span>
                    </div>
                    <div className="truncate text-sm text-ink-3">{reason}</div>
                  </div>
                  <ChevronRight className="size-5 text-ink-3" />
                </CardLink>
              ))}
            </div>
          </section>
        )}

        {/* Daily challenges */}
        {data && (
          <section>
            <SectionHeader title="Today’s little challenges" subtitle="Optional. No streaks to lose." action="See all" to="/achievements" />
            <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
              {data.daily.map(({ c, cur, target, done }) => (
                <Card key={c.id} className="w-56 shrink-0 p-4">
                  <div className="flex items-center justify-between">
                    <Pill tone={done ? 'green' : 'gray'}>{done ? 'Done ✓' : `+${c.xp} XP`}</Pill>
                    <span className="text-xs font-semibold text-ink-3">
                      {cur}/{target}
                    </span>
                  </div>
                  <div className="mt-2 font-bold text-ink">{c.title}</div>
                  <div className="mt-0.5 text-xs leading-snug text-ink-3">{c.description}</div>
                </Card>
              ))}
            </div>
          </section>
        )}

        {/* Featured crop */}
        {featured && (
          <section>
            <SectionHeader title="Crop of the day" action="Explore" to="/explore" />
            <CardLink to={`/explore/${featured.id}`} className="flex gap-4 overflow-hidden p-3">
              <CropArt art={featured.art} className="size-28 shrink-0" label={featured.name} />
              <div className="min-w-0 flex-1 py-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Pill tone={DIFFICULTY[featured.difficulty].tone}>{DIFFICULTY[featured.difficulty].label}</Pill>
                </div>
                <div className="mt-1.5 text-lg leading-tight font-bold text-ink">{featured.name}</div>
                <div className="text-sm text-ink-3">{featured.localName}</div>
                <p className="mt-1 line-clamp-2 text-sm text-ink-2">{featured.description}</p>
              </div>
            </CardLink>
          </section>
        )}

        {/* Recent */}
        <section>
          <SectionHeader title="Recently completed" />
          {data?.activities.length ? (
            <Card className="divide-y divide-line">
              {data.activities.map((a) => (
                <div key={a.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-primary-soft text-primary">
                    <Trophy className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-ink">{a.label}</div>
                    <div className="text-xs text-ink-3">{formatTimestamp(a.at)}</div>
                  </div>
                  {a.xp > 0 && <span className="text-xs font-bold text-primary">+{a.xp} XP</span>}
                </div>
              ))}
            </Card>
          ) : (
            <Card className="p-4 text-sm text-ink-3">Your completed farming activities will appear here.</Card>
          )}
        </section>

        <Link to="/inspiration" className="press flex items-center gap-3 rounded-[var(--radius-card)] bg-[#8B6848]/10 p-4">
          <span className="text-2xl">🚀</span>
          <div className="flex-1">
            <div className="font-bold text-ink">Farming inspiration</div>
            <div className="text-sm text-ink-2">Business ideas, urban farming and young farmer stories</div>
          </div>
          <ChevronRight className="size-5 text-ink-3" />
        </Link>
      </div>

      <TaskForm open={taskOpen} onClose={() => setTaskOpen(false)} />
      <ProjectForm open={projectOpen} onClose={() => setProjectOpen(false)} />
    </div>
  );
}
