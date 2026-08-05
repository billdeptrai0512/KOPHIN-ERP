"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseJsonArray, genDocCode, vnLocalToIso } from "@/lib/utils";

const PATH = "/kho-hang/nhap-hang";

// ponytail: non-atomic multi-step writes (receipt -> lines -> lots ->
// ledger), same ceiling noted in san-xuat/nhap-npl/actions.ts.
async function saveReceipt(formData: FormData, confirmNow: boolean) {
  const supabase = await createClient();
  const lines = parseJsonArray(formData.get("lines"));
  if (!lines.length) throw new Error("Chưa có sản phẩm nào trong phiếu");

  const code = genDocCode("PNH");
  const supplierId = String(formData.get("supplier_id") ?? "").trim() || null;
  const lotCodes = lines.map((_: any, i: number) => `${code}-${i + 1}`);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: receipt, error } = await supabase
    .from("product_receipts")
    .insert({
      code,
      supplier_id: supplierId,
      kind: String(formData.get("kind") ?? "dieu_chinh"),
      created_by: user?.email ?? null,
      status: confirmNow ? "confirmed" : "draft",
      shipping_fee: Number(formData.get("shipping_fee")) || 0,
      discount: Number(formData.get("discount")) || 0,
      note: String(formData.get("note") ?? "").trim() || null,
      expected_at: vnLocalToIso(formData.get("expected_at")),
      confirmed_at: confirmNow ? new Date().toISOString() : null,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  const { error: linesError } = await supabase.from("product_receipt_lines").insert(
    lines.map((l: any, i: number) => ({
      receipt_id: receipt.id,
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
        lines.map((l: any, i: number) => ({
          product_id: String(l.product_id),
          lot_code: lotCodes[i],
          supplier_id: supplierId,
          receipt_id: receipt.id,
          quantity_produced: Number(l.quantity),
          quantity_remaining: Number(l.quantity),
        }))
      )
      .select("id, lot_code");
    if (lotsError) throw new Error(lotsError.message);

    const lotIdByCode = new Map(lots.map((lot) => [lot.lot_code, lot.id]));
    const { error: txError } = await supabase.from("warehouse_transactions").insert(
      lines.map((l: any, i: number) => ({
        direction: "in",
        product_lot_id: lotIdByCode.get(lotCodes[i]),
        quantity: Number(l.quantity),
        transaction_type: "receive",
        ref_table: "product_receipts",
        ref_id: receipt.id,
        note: `Nhập kho theo phiếu ${code}`,
        created_by_name: user?.email ?? null,
      }))
    );
    if (txError) throw new Error(txError.message);
  }

  revalidatePath(PATH);
}

export async function createProductReceiptDraft(formData: FormData) {
  await saveReceipt(formData, false);
}

export async function confirmProductReceipt(formData: FormData) {
  await saveReceipt(formData, true);
}
