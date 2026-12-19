import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { INSPIRATION, INSPIRATION_KINDS, type InspirationItem } from '../content/inspiration';
import { PageHeader } from '../components/PageHeader';
import { Card, Chips, Pill, cx } from '../components/ui';

const EMOJI: Record<InspirationItem['kind'], string> = { story: '🧑‍🌾', business: '💡', urban: '🏙️', sustainable: '♻️', creative: '🎨' };

export default function Inspiration() {
  const [kind, setKind] = useState<'all' | InspirationItem['kind']>('all');
  const [open, setOpen] = useState<string | null>(null);
  const list = INSPIRATION.filter((i) => kind === 'all' || i.kind === kind);
  return (
    <div className="animate-fade">
      <PageHeader title="Farming inspiration" fallback="/" />
      <div className="space-y-4 px-4">
        <div className="rounded-[var(--radius-card)] bg-gradient-to-br from-[#8B6848] to-[#B08463] p-5 text-white shadow-card">
          <div className="text-xl leading-tight font-extrabold">Farming is a future, not just a tradition.</div>
          <p className="mt-2 text-sm text-white/85">Ideas, small business concepts and practices to spark your own farming journey.</p>
        </div>
        <Chips value={kind} onChange={setKind} options={[{ value: 'all', label: 'All' }, ...Object.entries(INSPIRATION_KINDS).map(([k, v]) => ({ value: k as InspirationItem['kind'], label: v }))]} />
        {list.map((i) => {
          const isOpen = open === i.id;
          return (
            <Card key={i.id} className="overflow-hidden">
              <button type="button" onClick={() => setOpen(isOpen ? null : i.id)} className="flex w-full items-start gap-3 p-4 text-left" aria-expanded={isOpen}>
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-surface-3 text-xl">{EMOJI[i.kind]}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Pill tone="gray">{INSPIRATION_KINDS[i.kind]}</Pill>
                    {i.fictional && <Pill tone="amber">Fictional story</Pill>}
                  </div>
                  <div className="mt-1.5 font-bold text-ink">{i.title}</div>
                  <div className="text-sm text-ink-3">{i.summary}</div>
                </div>
                <ChevronDown className={cx('mt-1 size-5 shrink-0 text-ink-3 transition-transform', isOpen && 'rotate-180')} />
              </button>
              {isOpen && (
                <div className="animate-fade space-y-3 px-4 pb-4 text-[15px] leading-relaxed text-ink-2">
                  {i.body.map((p, n) => (
                    <p key={n}>{p}</p>
                  ))}
                  <div className="rounded-2xl bg-primary-soft p-3 text-on-primary-soft">
                    <div className="mb-1 text-sm font-bold">Key takeaways</div>
                    <ul className="space-y-1 text-sm">
                      {i.takeaways.map((t) => (
                        <li key={t}>✓ {t}</li>
                      ))}
                    </ul>
                  </div>
                  {i.fictional && <p className="text-xs text-ink-3 italic">This story is fictional and written to illustrate ideas. Any resemblance to real people is coincidental.</p>}
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
