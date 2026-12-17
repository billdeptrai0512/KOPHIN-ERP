"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseJsonArray, nextDocCode, vnLocalToIso } from "@/lib/utils";
import { guard } from "@/lib/action-result";
import { Batch, uuid } from "@/lib/batch";
import { assertCounted, isCounted } from "@/lib/lines";
import { reverseProductWarehouseDoc } from "@/lib/warehouse-cancel";
import { setDocStatus } from "@/lib/doc-status";

const PATH = "/kho-hang/kiem-kho";

// ponytail: adjustments are written as one extra product_lot per counted
// line (quantity can be negative) rather than mutating existing lots — same
// approach as material_stocktakes in san-xuat/kiem-npl/actions.ts.
async function saveStocktake(formData: FormData, finalize: boolean) {
  const supabase = await createClient();
  const lines = parseJsonArray(formData.get("lines"));
  if (!lines.length) throw new Error("Chưa có sản phẩm nào trong phiếu kiểm");
  assertCounted(lines);

  // Số hệ thống lấy lại từ kho lúc lưu, không tin số client gửi (có thể cũ hoặc bị sửa).
  const { data: stock } = await supabase
    .from("product_lots")
    .select("product_id, quantity_remaining")
    .in("product_id", lines.map((l) => String(l.product_id)));
  for (const l of lines) {
    l.system_qty = (stock ?? []).filter((r) => r.product_id === String(l.product_id)).reduce((s, r) => s + Number(r.quantity_remaining), 0);
  }

  // Dòng nào vào được phiếu là đã có số đếm (mặc định 0 lúc thêm ở modal), nên
  // không còn khái niệm "đếm dở". ponytail: vì thế 'draft' ("Đang tạo phiếu")
  // mất writer — tab vẫn đếm được, đúng quy ước "tab lọc dùng trước".
  const id = String(formData.get("id") ?? "").trim();
  const status = finalize ? "completed" : "in_progress";
  const checkedAt = vnLocalToIso(formData.get("checked_at"));

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const header = {
    note: String(formData.get("note") ?? "").trim() || null,
    status,
    checked_at: checkedAt,
    completed_at: status === "completed" ? new Date().toISOString() : null,
  };

  const batch = new Batch();
  let code: string;
  let stocktakeId: string;

  if (id) {
    // Bấm vào dòng ở bảng để sửa: giữ nguyên mã phiếu, thay sạch dòng hàng.
    const { data: existing } = await supabase.from("product_stocktakes").select("code, status").eq("id", id).single();
    if (!existing) throw new Error("Không tìm thấy phiếu kiểm");
    // Phiếu đã kiểm xong đã sinh lô điều chỉnh + ghi sổ kho; muốn bỏ phải huỷ phiếu, không sửa.
    if (existing.status === "completed" || existing.status === "cancelled")
      throw new Error("Phiếu đã chốt, không sửa được nữa");
    batch.update("product_stocktakes", { ...header, updated_at: new Date().toISOString() }, "id", id);
    batch.remove("product_stocktake_lines", "stocktake_id", id);
    code = existing.code;
    stocktakeId = id;
  } else {
    code = await nextDocCode(supabase, "PKK", "product_stocktakes_code_seq");
    stocktakeId = uuid();
    batch.insert("product_stocktakes", [{ ...header, id: stocktakeId, code, created_by: user?.email ?? null }]);
  }

  batch.insert(
    "product_stocktake_lines",
    lines.map((l) => ({
      stocktake_id: stocktakeId,
      product_id: String(l.product_id),
      system_qty: Number(l.system_qty) || 0,
      counted_qty: l.counted_qty !== "" && l.counted_qty !== null && l.counted_qty !== undefined ? Number(l.counted_qty) : null,
      note: String(l.note ?? "").trim() || null,
    }))
  );

  if (status === "completed") {
    const adjustments = lines
      .map((l, idx) => ({ l, idx: idx + 1, diff: Number(l.counted_qty) - Number(l.system_qty), lotId: uuid() }))
      .filter(({ l, diff }) => isCounted(l.counted_qty) && Math.abs(diff) >= 0.0001);

    batch.insert(
      "product_lots",
      adjustments.map(({ l, idx, diff, lotId }) => ({
        id: lotId,
        product_id: String(l.product_id),
        lot_code: `DC-${code}-${idx}`,
        quantity_produced: diff,
        quantity_remaining: diff,
      }))
    );
    batch.insert(
      "warehouse_transactions",
      adjustments.map(({ diff, lotId }) => ({
        direction: "adjust",
        product_lot_id: lotId,
        quantity: diff,
        transaction_type: "adjust",
        ref_table: "product_stocktakes",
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

// Ô trạng thái ngay trên dòng. 'completed' cố tình không đi qua đây: chốt phiếu
// là sinh lô điều chỉnh từ số đã đếm, phải bấm "Đã kiểm hàng" trong modal.
export async function setStocktakeStatus(id: string, status: string) {
  await setDocStatus({
    table: "product_stocktakes",
    id,
    status,
    finalStatus: "completed",
    freeStatuses: ["draft", "in_progress"],
    notFound: "Không tìm thấy phiếu kiểm",
    cancelNote: "Huỷ phiếu kiểm hàng",
    reverse: reverseProductWarehouseDoc,
    extra: { updated_at: new Date().toISOString(), completed_at: null },
    paths: [PATH, "/kho-hang/xuat-nhap-kho", "/san-pham"],
  });
}
