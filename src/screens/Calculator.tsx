import { useMemo, useState, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Info, Plus, Trash2 } from 'lucide-react';
import { db } from '../db/db';
import type { Crop } from '../db/types';
import { PageHeader } from '../components/PageHeader';
import { MoneyInput, moneyToInput, parseMoney } from '../components/MoneyInput';
import { Button, Card, Field, IconButton, Input, Notice, Segmented, Select, cx } from '../components/ui';
import { farmingCost, fertilizerAmount, harvestWindow, plantSpacing, profitability, projectedRevenue, seedQuantity } from '../lib/calculators';
import { summarizeFinance } from '../lib/finance';
import { currencyInfo, formatMoney, formatNumber } from '../lib/settings';
import { daysBetween, formatDate, today } from '../lib/dates';
import { TOOLS } from './Tools';

const n = (s: string) => {
  const v = Number(s.replace(',', '.'));
  return s.trim() && Number.isFinite(v) ? v : NaN;
};

function Result({ children, label = 'Estimated result' }: { children: ReactNode; label?: string }) {
  return (
    <div className="rounded-[var(--radius-card)] bg-gradient-to-br from-[#174D32] to-[#2E8B57] p-5 text-white shadow-card">
      <div className="text-xs font-bold tracking-wider text-white/70 uppercase">{label}</div>
      <div className="mt-1">{children}</div>
    </div>
  );
}

function Assumptions({ items }: { items: string[] }) {
  return (
    <Card className="p-4">
      <h2 className="mb-2 flex items-center gap-2 font-bold text-ink">
        <Info className="size-4 text-info" /> How this is calculated
      </h2>
      <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink-2">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </Card>
  );
}

function CropPicker({ value, onChange, filter }: { value: string; onChange: (c: Crop | undefined, id: string) => void; filter?: (c: Crop) => boolean }) {
  const crops = useLiveQuery(() => db.crops.orderBy('name').toArray(), []);
  const list = (crops ?? []).filter((c) => !filter || filter(c));
  return (
    <Select value={value} onChange={(e) => onChange(list.find((c) => c.id === e.target.value), e.target.value)}>
      <option value="">Choose a crop (optional)</option>
      {list.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name} ({c.localName})
        </option>
      ))}
    </Select>
  );
}

const Invalid = () => <div className="text-lg font-semibold text-white/85">Fill in the fields above with numbers greater than zero.</div>;

/* --------------------------------------------------------------- */

function SeedCalc() {
  const [plants, setPlants] = useState('20');
  const [germ, setGerm] = useState('80');
  const [surv, setSurv] = useState('90');
  const [extra, setExtra] = useState('10');
  const r = seedQuantity({ plants: n(plants), germinationPct: n(germ), survivalPct: n(surv), extraPct: n(extra) || 0 });
  return (
    <>
      <Field label="Plants you want to grow">
        <Input inputMode="numeric" value={plants} onChange={(e) => setPlants(e.target.value)} suffix="plants" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Germination rate" hint="Printed on most seed packets.">
          <Input inputMode="decimal" value={germ} onChange={(e) => setGerm(e.target.value)} suffix="%" />
        </Field>
        <Field label="Seedling survival" hint="Seedlings that survive to transplant.">
          <Input inputMode="decimal" value={surv} onChange={(e) => setSurv(e.target.value)} suffix="%" />
        </Field>
      </div>
      <Field label="Extra safety margin" optional>
        <Input inputMode="decimal" value={extra} onChange={(e) => setExtra(e.target.value)} suffix="%" />
      </Field>
      <Result>
        {r ? (
          <>
            <div className="text-4xl font-extrabold">{r.seeds} seeds</div>
            <div className="mt-1 text-sm text-white/80">Minimum without margin: {r.base} seeds</div>
          </>
        ) : (
          <Invalid />
        )}
      </Result>
      <Assumptions items={['Seeds = plants ÷ (germination rate × survival rate), rounded up.', 'The safety margin adds extra seeds on top for unexpected losses.', 'Real germination depends on seed age, storage, temperature and moisture.']} />
    </>
  );
}

function SpacingCalc() {
  const [crop, setCrop] = useState('');
  const [len, setLen] = useState('4');
  const [wid, setWid] = useState('1');
  const [a, setA] = useState('50');
  const [b, setB] = useState('60');
  const r = plantSpacing({ lengthM: n(len), widthM: n(wid), inRowCm: n(a), betweenRowCm: n(b) });
  return (
    <>
      <Field label="Crop" optional hint="Fills in typical spacing.">
        <CropPicker
          value={crop}
          filter={(c) => !!c.spacingCm}
          onChange={(c, id) => {
            setCrop(id);
            if (c?.spacingCm) {
              setA(String(c.spacingCm[0]));
              setB(String(c.spacingCm[1]));
            }
          }}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Bed length">
          <Input inputMode="decimal" value={len} onChange={(e) => setLen(e.target.value)} suffix="m" />
        </Field>
        <Field label="Bed width">
          <Input inputMode="decimal" value={wid} onChange={(e) => setWid(e.target.value)} suffix="m" />
        </Field>
        <Field label="Between plants">
          <Input inputMode="decimal" value={a} onChange={(e) => setA(e.target.value)} suffix="cm" />
        </Field>
        <Field label="Between rows">
          <Input inputMode="decimal" value={b} onChange={(e) => setB(e.target.value)} suffix="cm" />
        </Field>
      </div>
      <Result>
        {r ? (
          <>
            <div className="text-4xl font-extrabold">{r.plants} plants</div>
            <div className="mt-1 text-sm text-white/80">
              {r.rows} row{r.rows === 1 ? '' : 's'} × {r.perRow} plants · area {formatNumber(r.areaM2)} m² · about {formatNumber(r.densityPerM2, 1)} plants per m²
            </div>
          </>
        ) : (
          <Invalid />
        )}
      </Result>
      <Assumptions
        items={[
          'Each plant gets its own rectangle of “between plants” × “between rows”.',
          'Plants per row = bed length ÷ plant spacing; rows = bed width ÷ row spacing (both rounded down).',
          'Paths, edges and irregular shapes reduce the real number. Leave walking space for larger fields.',
        ]}
      />
    </>
  );
}

function HarvestCalc() {
  const [crop, setCrop] = useState<Crop | undefined>();
  const [cropId, setCropId] = useState('');
  const [date, setDate] = useState(today());
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');
  const days: [number, number] | null = crop ? crop.harvestDays : n(min) > 0 ? [n(min), n(max) >= n(min) ? n(max) : n(min)] : null;
  const w = days ? harvestWindow(date, days) : null;
  const t = today();
  return (
    <>
      <Field label="Crop">
        <CropPicker
          value={cropId}
          onChange={(c, id) => {
            setCrop(c);
            setCropId(id);
          }}
        />
      </Field>
      {!crop && (
        <Field label="Or your own days to harvest">
          <div className="grid grid-cols-2 gap-3">
            <Input inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value)} placeholder="Min" suffix="days" />
            <Input inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value)} placeholder="Max" suffix="days" />
          </div>
        </Field>
      )}
      <Field label="Planting date">
        <Input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
      </Field>
      <Result label="Possible harvest window">
        {w && days ? (
          <>
            <div className="text-2xl leading-tight font-extrabold">
              {formatDate(w.earliest, { year: true })} – {formatDate(w.latest, { year: true })}
            </div>
            <div className="mt-1 text-sm text-white/80">
              {days[0]}–{days[1]} days after planting
              {daysBetween(t, w.earliest) > 0 ? ` · starts in about ${daysBetween(t, w.earliest)} days` : daysBetween(t, w.latest) >= 0 ? ' · could be around now' : ''}
            </div>
          </>
        ) : (
          <div className="text-lg font-semibold text-white/85">Choose a crop or enter days to harvest.</div>
        )}
      </Result>
      {crop && <p className="px-1 text-sm text-ink-3">{crop.durationNote}</p>}
      <Assumptions items={['Window = planting date + typical minimum and maximum days to first harvest.', 'Weather, variety, altitude and care can shift harvest by weeks. Always check the crop itself before harvesting.']} />
    </>
  );
}

function FertilizerCalc() {
  const [basis, setBasis] = useState<'m2' | 'plant' | 'ha'>('m2');
  const [rate, setRate] = useState('');
  const [area, setArea] = useState('');
  const [plants, setPlants] = useState('');
  const [apps, setApps] = useState('1');
  const r = fertilizerAmount({ rate: n(rate), basis, area: n(area), plants: n(plants), applications: n(apps) });
  const unit = basis === 'ha' ? 'kg' : 'g';
  const fmt = (v: number) => (unit === 'g' && v >= 1000 ? `${formatNumber(v / 1000)} kg` : `${formatNumber(v)} ${unit}`);
  return (
    <>
      <Notice tone="info">Use the application rate from your fertilizer label or a local recommendation. This tool only does the maths.</Notice>
      <Field label="Rate is given">
        <Segmented
          value={basis}
          onChange={setBasis}
          options={[
            { value: 'm2', label: 'g per m²' },
            { value: 'plant', label: 'g per plant' },
            { value: 'ha', label: 'kg per ha' },
          ]}
        />
      </Field>
      <Field label="Application rate">
        <Input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} suffix={basis === 'm2' ? 'g/m²' : basis === 'plant' ? 'g/plant' : 'kg/ha'} />
      </Field>
      {basis === 'plant' ? (
        <Field label="Number of plants">
          <Input inputMode="numeric" value={plants} onChange={(e) => setPlants(e.target.value)} suffix="plants" />
        </Field>
      ) : (
        <Field label="Area">
          <Input inputMode="decimal" value={area} onChange={(e) => setArea(e.target.value)} suffix="m²" />
        </Field>
      )}
      <Field label="Number of applications">
        <Input inputMode="numeric" value={apps} onChange={(e) => setApps(e.target.value)} suffix="times" />
      </Field>
      <Result label="Fertilizer needed">
        {r ? (
          <>
            <div className="text-4xl font-extrabold">{fmt(r.total)}</div>
            <div className="mt-1 text-sm text-white/80">{fmt(r.perApplication)} per application</div>
          </>
        ) : (
          <Invalid />
        )}
      </Result>
      <Assumptions
        items={[
          basis === 'plant' ? 'Per application = rate × number of plants.' : basis === 'ha' ? 'Per application = rate (kg/ha) × area (m²) ÷ 10,000.' : 'Per application = rate (g/m²) × area (m²).',
          'Total = per application × number of applications.',
          'More fertilizer is not better: overdosing can burn roots and pollute water.',
        ]}
      />
    </>
  );
}

interface Line {
  id: number;
  label: string;
  amount: string;
  recurring: boolean;
}

function CostCalc() {
  const dec = currencyInfo().decimals;
  const [lines, setLines] = useState<Line[]>(() => [
    { id: 1, label: 'Pots / polybags', amount: '', recurring: false },
    { id: 2, label: 'Seeds', amount: '', recurring: true },
    { id: 3, label: 'Compost & fertilizer', amount: '', recurring: true },
  ]);
  const [cycles, setCycles] = useState('3');
  const r = farmingCost(
    lines.map((l) => ({ label: l.label, amount: parseMoney(l.amount, dec) ?? 0, recurring: l.recurring })),
    n(cycles) || 1,
  );
  const update = (id: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  return (
    <>
      <div className="space-y-3">
        {lines.map((l) => (
          <Card key={l.id} className="space-y-3 p-3">
            <div className="flex gap-2">
              <Input value={l.label} onChange={(e) => update(l.id, { label: e.target.value })} placeholder="Cost item" aria-label="Cost item" />
              <IconButton label="Remove item" onClick={() => setLines((ls) => ls.filter((x) => x.id !== l.id))} className="shrink-0">
                <Trash2 className="size-4 text-ink-3" />
              </IconButton>
            </div>
            <MoneyInput value={l.amount} onChange={(v) => update(l.id, { amount: v })} />
            <Segmented
              value={l.recurring ? 'r' : 'o'}
              onChange={(v) => update(l.id, { recurring: v === 'r' })}
              options={[
                { value: 'o', label: 'One-off (start-up)' },
                { value: 'r', label: 'Every season' },
              ]}
            />
          </Card>
        ))}
        <Button variant="secondary" block icon={<Plus className="size-4" />} onClick={() => setLines((ls) => [...ls, { id: Date.now(), label: '', amount: '', recurring: true }])}>
          Add cost item
        </Button>
      </div>
      <Field label="Number of growing seasons to plan">
        <Input inputMode="numeric" value={cycles} onChange={(e) => setCycles(e.target.value)} suffix="seasons" />
      </Field>
      <Result label="Estimated total cost">
        <div className="text-3xl font-extrabold">{formatMoney(r.total)}</div>
        <div className="mt-1 text-sm text-white/80">
          Start-up {formatMoney(r.initial)} + {formatMoney(r.perCycle)} × {r.cycles} season{r.cycles === 1 ? '' : 's'}
        </div>
      </Result>
      <Assumptions items={['Total = one-off start-up costs + (costs per season × number of seasons).', 'Prices change over time and between sellers. Update amounts with real quotes when you can.']} />
    </>
  );
}

function ProfitCalc() {
  const dec = currencyInfo().decimals;
  const [investment, setInvestment] = useState('');
  const [expenses, setExpenses] = useState('');
  const [mode, setMode] = useState<'amount' | 'yield'>('amount');
  const [revenue, setRevenue] = useState('');
  const [qty, setQty] = useState('');
  const [price, setPrice] = useState('');
  const [source, setSource] = useState<'estimate' | 'actual'>('estimate');
  const finance = useLiveQuery(async () => summarizeFinance(await db.expenses.toArray(), await db.revenues.toArray()), []);

  const rev = mode === 'amount' ? parseMoney(revenue, dec) ?? 0 : projectedRevenue(n(qty) || 0, parseMoney(price, dec) ?? 0);
  const r = profitability({ investment: parseMoney(investment, dec) ?? 0, expenses: parseMoney(expenses, dec) ?? 0, revenue: rev });
  const filled = !!(investment || expenses || rev);

  function example() {
    setSource('estimate');
    setMode('amount');
    setInvestment(moneyToInput(500000, dec));
    setExpenses(moneyToInput(300000, dec));
    setRevenue(moneyToInput(1000000, dec));
  }
  function useActual() {
    if (!finance) return;
    setSource('actual');
    setMode('amount');
    setInvestment(moneyToInput(finance.investment, dec));
    setExpenses(moneyToInput(finance.operating, dec));
    setRevenue(moneyToInput(finance.totalRevenue, dec));
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" size="sm" onClick={example}>
          Load example
        </Button>
        <Button variant="secondary" size="sm" onClick={useActual} disabled={!finance}>
          Use my recorded totals
        </Button>
      </div>
      <Field label="Initial investment" hint="One-off costs such as tools, racks, containers.">
        <MoneyInput
          value={investment}
          onChange={(v) => {
            setInvestment(v);
            setSource('estimate');
          }}
        />
      </Field>
      <Field label="Running expenses" hint="Seeds, fertilizer, water, labour, transport…">
        <MoneyInput
          value={expenses}
          onChange={(v) => {
            setExpenses(v);
            setSource('estimate');
          }}
        />
      </Field>
      <Field label="Revenue">
        <Segmented
          value={mode}
          onChange={(v) => {
            setMode(v);
            setSource('estimate');
          }}
          options={[
            { value: 'amount', label: 'Enter amount' },
            { value: 'yield', label: 'Yield × price' },
          ]}
        />
      </Field>
      {mode === 'amount' ? (
        <MoneyInput
          value={revenue}
          onChange={(v) => {
            setRevenue(v);
            setSource('estimate');
          }}
        />
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Expected quantity">
            <Input inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="e.g. 20" suffix="kg" />
          </Field>
          <Field label="Price per unit">
            <MoneyInput value={price} onChange={setPrice} />
          </Field>
        </div>
      )}
      <Result label={source === 'actual' ? 'Actual recorded result' : 'Projected result (estimate)'}>
        {filled ? (
          <>
            <div className={cx('text-4xl font-extrabold', r.net < 0 && 'text-[#FFB4AB]')}>{formatMoney(r.net)}</div>
            <div className="mt-1 text-sm text-white/80">{r.net > 0 ? 'Net profit' : r.net < 0 ? 'Net loss' : 'Break-even'}</div>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
              <div className="rounded-xl bg-white/12 p-2">
                <div className="text-[11px] text-white/70">Revenue</div>
                <div className="font-bold">{formatMoney(rev)}</div>
              </div>
              <div className="rounded-xl bg-white/12 p-2">
                <div className="text-[11px] text-white/70">Total cost</div>
                <div className="font-bold">{formatMoney(r.totalCost)}</div>
              </div>
              <div className="rounded-xl bg-white/12 p-2">
                <div className="text-[11px] text-white/70">Return</div>
                <div className="font-bold">{r.roiPct == null ? '—' : `${formatNumber(r.roiPct, 1)}%`}</div>
              </div>
            </div>
          </>
        ) : (
          <div className="text-lg font-semibold text-white/85">Enter your numbers or load the example.</div>
        )}
      </Result>
      {filled && (
        <Card className="p-4 text-sm">
          <div className="space-y-1.5">
            <div className="flex justify-between text-ink-2">
              <span>Revenue</span>
              <span className="font-semibold text-ink">{formatMoney(rev)}</span>
            </div>
            <div className="flex justify-between text-ink-2">
              <span>− Initial investment</span>
              <span className="font-semibold text-ink">{formatMoney(parseMoney(investment, dec) ?? 0)}</span>
            </div>
            <div className="flex justify-between text-ink-2">
              <span>− Running expenses</span>
              <span className="font-semibold text-ink">{formatMoney(parseMoney(expenses, dec) ?? 0)}</span>
            </div>
            <div className="flex justify-between border-t border-line pt-2 font-bold text-ink">
              <span>= Net result</span>
              <span>{formatMoney(r.net)}</span>
            </div>
          </div>
        </Card>
      )}
      <Assumptions
        items={[
          'Net result = revenue − initial investment − running expenses.',
          'Return (ROI) = net result ÷ total cost × 100%.',
          'Projections use your expected yield and price; real harvests and market prices can be lower or higher.',
          '“Use my recorded totals” copies your actual records from the Finance tracker.',
        ]}
      />
    </>
  );
}

const CALCS: Record<string, () => ReactNode> = {
  seeds: SeedCalc,
  spacing: SpacingCalc,
  'harvest-date': HarvestCalc,
  fertilizer: FertilizerCalc,
  cost: CostCalc,
  profit: ProfitCalc,
};

export default function Calculator() {
  const { calcId = '' } = useParams();
  const tool = useMemo(() => TOOLS.find((t) => t.id === calcId), [calcId]);
  const C = CALCS[calcId];
  if (!tool || !C) {
    return (
      <>
        <PageHeader title="Tool not found" fallback="/tools" />
        <div className="px-6 pt-10 text-center text-ink-2">This calculator does not exist.</div>
      </>
    );
  }
  return (
    <div className="animate-fade">
      <PageHeader title={tool.title} fallback="/tools" />
      <div className="space-y-5 px-4">
        <p className="px-1 text-ink-2">{tool.text}</p>
        <C />
      </div>
    </div>
  );
}
