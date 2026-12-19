import { Bell, Check, Repeat as RepeatIcon } from 'lucide-react';
import type { FarmingTask } from '../db/types';
import { setTaskDone } from '../db/repo';
import { relativeDay, today } from '../lib/dates';
import { taskType } from '../lib/meta';
import { toast } from '../lib/events';
import { cx } from './ui';

export function TaskRow({ task, context, onOpen }: { task: FarmingTask; context?: string; onOpen?: () => void }) {
  const done = !!task.completedAt;
  const overdue = !done && task.dueDate < today();
  const t = taskType(task.type);

  async function toggle() {
    try {
      const next = await setTaskDone(task.id, !done);
      if (!done) toast('Nice work!', next ? 'Task done. The next one is scheduled.' : 'Task completed.');
    } catch (e) {
      toast('Could not update task', (e as Error).message, 'error');
    }
  }

  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <button
        type="button"
        onClick={toggle}
        aria-label={done ? `Mark “${task.title}” as not done` : `Complete “${task.title}”`}
        className={cx('press flex size-7 shrink-0 items-center justify-center rounded-full border-2 transition-colors', done ? 'border-primary bg-primary text-white dark:text-night' : 'border-line')}
      >
        {done && <Check className="size-4" strokeWidth={3} />}
      </button>
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left" disabled={!onOpen}>
        <div className={cx('flex items-center gap-1.5 font-semibold', done ? 'text-ink-3 line-through' : 'text-ink')}>
          <span aria-hidden>{t.emoji}</span>
          <span className="truncate">{task.title}</span>
          {task.priority === 'high' && !done && <span className="size-2 shrink-0 rounded-full bg-danger" aria-label="High priority" />}
        </div>
        <div className="flex items-center gap-2 truncate text-xs text-ink-3">
          <span className={cx(overdue && 'font-semibold text-danger')}>{overdue ? `Overdue · ${relativeDay(task.dueDate)}` : relativeDay(task.dueDate)}</span>
          {task.reminder && !done && <Bell className="size-3" aria-label="Reminder on" />}
          {task.repeat !== 'none' && <RepeatIcon className="size-3" aria-label="Repeats" />}
          {context && <span className="truncate">· {context}</span>}
        </div>
      </button>
    </div>
  );
}
