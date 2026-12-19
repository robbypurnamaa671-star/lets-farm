import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { AlertTriangle, Bookmark, CheckCircle2, ChevronRight, Clock, Lightbulb } from 'lucide-react';
import { db } from '../db/db';
import type { LessonBlock } from '../db/types';
import { completeLesson, setLessonProgress, toggleBookmark } from '../db/repo';
import { lessonCategory } from '../content/lessonCategories';
import { Icon } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';
import { Button, IconButton, Loading, Pill, cx } from '../components/ui';
import { toast } from '../lib/events';

function Block({ b }: { b: LessonBlock }) {
  switch (b.t) {
    case 'p':
      return <p>{b.text}</p>;
    case 'h':
      return <h3 className="text-ink">{b.text}</h3>;
    case 'list':
      return (
        <ul className="mb-4 space-y-2">
          {b.items.map((i) => (
            <li key={i} className="flex gap-2.5 leading-relaxed text-ink">
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
              <span>{i}</span>
            </li>
          ))}
        </ul>
      );
    case 'steps':
      return (
        <ol className="mb-4 space-y-2.5">
          {b.items.map((i, n) => (
            <li key={i} className="flex gap-3 leading-relaxed text-ink">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-on-primary-soft">{n + 1}</span>
              <span>{i}</span>
            </li>
          ))}
        </ol>
      );
    case 'tip':
      return (
        <div className="mb-4 flex gap-3 rounded-2xl bg-primary-soft p-4 text-on-primary-soft">
          <Lightbulb className="mt-0.5 size-5 shrink-0" />
          <p className="!m-0 !text-on-primary-soft">{b.text}</p>
        </div>
      );
    case 'warn':
      return (
        <div className="mb-4 flex gap-3 rounded-2xl bg-warning-soft p-4 text-warning">
          <AlertTriangle className="mt-0.5 size-5 shrink-0" />
          <p className="!m-0 !text-warning">{b.text}</p>
        </div>
      );
  }
}

export default function LessonReader() {
  const { lessonId = '' } = useParams();
  const lesson = useLiveQuery(async () => (await db.lessons.get(lessonId)) ?? null, [lessonId]);
  const progress = useLiveQuery(() => db.lessonProgress.get(lessonId), [lessonId]);
  const next = useLiveQuery(async () => {
    if (!lesson) return null;
    return (await db.lessons.where('order').above(lesson.order).first()) ?? null;
  }, [lesson?.order]);
  const [scroll, setScroll] = useState(0);
  const saved = useRef(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    saved.current = 0;
    if (!lesson) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const el = document.documentElement;
        const max = el.scrollHeight - el.clientHeight;
        const p = max <= 0 ? 1 : Math.min(1, window.scrollY / max);
        setScroll(p);
        // Save reading progress in steps of 10% to keep writes light.
        if (p - saved.current >= 0.1 || (p > 0.98 && saved.current < 1)) {
          saved.current = p;
          setLessonProgress(lesson.id, p);
        }
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [lesson]);

  if (lesson === undefined) return <Loading />;
  if (lesson === null) {
    return (
      <>
        <PageHeader title="Lesson not found" fallback="/learn" />
        <div className="px-6 pt-10 text-center text-ink-2">This lesson is not available.</div>
      </>
    );
  }
  const cat = lessonCategory(lesson.category);
  const done = progress?.status === 'completed';

  return (
    <div className="animate-fade">
      <div className="fixed inset-x-0 z-50 h-1" style={{ top: 'var(--safe-top)' }}>
        <div className="h-full bg-primary transition-[width] duration-150" style={{ width: `${Math.round(scroll * 100)}%` }} />
      </div>
      <PageHeader
        title={cat.name}
        fallback="/learn"
        actions={
          <IconButton
            label={progress?.bookmarked ? 'Remove bookmark' : 'Bookmark lesson'}
            onClick={async () => {
              await toggleBookmark(lesson.id);
              toast(progress?.bookmarked ? 'Bookmark removed' : 'Lesson bookmarked');
            }}
          >
            <Bookmark className={cx('size-5', progress?.bookmarked && 'fill-current text-warning')} />
          </IconButton>
        }
      />
      <article className="px-5">
        <div className="relative overflow-hidden rounded-[28px] p-6 text-white shadow-card" style={{ background: `linear-gradient(135deg, ${cat.color}, color-mix(in srgb, ${cat.color} 60%, #111C17))` }}>
          <div className="absolute -top-10 -right-10 size-40 rounded-full bg-white/10" />
          <div className="absolute right-6 bottom-4 opacity-25">
            <Icon name={lesson.icon} className="size-24" />
          </div>
          <div className="relative">
            <Icon name={lesson.icon} className="size-8" />
            <h1 className="mt-4 text-[26px] leading-tight font-extrabold tracking-tight">{lesson.title}</h1>
            <p className="mt-2 max-w-[85%] text-white/85">{lesson.summary}</p>
            <div className="mt-4 flex items-center gap-3 text-sm text-white/80">
              <span className="flex items-center gap-1">
                <Clock className="size-4" /> {lesson.minutes} min read
              </span>
              {done && <Pill className="bg-white/20 text-white">Completed ✓</Pill>}
            </div>
          </div>
        </div>
        <div className="prose-farm mt-6 text-[16.5px]">
          {lesson.blocks.map((b, i) => (
            <Block key={i} b={b} />
          ))}
        </div>

        <div className="mt-8 rounded-[var(--radius-card)] bg-surface p-5 text-center shadow-card">
          {done ? (
            <>
              <CheckCircle2 className="mx-auto size-10 text-primary" />
              <div className="mt-2 font-bold text-ink">You completed this lesson</div>
              <p className="mt-1 text-sm text-ink-3">Try applying it in your farm and note what you learn in your journal.</p>
            </>
          ) : (
            <>
              <div className="font-bold text-ink">Finished reading?</div>
              <p className="mt-1 text-sm text-ink-3">Mark it complete to track your learning and earn XP.</p>
              <Button
                className="mt-4"
                block
                loading={busy}
                icon={<CheckCircle2 className="size-5" />}
                onClick={async () => {
                  setBusy(true);
                  await completeLesson(lesson.id, lesson.title);
                  setBusy(false);
                  toast('Lesson complete! +15 XP', 'Keep growing your knowledge.');
                }}
              >
                Mark as completed
              </Button>
            </>
          )}
        </div>
        {next && (
          <Link to={`/learn/${next.id}`} replace className="press mt-4 flex items-center gap-3 rounded-[var(--radius-card)] bg-surface p-4 shadow-card">
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-ink-3 uppercase">Next lesson</div>
              <div className="truncate font-bold text-ink">{next.title}</div>
            </div>
            <ChevronRight className="size-5 text-ink-3" />
          </Link>
        )}
      </article>
    </div>
  );
}
