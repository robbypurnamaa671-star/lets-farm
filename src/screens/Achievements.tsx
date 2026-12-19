import { useLiveQuery } from 'dexie-react-hooks';
import { Lock, Sparkles } from 'lucide-react';
import { db } from '../db/db';
import { Icon } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';
import { Card, Loading, Pill, ProgressBar, ProgressRing, SectionHeader, cx } from '../components/ui';
import { ACHIEVEMENTS, CHALLENGES, XP_RULES, buildContext, levelFromXp, periodKey, type ChallengePeriod } from '../lib/progress';
import { formatDate, toISODate } from '../lib/dates';

const PERIODS: { id: ChallengePeriod; title: string; subtitle: string }[] = [
  { id: 'daily', title: 'Daily', subtitle: 'Small, optional nudges. They simply refresh tomorrow.' },
  { id: 'weekly', title: 'This week', subtitle: 'Resets every Monday. Skipping a week is completely fine.' },
  { id: 'milestone', title: 'Milestones', subtitle: 'Big moments on your farming journey.' },
];

export default function Achievements() {
  const data = useLiveQuery(async () => {
    const ctx = await buildContext();
    const [completions, unlocked] = await Promise.all([db.challengeCompletions.toArray(), db.achievements.toArray()]);
    const doneIds = new Set(completions.map((c) => c.id));
    const doneChallenges = new Set(completions.map((c) => c.challengeId));
    const xp = ctx.acts.reduce((s, a) => s + a.xp, 0);
    return {
      level: levelFromXp(xp),
      challenges: CHALLENGES.map((c) => {
        const [cur, target] = c.progress(ctx);
        return { c, cur: Math.min(cur, target), target, done: doneIds.has(`${c.id}:${periodKey(c, ctx)}`) };
      }),
      badges: ACHIEVEMENTS.map((a) => {
        const u = unlocked.find((x) => x.achievementId === a.id);
        const [cur, target] = a.progress(ctx, doneChallenges);
        return { a, unlockedAt: u?.unlockedAt ?? null, cur: Math.min(cur, target), target };
      }),
      totalCompleted: completions.length,
    };
  }, []);

  if (!data) return <Loading />;
  const { level, challenges, badges } = data;
  const earned = badges.filter((b) => b.unlockedAt).length;

  return (
    <div className="animate-fade">
      <PageHeader title="Challenges & achievements" fallback="/profile" />
      <div className="space-y-7 px-4">
        <div className="relative overflow-hidden rounded-[var(--radius-card)] bg-gradient-to-br from-[#174D32] to-[#2E8B57] p-5 text-white shadow-card">
          <div className="absolute -top-10 -right-10 size-40 rounded-full bg-white/10" />
          <div className="relative flex items-center gap-4">
            <ProgressRing value={level.progress} size={84} stroke={8} color="#9FE0B5" track="rgba(255,255,255,0.18)">
              <div className="text-center leading-none">
                <div className="text-[10px] font-semibold text-white/70">LEVEL</div>
                <div className="text-3xl font-extrabold">{level.level}</div>
              </div>
            </ProgressRing>
            <div>
              <div className="text-xl font-extrabold">{level.title}</div>
              <div className="text-sm text-white/80">{level.xp} XP earned</div>
              <div className="mt-1 text-sm text-white/80">
                {level.nextLevelXp - level.xp} XP to level {level.level + 1}
              </div>
            </div>
          </div>
          <p className="relative mt-4 text-xs leading-relaxed text-white/70">
            XP comes only from real things you do: planting, caring, learning, writing and harvesting. Some actions count a limited number of times per day, so steady care matters more than tapping.
          </p>
        </div>

        {PERIODS.map((p) => (
          <section key={p.id}>
            <SectionHeader title={p.title} subtitle={p.subtitle} />
            <div className="space-y-2.5">
              {challenges
                .filter((x) => x.c.period === p.id)
                .sort((a, b) => Number(a.done) - Number(b.done))
                .map(({ c, cur, target, done }) => (
                  <Card key={c.id} className={cx('flex items-center gap-3 p-4', done && 'opacity-80')}>
                    <span className={cx('flex size-11 shrink-0 items-center justify-center rounded-2xl', done ? 'bg-primary text-white dark:text-night' : 'bg-primary-soft text-primary')}>
                      <Icon name={c.icon} className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="truncate font-bold text-ink">{c.title}</div>
                        <Pill tone={done ? 'green' : 'gray'}>{done ? 'Done ✓' : `+${c.xp} XP`}</Pill>
                      </div>
                      <div className="text-xs text-ink-3">{c.description}</div>
                      {!done && (
                        <div className="mt-2 flex items-center gap-2">
                          <ProgressBar value={cur / target} height={6} />
                          <span className="shrink-0 text-xs font-semibold text-ink-3">
                            {cur}/{target}
                          </span>
                        </div>
                      )}
                    </div>
                  </Card>
                ))}
            </div>
          </section>
        ))}

        <section>
          <SectionHeader title="Badges" subtitle={`${earned} of ${badges.length} earned`} />
          <div className="grid grid-cols-3 gap-3">
            {badges.map(({ a, unlockedAt, cur, target }) => (
              <div key={a.id} className={cx('flex flex-col items-center rounded-[var(--radius-card)] bg-surface p-3 text-center shadow-card', !unlockedAt && 'opacity-70')}>
                <div className="relative">
                  <span
                    className={cx('flex size-14 items-center justify-center rounded-full', unlockedAt ? 'text-white' : 'bg-surface-3 text-ink-3')}
                    style={unlockedAt ? { background: `linear-gradient(135deg, ${a.color}, color-mix(in srgb, ${a.color} 60%, #000))` } : undefined}
                  >
                    <Icon name={a.icon} className="size-6" />
                  </span>
                  {!unlockedAt && (
                    <span className="absolute -right-1 -bottom-1 flex size-6 items-center justify-center rounded-full bg-surface shadow">
                      <Lock className="size-3 text-ink-3" />
                    </span>
                  )}
                </div>
                <div className="mt-2 text-[13px] leading-tight font-bold text-ink">{a.title}</div>
                <div className="mt-0.5 text-[11px] leading-snug text-ink-3">{a.description}</div>
                <div className="mt-1.5 text-[10.5px] font-semibold text-primary">{unlockedAt ? formatDate(toISODate(new Date(unlockedAt))) : `${cur}/${target}`}</div>
              </div>
            ))}
          </div>
        </section>

        <Card className="p-4">
          <h2 className="mb-2 flex items-center gap-2 font-bold text-ink">
            <Sparkles className="size-4 text-primary" /> How to earn XP
          </h2>
          <ul className="space-y-1 text-sm text-ink-2">
            <li>🏡 Start a farm project: {XP_RULES.project_created.xp} XP</li>
            <li>🌱 Plant a crop: {XP_RULES.crop_planted.xp} XP</li>
            <li>🧺 Record a harvest: {XP_RULES.harvest_recorded.xp} XP</li>
            <li>📖 Complete a lesson: {XP_RULES.lesson_completed.xp} XP</li>
            <li>✍️ Write in your journal: {XP_RULES.journal_written.xp} XP (up to {XP_RULES.journal_written.dailyCap} a day)</li>
            <li>✅ Complete a task: {XP_RULES.task_completed.xp} XP · 💧 Water: {XP_RULES.watered.xp} XP a day</li>
            <li>🏆 Challenges and badges give bonus XP</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
