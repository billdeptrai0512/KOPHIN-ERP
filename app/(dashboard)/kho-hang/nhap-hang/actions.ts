"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseJsonArray, nextDocCode, vnLocalToIso } from "@/lib/utils";
import { guard } from "@/lib/action-result";
import { reverseProductWarehouseDoc } from "@/lib/warehouse-cancel";
import { setDocStatus } from "@/lib/doc-status";
import { assertPositiveQty } from "@/lib/lines";

const PATH = "/kho-hang/nhap-hang";

// ponytail: non-atomic multi-step writes (receipt -> lines -> lots ->
// ledger), same ceiling noted in san-xuat/nhap-npl/actions.ts.
async function saveReceipt(formData: FormData, confirmNow: boolean) {
  const supabase = await createClient();
  const lines = parseJsonArray(formData.get("lines"));
  if (!lines.length) throw new Error("Chưa có sản phẩm nào trong phiếu");
  assertPositiveQty(lines);

  const id = String(formData.get("id") ?? "").trim();
  const supplierId = String(formData.get("supplier_id") ?? "").trim() || null;

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const header = {
    supplier_id: supplierId,
    kind: String(formData.get("kind") ?? "dieu_chinh"),
    status: confirmNow ? "confirmed" : "draft",
    shipping_fee: Number(formData.get("shipping_fee")) || 0,
    discount: Number(formData.get("discount")) || 0,
    note: String(formData.get("note") ?? "").trim() || null,
    expected_at: vnLocalToIso(formData.get("expected_at")),
    confirmed_at: confirmNow ? new Date().toISOString() : null,
  };

  let code: string;
  let receiptId: string;

  if (id) {
    // Bấm vào dòng ở bảng để sửa: giữ nguyên mã phiếu, thay sạch dòng hàng.
    const { data: existing } = await supabase
      .from("product_receipts")
      .select("code, status")
      .eq("id", id)
      .single();
    if (!existing) throw new Error("Không tìm thấy phiếu nhập");
    // ponytail: phiếu đã nhập kho đã sinh product_lots + ghi sổ kho, sửa lại
    // phải đảo từng bút toán đó — chưa làm, nên chặn thẳng (modal cũng khoá
    // nút Lưu). Mở ra khi có luồng huỷ/đảo phiếu nhập.
    if (existing.status === "confirmed" || existing.status === "cancelled")
      throw new Error("Phiếu đã chốt, không sửa được nữa");

    const { error: updError } = await supabase
      .from("product_receipts")
      .update({ ...header, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (updError) throw new Error(updError.message);

    const { error: delError } = await supabase
      .from("product_receipt_lines")
      .delete()
      .eq("receipt_id", id);
    if (delError) throw new Error(delError.message);

    code = existing.code;
    receiptId = id;
  } else {
    const { data, error } = await supabase
      .from("product_receipts")
      .insert({ ...header, code: await nextDocCode(supabase, "PNH", "product_receipts_code_seq"), created_by: user?.email ?? null })
      .select("id, code")
      .single();
    if (error) throw new Error(error.message);
    code = data.code;
    receiptId = data.id;
  }

  const lotCodes = lines.map((_, i) => `${code}-${i + 1}`);

  const { error: linesError } = await supabase.from("product_receipt_lines").insert(
    lines.map((l, i) => ({
      receipt_id: receiptId,
      product_id: String(l.product_id),
      lot_code: lotCodes[i],
      unit_cost: l.unit_cost ? Number(l.unit_cost) : null,
      quantity: Number(l.quantity),
      note: String(l.note ?? "").trim() || null,
    }))
  );
  if (linesError) throw new Error(linesError.message);

  if (confirmNow) {
    const { data: lots, error: lotsError } = await supabase
      .from("product_lots")
      .insert(
        lines.map((l, i) => ({
          product_id: String(l.product_id),
          lot_code: lotCodes[i],
          supplier_id: supplierId,
          receipt_id: receiptId,
          quantity_produced: Number(l.quantity),
          quantity_remaining: Number(l.quantity),
        }))
      )
      .select("id, lot_code");
    if (lotsError) throw new Error(lotsError.message);

    const lotIdByCode = new Map(lots.map((lot) => [lot.lot_code, lot.id]));
    const { error: txError } = await supabase.from("warehouse_transactions").insert(
      lines.map((l, i) => ({
        direction: "in",
        product_lot_id: lotIdByCode.get(lotCodes[i]),
        quantity: Number(l.quantity),
        transaction_type: "receive",
        ref_table: "product_receipts",
        ref_id: receiptId,
        note: `Nhập kho theo phiếu ${code}`,
        created_by_name: user?.email ?? null,
      }))
    );
    if (txError) throw new Error(txError.message);
  }

  revalidatePath(PATH);
}

export async function createProductReceiptDraft(formData: FormData) {
  return guard(() => saveReceipt(formData, false));
}

export async function confirmProductReceipt(formData: FormData) {
  return guard(() => saveReceipt(formData, true));
}

// Ô trạng thái ngay trên dòng. 'confirmed' cố tình không đi qua đây: nhập kho
// là sinh lô từ dòng hàng, phải bấm "Đã nhập hàng" trong modal.
export async function setProductReceiptStatus(id: string, status: string) {
  await setDocStatus({
    table: "product_receipts",
    id,
    status,
    freeStatuses: ["draft", "approved", "partial"],
    notFound: "Không tìm thấy phiếu nhập",
    cancelNote: "Huỷ phiếu nhập hàng",
    reverse: reverseProductWarehouseDoc,
    extra: { updated_at: new Date().toISOString() },
    paths: [PATH, "/kho-hang/xuat-nhap-kho", "/san-pham"],
  });
}
