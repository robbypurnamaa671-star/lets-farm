import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Trash2 } from 'lucide-react';
import { db } from '../db/db';
import type { ExpenseCategory, FarmExpense, FarmRevenue } from '../db/types';
import { deleteExpense, deleteRevenue, saveExpense, saveRevenue } from '../db/repo';
import { ConfirmDialog, Sheet } from '../components/Sheet';
import { MoneyInput, moneyToInput, parseMoney } from '../components/MoneyInput';
import { Button, Field, Input, Notice, Select, Toggle, cx } from '../components/ui';
import { EXPENSE_CATEGORIES } from '../lib/finance';
import { currencyInfo } from '../lib/settings';
import { today } from '../lib/dates';
import { toast } from '../lib/events';

function ProjectSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const projects = useLiveQuery(() => db.projects.toArray(), []);
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">General (no project)</option>
      {projects?.map((p) => (
        <option key={p.id} value={p.id}>
          {p.name}
        </option>
      ))}
    </Select>
  );
}

export function ExpenseForm({ open, onClose, expense, projectId: defaultProject }: { open: boolean; onClose: () => void; expense?: FarmExpense | null; projectId?: string }) {
  const [projectId, setProjectId] = useState('');
  const [date, setDate] = useState(today());
  const [category, setCategory] = useState<ExpenseCategory>('seeds');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [isInvestment, setIsInvestment] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    if (!open) return;
    const dec = currencyInfo().decimals;
    setProjectId(expense?.projectId ?? defaultProject ?? '');
    setDate(expense?.date ?? today());
    setCategory(expense?.category ?? 'seeds');
    setDescription(expense?.description ?? '');
    setAmount(moneyToInput(expense?.amount, dec));
    setIsInvestment(expense?.isInvestment ?? false);
    setError(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, expense?.id, defaultProject]);

  async function submit() {
    setError(null);
    const value = parseMoney(amount, currencyInfo().decimals);
    if (value == null || value <= 0) return setError('Enter an amount greater than zero.');
    setSaving(true);
    try {
      await saveExpense({ projectId: projectId || null, date, category, description, amount: value, isInvestment }, expense?.id);
      toast(expense ? 'Expense updated' : 'Expense recorded');
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={expense ? 'Edit expense' : 'Record an expense'}
      footer={
        <div className="flex gap-3">
          {expense && <Button variant="secondary" aria-label="Delete expense" onClick={() => setConfirm(true)} icon={<Trash2 className="size-4 text-danger" />} />}
          <Button block onClick={submit} loading={saving}>
            {expense ? 'Save changes' : 'Save expense'}
          </Button>
        </div>
      }
    >
      <div className="space-y-5 pt-1">
        <Field label="Amount" error={error}>
          <MoneyInput value={amount} onChange={setAmount} />
        </Field>
        <Field label="Category">
          <div className="grid grid-cols-3 gap-2">
            {EXPENSE_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                aria-pressed={category === c.id}
                className={cx('press rounded-2xl border px-2 py-2.5 text-xs leading-tight font-semibold', category === c.id ? 'border-primary bg-primary-soft text-on-primary-soft' : 'border-line bg-surface text-ink-2')}
              >
                <span className="mx-auto mb-1 block size-2.5 rounded-full" style={{ background: c.color }} />
                {c.label}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Description" optional>
          <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. 2 packets of chili seeds" maxLength={120} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date">
            <Input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
          </Field>
          <Field label="Project">
            <ProjectSelect value={projectId} onChange={setProjectId} />
          </Field>
        </div>
        <div className="rounded-2xl bg-surface p-4 shadow-card">
          <Toggle checked={isInvestment} onChange={setIsInvestment} label="Start-up investment" description="One-off purchases like tools, racks or a hydroponic kit, used for many seasons." />
        </div>
      </div>
      <ConfirmDialog
        open={confirm}
        title="Delete this expense?"
        message="Your totals will be recalculated."
        confirmLabel="Delete"
        danger
        onCancel={() => setConfirm(false)}
        onConfirm={async () => {
          if (expense) await deleteExpense(expense.id);
          setConfirm(false);
          toast('Expense deleted');
          onClose();
        }}
      />
    </Sheet>
  );
}

export function RevenueForm({ open, onClose, revenue, projectId: defaultProject }: { open: boolean; onClose: () => void; revenue?: FarmRevenue | null; projectId?: string }) {
  const [projectId, setProjectId] = useState('');
  const [date, setDate] = useState(today());
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const linked = !!revenue?.harvestId;

  useEffect(() => {
    if (!open) return;
    setProjectId(revenue?.projectId ?? defaultProject ?? '');
    setDate(revenue?.date ?? today());
    setDescription(revenue?.description ?? '');
    setAmount(moneyToInput(revenue?.amount, currencyInfo().decimals));
    setError(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, revenue?.id, defaultProject]);

  async function submit() {
    setError(null);
    const value = parseMoney(amount, currencyInfo().decimals);
    if (value == null || value <= 0) return setError('Enter an amount greater than zero.');
    setSaving(true);
    try {
      await saveRevenue({ projectId: projectId || null, date, description, amount: value }, revenue?.id);
      toast(revenue ? 'Income updated' : 'Income recorded');
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={revenue ? 'Income' : 'Record income'}
      footer={
        linked ? undefined : (
          <div className="flex gap-3">
            {revenue && <Button variant="secondary" aria-label="Delete income" onClick={() => setConfirm(true)} icon={<Trash2 className="size-4 text-danger" />} />}
            <Button block onClick={submit} loading={saving}>
              {revenue ? 'Save changes' : 'Save income'}
            </Button>
          </div>
        )
      }
    >
      <div className="space-y-5 pt-1">
        {linked && <Notice tone="info">This income was created from a harvest sale. To change or remove it, edit the harvest in the Harvest tracker so both records stay consistent.</Notice>}
        <Field label="Amount" error={error}>
          {linked ? <Input value={amount} disabled /> : <MoneyInput value={amount} onChange={setAmount} />}
        </Field>
        <Field label="Description">
          <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Sold seedlings at the market" maxLength={120} disabled={linked} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date">
            <Input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} disabled={linked} />
          </Field>
          <Field label="Project">{linked ? <Input value="From harvest" disabled /> : <ProjectSelect value={projectId} onChange={setProjectId} />}</Field>
        </div>
        {!linked && <p className="text-xs text-ink-3">Tip: selling a harvest? Record it in the Harvest tracker with a price, and the income is added here automatically.</p>}
      </div>
      <ConfirmDialog
        open={confirm}
        title="Delete this income?"
        confirmLabel="Delete"
        danger
        onCancel={() => setConfirm(false)}
        onConfirm={async () => {
          try {
            if (revenue) await deleteRevenue(revenue.id);
            toast('Income deleted');
            onClose();
          } catch (e) {
            toast('Could not delete', (e as Error).message, 'error');
          }
          setConfirm(false);
        }}
      />
    </Sheet>
  );
}
