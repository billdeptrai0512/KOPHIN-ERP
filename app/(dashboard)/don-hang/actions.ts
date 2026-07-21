"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// ponytail: non-atomic multi-step writes, same ceiling as completeProductionOrder —
// move to a Postgres RPC if concurrent order entry becomes real.
export async function createOrder(formData: FormData) {
  const supabase = await createClient();
  const customerId = String(formData.get("customer_id"));
  if (!customerId) throw new Error("Chưa chọn khách hàng");

  // Up to 3 static line rows; skip empties
  const lines: { product_lot_id: string; quantity: number; unit_price: number }[] = [];
  for (let i = 0; i < 3; i++) {
    const lotId = String(formData.get(`lot_${i}`) ?? "");
    const qty = Number(formData.get(`qty_${i}`));
    const price = Number(formData.get(`price_${i}`));
    if (lotId && qty > 0) lines.push({ product_lot_id: lotId, quantity: qty, unit_price: price || 0 });
  }
  if (!lines.length) throw new Error("Đơn hàng cần ít nhất 1 dòng");

  // Validate stock
  for (const line of lines) {
    const { data: lot } = await supabase
      .from("product_lots")
      .select("lot_code, quantity_remaining")
      .eq("id", line.product_lot_id)
      .single();
    if (!lot || Number(lot.quantity_remaining) < line.quantity) {
      throw new Error(`Lô ${lot?.lot_code ?? ""} không đủ tồn kho`);
    }
  }

  const total = lines.reduce((s, l) => s + l.quantity * l.unit_price, 0);
  const code = `DH-${new Date().toISOString().slice(2, 10).replace(/-/g, "")}-${Date.now() % 1000}`;

  const { data: order, error } = await supabase
    .from("orders")
    .insert({ code, customer_id: customerId, total_amount: total })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  for (const line of lines) {
    const { error: liError } = await supabase.from("order_items").insert({
      order_id: order.id,
      ...line,
    });
    if (liError) throw new Error(liError.message);

    const { data: lot } = await supabase
      .from("product_lots")
      .select("quantity_remaining")
      .eq("id", line.product_lot_id)
      .single();
    await supabase
      .from("product_lots")
      .update({ quantity_remaining: Number(lot!.quantity_remaining) - line.quantity })
      .eq("id", line.product_lot_id);

    await supabase.from("warehouse_transactions").insert({
      direction: "out",
      product_lot_id: line.product_lot_id,
      quantity: line.quantity,
      transaction_type: "sell",
      ref_table: "orders",
      ref_id: order.id,
      note: `Xuất bán ${code}`,
    });
  }

  revalidatePath("/don-hang");
  redirect(`/don-hang/${order.id}`);
}
