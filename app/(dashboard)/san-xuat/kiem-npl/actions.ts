"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseJsonArray, nextDocCode, vnLocalToIso } from "@/lib/utils";
import { guard } from "@/lib/action-result";
import { assertCounted, isCounted } from "@/lib/lines";

const PATH = "/san-xuat/kiem-npl";

// ponytail: adjustments are written as one extra material_lot per counted
// line (quantity can be negative) rather than mutating existing lots —
// keeps aggregate quantity_remaining correct without picking which real lot
// "absorbs" the diff. Revisit if per-lot count accuracy matters later.
async function saveStocktake(formData: FormData, finalize: boolean) {
  const supabase = await createClient();
  const lines = parseJsonArray(formData.get("lines"));
  if (!lines.length) throw new Error("Chưa có nguyên phụ liệu nào trong phiếu kiểm");
  assertCounted(lines);

  // Số hệ thống lấy lại từ kho lúc lưu, không tin số client gửi (có thể cũ hoặc bị sửa).
  const { data: stock } = await supabase
    .from("material_lots")
    .select("material_id, material_variant_id, quantity_remaining")
    .in("material_id", lines.map((l) => String(l.material_id)));
  for (const l of lines) {
    l.system_qty = (stock ?? [])
      .filter((r) => r.material_id === String(l.material_id) && (r.material_variant_id ?? null) === (l.material_variant_id || null))
      .reduce((s, r) => s + Number(r.quantity_remaining), 0);
  }

  // Dòng nào vào được phiếu là đã có số đếm (mặc định 0 lúc thêm ở modal), nên
  // không còn khái niệm "đếm dở" như trước — phiếu chốt là chốt cho đúng những
  // NPL người dùng đã chọn đưa vào.
  const code = await nextDocCode(supabase, "PK", "material_stocktakes_code_seq");
  const status = finalize ? "completed" : "in_progress";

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
    lines.map((l) => ({
      stocktake_id: stocktake.id,
      material_id: String(l.material_id),
      material_variant_id: l.material_variant_id || null,
      system_qty: Number(l.system_qty) || 0,
      counted_qty: l.counted_qty !== "" && l.counted_qty !== null && l.counted_qty !== undefined ? Number(l.counted_qty) : null,
      note: String(l.note ?? "").trim() || null,
    }))
  );
  if (linesError) throw new Error(linesError.message);

  // Chỉ đụng vào tồn kho khi phiếu thực sự "Đã kiểm hàng" — gate theo status
  // chứ không theo `finalize`, để phiếu lưu dở không bao giờ điều chỉnh tồn mà
  // vẫn hiện "Đang kiểm hàng". Cùng cách gate với kho-hang/kiem-kho/actions.ts.
  if (status === "completed") {
    const adjustments = lines
      .map((l, idx) => ({ l, idx: idx + 1, diff: Number(l.counted_qty) - Number(l.system_qty) }))
      .filter(({ l, diff }) => isCounted(l.counted_qty) && Math.abs(diff) >= 0.0001);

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
          created_by_name: user?.email ?? null,
        }))
      );
      if (txError) throw new Error(txError.message);
    }
  }

  revalidatePath(PATH);
}

export async function saveStocktakeInProgress(formData: FormData) {
  return guard(() => saveStocktake(formData, false));
}

export async function finalizeStocktake(formData: FormData) {
  return guard(() => saveStocktake(formData, true));
}
