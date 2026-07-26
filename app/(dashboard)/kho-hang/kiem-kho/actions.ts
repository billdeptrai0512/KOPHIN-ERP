"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseJsonArray, genDocCode } from "@/lib/utils";

const PATH = "/kho-hang/kiem-kho";

// ponytail: adjustments are written as one extra product_lot per counted
// line (quantity can be negative) rather than mutating existing lots — same
// approach as material_stocktakes in san-xuat/kiem-npl/actions.ts.
async function saveStocktake(formData: FormData, finalize: boolean) {
  const supabase = await createClient();
  const lines = parseJsonArray(formData.get("lines"));
  if (!lines.length) throw new Error("Chưa có sản phẩm nào trong phiếu kiểm");

  const counted = lines.filter((l: any) => l.counted_qty !== "" && l.counted_qty !== null && l.counted_qty !== undefined);
  const allCounted = counted.length === lines.length;
  const code = genDocCode("PKK");
  // ponytail: diverges from kiem-npl's finalize fallback (which stays
  // "in_progress") — falls back to "draft" instead so the "Đang tạo phiếu"
  // tab on this list has a real transition into it.
  const status = finalize ? (allCounted ? "completed" : "draft") : "in_progress";
  const checkedAt = String(formData.get("checked_at") ?? "").trim() || null;

  const { data: stocktake, error } = await supabase
    .from("product_stocktakes")
    .insert({
      code,
      note: String(formData.get("note") ?? "").trim() || null,
      status,
      checked_at: checkedAt,
      completed_at: status === "completed" ? new Date().toISOString() : null,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  const { error: linesError } = await supabase.from("product_stocktake_lines").insert(
    lines.map((l: any) => ({
      stocktake_id: stocktake.id,
      product_id: String(l.product_id),
      system_qty: Number(l.system_qty) || 0,
      counted_qty: l.counted_qty !== "" && l.counted_qty !== null && l.counted_qty !== undefined ? Number(l.counted_qty) : null,
      note: String(l.note ?? "").trim() || null,
    }))
  );
  if (linesError) throw new Error(linesError.message);

  if (status === "completed") {
    const adjustments = counted
      .map((l: any, idx: number) => ({ l, idx: idx + 1, diff: Number(l.counted_qty) - Number(l.system_qty) }))
      .filter(({ diff }) => Math.abs(diff) >= 0.0001);

    if (adjustments.length) {
      const { data: adjLots, error: lotError } = await supabase
        .from("product_lots")
        .insert(
          adjustments.map(({ l, idx, diff }) => ({
            product_id: String(l.product_id),
            lot_code: `DC-${code}-${idx}`,
            quantity_produced: diff,
            quantity_remaining: diff,
          }))
        )
        .select("id, lot_code");
      if (lotError) throw new Error(lotError.message);

      const lotIdByCode = new Map(adjLots.map((lot) => [lot.lot_code, lot.id]));
      const { error: txError } = await supabase.from("warehouse_transactions").insert(
        adjustments.map(({ idx, diff }) => ({
          direction: "adjust",
          product_lot_id: lotIdByCode.get(`DC-${code}-${idx}`),
          quantity: diff,
          transaction_type: "adjust",
          ref_table: "product_stocktakes",
          ref_id: stocktake.id,
          note: `Điều chỉnh tồn kho theo phiếu kiểm ${code}`,
        }))
      );
      if (txError) throw new Error(txError.message);
    }
  }

  revalidatePath(PATH);
}

export async function saveStocktakeInProgress(formData: FormData) {
  await saveStocktake(formData, false);
}

export async function finalizeStocktake(formData: FormData) {
  await saveStocktake(formData, true);
}
