import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Bookmark, CheckCircle2, ChevronRight, Clock } from 'lucide-react';
import { db } from '../db/db';
import type { Lesson, LessonProgress } from '../db/types';
import { LESSON_CATEGORIES } from '../content/lessonCategories';
import { Icon } from '../components/Icon';
import { TabHeader } from '../components/PageHeader';
import { Card, Chips, Loading, ProgressBar, ProgressRing, SectionHeader, cx } from '../components/ui';

function LessonRow({ lesson, progress }: { lesson: Lesson; progress?: LessonProgress }) {
  const cat = LESSON_CATEGORIES.find((c) => c.id === lesson.category)!;
  const done = progress?.status === 'completed';
  return (
    <Link to={`/learn/${lesson.id}`} className="press flex items-center gap-3 px-4 py-3 active:bg-surface-3">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl" style={{ color: cat.color, background: `color-mix(in srgb, ${cat.color} 14%, transparent)` }}>
        <Icon name={lesson.icon} className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className={cx('truncate font-semibold', done ? 'text-ink-2' : 'text-ink')}>{lesson.title}</div>
        <div className="flex items-center gap-2 text-xs text-ink-3">
          <Clock className="size-3" /> {lesson.minutes} min read
          {progress?.status === 'in_progress' && <span className="font-semibold text-primary">· {Math.round(progress.progress * 100)}% read</span>}
          {progress?.bookmarked && <Bookmark className="size-3 fill-current text-warning" />}
        </div>
      </div>
      {done ? <CheckCircle2 className="size-5 shrink-0 text-primary" /> : <ChevronRight className="size-5 shrink-0 text-ink-3" />}
    </Link>
  );
}

export default function Learn() {
  const [cat, setCat] = useState<string>('all');
  const data = useLiveQuery(async () => {
    const [lessons, progress] = await Promise.all([db.lessons.orderBy('order').toArray(), db.lessonProgress.toArray()]);
    return { lessons, progress: new Map(progress.map((p) => [p.lessonId, p])) };
  }, []);

  if (!data) return <Loading />;
  const { lessons, progress } = data;
  const completed = lessons.filter((l) => progress.get(l.id)?.status === 'completed').length;
  const inProgress = lessons.filter((l) => progress.get(l.id)?.status === 'in_progress').sort((a, b) => (progress.get(b.id)?.updatedAt ?? 0) - (progress.get(a.id)?.updatedAt ?? 0));
  const bookmarked = lessons.filter((l) => progress.get(l.id)?.bookmarked);
  const nextUp = inProgress[0] ?? lessons.find((l) => !progress.get(l.id) || progress.get(l.id)?.status === 'not_started');
  const cats = LESSON_CATEGORIES.filter((c) => cat === 'all' || c.id === cat);

  return (
    <div className="animate-fade">
      <TabHeader title="Learn" subtitle="Bite-sized farming lessons, all offline" />
      <div className="space-y-7 px-4">
        <Card className="flex items-center gap-4 p-4">
          <ProgressRing value={lessons.length ? completed / lessons.length : 0} size={72} stroke={8}>
            <span className="text-sm font-extrabold text-ink">{lessons.length ? Math.round((completed / lessons.length) * 100) : 0}%</span>
          </ProgressRing>
          <div className="min-w-0 flex-1">
            <div className="font-bold text-ink">
              {completed} of {lessons.length} lessons completed
            </div>
            <div className="text-sm text-ink-3">Learn at your own pace. Every lesson takes less than 6 minutes.</div>
          </div>
        </Card>

        {nextUp && (
          <section>
            <SectionHeader title={inProgress.length ? 'Continue reading' : 'Start here'} />
            <Link to={`/learn/${nextUp.id}`} className="press block overflow-hidden rounded-[var(--radius-card)] bg-gradient-to-br from-[#174D32] to-[#2E8B57] p-5 text-white shadow-card">
              <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-white/70 uppercase">
                <Icon name={nextUp.icon} className="size-4" /> {LESSON_CATEGORIES.find((c) => c.id === nextUp.category)?.name}
              </div>
              <div className="mt-2 text-xl leading-tight font-bold">{nextUp.title}</div>
              <div className="mt-1 text-sm text-white/80">{nextUp.summary}</div>
              {progress.get(nextUp.id)?.status === 'in_progress' && <ProgressBar className="mt-4" value={progress.get(nextUp.id)!.progress} color="#72B85A" track="rgba(255,255,255,0.2)" />}
            </Link>
          </section>
        )}

        {bookmarked.length > 0 && (
          <section>
            <SectionHeader title="Bookmarks" />
            <Card className="divide-y divide-line overflow-hidden">
              {bookmarked.map((l) => (
                <LessonRow key={l.id} lesson={l} progress={progress.get(l.id)} />
              ))}
            </Card>
          </section>
        )}

        <section>
          <SectionHeader title="Learning categories" />
          <Chips className="mb-4" value={cat} onChange={setCat} options={[{ value: 'all', label: 'All' }, ...LESSON_CATEGORIES.map((c) => ({ value: c.id, label: c.name }))]} />
          <div className="space-y-5">
            {cats.map((c) => {
              const ls = lessons.filter((l) => l.category === c.id);
              const done = ls.filter((l) => progress.get(l.id)?.status === 'completed').length;
              return (
                <div key={c.id}>
                  <div className="mb-2 flex items-center gap-3 px-1">
                    <span className="flex size-9 items-center justify-center rounded-xl text-white" style={{ background: c.color }}>
                      <Icon name={c.icon} className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-ink">{c.name}</div>
                      <div className="text-xs text-ink-3">{c.description}</div>
                    </div>
                    <span className="text-xs font-semibold text-ink-3">
                      {done}/{ls.length}
                    </span>
                  </div>
                  <Card className="divide-y divide-line overflow-hidden">
                    {ls.map((l) => (
                      <LessonRow key={l.id} lesson={l} progress={progress.get(l.id)} />
                    ))}
                  </Card>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
