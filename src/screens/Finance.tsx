import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Calculator, Download, Plus, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { db } from '../db/db';
import type { FarmExpense, FarmRevenue } from '../db/types';
import { PageHeader } from '../components/PageHeader';
import { Button, Card, EmptyState, IconButton, Loading, Notice, Segmented, Select, SectionHeader } from '../components/ui';
import { ExpenseForm, RevenueForm } from '../forms/FinanceForms';
import { expenseCategory, summarizeFinance, toCsv } from '../lib/finance';
import { formatMoney, useSettings } from '../lib/settings';
import { formatDate, today } from '../lib/dates';
import { exportTextFile } from '../lib/files';
import { toast } from '../lib/events';

type Tab = 'overview' | 'expenses' | 'revenue';

export default function Finance() {
  const settings = useSettings();
  const [params, setParams] = useSearchParams();
  const project = params.get('project') ?? '';
  const [tab, setTab] = useState<Tab>('overview');
  const [expense, setExpense] = useState<{ e?: FarmExpense | null } | null>(null);
  const [revenue, setRevenue] = useState<{ r?: FarmRevenue | null } | null>(null);

  const data = useLiveQuery(async () => {
    const [expenses, revenues, projects] = await Promise.all([db.expenses.toArray(), db.revenues.toArray(), db.projects.toArray()]);
    return { expenses, revenues, projects, names: new Map(projects.map((p) => [p.id, p.name])) };
  }, []);

  if (!data) return <Loading />;
  const exps = data.expenses.filter((e) => !project || e.projectId === project).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  const revs = data.revenues.filter((r) => !project || r.projectId === project).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  const s = summarizeFinance(exps, revs);
  const empty = exps.length === 0 && revs.length === 0;

  const perProject = data.projects
    .map((p) => ({ p, s: summarizeFinance(data.expenses.filter((e) => e.projectId === p.id), data.revenues.filter((r) => r.projectId === p.id)) }))
    .filter((x) => x.s.totalExpenses || x.s.totalRevenue);
  const general = summarizeFinance(data.expenses.filter((e) => !e.projectId), data.revenues.filter((r) => !r.projectId));

  async function exportCsv() {
    const rows: (string | number | null)[][] = [['Type', 'Date', 'Project', 'Category', 'Description', `Amount (${settings.currency})`, 'Start-up investment', 'Source']];
    for (const e of [...exps].reverse()) rows.push(['Expense', e.date, e.projectId ? data!.names.get(e.projectId) ?? '' : '', expenseCategory(e.category).label, e.description, e.amount, e.isInvestment ? 'Yes' : 'No', 'Manual']);
    for (const r of [...revs].reverse()) rows.push(['Revenue', r.date, r.projectId ? data!.names.get(r.projectId) ?? '' : '', '', r.description, r.amount, '', r.harvestId ? 'Harvest sale' : 'Manual']);
    rows.push([]);
    rows.push(['Total expenses', '', '', '', '', s.totalExpenses]);
    rows.push(['Total revenue', '', '', '', '', s.totalRevenue]);
    rows.push(['Net result', '', '', '', '', s.net]);
    try {
      const how = await exportTextFile(`lets-farm-finance-${today()}.csv`, toCsv(rows), 'text/csv');
      toast(how === 'downloaded' ? 'CSV downloaded' : 'CSV ready to save or share');
    } catch (e) {
      toast('Export failed', (e as Error).message, 'error');
    }
  }

  return (
    <div className="animate-fade">
      <PageHeader
        title="Farm finance"
        subtitle={project ? data.names.get(project) : 'All farms'}
        fallback="/farm"
        actions={
          !empty && (
            <IconButton label="Export CSV" onClick={exportCsv}>
              <Download className="size-5" />
            </IconButton>
          )
        }
      />
      <div className="space-y-5 px-4">
        {data.projects.length > 0 && (
          <Select value={project} onChange={(e) => setParams(e.target.value ? { project: e.target.value } : {}, { replace: true })} aria-label="Filter by project">
            <option value="">All farms</option>
            {data.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        )}

        <div className="relative overflow-hidden rounded-[var(--radius-card)] bg-gradient-to-br from-[#174D32] to-[#2E8B57] p-5 text-white shadow-card">
          <div className="text-xs font-bold tracking-wider text-white/70 uppercase">Net result · recorded</div>
          <div className="mt-1 text-3xl font-extrabold tracking-tight">{formatMoney(s.net)}</div>
          <div className="mt-1 text-sm text-white/80">{s.net > 0 ? 'Profit so far 🎉' : s.net < 0 ? 'Still recovering your costs. That is normal early on.' : 'Break-even'}</div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/12 p-3">
              <div className="flex items-center gap-1 text-xs text-white/75">
                <TrendingDown className="size-3.5" /> Expenses
              </div>
              <div className="font-bold">{formatMoney(s.totalExpenses)}</div>
            </div>
            <div className="rounded-2xl bg-white/12 p-3">
              <div className="flex items-center gap-1 text-xs text-white/75">
                <TrendingUp className="size-3.5" /> Revenue
              </div>
              <div className="font-bold">{formatMoney(s.totalRevenue)}</div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Button icon={<Plus className="size-4" />} variant="secondary" onClick={() => setExpense({})}>
            Expense
          </Button>
          <Button icon={<Plus className="size-4" />} onClick={() => setRevenue({})}>
            Income
          </Button>
        </div>

        <Segmented<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { value: 'overview', label: 'Overview' },
            { value: 'expenses', label: `Expenses (${exps.length})` },
            { value: 'revenue', label: `Revenue (${revs.length})` },
          ]}
        />

        {empty ? (
          <EmptyState icon={<Wallet className="size-8" />} title="No money records yet" message="Record what you spend on seeds, soil and tools, and what you earn from selling. You will see exactly where your farm stands." />
        ) : tab === 'overview' ? (
          <>
            <Card className="p-4">
              <h2 className="font-bold text-ink">How the net result is calculated</h2>
              <div className="mt-3 space-y-1.5 text-sm">
                <div className="flex justify-between text-ink-2">
                  <span>Total revenue</span>
                  <span className="font-semibold text-ink">{formatMoney(s.totalRevenue)}</span>
                </div>
                <div className="flex justify-between text-ink-2">
                  <span>− Start-up investments</span>
                  <span className="font-semibold text-ink">{formatMoney(s.investment)}</span>
                </div>
                <div className="flex justify-between text-ink-2">
                  <span>− Running expenses</span>
                  <span className="font-semibold text-ink">{formatMoney(s.operating)}</span>
                </div>
                <div className="flex justify-between border-t border-line pt-2 font-bold">
                  <span className="text-ink">= Net result</span>
                  <span className={s.net < 0 ? 'text-danger' : 'text-primary'}>{formatMoney(s.net)}</span>
                </div>
              </div>
            </Card>

            {s.byCategory.length > 0 && (
              <Card className="p-4">
                <h2 className="mb-3 font-bold text-ink">Expense breakdown</h2>
                <div className="flex h-3 overflow-hidden rounded-full">
                  {s.byCategory.map((c) => (
                    <div key={c.id} style={{ width: `${c.share * 100}%`, background: c.color }} title={c.label} />
                  ))}
                </div>
                <div className="mt-4 space-y-2.5">
                  {s.byCategory.map((c) => (
                    <div key={c.id} className="flex items-center gap-3 text-sm">
                      <span className="size-3 shrink-0 rounded-full" style={{ background: c.color }} />
                      <span className="flex-1 text-ink-2">{c.label}</span>
                      <span className="text-xs text-ink-3">{Math.round(c.share * 100)}%</span>
                      <span className="w-28 text-right font-semibold text-ink">{formatMoney(c.amount)}</span>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {!project && (perProject.length > 0 || general.totalExpenses + general.totalRevenue > 0) && (
              <section>
                <SectionHeader title="By project" />
                <Card className="divide-y divide-line">
                  {perProject.map(({ p, s: ps }) => (
                    <Link key={p.id} to={`/finance?project=${p.id}`} replace className="flex items-center gap-3 px-4 py-3">
                      <span className="size-3 rounded-full" style={{ background: p.color }} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-semibold text-ink">{p.name}</div>
                        <div className="text-xs text-ink-3">
                          {formatMoney(ps.totalRevenue)} in · {formatMoney(ps.totalExpenses)} out
                        </div>
                      </div>
                      <span className={ps.net < 0 ? 'font-bold text-danger' : 'font-bold text-primary'}>{formatMoney(ps.net)}</span>
                    </Link>
                  ))}
                  {general.totalExpenses + general.totalRevenue > 0 && (
                    <div className="flex items-center gap-3 px-4 py-3">
                      <span className="size-3 rounded-full bg-line" />
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-ink">General (no project)</div>
                        <div className="text-xs text-ink-3">
                          {formatMoney(general.totalRevenue)} in · {formatMoney(general.totalExpenses)} out
                        </div>
                      </div>
                      <span className={general.net < 0 ? 'font-bold text-danger' : 'font-bold text-primary'}>{formatMoney(general.net)}</span>
                    </div>
                  )}
                </Card>
              </section>
            )}
            <Notice tone="info">
              These numbers are your <b>actual recorded</b> results. To explore what a future season might look like, use the{' '}
              <Link to="/tools/profit" className="font-semibold underline">
                profitability calculator
              </Link>
              , which is clearly marked as an estimate.
            </Notice>
          </>
        ) : tab === 'expenses' ? (
          exps.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink-3">No expenses recorded.</p>
          ) : (
            <Card className="divide-y divide-line overflow-hidden">
              {exps.map((e) => {
                const c = expenseCategory(e.category);
                return (
                  <button key={e.id} type="button" onClick={() => setExpense({ e })} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-surface-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl" style={{ background: `color-mix(in srgb, ${c.color} 16%, transparent)`, color: c.color }}>
                      <Wallet className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold text-ink">{e.description || c.label}</div>
                      <div className="truncate text-xs text-ink-3">
                        {formatDate(e.date)} · {c.label}
                        {e.isInvestment && ' · Investment'}
                        {e.projectId && ` · ${data.names.get(e.projectId) ?? ''}`}
                      </div>
                    </div>
                    <span className="font-bold text-ink">−{formatMoney(e.amount)}</span>
                  </button>
                );
              })}
            </Card>
          )
        ) : revs.length === 0 ? (
          <p className="py-8 text-center text-sm text-ink-3">No income recorded.</p>
        ) : (
          <Card className="divide-y divide-line overflow-hidden">
            {revs.map((r) => (
              <button key={r.id} type="button" onClick={() => setRevenue({ r })} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-surface-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">{r.harvestId ? '🧺' : <TrendingUp className="size-4" />}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-ink">{r.description}</div>
                  <div className="truncate text-xs text-ink-3">
                    {formatDate(r.date)}
                    {r.harvestId && ' · From harvest'}
                    {r.projectId && ` · ${data.names.get(r.projectId) ?? ''}`}
                  </div>
                </div>
                <span className="font-bold text-primary">+{formatMoney(r.amount)}</span>
              </button>
            ))}
          </Card>
        )}

        <Link to="/tools" className="press flex items-center gap-3 rounded-[var(--radius-card)] bg-surface p-4 shadow-card">
          <Calculator className="size-5 text-primary" />
          <span className="flex-1 text-sm font-semibold text-ink">Cost and profitability calculators</span>
        </Link>
      </div>
      <ExpenseForm open={!!expense} onClose={() => setExpense(null)} expense={expense?.e} projectId={project || undefined} />
      <RevenueForm open={!!revenue} onClose={() => setRevenue(null)} revenue={revenue?.r} projectId={project || undefined} />
    </div>
  );
}
