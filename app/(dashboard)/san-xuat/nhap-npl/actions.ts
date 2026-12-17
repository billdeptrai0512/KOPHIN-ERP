"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseJsonArray, nextDocCode, vnLocalToIso } from "@/lib/utils";
import { guard } from "@/lib/action-result";
import { Batch, uuid } from "@/lib/batch";
import { reverseMaterialWarehouseDoc } from "@/lib/warehouse-cancel";
import { setDocStatus } from "@/lib/doc-status";
import { assertPositiveQty } from "@/lib/lines";

const PATH = "/san-xuat/nhap-npl";

// ponytail: "Tạo phiếu chi" (kind) is recorded on the receipt but doesn't yet
// create a linked payments row — payments has no supplier_id/ref to a
// receipt today. Wire that up when supplier AP tracking is needed.
async function saveReceipt(formData: FormData, confirmNow: boolean) {
  const supabase = await createClient();
  const lines = parseJsonArray(formData.get("lines"));
  if (!lines.length) throw new Error("Chưa có nguyên phụ liệu nào trong phiếu");
  assertPositiveQty(lines);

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

  const batch = new Batch();
  let code: string;
  let receiptId: string;

  if (id) {
    // Bấm vào dòng ở bảng để sửa: giữ nguyên mã phiếu, thay sạch dòng hàng.
    const { data: existing } = await supabase.from("material_receipts").select("code, status").eq("id", id).single();
    if (!existing) throw new Error("Không tìm thấy phiếu nhập");
    // Phiếu đã nhập kho đã sinh material_lots + ghi sổ kho; muốn bỏ phải huỷ phiếu (đảo bút toán), không sửa.
    if (existing.status === "confirmed" || existing.status === "cancelled")
      throw new Error("Phiếu đã chốt, không sửa được nữa");
    batch.update("material_receipts", { ...header, updated_at: new Date().toISOString() }, "id", id);
    batch.remove("material_receipt_lines", "receipt_id", id);
    code = existing.code;
    receiptId = id;
  } else {
    code = await nextDocCode(supabase, "PN", "material_receipts_code_seq");
    receiptId = uuid();
    batch.insert("material_receipts", [{ ...header, id: receiptId, code, created_by: user?.email ?? null }]);
  }

  // Mã lô sinh ở server (không phải client) để không trùng giữa các phiếu.
  const lotCodes = lines.map((_, i) => `${code}-${i + 1}`);
  batch.insert(
    "material_receipt_lines",
    lines.map((l, i) => ({
      receipt_id: receiptId,
      material_id: String(l.material_id),
      material_variant_id: l.material_variant_id || null,
      lot_code: lotCodes[i],
      unit_cost: l.unit_cost ? Number(l.unit_cost) : null,
      quantity: Number(l.quantity),
      note: String(l.note ?? "").trim() || null,
    }))
  );

  if (confirmNow) {
    const lotIds = lines.map(() => uuid());
    batch.insert(
      "material_lots",
      lines.map((l, i) => ({
        id: lotIds[i],
        material_id: String(l.material_id),
        material_variant_id: l.material_variant_id || null,
        lot_code: lotCodes[i],
        supplier_id: supplierId,
        quantity_received: Number(l.quantity),
        quantity_remaining: Number(l.quantity),
        unit_cost: l.unit_cost ? Number(l.unit_cost) : null,
      }))
    );
    batch.insert(
      "warehouse_transactions",
      lines.map((l, i) => ({
        direction: "in",
        material_lot_id: lotIds[i],
        quantity: Number(l.quantity),
        transaction_type: "receive",
        ref_table: "material_receipts",
        ref_id: receiptId,
        note: `Nhập kho theo phiếu ${code}`,
        created_by_name: user?.email ?? null,
      }))
    );
  }

  await batch.commit(supabase);
  revalidatePath(PATH);
}

export async function createMaterialReceiptDraft(formData: FormData) {
  return guard(() => saveReceipt(formData, false));
}

export async function confirmMaterialReceipt(formData: FormData) {
  return guard(() => saveReceipt(formData, true));
}

// Ô trạng thái ngay trên dòng. 'confirmed' cố tình không đi qua đây: nhập kho
// là sinh lô từ dòng hàng, phải bấm "Đã xác nhận" trong modal.
export async function setMaterialReceiptStatus(id: string, status: string) {
  await setDocStatus({
    table: "material_receipts",
    id,
    status,
    freeStatuses: ["draft", "approved", "partial"],
    notFound: "Không tìm thấy phiếu nhập",
    cancelNote: "Huỷ phiếu nhập NPL",
    reverse: reverseMaterialWarehouseDoc,
    extra: { updated_at: new Date().toISOString() },
    paths: [PATH, "/kho-hang/xuat-nhap-kho"],
  });
}
