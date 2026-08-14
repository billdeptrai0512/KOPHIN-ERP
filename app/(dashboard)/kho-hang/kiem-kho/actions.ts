"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseJsonArray, nextDocCode, vnLocalToIso } from "@/lib/utils";
import { reverseProductWarehouseDoc } from "@/lib/warehouse-cancel";

const PATH = "/kho-hang/kiem-kho";

// ponytail: adjustments are written as one extra product_lot per counted
// line (quantity can be negative) rather than mutating existing lots — same
// approach as material_stocktakes in san-xuat/kiem-npl/actions.ts.
async function saveStocktake(formData: FormData, finalize: boolean) {
  const supabase = await createClient();
  const lines = parseJsonArray(formData.get("lines"));
  if (!lines.length) throw new Error("Chưa có sản phẩm nào trong phiếu kiểm");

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

  let code: string;
  let stocktakeId: string;

  if (id) {
    // Bấm vào dòng ở bảng để sửa: giữ nguyên mã phiếu, thay sạch dòng hàng.
    const { data: existing } = await supabase
      .from("product_stocktakes")
      .select("code, status")
      .eq("id", id)
      .single();
    if (!existing) throw new Error("Không tìm thấy phiếu kiểm");
    // ponytail: phiếu đã kiểm xong đã sinh lô điều chỉnh + ghi sổ kho, sửa lại
    // phải đảo từng bút toán đó — chưa làm, nên chặn thẳng (modal cũng khoá
    // nút Lưu). Mở ra khi có luồng huỷ/đảo phiếu kiểm.
    if (existing.status === "completed" || existing.status === "cancelled")
      throw new Error("Phiếu đã chốt, không sửa được nữa");

    const { error: updError } = await supabase
      .from("product_stocktakes")
      .update({ ...header, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (updError) throw new Error(updError.message);

    const { error: delError } = await supabase
      .from("product_stocktake_lines")
      .delete()
      .eq("stocktake_id", id);
    if (delError) throw new Error(delError.message);

    code = existing.code;
    stocktakeId = id;
  } else {
    const { data, error } = await supabase
      .from("product_stocktakes")
      .insert({ ...header, code: await nextDocCode(supabase, "PKK", "product_stocktakes_code_seq"), created_by: user?.email ?? null })
      .select("id, code")
      .single();
    if (error) throw new Error(error.message);
    code = data.code;
    stocktakeId = data.id;
  }

  const { error: linesError } = await supabase.from("product_stocktake_lines").insert(
    lines.map((l: any) => ({
      stocktake_id: stocktakeId,
      product_id: String(l.product_id),
      system_qty: Number(l.system_qty) || 0,
      counted_qty: l.counted_qty !== "" && l.counted_qty !== null && l.counted_qty !== undefined ? Number(l.counted_qty) : null,
      note: String(l.note ?? "").trim() || null,
    }))
  );
  if (linesError) throw new Error(linesError.message);

  if (status === "completed") {
    const adjustments = lines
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
          ref_id: stocktakeId,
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
  await saveStocktake(formData, false);
}

export async function finalizeStocktake(formData: FormData) {
  await saveStocktake(formData, true);
}

// Ô trạng thái ngay trên dòng. 'completed' cố tình không đi qua đây: chốt phiếu
// là sinh lô điều chỉnh từ số đã đếm, phải bấm "Đã kiểm hàng" trong modal.
const FREE_STATUSES = ["draft", "in_progress"];

export async function setStocktakeStatus(id: string, status: string) {
  const supabase = await createClient();
  const { data: doc } = await supabase
    .from("product_stocktakes")
    .select("code, status")
    .eq("id", id)
    .single();
  if (!doc) throw new Error("Không tìm thấy phiếu kiểm");
  if (doc.status === status) return;
  if (doc.status === "cancelled") throw new Error("Phiếu đã huỷ");

  if (status === "cancelled") {
    if (doc.status === "completed") {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      await reverseProductWarehouseDoc(
        supabase,
        "product_stocktakes",
        id,
        `Huỷ phiếu kiểm hàng ${doc.code}`,
        user?.email ?? null
      );
    }
  } else if (doc.status === "completed" || !FREE_STATUSES.includes(status)) {
    throw new Error("Trạng thái không hợp lệ");
  }

  const { error } = await supabase
    .from("product_stocktakes")
    .update({
      status,
      updated_at: new Date().toISOString(),
      completed_at: status === "completed" ? new Date().toISOString() : null,
    })
    .eq("id", id);
  if (error) throw new Error(error.message);

  revalidatePath(PATH);
  revalidatePath("/kho-hang/xuat-nhap-kho");
  revalidatePath("/san-pham");
}
