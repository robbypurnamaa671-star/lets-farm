import { describe, expect, it } from 'vitest';
import { farmingCost, fertilizerAmount, harvestWindow, plantSpacing, profitability, projectedRevenue, seedQuantity } from '../src/lib/calculators';
import { harvestRevenue, roundMoney, sumMoney, summarizeFinance, toCsv } from '../src/lib/finance';
import { formatMoneyInput, parseMoney } from '../src/components/MoneyInput';
import { addDays, daysBetween, isValidISODate, startOfWeek } from '../src/lib/dates';
import type { FarmExpense, FarmRevenue } from '../src/db/types';

describe('profitability', () => {
  it('matches the specification example', () => {
    const r = profitability({ investment: 500_000, expenses: 300_000, revenue: 1_000_000 });
    expect(r.totalCost).toBe(800_000);
    expect(r.net).toBe(200_000);
    expect(r.roiPct).toBe(25);
    expect(r.marginPct).toBe(20);
  });
  it('reports losses and handles zero cost', () => {
    expect(profitability({ investment: 0, expenses: 150_000, revenue: 100_000 }).net).toBe(-50_000);
    expect(profitability({ investment: 0, expenses: 0, revenue: 10 }).roiPct).toBeNull();
  });
  it('avoids floating point noise', () => {
    expect(profitability({ investment: 0.1, expenses: 0.2, revenue: 0.3 }).net).toBe(0);
  });
});

describe('seed quantity', () => {
  it('accounts for germination and survival and rounds up', () => {
    expect(seedQuantity({ plants: 20, germinationPct: 80, survivalPct: 100 })?.seeds).toBe(25);
    expect(seedQuantity({ plants: 20, germinationPct: 80, survivalPct: 90 })?.seeds).toBe(28); // 27.78 → 28
    expect(seedQuantity({ plants: 10, germinationPct: 100, extraPct: 10 })?.seeds).toBe(11);
  });
  it('rejects impossible input', () => {
    expect(seedQuantity({ plants: 10, germinationPct: 0 })).toBeNull();
    expect(seedQuantity({ plants: 0, germinationPct: 80 })).toBeNull();
  });
});

describe('plant spacing', () => {
  it('fits plants into a bed', () => {
    const r = plantSpacing({ lengthM: 4, widthM: 1.2, inRowCm: 50, betweenRowCm: 60 })!;
    expect(r.perRow).toBe(8);
    expect(r.rows).toBe(2);
    expect(r.plants).toBe(16);
    expect(r.areaM2).toBeCloseTo(4.8);
  });
  it('handles exact multiples despite float division', () => {
    expect(plantSpacing({ lengthM: 0.6, widthM: 0.6, inRowCm: 20, betweenRowCm: 20 })!.plants).toBe(9);
  });
});

describe('fertilizer and cost', () => {
  it('computes per m², per plant and per hectare', () => {
    expect(fertilizerAmount({ rate: 50, basis: 'm2', area: 10, plants: 0, applications: 2 })).toEqual({ perApplication: 500, total: 1000 });
    expect(fertilizerAmount({ rate: 5, basis: 'plant', area: 0, plants: 30, applications: 3 })).toEqual({ perApplication: 150, total: 450 });
    expect(fertilizerAmount({ rate: 200, basis: 'ha', area: 500, plants: 0, applications: 1 })?.total).toBe(10);
  });
  it('separates one-off and recurring costs', () => {
    const r = farmingCost(
      [
        { label: 'Pots', amount: 100_000, recurring: false },
        { label: 'Seeds', amount: 20_000, recurring: true },
        { label: 'Compost', amount: 30_000, recurring: true },
      ],
      3,
    );
    expect(r).toEqual({ initial: 100_000, perCycle: 50_000, cycles: 3, total: 250_000 });
  });
  it('projects revenue', () => {
    expect(projectedRevenue(12.5, 40_000)).toBe(500_000);
  });
});

describe('finance summary', () => {
  const e = (amount: number, isInvestment = false, category: FarmExpense['category'] = 'seeds'): FarmExpense => ({ id: String(Math.random()), projectId: null, date: '2026-01-01', category, description: '', amount, isInvestment, createdAt: 0, updatedAt: 0 });
  const r = (amount: number): FarmRevenue => ({ id: String(Math.random()), projectId: null, date: '2026-01-01', description: 'x', amount, harvestId: null, createdAt: 0, updatedAt: 0 });
  it('totals actual records', () => {
    const s = summarizeFinance([e(500_000, true, 'equipment'), e(200_000), e(100_000, false, 'fertilizer')], [r(1_000_000)]);
    expect(s.totalExpenses).toBe(800_000);
    expect(s.investment).toBe(500_000);
    expect(s.operating).toBe(300_000);
    expect(s.totalRevenue).toBe(1_000_000);
    expect(s.net).toBe(200_000);
    expect(s.byCategory[0].id).toBe('equipment');
    expect(s.byCategory.reduce((a, c) => a + c.share, 0)).toBeCloseTo(1);
  });
  it('sums decimals exactly', () => {
    expect(sumMoney([0.1, 0.2, 0.3])).toBe(0.6);
    expect(roundMoney(1.005)).toBe(1.01);
  });
  it('computes harvest revenue only when sold', () => {
    expect(harvestRevenue({ soldQuantity: 2.5, pricePerUnit: 30_000 })).toBe(75_000);
    expect(harvestRevenue({ soldQuantity: null, pricePerUnit: 30_000 })).toBe(0);
  });
  it('escapes CSV and blocks formula injection', () => {
    expect(toCsv([['a,b', 'say "hi"', '=SUM(A1)', -5]])).toBe('"a,b","say ""hi""",\'=SUM(A1),-5\r\n');
  });
});

describe('money input', () => {
  it('parses rupiah with dots as thousands separators', () => {
    expect(parseMoney('500.000', 0)).toBe(500_000);
    expect(formatMoneyInput('1000000', 0)).toBe('1.000.000');
  });
  it('parses decimal currencies', () => {
    expect(parseMoney('1,234.56', 2)).toBe(1234.56);
    expect(formatMoneyInput('1234.567', 2)).toBe('1,234.56');
  });
});

describe('dates', () => {
  it('works with local calendar dates', () => {
    expect(addDays('2026-02-27', 2)).toBe('2026-03-01');
    expect(daysBetween('2026-01-01', '2026-03-01')).toBe(59);
    expect(startOfWeek('2026-12-19')).toBe('2026-12-14'); // Saturday → Monday
    expect(isValidISODate('2026-02-30')).toBe(false);
    expect(harvestWindow('2026-01-01', [30, 45])).toEqual({ earliest: '2026-01-31', latest: '2026-02-15' });
  });
});
