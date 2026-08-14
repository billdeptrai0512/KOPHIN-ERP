"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseJsonArray, nextDocCode, vnLocalToIso } from "@/lib/utils";
import { reverseMaterialWarehouseDoc } from "@/lib/warehouse-cancel";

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

  // Hai dòng cùng một NPL sẽ lập kế hoạch FIFO độc lập trên cùng số tồn:
  // validate từng dòng vẫn qua dù tổng vượt kho, và lệnh update lô sau ghi đè
  // lệnh trước nên kho bị trừ thiếu. Chặn ngay ở đây thay vì gộp dòng — form
  // đã không cho thêm trùng, đây là chốt chặn phía server.
  const lineKey = (l: any) => `${l.material_id}:${l.material_variant_id ?? ""}`;
  if (new Set(lines.map(lineKey)).size !== lines.length) {
    throw new Error("Một nguyên phụ liệu bị thêm 2 lần trong phiếu — gộp lại thành 1 dòng");
  }

  const id = String(formData.get("id") ?? "").trim();
  const supplierId = String(formData.get("supplier_id") ?? "").trim() || null;
  const warehouseId = String(formData.get("warehouse_id") ?? "").trim() || null;

  async function fetchLots(l: any) {
    let lotsQuery = supabase
      .from("material_lots")
      .select("id, quantity_remaining, unit_cost")
      .eq("material_id", String(l.material_id))
      .gt("quantity_remaining", 0)
      .order("received_at", { ascending: true })
      .order("created_at", { ascending: true });
    if (l.material_variant_id) lotsQuery = lotsQuery.eq("material_variant_id", l.material_variant_id);
    const { data } = await lotsQuery;
    return data ?? [];
  }

  const lotsByLine = await Promise.all(lines.map(fetchLots));

  // Kế hoạch trừ FIFO, tính trước khi ghi gì cả: dùng luôn cho unit_cost của
  // dòng phiếu và cho vòng trừ lô bên dưới, nên giá lưu đúng bằng giá các lô
  // thực sự bị trừ. Phiếu nháp chưa trừ lô nhưng vẫn tính để có giá tham khảo.
  const planByLine = lines.map((l: any, i: number) => {
    let required = Number(l.quantity);
    return lotsByLine[i].flatMap((lot) => {
      if (required <= 0) return [];
      const take = Math.min(required, Number(lot.quantity_remaining));
      required -= take;
      return [{ lotId: lot.id, take, unitCost: Number(lot.unit_cost ?? 0) }];
    });
  });
  const unitCostByLine = lines.map((l: any, i: number) => {
    const qty = planByLine[i].reduce((s, p) => s + p.take, 0);
    return qty > 0 ? planByLine[i].reduce((s, p) => s + p.take * p.unitCost, 0) / qty : null;
  });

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

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const header = {
    supplier_id: supplierId,
    warehouse_id: warehouseId,
    shipping_fee: Number(formData.get("shipping_fee")) || 0,
    note: String(formData.get("note") ?? "").trim() || null,
    created_at: vnLocalToIso(formData.get("created_at")) ?? new Date().toISOString(),
    status: confirmNow ? "confirmed" : "draft",
    confirmed_at: confirmNow ? new Date().toISOString() : null,
  };

  let issueId: string;
  let code: string;

  if (id) {
    // Bấm vào dòng ở bảng để sửa: giữ nguyên mã phiếu, thay sạch dòng hàng —
    // chỉ cho phép khi phiếu chưa "confirmed" (chưa trừ lô thật, xem lock ở
    // IssueFormDialog).
    const { data: existing } = await supabase
      .from("material_issues")
      .select("code, status")
      .eq("id", id)
      .single();
    if (!existing) throw new Error("Không tìm thấy phiếu xuất");
    if (existing.status === "confirmed" || existing.status === "cancelled")
      throw new Error("Phiếu đã chốt, không sửa được nữa");

    const { error: updError } = await supabase
      .from("material_issues")
      .update({ ...header, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (updError) throw new Error(updError.message);

    const { error: delError } = await supabase.from("material_issue_lines").delete().eq("issue_id", id);
    if (delError) throw new Error(delError.message);

    code = existing.code;
    issueId = id;
  } else {
    const { data: issue, error } = await supabase
      .from("material_issues")
      .insert({ ...header, code: await nextDocCode(supabase, "PX", "material_issues_code_seq"), created_by: user?.email ?? null })
      .select("id, code")
      .single();
    if (error) throw new Error(error.message);
    code = issue.code;
    issueId = issue.id;
  }

  const { error: linesError } = await supabase.from("material_issue_lines").insert(
    lines.map((l: any, i: number) => ({
      issue_id: issueId,
      material_id: String(l.material_id),
      material_variant_id: l.material_variant_id || null,
      quantity: Number(l.quantity),
      unit_cost: unitCostByLine[i],
      note: String(l.note ?? "").trim() || null,
    }))
  );
  if (linesError) throw new Error(linesError.message);

  if (confirmNow) {
    for (const [i, lots] of lotsByLine.entries()) {
      const remainingById = new Map(lots.map((lot) => [lot.id, Number(lot.quantity_remaining)]));

      for (const p of planByLine[i]) {
        const { error: updError } = await supabase
          .from("material_lots")
          .update({ quantity_remaining: (remainingById.get(p.lotId) ?? 0) - p.take })
          .eq("id", p.lotId);
        if (updError) throw new Error(updError.message);

        const { error: txError } = await supabase.from("warehouse_transactions").insert({
          direction: "out",
          material_lot_id: p.lotId,
          quantity: p.take,
          transaction_type: "adjust",
          ref_table: "material_issues",
          ref_id: issueId,
          note: `Xuất kho theo phiếu ${code}`,
          created_by_name: user?.email ?? null,
        });
        if (txError) throw new Error(txError.message);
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

// Ô trạng thái ngay trên dòng. 'confirmed' cố tình không đi qua đây: xuất kho
// là trừ lô thật theo FIFO, phải bấm "Đã nhập hàng" trong modal — cùng quy
// ước với setMaterialReceiptStatus bên nhap-npl.
const FREE_STATUSES = ["draft", "received"];

export async function setMaterialIssueStatus(id: string, status: string) {
  const supabase = await createClient();
  const { data: doc } = await supabase
    .from("material_issues")
    .select("code, status")
    .eq("id", id)
    .single();
  if (!doc) throw new Error("Không tìm thấy phiếu xuất");
  if (doc.status === status) return;
  if (doc.status === "cancelled") throw new Error("Phiếu đã huỷ");

  if (status === "cancelled") {
    if (doc.status === "confirmed") {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      await reverseMaterialWarehouseDoc(
        supabase,
        "material_issues",
        id,
        `Huỷ phiếu xuất NPL ${doc.code}`,
        user?.email ?? null
      );
    }
  } else if (doc.status === "confirmed" || !FREE_STATUSES.includes(status)) {
    throw new Error("Trạng thái không hợp lệ");
  }

  const { error } = await supabase
    .from("material_issues")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);

  revalidatePath(PATH);
}
