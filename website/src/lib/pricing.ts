import { DEFAULT_FEES, type Fees } from './constants';
import { roadKm } from './geo';

export function normaliseFees(cfg: Partial<Fees> | null | undefined): Fees {
  const out = { ...DEFAULT_FEES };
  for (const k of Object.keys(DEFAULT_FEES) as (keyof Fees)[]) {
    const v = cfg?.[k];
    if (typeof v === 'number' && v >= 0 && Number.isFinite(v)) out[k] = v;
  }
  return out;
}

/** Transport cost per quintal from straight-line distance (converted to road km). */
export const transportPerQtl = (straightKm: number, fees: Fees) => roadKm(straightKm) * fees.transportRsPerQtlPerKm;

/** What the farmer actually gets per quintal at a mandi after transport. */
export const netMandiPrice = (modal: number, straightKm: number, fees: Fees) => modal - transportPerQtl(straightKm, fees);

export interface SettlementPreview { sale: number; fee: number; logistics: number; net: number; perQtl: number }

/** Mirrors functions/logic.js settlement(): sale − platform fee − logistics. */
export function settlementPreview(pricePerQtl: number, quantityQtl: number, fees: Fees): SettlementPreview {
  const sale = pricePerQtl * quantityQtl;
  const fee = (sale * fees.platformFeePercent) / 100;
  const logistics = quantityQtl * fees.logisticsRsPerQtl;
  const net = sale - fee - logistics;
  return { sale, fee, logistics, net, perQtl: quantityQtl > 0 ? net / quantityQtl : 0 };
}

/** Each farmer's share of a pooled deal, proportional to quantity (rounded to ₹1). */
export function shares(net: number, members: { farmerId: string; quantityQtl: number }[]) {
  const total = members.reduce((t, m) => t + m.quantityQtl, 0);
  return members.map((m) => ({ ...m, amount: total > 0 ? Math.round((net * m.quantityQtl) / total) : 0 }));
}

export const EXPORT_DEFAULT_COSTS = { processingCostPerQtl: 120, portCostPerQtl: 180, exporterMarginPct: 8 };

/**
 * FOB export price → what could reach the farmer per quintal.
 * 1 MT = 10 quintal. Farmer value = FOB(₹/qtl) × (1 − margin) − processing − port/handling − logistics.
 */
export function exportFarmGate(fobUsdPerMt: number, usdInr: number, costs = EXPORT_DEFAULT_COSTS, fees: Fees = DEFAULT_FEES) {
  const fobInrPerQtl = (fobUsdPerMt * usdInr) / 10;
  const margin = (fobInrPerQtl * costs.exporterMarginPct) / 100;
  const farmGate = fobInrPerQtl - margin - costs.processingCostPerQtl - costs.portCostPerQtl - fees.logisticsRsPerQtl;
  return { fobInrPerQtl, margin, farmGate };
}
