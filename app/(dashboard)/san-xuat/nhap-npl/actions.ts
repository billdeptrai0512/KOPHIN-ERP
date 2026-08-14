"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseJsonArray, nextDocCode, vnLocalToIso } from "@/lib/utils";
import { reverseMaterialWarehouseDoc } from "@/lib/warehouse-cancel";

const PATH = "/san-xuat/nhap-npl";

// ponytail: "Tạo phiếu chi" (kind) is recorded on the receipt but doesn't yet
// create a linked payments row — payments has no supplier_id/ref to a
// receipt today. Wire that up when supplier AP tracking is needed.
//
// ponytail: non-atomic multi-step writes (receipt -> lines -> lots ->
// ledger), same ceiling noted elsewhere in this codebase — move to an RPC
// if partial failures under concurrent confirmation become a real problem.
async function saveReceipt(formData: FormData, confirmNow: boolean) {
  const supabase = await createClient();
  const lines = parseJsonArray(formData.get("lines"));
  if (!lines.length) throw new Error("Chưa có nguyên phụ liệu nào trong phiếu");

  const id = String(formData.get("id") ?? "").trim();
  const supplierId = String(formData.get("supplier_id") ?? "").trim() || null;

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const header = {
    supplier_id: supplierId,
    warehouse_id: String(formData.get("warehouse_id") ?? "").trim() || null,
    kind: String(formData.get("kind") ?? "dieu_chinh"),
    status: confirmNow ? "confirmed" : "draft",
    shipping_fee: Number(formData.get("shipping_fee")) || 0,
    discount: Number(formData.get("discount")) || 0,
    note: String(formData.get("note") ?? "").trim() || null,
    created_at: vnLocalToIso(formData.get("created_at")) ?? new Date().toISOString(),
    expected_at: vnLocalToIso(formData.get("expected_at")),
    confirmed_at: confirmNow ? new Date().toISOString() : null,
  };

  let code: string;
  let receiptId: string;

  if (id) {
    // Bấm vào dòng ở bảng để sửa: giữ nguyên mã phiếu, thay sạch dòng hàng.
    const { data: existing } = await supabase
      .from("material_receipts")
      .select("code, status")
      .eq("id", id)
      .single();
    if (!existing) throw new Error("Không tìm thấy phiếu nhập");
    // ponytail: phiếu đã nhập kho đã sinh material_lots + ghi sổ kho, sửa lại
    // phải đảo từng bút toán đó — chưa làm, nên chặn thẳng (modal cũng khoá
    // nút Lưu), giống phía kho-hang/nhap-hang.
    if (existing.status === "confirmed" || existing.status === "cancelled")
      throw new Error("Phiếu đã chốt, không sửa được nữa");

    const { error: updError } = await supabase
      .from("material_receipts")
      .update({ ...header, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (updError) throw new Error(updError.message);

    const { error: delError } = await supabase
      .from("material_receipt_lines")
      .delete()
      .eq("receipt_id", id);
    if (delError) throw new Error(delError.message);

    code = existing.code;
    receiptId = id;
  } else {
    const { data, error } = await supabase
      .from("material_receipts")
      .insert({ ...header, code: await nextDocCode(supabase, "PN", "material_receipts_code_seq"), created_by: user?.email ?? null })
      .select("id, code")
      .single();
    if (error) throw new Error(error.message);
    code = data.code;
    receiptId = data.id;
  }

  // Lot codes are generated here (not client-side) so they stay unique across
  // receipts — a client-guessed "MATCODE-1" collides once more than one
  // receipt has ever included that material.
  const lotCodes = lines.map((_: any, i: number) => `${code}-${i + 1}`);

  const { error: linesError } = await supabase.from("material_receipt_lines").insert(
    lines.map((l: any, i: number) => ({
      receipt_id: receiptId,
      material_id: String(l.material_id),
      material_variant_id: l.material_variant_id || null,
      lot_code: lotCodes[i],
      unit_cost: l.unit_cost ? Number(l.unit_cost) : null,
      quantity: Number(l.quantity),
      note: String(l.note ?? "").trim() || null,
    }))
  );
  if (linesError) throw new Error(linesError.message);

  if (confirmNow) {
    const { data: lots, error: lotsError } = await supabase
      .from("material_lots")
      .insert(
        lines.map((l: any, i: number) => ({
          material_id: String(l.material_id),
          material_variant_id: l.material_variant_id || null,
          lot_code: lotCodes[i],
          supplier_id: supplierId,
          quantity_received: Number(l.quantity),
          quantity_remaining: Number(l.quantity),
          unit_cost: l.unit_cost ? Number(l.unit_cost) : null,
        }))
      )
      .select("id, lot_code");
    if (lotsError) throw new Error(lotsError.message);

    const lotIdByCode = new Map(lots.map((lot) => [lot.lot_code, lot.id]));
    const { error: txError } = await supabase.from("warehouse_transactions").insert(
      lines.map((l: any, i: number) => ({
        direction: "in",
        material_lot_id: lotIdByCode.get(lotCodes[i]),
        quantity: Number(l.quantity),
        transaction_type: "receive",
        ref_table: "material_receipts",
        ref_id: receiptId,
        note: `Nhập kho theo phiếu ${code}`,
        created_by_name: user?.email ?? null,
      }))
    );
    if (txError) throw new Error(txError.message);
  }

  revalidatePath(PATH);
}

export async function createMaterialReceiptDraft(formData: FormData) {
  await saveReceipt(formData, false);
}

export async function confirmMaterialReceipt(formData: FormData) {
  await saveReceipt(formData, true);
}

// Ô trạng thái ngay trên dòng. 'confirmed' cố tình không đi qua đây: nhập kho
// là sinh lô từ dòng hàng, phải bấm "Đã xác nhận" trong modal.
const FREE_STATUSES = ["draft", "approved", "partial"];

export async function setMaterialReceiptStatus(id: string, status: string) {
  const supabase = await createClient();
  const { data: doc } = await supabase
    .from("material_receipts")
    .select("code, status")
    .eq("id", id)
    .single();
  if (!doc) throw new Error("Không tìm thấy phiếu nhập");
  if (doc.status === status) return;
  if (doc.status === "cancelled") throw new Error("Phiếu đã huỷ");

  if (status === "cancelled") {
    if (doc.status === "confirmed") {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      await reverseMaterialWarehouseDoc(
        supabase,
        "material_receipts",
        id,
        `Huỷ phiếu nhập NPL ${doc.code}`,
        user?.email ?? null
      );
    }
  } else if (doc.status === "confirmed" || !FREE_STATUSES.includes(status)) {
    throw new Error("Trạng thái không hợp lệ");
  }

  const { error } = await supabase
    .from("material_receipts")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);

  revalidatePath(PATH);
  revalidatePath("/kho-hang/xuat-nhap-kho");
}
