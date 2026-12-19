import { Link } from 'react-router-dom';
import { CalendarClock, ChevronRight, Coins, Droplets, FlaskConical, Grid3x3, Sprout, TrendingUp } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { Notice } from '../components/ui';

export const TOOLS = [
  { id: 'seeds', title: 'Seed Quantity Calculator', text: 'How many seeds to sow for the plants you want.', icon: Sprout, color: '#2E8B57' },
  { id: 'spacing', title: 'Plant Spacing Calculator', text: 'How many plants fit in your growing area.', icon: Grid3x3, color: '#8B6848' },
  { id: 'harvest-date', title: 'Harvest Date Estimator', text: 'A rough harvest window from your planting date.', icon: CalendarClock, color: '#D68910' },
  { id: 'fertilizer', title: 'Fertilizer Calculator', text: 'Total fertilizer from your label rate and area.', icon: FlaskConical, color: '#6C5CE7' },
  { id: 'cost', title: 'Farming Cost Calculator', text: 'Start-up and recurring costs for a plan.', icon: Coins, color: '#C0392B' },
  { id: 'profit', title: 'Profitability Calculator', text: 'Revenue, costs and net result.', icon: TrendingUp, color: '#16A085' },
] as const;

export default function Tools() {
  return (
    <div className="animate-fade">
      <PageHeader title="Farming tools" subtitle="Calculators that work fully offline" fallback="/farm" />
      <div className="space-y-3 px-4">
        {TOOLS.map((t) => (
          <Link key={t.id} to={`/tools/${t.id}`} className="press flex items-center gap-4 rounded-[var(--radius-card)] bg-surface p-4 shadow-card">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl" style={{ color: t.color, background: `color-mix(in srgb, ${t.color} 14%, transparent)` }}>
              <t.icon className="size-6" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="font-bold text-ink">{t.title}</div>
              <div className="text-sm text-ink-3">{t.text}</div>
            </div>
            <ChevronRight className="size-5 text-ink-3" />
          </Link>
        ))}
        <Link to="/tools/watering" className="press flex items-center gap-4 rounded-[var(--radius-card)] bg-surface p-4 shadow-card">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[#2B7BB9]/14 text-[#2B7BB9]">
            <Droplets className="size-6" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="font-bold text-ink">Watering Record</div>
            <div className="text-sm text-ink-3">Log waterings and see how often you water.</div>
          </div>
          <ChevronRight className="size-5 text-ink-3" />
        </Link>
        <Notice tone="warning">All calculators give estimates based on the numbers you enter. They explain their assumptions, but real results depend on your crop, conditions and care.</Notice>
      </div>
    </div>
  );
}
