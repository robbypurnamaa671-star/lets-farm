import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Calculator, ClipboardList, Droplets, NotebookPen, Plus, Sprout, Trophy, Wallet, Wheat } from 'lucide-react';
import { db } from '../db/db';
import type { ProjectStatus } from '../db/types';
import { TabHeader } from '../components/PageHeader';
import { ProjectCover } from '../components/ProjectCover';
import { Button, Chips, EmptyState, IconButton, Loading, Pill, ProgressBar } from '../components/ui';
import { ProjectForm } from '../forms/ProjectForm';
import { farmType, projectStatus } from '../lib/meta';
import { stageProgress } from '../lib/stages';
import { today } from '../lib/dates';

type Filter = 'all' | ProjectStatus;

const HUB = [
  { to: '/tasks', label: 'Tasks', icon: ClipboardList, color: '#2B7BB9' },
  { to: '/journal', label: 'Journal', icon: NotebookPen, color: '#8B6848' },
  { to: '/harvests', label: 'Harvests', icon: Wheat, color: '#D68910' },
  { to: '/finance', label: 'Finance', icon: Wallet, color: '#C0392B' },
  { to: '/tools/watering', label: 'Watering', icon: Droplets, color: '#16A085' },
  { to: '/tools', label: 'Calculators', icon: Calculator, color: '#6C5CE7' },
  { to: '/achievements', label: 'Challenges', icon: Trophy, color: '#E6A100' },
];

export default function Farm() {
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState(false);

  const data = useLiveQuery(async () => {
    const [projects, plantings, tasks, crops] = await Promise.all([db.projects.toArray().then((ps) => ps.sort((a, b) => b.updatedAt - a.updatedAt)), db.plantings.toArray(), db.tasks.toArray(), db.crops.toArray()]);
    const cropMap = new Map(crops.map((c) => [c.id, c]));
    const t = today();
    return projects.map((p) => {
      const pl = plantings.filter((x) => x.projectId === p.id);
      const growing = pl.filter((x) => x.status === 'growing');
      const prog = pl.length ? pl.reduce((s, x) => s + (x.status === 'growing' ? stageProgress(x.stage, cropMap.get(x.cropId ?? '')) : 1), 0) / pl.length : 0;
      const openTasks = tasks.filter((x) => x.projectId === p.id && !x.completedAt);
      return {
        p,
        crops: growing.length,
        plants: growing.reduce((s, x) => s + Math.max(0, x.quantity - x.lost), 0),
        openTasks: openTasks.length,
        overdue: openTasks.filter((x) => x.dueDate < t).length,
        progress: prog,
      };
    });
  }, []);

  const list = data?.filter((d) => filter === 'all' || d.p.status === filter);

  return (
    <div className="animate-fade">
      <TabHeader
        title="My Farm"
        subtitle="Your projects, crops and farm tools"
        actions={
          <IconButton label="New farm project" onClick={() => setOpen(true)} className="bg-primary text-white shadow-card dark:text-night">
            <Plus className="size-5" />
          </IconButton>
        }
      />
      <div className="space-y-6 px-4">
        <div className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1">
          {HUB.map((h) => (
            <Link key={h.to} to={h.to} className="press flex w-[76px] shrink-0 flex-col items-center gap-1.5 rounded-2xl bg-surface py-3 shadow-card">
              <span className="flex size-10 items-center justify-center rounded-xl" style={{ color: h.color, background: `color-mix(in srgb, ${h.color} 14%, transparent)` }}>
                <h.icon className="size-5" />
              </span>
              <span className="text-[11.5px] font-semibold text-ink">{h.label}</span>
            </Link>
          ))}
        </div>

        <div>
          <div className="mb-3 flex items-center justify-between px-1">
            <h2 className="text-[17px] font-bold text-ink">Farm projects</h2>
            <span className="text-sm text-ink-3">{data?.length ?? 0} total</span>
          </div>
          {data && data.length > 0 && (
            <Chips<Filter>
              className="mb-3"
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: 'All' },
                { value: 'active', label: 'Active' },
                { value: 'planning', label: 'Planning' },
                { value: 'paused', label: 'Paused' },
                { value: 'completed', label: 'Completed' },
              ]}
            />
          )}
          {!list ? (
            <Loading />
          ) : data!.length === 0 ? (
            <EmptyState
              icon={<Sprout className="size-8" />}
              title="No farm projects yet"
              message="A project can be three pots on your balcony or a whole field. Start with what you have."
              action={<Button onClick={() => setOpen(true)} icon={<Plus className="size-4" />}>Create a farm project</Button>}
            />
          ) : list.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink-3">No projects with this status.</p>
          ) : (
            <div className="space-y-4">
              {list.map(({ p, crops, plants, openTasks, overdue, progress }) => {
                const st = projectStatus(p.status);
                return (
                  <Link key={p.id} to={`/farm/${p.id}`} className="press block overflow-hidden rounded-[var(--radius-card)] bg-surface shadow-card">
                    <ProjectCover project={p} className="h-24" />
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-lg font-bold text-ink">{p.name}</div>
                          <div className="truncate text-sm text-ink-3">
                            {farmType(p.type).label}
                            {p.location && ` · ${p.location}`}
                          </div>
                        </div>
                        <Pill tone={st.tone}>{st.label}</Pill>
                      </div>
                      <div className="mt-3 flex gap-4 text-sm">
                        <span>
                          <b className="text-ink">{crops}</b> <span className="text-ink-3">crops</span>
                        </span>
                        <span>
                          <b className="text-ink">{plants}</b> <span className="text-ink-3">plants</span>
                        </span>
                        <span>
                          <b className={overdue ? 'text-danger' : 'text-ink'}>{openTasks}</b> <span className="text-ink-3">open tasks</span>
                        </span>
                      </div>
                      <div className="mt-3 flex items-center gap-3">
                        <ProgressBar value={progress} color={p.color} />
                        <span className="shrink-0 text-xs font-semibold text-ink-3">{Math.round(progress * 100)}%</span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
      <ProjectForm open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
