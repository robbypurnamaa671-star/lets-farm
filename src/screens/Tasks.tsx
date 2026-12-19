import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CalendarCheck2, Plus } from 'lucide-react';
import { db } from '../db/db';
import type { FarmingTask } from '../db/types';
import { PageHeader } from '../components/PageHeader';
import { TaskRow } from '../components/TaskRow';
import { Button, Card, EmptyState, Loading, Select, cx } from '../components/ui';
import { TaskForm } from '../forms/TaskForm';
import { formatDate, relativeDay, today } from '../lib/dates';

type Tab = 'today' | 'upcoming' | 'overdue' | 'completed';

export default function Tasks() {
  const [tab, setTab] = useState<Tab>('today');
  const [project, setProject] = useState('');
  const [form, setForm] = useState<{ task?: FarmingTask | null } | null>(null);
  const t = today();

  const data = useLiveQuery(async () => {
    const [tasks, projects, plantings] = await Promise.all([db.tasks.toArray(), db.projects.toArray(), db.plantings.toArray()]);
    return { tasks, projects, projectNames: new Map(projects.map((p) => [p.id, p.name])), plantingNames: new Map(plantings.map((p) => [p.id, p.cropName])) };
  }, []);

  if (!data) return <Loading />;
  const filtered = data.tasks.filter((x) => !project || x.projectId === project);
  const open = filtered.filter((x) => !x.completedAt);
  const lists: Record<Tab, FarmingTask[]> = {
    today: open.filter((x) => x.dueDate === t).sort((a, b) => (b.priority === 'high' ? 1 : 0) - (a.priority === 'high' ? 1 : 0)),
    upcoming: open.filter((x) => x.dueDate > t).sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    overdue: open.filter((x) => x.dueDate < t).sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    completed: filtered.filter((x) => x.completedAt).sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0)).slice(0, 100),
  };
  const list = lists[tab];
  const context = (task: FarmingTask) => [task.projectId && data.projectNames.get(task.projectId), task.plantingId && data.plantingNames.get(task.plantingId)].filter(Boolean).join(' · ') || undefined;

  // Group upcoming tasks by date.
  const groups: { key: string; label: string; items: FarmingTask[] }[] = [];
  if (tab === 'upcoming') {
    for (const task of list) {
      const g = groups.find((x) => x.key === task.dueDate);
      if (g) g.items.push(task);
      else groups.push({ key: task.dueDate, label: `${relativeDay(task.dueDate)}${relativeDay(task.dueDate) !== formatDate(task.dueDate) ? ` · ${formatDate(task.dueDate)}` : ''}`, items: [task] });
    }
  } else groups.push({ key: tab, label: '', items: list });

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: 'today', label: 'Today', count: lists.today.length },
    { id: 'upcoming', label: 'Upcoming', count: lists.upcoming.length },
    { id: 'overdue', label: 'Overdue', count: lists.overdue.length },
    { id: 'completed', label: 'Done', count: 0 },
  ];

  return (
    <div className="animate-fade">
      <PageHeader
        title="Farming tasks"
        fallback="/farm"
        actions={
          <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setForm({})}>
            New
          </Button>
        }
      />
      <div className="space-y-4 px-4">
        <div className="grid grid-cols-4 gap-1 rounded-2xl bg-surface-3 p-1">
          {tabs.map((x) => (
            <button
              key={x.id}
              type="button"
              onClick={() => setTab(x.id)}
              aria-pressed={tab === x.id}
              className={cx('relative rounded-xl py-2 text-[13px] font-semibold transition', tab === x.id ? 'bg-surface text-ink shadow-card' : 'text-ink-3')}
            >
              {x.label}
              {x.count > 0 && <span className={cx('ml-1 rounded-full px-1.5 text-[10px] font-bold', x.id === 'overdue' ? 'bg-danger text-white' : 'bg-primary-soft text-on-primary-soft')}>{x.count}</span>}
            </button>
          ))}
        </div>
        {data.projects.length > 0 && (
          <Select value={project} onChange={(e) => setProject(e.target.value)} aria-label="Filter by project">
            <option value="">All farm projects</option>
            {data.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        )}
        {tab === 'overdue' && list.length > 0 && <p className="px-1 text-sm text-ink-3">No pressure. Complete what still makes sense, reschedule the rest, or delete what no longer applies.</p>}
        {list.length === 0 ? (
          <EmptyState
            icon={<CalendarCheck2 className="size-8" />}
            title={tab === 'today' ? 'Nothing due today' : tab === 'upcoming' ? 'No upcoming tasks' : tab === 'overdue' ? 'Nothing overdue' : 'No completed tasks yet'}
            message={tab === 'completed' ? 'Tasks you finish will show up here.' : 'Plan watering, fertilizing or leaf checks so you never forget your plants.'}
            action={tab !== 'completed' ? <Button onClick={() => setForm({})}>Add a task</Button> : undefined}
          />
        ) : (
          groups.map((g) => (
            <div key={g.key}>
              {g.label && <h3 className="mb-2 px-1 text-sm font-bold text-ink-2">{g.label}</h3>}
              <Card className="divide-y divide-line overflow-hidden">
                {g.items.map((task) => (
                  <TaskRow key={task.id} task={task} context={context(task)} onOpen={() => setForm({ task })} />
                ))}
              </Card>
            </div>
          ))
        )}
      </div>
      <TaskForm open={!!form} onClose={() => setForm(null)} task={form?.task} />
    </div>
  );
}
