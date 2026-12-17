"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { guard } from "@/lib/action-result";
import { parseJsonArray, nextDocCode } from "@/lib/utils";

// ponytail: non-atomic multi-step writes, same ceiling as
// completeProductionOrder below — move to an RPC if concurrent bulk creation
// becomes a real problem.
async function createProductionOrdersRaw(formData: FormData) {
  const supabase = await createClient();
  const lines = parseJsonArray(formData.get("lines"));
  if (!lines.length) throw new Error("Chưa chọn sản phẩm nào");
  const note = String(formData.get("note") ?? "").trim() || null;
  const warehouseId = String(formData.get("warehouse_id") ?? "").trim() || null;
  const materialWarehouseId = String(formData.get("material_warehouse_id") ?? "").trim() || null;
  const workshopId = String(formData.get("workshop_id") ?? "").trim() || null;
  const assignedStaffId = String(formData.get("assigned_staff_id") ?? "").trim() || null;

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const rows = await Promise.all(lines.map(async (l) => {
    const qty = Number(l.planned_qty);
    if (!qty || qty <= 0) throw new Error(`Số lượng sản xuất không hợp lệ cho ${l.name ?? "sản phẩm"}`);
    return {
      code: await nextDocCode(supabase, "LSX", "production_orders_code_seq"),
      product_id: String(l.product_id),
      product_variant_id: l.product_variant_id || null,
      planned_qty: qty,
      warehouse_id: warehouseId,
      material_warehouse_id: materialWarehouseId,
      workshop_id: workshopId,
      assigned_staff_id: assignedStaffId,
      // Lệnh mới nằm ở tab "Mới" cho tới khi xưởng bắt đầu chạy.
      status: "draft",
      created_by: user?.email ?? null,
      note,
    };
  }));
  const { error } = await supabase.from("production_orders").insert(rows);
  if (error) throw new Error(error.message);

  revalidatePath("/san-xuat");
}

async function completeProductionOrderRaw(formData: FormData) {
  const supabase = await createClient();
  const orderId = String(formData.get("order_id"));
  const actualQty = Number(formData.get("actual_qty"));
  const lotCode = String(formData.get("lot_code") ?? "").trim();
  if (!actualQty || actualQty <= 0) throw new Error("Số lượng không hợp lệ");
  if (!lotCode) throw new Error("Chưa nhập mã lô thành phẩm");

  // Toàn bộ các bước (trừ NPL, ghi sổ, tạo lô, đóng lệnh) chạy trong một giao dịch ở DB — migration 0044.
  // ponytail: kiểu Supabase chưa có hàm này — bỏ cast sau khi sinh lại database.types.ts.
  const { error } = await (supabase as unknown as { rpc: (fn: string, args: object) => Promise<{ error: { message: string } | null }> }).rpc("complete_production_order", { p_order_id: orderId, p_actual_qty: actualQty, p_lot_code: lotCode });
  if (error) throw new Error(error.message);

  revalidatePath("/san-xuat");
  revalidatePath(`/san-xuat/${orderId}`);
}

export async function createProductionOrders(formData: FormData) {
  return guard(() => createProductionOrdersRaw(formData));
}

export async function completeProductionOrder(formData: FormData) {
  return guard(() => completeProductionOrderRaw(formData));
}
