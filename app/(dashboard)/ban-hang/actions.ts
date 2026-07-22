"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { SaveOrderPayload } from "./types";

// ponytail: non-atomic multi-step writes, same ceiling noted in san-xuat/actions.ts —
// move to a Postgres RPC if concurrent order entry becomes real.
export async function saveOrder(payload: SaveOrderPayload) {
  const supabase = await createClient();

  if (!payload.lines.length) throw new Error("Đơn hàng cần ít nhất 1 sản phẩm");
  if (!payload.customerName.trim()) throw new Error("Chưa nhập tên khách hàng");

  // Find-or-create customer by phone
  let customerId: string;
  const phone = payload.customerPhone.trim();
  const existing = phone
    ? (await supabase.from("customers").select("id").eq("phone", phone).maybeSingle()).data
    : null;
  if (existing) {
    customerId = existing.id;
  } else {
    const { data: created, error } = await supabase
      .from("customers")
      .insert({
        name: payload.customerName.trim(),
        phone: phone || null,
        email: payload.customerEmail.trim() || null,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    customerId = created.id;
  }

  // FIFO-allocate each cart line across available product_lots (may split across lots)
  type Alloc = { product_lot_id: string; quantity: number; unit_price: number; newRemaining: number };
  const allocations: Alloc[] = [];
  for (const line of payload.lines) {
    let required = line.quantity;
    const { data: lots } = await supabase
      .from("product_lots")
      .select("id, quantity_remaining")
      .eq("product_id", line.product_id)
      .gt("quantity_remaining", 0)
      .order("produced_at", { ascending: true })
      .order("created_at", { ascending: true });

    for (const lot of lots ?? []) {
      if (required <= 0) break;
      const take = Math.min(required, Number(lot.quantity_remaining));
      allocations.push({
        product_lot_id: lot.id,
        quantity: take,
        unit_price: line.unit_price,
        newRemaining: Number(lot.quantity_remaining) - take,
      });
      required -= take;
    }
    if (required > 0.0001) {
      throw new Error(`Không đủ tồn kho cho "${line.product_name}" (thiếu ${required.toFixed(3)})`);
    }
  }

  const subtotal = payload.lines.reduce((s, l) => s + l.quantity * l.unit_price, 0);
  const taxAmount = payload.applyTax ? subtotal * 0.08 : 0;
  const totalAmount = Math.max(
    0,
    subtotal - payload.discountAmount + payload.shippingFee + payload.surcharge + taxAmount
  );

  const code = `DH-${new Date().toISOString().slice(2, 10).replace(/-/g, "")}-${Date.now() % 1000}`;

  const { data: order, error } = await supabase
    .from("orders")
    .insert({
      code,
      customer_id: customerId,
      status: payload.status,
      total_amount: totalAmount,
      subtotal,
      discount_amount: payload.discountAmount,
      shipping_fee: payload.shippingFee,
      surcharge: payload.surcharge,
      tax_amount: taxAmount,
      free_shipping: payload.freeShipping,
      charge_return_fee_only: payload.chargeReturnFeeOnly,
      cash_received: payload.cashReceived,
      bank_transfer_amount: payload.bankTransferAmount,
      note_invoice: payload.noteInvoice || null,
      note_internal: payload.noteInternal || null,
      note_print: payload.notePrint || null,
      assigned_staff_id: payload.assignedStaffId || null,
      care_staff_id: payload.careStaffId || null,
      tags: payload.tags,
      recipient_name: payload.recipientName || null,
      recipient_phone: payload.recipientPhone || null,
      recipient_address: payload.recipientAddress || null,
      expected_delivery_at: payload.expectedDeliveryAt || null,
      shipping_unit: payload.shippingUnit || null,
      tracking_code: payload.trackingCode || null,
      carrier_fee: payload.carrierFee || null,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  for (const a of allocations) {
    const { error: liError } = await supabase.from("order_items").insert({
      order_id: order.id,
      product_lot_id: a.product_lot_id,
      quantity: a.quantity,
      unit_price: a.unit_price,
    });
    if (liError) throw new Error(liError.message);

    await supabase
      .from("product_lots")
      .update({ quantity_remaining: a.newRemaining })
      .eq("id", a.product_lot_id);

    await supabase.from("warehouse_transactions").insert({
      direction: "out",
      product_lot_id: a.product_lot_id,
      quantity: a.quantity,
      transaction_type: "sell",
      ref_table: "orders",
      ref_id: order.id,
      note: `Xuất bán ${code}`,
    });
  }

  revalidatePath("/don-hang");
  revalidatePath("/khach-hang");
  redirect(`/don-hang/${order.id}`);
}
