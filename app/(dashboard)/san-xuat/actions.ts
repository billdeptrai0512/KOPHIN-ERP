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

// ponytail: non-atomic multi-step writes; move into a Postgres RPC function
// if multiple concurrent users start completing orders simultaneously.
async function completeProductionOrderRaw(formData: FormData) {
  const supabase = await createClient();
  const orderId = String(formData.get("order_id"));
  const actualQty = Number(formData.get("actual_qty"));
  const lotCode = String(formData.get("lot_code") ?? "").trim();
  if (!actualQty || actualQty <= 0) throw new Error("Số lượng không hợp lệ");
  if (!lotCode) throw new Error("Chưa nhập mã lô thành phẩm");

  const { data: po, error: poError } = await supabase
    .from("production_orders")
    .select("id, product_id, product_variant_id, status")
    .eq("id", orderId)
    .single();
  if (poError || !po) throw new Error("Không tìm thấy lệnh sản xuất");
  if (po.status === "completed") throw new Error("Lệnh đã hoàn thành");
  if (po.status === "cancelled") throw new Error("Lệnh đã huỷ");

  // Kiểm mã lô TRƯỚC khi trừ NPL: lô thành phẩm là bước ghi cuối, trùng mã ở đó
  // thì NPL đã bị trừ mà lệnh vẫn "Mới", bấm lại sẽ trừ lần hai.
  const { data: dupLot } = await supabase.from("product_lots").select("id").eq("lot_code", lotCode).maybeSingle();
  if (dupLot) throw new Error(`Mã lô "${lotCode}" đã tồn tại — đổi sang mã khác`);

  const { data: bom } = await supabase
    .from("boms")
    .select("material_id, qty_per_unit, materials(name)")
    .eq("product_id", po.product_id);
  if (!bom?.length) throw new Error("Sản phẩm chưa có định mức");

  // FIFO allocation per material
  type Alloc = { material_lot_id: string; qty: number; newRemaining: number };
  const allocations: Alloc[] = [];
  for (const line of bom) {
    let required = actualQty * Number(line.qty_per_unit);
    const { data: lots } = await supabase
      .from("material_lots")
      .select("id, quantity_remaining")
      .eq("material_id", line.material_id)
      .gt("quantity_remaining", 0)
      .order("received_at", { ascending: true })
      .order("created_at", { ascending: true });

    for (const lot of lots ?? []) {
      if (required <= 0) break;
      const take = Math.min(required, Number(lot.quantity_remaining));
      allocations.push({
        material_lot_id: lot.id,
        qty: take,
        newRemaining: Number(lot.quantity_remaining) - take,
      });
      required -= take;
    }
    if (required > 0.0001) {
      throw new Error(
        `Không đủ tồn kho NPL "${(line.materials as unknown as { name: string } | null)?.name}" (thiếu ${required.toFixed(3)})`
      );
    }
  }

  // Write consumptions + update lot remainders + ledger
  for (const a of allocations) {
    const { error } = await supabase.from("production_order_consumptions").insert({
      production_order_id: orderId,
      material_lot_id: a.material_lot_id,
      qty_consumed: a.qty,
    });
    if (error) throw new Error(error.message);

    const { error: lotError } = await supabase
      .from("material_lots")
      .update({ quantity_remaining: a.newRemaining })
      .eq("id", a.material_lot_id);
    if (lotError) throw new Error(lotError.message);

    const { error: ledgerError } = await supabase.from("warehouse_transactions").insert({
      direction: "out",
      material_lot_id: a.material_lot_id,
      quantity: a.qty,
      transaction_type: "consume",
      ref_table: "production_orders",
      ref_id: orderId,
      note: "Xuất NPL cho sản xuất",
    });
    if (ledgerError) throw new Error(ledgerError.message);
  }

  // Output product lot
  const { data: productLot, error: plError } = await supabase
    .from("product_lots")
    .insert({
      product_id: po.product_id,
      // Lệnh sản xuất chỉ tới đúng một mẫu mã nên lô ra cũng gắn được mẫu mã —
      // đây là nguồn duy nhất cho cột tồn kho theo mẫu mã ở /san-pham (0020).
      product_variant_id: po.product_variant_id ?? null,
      lot_code: lotCode,
      production_order_id: orderId,
      quantity_produced: actualQty,
      quantity_remaining: actualQty,
    })
    .select("id")
    .single();
  if (plError) throw new Error(plError.message);

  const { error: inError } = await supabase.from("warehouse_transactions").insert({
    direction: "in",
    product_lot_id: productLot.id,
    quantity: actualQty,
    transaction_type: "produce",
    ref_table: "production_orders",
    ref_id: orderId,
    note: `Nhập kho thành phẩm ${lotCode}`,
  });
  if (inError) throw new Error(inError.message);

  const { error: doneError } = await supabase
    .from("production_orders")
    .update({ status: "completed", actual_qty: actualQty, completed_at: new Date().toISOString() })
    .eq("id", orderId);
  if (doneError) throw new Error(doneError.message);

  revalidatePath("/san-xuat");
  revalidatePath(`/san-xuat/${orderId}`);
}

export async function createProductionOrders(formData: FormData) {
  return guard(() => createProductionOrdersRaw(formData));
}

export async function completeProductionOrder(formData: FormData) {
  return guard(() => completeProductionOrderRaw(formData));
}
