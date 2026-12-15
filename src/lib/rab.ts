/// Exact integer milli-unit RAB calculator matching SQL:
/// ROUND((qty_milli * unit_price_idr) / 1000)
export interface RabItemInput {
  name: string;
  qty: number;
  unit: string;
  unitPriceIdr: number;
}

export function rabItemSubtotalIdr(qty: number, unitPriceIdr: number): number {
  const qtyMilli = Math.round(qty * 1000);
  const raw = BigInt(qtyMilli) * BigInt(unitPriceIdr);
  const rounded =
    raw < 0n ? (raw - 500n) / 1000n : (raw + 500n) / 1000n;
  return Number(rounded);
}

export function rabTotalIdr(items: RabItemInput[]): number {
  return items.reduce(
    (acc, item) => acc + rabItemSubtotalIdr(item.qty, item.unitPriceIdr),
    0,
  );
}
