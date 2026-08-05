"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseJsonArray, genDocCode, vnLocalToIso } from "@/lib/utils";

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

  const code = genDocCode("PN");
  const supplierId = String(formData.get("supplier_id") ?? "").trim() || null;
  // Lot codes are generated here (not client-side) so they stay unique across
  // receipts — a client-guessed "MATCODE-1" collides once more than one
  // receipt has ever included that material.
  const lotCodes = lines.map((_: any, i: number) => `${code}-${i + 1}`);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: receipt, error } = await supabase
    .from("material_receipts")
    .insert({
      code,
      supplier_id: supplierId,
      kind: String(formData.get("kind") ?? "dieu_chinh"),
      status: confirmNow ? "confirmed" : "draft",
      created_by: user?.email ?? null,
      shipping_fee: Number(formData.get("shipping_fee")) || 0,
      discount: Number(formData.get("discount")) || 0,
      note: String(formData.get("note") ?? "").trim() || null,
      expected_at: vnLocalToIso(formData.get("expected_at")),
      confirmed_at: confirmNow ? new Date().toISOString() : null,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  const { error: linesError } = await supabase.from("material_receipt_lines").insert(
    lines.map((l: any, i: number) => ({
      receipt_id: receipt.id,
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
        ref_id: receipt.id,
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
