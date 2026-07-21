"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function receiveMaterialLot(formData: FormData) {
  const supabase = await createClient();
  const qty = Number(formData.get("quantity"));
  if (!qty || qty <= 0) throw new Error("Số lượng không hợp lệ");

  const { data: lot, error } = await supabase
    .from("material_lots")
    .insert({
      material_id: String(formData.get("material_id")),
      lot_code: String(formData.get("lot_code")).trim(),
      supplier_id: String(formData.get("supplier_id")) || null,
      quantity_received: qty,
      quantity_remaining: qty,
      unit_cost: Number(formData.get("unit_cost")) || null,
      received_at: String(formData.get("received_at")) || undefined,
      note: String(formData.get("note") ?? "").trim() || null,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  const { error: txError } = await supabase.from("warehouse_transactions").insert({
    direction: "in",
    material_lot_id: lot.id,
    quantity: qty,
    transaction_type: "receive",
    note: "Nhập kho NPL",
  });
  if (txError) throw new Error(txError.message);

  revalidatePath("/kho-hang/nhap-npl");
}
