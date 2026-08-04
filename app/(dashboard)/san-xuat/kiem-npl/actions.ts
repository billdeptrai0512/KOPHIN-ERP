"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseJsonArray, genDocCode, vnLocalToIso } from "@/lib/utils";

const PATH = "/san-xuat/kiem-npl";

// ponytail: adjustments are written as one extra material_lot per counted
// line (quantity can be negative) rather than mutating existing lots —
// keeps aggregate quantity_remaining correct without picking which real lot
// "absorbs" the diff. Revisit if per-lot count accuracy matters later.
async function saveStocktake(formData: FormData, finalize: boolean) {
  const supabase = await createClient();
  const lines = parseJsonArray(formData.get("lines"));
  if (!lines.length) throw new Error("Chưa có nguyên phụ liệu nào trong phiếu kiểm");

  const counted = lines.filter((l: any) => l.counted_qty !== "" && l.counted_qty !== null && l.counted_qty !== undefined);
  const allCounted = counted.length === lines.length;
  const code = genDocCode("PK");
  const status = finalize && allCounted ? "completed" : "in_progress";

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: stocktake, error } = await supabase
    .from("material_stocktakes")
    .insert({
      code,
      note: String(formData.get("note") ?? "").trim() || null,
      status,
      created_by: user?.email ?? null,
      checked_at: vnLocalToIso(formData.get("checked_at")),
      completed_at: status === "completed" ? new Date().toISOString() : null,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  const { error: linesError } = await supabase.from("material_stocktake_lines").insert(
    lines.map((l: any) => ({
      stocktake_id: stocktake.id,
      material_id: String(l.material_id),
      material_variant_id: l.material_variant_id || null,
      system_qty: Number(l.system_qty) || 0,
      counted_qty: l.counted_qty !== "" && l.counted_qty !== null && l.counted_qty !== undefined ? Number(l.counted_qty) : null,
      note: String(l.note ?? "").trim() || null,
    }))
  );
  if (linesError) throw new Error(linesError.message);

  if (finalize) {
    const adjustments = counted
      .map((l: any, idx: number) => ({ l, idx: idx + 1, diff: Number(l.counted_qty) - Number(l.system_qty) }))
      .filter(({ diff }) => Math.abs(diff) >= 0.0001);

    if (adjustments.length) {
      const { data: adjLots, error: lotError } = await supabase
        .from("material_lots")
        .insert(
          adjustments.map(({ l, idx, diff }) => ({
            material_id: String(l.material_id),
            material_variant_id: l.material_variant_id || null,
            lot_code: `DC-${code}-${idx}`,
            quantity_received: diff,
            quantity_remaining: diff,
            note: `Điều chỉnh theo phiếu kiểm ${code}`,
          }))
        )
        .select("id, lot_code");
      if (lotError) throw new Error(lotError.message);

      const lotIdByCode = new Map(adjLots.map((lot) => [lot.lot_code, lot.id]));
      const { error: txError } = await supabase.from("warehouse_transactions").insert(
        adjustments.map(({ idx, diff }) => ({
          direction: "adjust",
          material_lot_id: lotIdByCode.get(`DC-${code}-${idx}`),
          quantity: diff,
          transaction_type: "adjust",
          ref_table: "material_stocktakes",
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
