"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseJsonArray, nextDocCode, vnLocalToIso } from "@/lib/utils";
import { guard } from "@/lib/action-result";
import { Batch, uuid } from "@/lib/batch";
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

  const batch = new Batch();
  const stocktakeId = uuid();
  batch.insert("material_stocktakes", [
    {
      id: stocktakeId,
      code,
      note: String(formData.get("note") ?? "").trim() || null,
      status,
      created_by: user?.email ?? null,
      checked_at: vnLocalToIso(formData.get("checked_at")),
      completed_at: status === "completed" ? new Date().toISOString() : null,
    },
  ]);
  batch.insert(
    "material_stocktake_lines",
    lines.map((l) => ({
      stocktake_id: stocktakeId,
      material_id: String(l.material_id),
      material_variant_id: l.material_variant_id || null,
      system_qty: Number(l.system_qty) || 0,
      counted_qty: l.counted_qty !== "" && l.counted_qty !== null && l.counted_qty !== undefined ? Number(l.counted_qty) : null,
      note: String(l.note ?? "").trim() || null,
    }))
  );

  // Chỉ đụng vào tồn kho khi phiếu thực sự "Đã kiểm hàng" — gate theo status
  // chứ không theo `finalize`, cùng cách với kho-hang/kiem-kho/actions.ts.
  if (status === "completed") {
    const adjustments = lines
      .map((l, idx) => ({ l, idx: idx + 1, diff: Number(l.counted_qty) - Number(l.system_qty), lotId: uuid() }))
      .filter(({ l, diff }) => isCounted(l.counted_qty) && Math.abs(diff) >= 0.0001);

    batch.insert(
      "material_lots",
      adjustments.map(({ l, idx, diff, lotId }) => ({
        id: lotId,
        material_id: String(l.material_id),
        material_variant_id: l.material_variant_id || null,
        lot_code: `DC-${code}-${idx}`,
        quantity_received: diff,
        quantity_remaining: diff,
        note: `Điều chỉnh theo phiếu kiểm ${code}`,
      }))
    );
    batch.insert(
      "warehouse_transactions",
      adjustments.map(({ diff, lotId }) => ({
        direction: "adjust",
        material_lot_id: lotId,
        quantity: diff,
        transaction_type: "adjust",
        ref_table: "material_stocktakes",
        ref_id: stocktakeId,
        note: `Điều chỉnh tồn kho theo phiếu kiểm ${code}`,
        created_by_name: user?.email ?? null,
      }))
    );
  }

  await batch.commit(supabase);
  revalidatePath(PATH);
}

export async function saveStocktakeInProgress(formData: FormData) {
  return guard(() => saveStocktake(formData, false));
}

export async function finalizeStocktake(formData: FormData) {
  return guard(() => saveStocktake(formData, true));
}
