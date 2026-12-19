/*
 * Pure calculator functions. Every result is an estimate; the UI explains the
 * assumptions next to each result.
 */

import { addDays } from './dates';
import type { ISODate } from '../db/types';
import { roundMoney } from './finance';

/** Seeds needed = plants wanted ÷ (germination rate × survival rate), rounded up. */
export function seedQuantity(input: { plants: number; germinationPct: number; survivalPct?: number; extraPct?: number }) {
  const g = clampPct(input.germinationPct) / 100;
  const s = clampPct(input.survivalPct ?? 100) / 100;
  const extra = Math.max(0, input.extraPct ?? 0) / 100;
  if (input.plants <= 0 || g <= 0 || s <= 0) return null;
  const base = input.plants / (g * s);
  const seeds = Math.ceil(base * (1 + extra) - 1e-9);
  return { seeds, base: Math.ceil(base - 1e-9) };
}

/**
 * Plants that fit in a rectangular area with a grid layout.
 * Plants per row = floor(length / inRow) + 1 when planting on the edges;
 * we use the conservative "one plant per cell" model: floor(L / a) × floor(W / b).
 */
export function plantSpacing(input: { lengthM: number; widthM: number; inRowCm: number; betweenRowCm: number }) {
  const { lengthM, widthM, inRowCm, betweenRowCm } = input;
  if (lengthM <= 0 || widthM <= 0 || inRowCm <= 0 || betweenRowCm <= 0) return null;
  const perRow = Math.floor((lengthM * 100) / inRowCm + 1e-9);
  const rows = Math.floor((widthM * 100) / betweenRowCm + 1e-9);
  const areaM2 = lengthM * widthM;
  const cellM2 = (inRowCm / 100) * (betweenRowCm / 100);
  return { perRow, rows, plants: perRow * rows, areaM2, densityPerM2: 1 / cellM2 };
}

export function harvestWindow(plantingDate: ISODate, days: [number, number]) {
  return { earliest: addDays(plantingDate, days[0]), latest: addDays(plantingDate, days[1]) };
}

/** Rate unit is per m², or per plant. Result in the same mass unit as the rate. */
export function fertilizerAmount(input: { rate: number; basis: 'm2' | 'plant' | 'ha'; area: number; plants: number; applications: number }) {
  const { rate, basis, area, plants, applications } = input;
  if (rate <= 0 || applications <= 0) return null;
  let perApplication: number;
  if (basis === 'plant') {
    if (plants <= 0) return null;
    perApplication = rate * plants;
  } else if (basis === 'ha') {
    if (area <= 0) return null;
    perApplication = (rate * area) / 10000; // rate per ha × area in m²
  } else {
    if (area <= 0) return null;
    perApplication = rate * area;
  }
  return { perApplication, total: perApplication * applications };
}

export interface CostLine {
  label: string;
  amount: number;
  recurring: boolean;
}

/** Initial = one-off items; recurring = per-cycle items × number of cycles. */
export function farmingCost(lines: CostLine[], cycles: number) {
  const n = Math.max(1, Math.floor(cycles));
  const initial = roundMoney(lines.filter((l) => !l.recurring).reduce((s, l) => s + Math.max(0, l.amount), 0));
  const perCycle = roundMoney(lines.filter((l) => l.recurring).reduce((s, l) => s + Math.max(0, l.amount), 0));
  return { initial, perCycle, cycles: n, total: roundMoney(initial + perCycle * n) };
}

/**
 * Net result = revenue − initial investment − other expenses.
 * Example: Rp500,000 investment, Rp300,000 expenses, Rp1,000,000 revenue → Rp200,000.
 */
export function profitability(input: { investment: number; expenses: number; revenue: number }) {
  const investment = Math.max(0, input.investment);
  const expenses = Math.max(0, input.expenses);
  const revenue = Math.max(0, input.revenue);
  const totalCost = roundMoney(investment + expenses);
  const net = roundMoney(revenue - totalCost);
  const roiPct = totalCost > 0 ? (net / totalCost) * 100 : null;
  const marginPct = revenue > 0 ? (net / revenue) * 100 : null;
  return { totalCost, net, roiPct, marginPct };
}

/** Revenue from expected yield and price (an estimate, not a promise). */
export function projectedRevenue(quantity: number, price: number) {
  if (quantity <= 0 || price <= 0) return 0;
  return roundMoney(quantity * price);
}

function clampPct(n: number) {
  if (!Number.isFinite(n)) return 0;
  return Math.min(100, Math.max(0, n));
}
