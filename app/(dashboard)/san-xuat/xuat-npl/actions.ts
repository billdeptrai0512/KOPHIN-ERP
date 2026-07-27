"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseJsonArray, genDocCode } from "@/lib/utils";

const PATH = "/san-xuat/xuat-npl";

// ponytail: non-atomic multi-step writes (issue -> lines -> FIFO lot
// deduction -> ledger), same ceiling noted elsewhere in this codebase —
// move to an RPC if partial failures under concurrent confirmation become
// a real problem. Stock is validated before any insert so a rejected xuất
// leaves no header/lines behind (a validate-after-insert order used to
// orphan a "confirmed" issue with nothing actually deducted).
async function saveIssue(formData: FormData, confirmNow: boolean) {
  const supabase = await createClient();
  const lines = parseJsonArray(formData.get("lines"));
  if (!lines.length) throw new Error("Chưa có nguyên phụ liệu nào trong phiếu");

  const code = genDocCode("PX");
  const supplierId = String(formData.get("supplier_id") ?? "").trim() || null;

  async function fetchLots(l: any) {
    let lotsQuery = supabase
      .from("material_lots")
      .select("id, quantity_remaining")
      .eq("material_id", String(l.material_id))
      .gt("quantity_remaining", 0)
      .order("received_at", { ascending: true })
      .order("created_at", { ascending: true });
    if (l.material_variant_id) lotsQuery = lotsQuery.eq("material_variant_id", l.material_variant_id);
    const { data } = await lotsQuery;
    return data ?? [];
  }

  const lotsByLine = confirmNow ? await Promise.all(lines.map(fetchLots)) : [];

  // Validate every line has enough stock before writing anything — a
  // deduct-then-check order would drain real lots on a rejected xuất.
  if (confirmNow) {
    lines.forEach((l: any, i: number) => {
      const available = lotsByLine[i].reduce((s, lot) => s + Number(lot.quantity_remaining), 0);
      const required = Number(l.quantity);
      if (available < required - 0.0001) {
        throw new Error(`Không đủ tồn kho cho nguyên phụ liệu (thiếu ${(required - available).toFixed(3)})`);
      }
    });
  }

  const { data: issue, error } = await supabase
    .from("material_issues")
    .insert({
      code,
      supplier_id: supplierId,
      status: confirmNow ? "confirmed" : "draft",
      shipping_fee: Number(formData.get("shipping_fee")) || 0,
      note: String(formData.get("note") ?? "").trim() || null,
      confirmed_at: confirmNow ? new Date().toISOString() : null,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  const { error: linesError } = await supabase.from("material_issue_lines").insert(
    lines.map((l: any) => ({
      issue_id: issue.id,
      material_id: String(l.material_id),
      material_variant_id: l.material_variant_id || null,
      quantity: Number(l.quantity),
      note: String(l.note ?? "").trim() || null,
    }))
  );
  if (linesError) throw new Error(linesError.message);

  if (confirmNow) {
    for (const [i, l] of lines.entries()) {
      let required = Number(l.quantity);
      const lots = lotsByLine[i];

      for (const lot of lots) {
        if (required <= 0) break;
        const take = Math.min(required, Number(lot.quantity_remaining));

        const { error: updError } = await supabase
          .from("material_lots")
          .update({ quantity_remaining: Number(lot.quantity_remaining) - take })
          .eq("id", lot.id);
        if (updError) throw new Error(updError.message);

        const { error: txError } = await supabase.from("warehouse_transactions").insert({
          direction: "out",
          material_lot_id: lot.id,
          quantity: take,
          transaction_type: "adjust",
          ref_table: "material_issues",
          ref_id: issue.id,
          note: `Xuất kho theo phiếu ${code}`,
        });
        if (txError) throw new Error(txError.message);

        required -= take;
      }
    }
  }

  revalidatePath(PATH);
}

export async function createMaterialIssueDraft(formData: FormData) {
  await saveIssue(formData, false);
}

export async function confirmMaterialIssue(formData: FormData) {
  await saveIssue(formData, true);
}
