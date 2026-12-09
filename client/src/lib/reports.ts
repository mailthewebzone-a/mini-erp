import { api } from '../api';

// Shape of GET /api/reports/overview (see server/src/routes/reports.ts).
export interface Overview {
  range: { from: string; to: string };
  kpis: {
    sales: number;
    salesTax: number;
    invoices: number;
    collected: number;
    purchases: number;
    grossProfit: number;
    margin: number;
    expenses: number;
    netProfit: number;
    netMargin: number;
    receivables: number;
    overdue: number;
    overdueCount: number;
  };
  monthly: { month: string; sales: number; purchases: number; expenses: number }[];
  expensesByCategory: { category: string; total: number }[];
  aging: { current: number; d1_30: number; d31_60: number; d61_90: number; d90plus: number };
  topProducts: { name: string; sku: string; quantity: number; revenue: number }[];
  topCustomers: { id: string; name: string; total: number; invoices: number; due: number }[];
}

export async function fetchOverview(from?: string, to?: string) {
  return (await api.get<Overview>('/reports/overview', { params: { from, to } })).data;
}

// "2026-03" -> "Mar 26"
export function monthLabel(key: string) {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
}

// Short axis numbers: 1,250,000 -> 1.3M
export function compact(n: number) {
  return Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
}
