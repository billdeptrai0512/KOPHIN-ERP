"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function createProductionOrder(formData: FormData) {
  const supabase = await createClient();
  const code = `LSX-${new Date().toISOString().slice(2, 10).replace(/-/g, "")}-${Date.now() % 1000}`;
  const { data, error } = await supabase
    .from("production_orders")
    .insert({
      code,
      product_id: String(formData.get("product_id")),
      planned_qty: Number(formData.get("planned_qty")),
      status: "in_progress",
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  revalidatePath("/san-xuat");
  redirect(`/san-xuat/${data.id}`);
}

// ponytail: non-atomic multi-step writes; move into a Postgres RPC function
// if multiple concurrent users start completing orders simultaneously.
export async function completeProductionOrder(formData: FormData) {
  const supabase = await createClient();
  const orderId = String(formData.get("order_id"));
  const actualQty = Number(formData.get("actual_qty"));
  const lotCode = String(formData.get("lot_code")).trim();
  if (!actualQty || actualQty <= 0) throw new Error("Số lượng không hợp lệ");

  const { data: po, error: poError } = await supabase
    .from("production_orders")
    .select("id, product_id, status")
    .eq("id", orderId)
    .single();
  if (poError || !po) throw new Error("Không tìm thấy lệnh sản xuất");
  if (po.status === "completed") throw new Error("Lệnh đã hoàn thành");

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

    await supabase
      .from("material_lots")
      .update({ quantity_remaining: a.newRemaining })
      .eq("id", a.material_lot_id);

    await supabase.from("warehouse_transactions").insert({
      direction: "out",
      material_lot_id: a.material_lot_id,
      quantity: a.qty,
      transaction_type: "consume",
      ref_table: "production_orders",
      ref_id: orderId,
      note: "Xuất NPL cho sản xuất",
    });
  }

  // Output product lot
  const { data: productLot, error: plError } = await supabase
    .from("product_lots")
    .insert({
      product_id: po.product_id,
      lot_code: lotCode,
      production_order_id: orderId,
      quantity_produced: actualQty,
      quantity_remaining: actualQty,
    })
    .select("id")
    .single();
  if (plError) throw new Error(plError.message);

  await supabase.from("warehouse_transactions").insert({
    direction: "in",
    product_lot_id: productLot.id,
    quantity: actualQty,
    transaction_type: "produce",
    ref_table: "production_orders",
    ref_id: orderId,
    note: `Nhập kho thành phẩm ${lotCode}`,
  });

  await supabase
    .from("production_orders")
    .update({ status: "completed", actual_qty: actualQty, completed_at: new Date().toISOString() })
    .eq("id", orderId);

  revalidatePath("/san-xuat");
  revalidatePath(`/san-xuat/${orderId}`);
}
