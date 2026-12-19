import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { CalendarDays, MapPin, Pencil, Plus, Ruler, Sprout, Trash2, Wallet, Wheat } from 'lucide-react';
import { db } from '../db/db';
import { deleteProject, projectDeletionImpact } from '../db/repo';
import { PageHeader, goBack } from '../components/PageHeader';
import { ProjectCover } from '../components/ProjectCover';
import { CropArt, DEFAULT_ART } from '../components/CropArt';
import { TaskRow } from '../components/TaskRow';
import { ConfirmDialog } from '../components/Sheet';
import { Button, Card, EmptyState, IconButton, Loading, Pill, ProgressBar, SectionHeader, Stat, Toggle } from '../components/ui';
import { ProjectForm } from '../forms/ProjectForm';
import { PlantingForm } from '../forms/PlantingForm';
import { TaskForm } from '../forms/TaskForm';
import { HarvestForm } from '../forms/HarvestForm';
import { ExpenseForm } from '../forms/FinanceForms';
import { farmType, projectStatus, unitLabel } from '../lib/meta';
import { STAGE_LABEL, stageProgress } from '../lib/stages';
import { daysBetween, formatDate, relativeDay, today } from '../lib/dates';
import { summarizeFinance } from '../lib/finance';
import { formatMoney, formatNumber } from '../lib/settings';
import { toast } from '../lib/events';
import type { FarmingTask } from '../db/types';

export default function ProjectDetail() {
  const { projectId = '' } = useParams();
  const navigate = useNavigate();
  const [edit, setEdit] = useState(false);
  const [addCrop, setAddCrop] = useState(false);
  const [taskOpen, setTaskOpen] = useState<{ task?: FarmingTask | null } | null>(null);
  const [harvestOpen, setHarvestOpen] = useState(false);
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteRecords, setDeleteRecords] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [impact, setImpact] = useState<Awaited<ReturnType<typeof projectDeletionImpact>> | null>(null);

  const data = useLiveQuery(async () => {
    const project = await db.projects.get(projectId);
    if (!project) return null;
    const [plantings, tasks, expenses, revenues, harvests, journal, crops] = await Promise.all([
      db.plantings.where('projectId').equals(projectId).toArray(),
      db.tasks.where('projectId').equals(projectId).toArray(),
      db.expenses.where('projectId').equals(projectId).toArray(),
      db.revenues.where('projectId').equals(projectId).toArray(),
      db.harvests.where('projectId').equals(projectId).toArray(),
      db.journal.where('projectId').equals(projectId).count(),
      db.crops.toArray(),
    ]);
    const cropMap = new Map(crops.map((c) => [c.id, c]));
    plantings.sort((a, b) => (a.status === 'growing' ? 0 : 1) - (b.status === 'growing' ? 0 : 1) || b.plantingDate.localeCompare(a.plantingDate));
    const openTasks = tasks.filter((t) => !t.completedAt).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    harvests.sort((a, b) => b.date.localeCompare(a.date));
    const growing = plantings.filter((p) => p.status === 'growing');
    const progress = plantings.length ? plantings.reduce((s, p) => s + (p.status === 'growing' ? stageProgress(p.stage, cropMap.get(p.cropId ?? '')) : 1), 0) / plantings.length : 0;
    return {
      project,
      plantings,
      cropMap,
      openTasks,
      finance: summarizeFinance(expenses, revenues),
      harvests,
      journal,
      growing,
      totalPlants: growing.reduce((s, p) => s + Math.max(0, p.quantity - p.lost), 0),
      progress,
    };
  }, [projectId]);

  if (data === undefined) return <Loading />;
  if (data === null) {
    return (
      <>
        <PageHeader title="Project not found" fallback="/farm" />
        <div className="px-6 pt-10 text-center text-ink-2">This farm project no longer exists.</div>
      </>
    );
  }

  const { project, plantings, cropMap, openTasks, finance, harvests, growing, totalPlants, progress } = data;
  const st = projectStatus(project.status);
  const t = today();

  async function openDelete() {
    const impact = await projectDeletionImpact(project.id);
    setDeleteRecords(false);
    setImpact(impact);
    setDeleteOpen(true);
  }
  return (
    <div className="animate-fade">
      <div className="relative">
        <ProjectCover project={project} className="h-44" />
        <div className="absolute inset-x-0 top-0">
          <PageHeader
            transparent
            fallback="/farm"
            actions={
              <>
                <IconButton label="Edit project" onClick={() => setEdit(true)} className="bg-surface/80 shadow-card backdrop-blur">
                  <Pencil className="size-5" />
                </IconButton>
                <IconButton label="Delete project" onClick={openDelete} className="bg-surface/80 shadow-card backdrop-blur">
                  <Trash2 className="size-5 text-danger" />
                </IconButton>
              </>
            }
          />
        </div>
      </div>

      <div className="relative -mt-6 space-y-6 rounded-t-[28px] bg-bg px-4 pt-5">
        <div>
          <div className="flex items-center gap-2">
            <Pill tone={st.tone}>{st.label}</Pill>
            <span className="text-sm text-ink-3">{farmType(project.type).label}</span>
          </div>
          <h1 className="mt-1.5 text-[26px] leading-tight font-extrabold tracking-tight text-ink">{project.name}</h1>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-2">
            {project.location && (
              <span className="flex items-center gap-1">
                <MapPin className="size-4 text-ink-3" />
                {project.location}
              </span>
            )}
            {project.area != null && (
              <span className="flex items-center gap-1">
                <Ruler className="size-4 text-ink-3" />
                {formatNumber(project.area)} {project.areaUnit === 'm2' ? 'm²' : project.areaUnit === 'ha' ? 'ha' : 'pots'}
              </span>
            )}
            <span className="flex items-center gap-1">
              <CalendarDays className="size-4 text-ink-3" />
              Since {formatDate(project.startDate)}
            </span>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <span className="text-sm font-semibold text-ink-2">Project progress</span>
            <ProgressBar value={progress} color={project.color} />
            <span className="text-sm font-bold text-ink">{Math.round(progress * 100)}%</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Stat label="Active crops" value={growing.length} icon={<Sprout className="size-4" />} tone="var(--primary)" />
          <Stat label="Plants growing" value={totalPlants} icon={<Sprout className="size-4" />} tone="#72B85A" />
          <Stat label="Harvest records" value={harvests.length} icon={<Wheat className="size-4" />} tone="#D68910" />
          <Stat label="Net result" value={<span className={finance.net < 0 ? 'text-danger' : ''}>{formatMoney(finance.net)}</span>} icon={<Wallet className="size-4" />} tone="#C0392B" />
        </div>

        {/* Crops */}
        <section>
          <div className="mb-3 flex items-center justify-between px-1">
            <h2 className="text-[17px] font-bold text-ink">Crops</h2>
            <Button size="sm" variant="soft" icon={<Plus className="size-4" />} onClick={() => setAddCrop(true)}>
              Add crop
            </Button>
          </div>
          {plantings.length === 0 ? (
            <EmptyState icon={<Sprout className="size-8" />} title="No crops yet" message="Add the first crop you are growing here. Even one plant counts." action={<Button onClick={() => setAddCrop(true)}>Add a crop</Button>} />
          ) : (
            <div className="space-y-2.5">
              {plantings.map((p) => {
                const crop = cropMap.get(p.cropId ?? '');
                const prog = p.status === 'growing' ? stageProgress(p.stage, crop) : 1;
                const days = daysBetween(p.plantingDate, t);
                return (
                  <Link key={p.id} to={`/planting/${p.id}`} className="press flex items-center gap-3 rounded-[var(--radius-card)] bg-surface p-3 shadow-card">
                    <CropArt art={crop?.art ?? DEFAULT_ART} className="size-16 shrink-0" label={p.cropName} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-bold text-ink">{p.cropName}</span>
                        {p.status !== 'growing' && <Pill tone={p.status === 'failed' ? 'red' : 'gray'}>{p.status === 'failed' ? 'Lost' : p.status === 'harvested' ? 'Harvested' : 'Completed'}</Pill>}
                      </div>
                      <div className="truncate text-xs text-ink-3">
                        {STAGE_LABEL[p.stage]} · {Math.max(0, p.quantity - p.lost)} plant{p.quantity - p.lost === 1 ? '' : 's'} · {days >= 0 ? `day ${days}` : `starts ${relativeDay(p.plantingDate)}`}
                      </div>
                      <ProgressBar className="mt-2" value={prog} height={6} color={project.color} />
                      {p.expectedHarvestDate && p.status === 'growing' && <div className="mt-1 text-[11px] text-ink-3">Est. harvest {formatDate(p.expectedHarvestDate)}</div>}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* Tasks */}
        <section>
          <div className="mb-3 flex items-center justify-between px-1">
            <h2 className="text-[17px] font-bold text-ink">Upcoming activities</h2>
            <Button size="sm" variant="soft" icon={<Plus className="size-4" />} onClick={() => setTaskOpen({})}>
              Add task
            </Button>
          </div>
          {openTasks.length === 0 ? (
            <Card className="p-4 text-sm text-ink-3">No open tasks for this farm.</Card>
          ) : (
            <Card className="divide-y divide-line overflow-hidden">
              {openTasks.slice(0, 6).map((task) => (
                <TaskRow key={task.id} task={task} onOpen={() => setTaskOpen({ task })} />
              ))}
            </Card>
          )}
        </section>

        {/* Finance */}
        <section>
          <SectionHeader title="Farming money" action="Details" to={`/finance?project=${project.id}`} />
          <Card className="p-4">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <div className="text-xs text-ink-3">Expenses</div>
                <div className="font-bold text-ink">{formatMoney(finance.totalExpenses)}</div>
              </div>
              <div>
                <div className="text-xs text-ink-3">Revenue</div>
                <div className="font-bold text-ink">{formatMoney(finance.totalRevenue)}</div>
              </div>
              <div>
                <div className="text-xs text-ink-3">Net</div>
                <div className={finance.net < 0 ? 'font-bold text-danger' : 'font-bold text-primary'}>{formatMoney(finance.net)}</div>
              </div>
            </div>
            <Button variant="secondary" block size="sm" className="mt-4" icon={<Plus className="size-4" />} onClick={() => setExpenseOpen(true)}>
              Record an expense
            </Button>
          </Card>
        </section>

        {/* Harvests */}
        <section>
          <div className="mb-3 flex items-center justify-between px-1">
            <h2 className="text-[17px] font-bold text-ink">Harvest records</h2>
            <Button size="sm" variant="soft" icon={<Plus className="size-4" />} onClick={() => setHarvestOpen(true)}>
              Add harvest
            </Button>
          </div>
          {harvests.length === 0 ? (
            <Card className="p-4 text-sm text-ink-3">No harvests yet. Your first one will be a celebration! 🎉</Card>
          ) : (
            <Card className="divide-y divide-line">
              {harvests.slice(0, 5).map((h) => (
                <div key={h.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="text-xl">🧺</span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold text-ink">{h.cropName}</div>
                    <div className="text-xs text-ink-3">{formatDate(h.date)}</div>
                  </div>
                  <span className="font-bold text-ink">
                    {formatNumber(h.quantity)} {unitLabel(h.unit, h.customUnit)}
                  </span>
                </div>
              ))}
              {harvests.length > 5 && (
                <Link to="/harvests" className="block px-4 py-3 text-center text-sm font-semibold text-primary">
                  See all {harvests.length} harvests
                </Link>
              )}
            </Card>
          )}
        </section>

        {project.notes && (
          <section>
            <SectionHeader title="Notes" />
            <Card className="p-4 text-[15px] leading-relaxed whitespace-pre-wrap text-ink-2">{project.notes}</Card>
          </section>
        )}
        {data.journal > 0 && (
          <Link to="/journal" className="block text-center text-sm font-semibold text-primary">
            {data.journal} journal entr{data.journal === 1 ? 'y' : 'ies'} linked to this farm →
          </Link>
        )}
      </div>

      <ProjectForm open={edit} onClose={() => setEdit(false)} project={project} />
      <PlantingForm open={addCrop} onClose={() => setAddCrop(false)} projectId={project.id} />
      <TaskForm open={!!taskOpen} onClose={() => setTaskOpen(null)} task={taskOpen?.task} defaults={{ projectId: project.id }} />
      <HarvestForm open={harvestOpen} onClose={() => setHarvestOpen(false)} projectId={project.id} />
      <ExpenseForm open={expenseOpen} onClose={() => setExpenseOpen(false)} projectId={project.id} />
      <ConfirmDialog
        open={deleteOpen}
        title={`Delete “${project.name}”?`}
        message={
          impact && (
            <>
              This removes the project, its {impact.plantings} crop{impact.plantings === 1 ? '' : 's'}, {impact.growth} growth record{impact.growth === 1 ? '' : 's'}, {impact.tasks} task{impact.tasks === 1 ? '' : 's'} and {impact.watering} watering log{impact.watering === 1 ? '' : 's'}. This cannot be undone.
            </>
          )
        }
        confirmLabel="Delete project"
        danger
        busy={deleting}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={async () => {
          setDeleting(true);
          try {
            await deleteProject(project.id, deleteRecords);
            toast('Project deleted');
            setDeleteOpen(false);
            goBack(navigate, '/farm');
          } catch (e) {
            toast('Could not delete', (e as Error).message, 'error');
          } finally {
            setDeleting(false);
          }
        }}
      >
        {impact && impact.journal + impact.harvests + impact.expenses + impact.revenues > 0 && (
          <div className="rounded-2xl bg-surface-3 p-3">
            <Toggle
              checked={deleteRecords}
              onChange={setDeleteRecords}
              label="Also delete records"
              description={`${impact.journal} journal, ${impact.harvests} harvest, ${impact.expenses + impact.revenues} money record(s). If off, they are kept as general records.`}
            />
          </div>
        )}
      </ConfirmDialog>
    </div>
  );
}
