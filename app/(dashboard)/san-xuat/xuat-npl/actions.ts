"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseJsonArray, nextDocCode, vnLocalToIso } from "@/lib/utils";
import { guard } from "@/lib/action-result";
import { Batch, uuid } from "@/lib/batch";
import { reverseMaterialWarehouseDoc } from "@/lib/warehouse-cancel";
import { setDocStatus } from "@/lib/doc-status";
import { assertPositiveQty } from "@/lib/lines";

const PATH = "/san-xuat/xuat-npl";

async function saveIssue(formData: FormData, confirmNow: boolean) {
  const supabase = await createClient();
  const lines = parseJsonArray(formData.get("lines"));
  if (!lines.length) throw new Error("Chưa có nguyên phụ liệu nào trong phiếu");
  assertPositiveQty(lines);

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
      .order("received_at", { ascending: true })
      .order("created_at", { ascending: true });
    if (l.material_variant_id) lotsQuery = lotsQuery.eq("material_variant_id", l.material_variant_id);
    const { data } = await lotsQuery;
    return data ?? [];
  }

  // Lô âm (kiểm thiếu hàng) vẫn tính vào tồn: kiểm theo tồn ròng, FIFO chỉ trừ lô dương.
  const allLots = await Promise.all(lines.map(fetchLots));
  const lotsByLine = allLots.map((ls) => ls.filter((lot) => Number(lot.quantity_remaining) > 0));

  // Kế hoạch trừ FIFO, tính trước khi ghi gì cả: dùng luôn cho unit_cost của
  // dòng phiếu và cho vòng trừ lô bên dưới, nên giá lưu đúng bằng giá các lô
  // thực sự bị trừ. Phiếu nháp chưa trừ lô nhưng vẫn tính để có giá tham khảo.
  const planByLine = lines.map((l, i) => {
    let required = Number(l.quantity);
    return lotsByLine[i].flatMap((lot) => {
      if (required <= 0) return [];
      const take = Math.min(required, Number(lot.quantity_remaining));
      required -= take;
      return [{ lotId: lot.id, take, unitCost: Number(lot.unit_cost ?? 0) }];
    });
  });
  const unitCostByLine = lines.map((l, i) => {
    const qty = planByLine[i].reduce((s, p) => s + p.take, 0);
    return qty > 0 ? planByLine[i].reduce((s, p) => s + p.take * p.unitCost, 0) / qty : null;
  });

  // Validate every line has enough stock before writing anything — a
  // deduct-then-check order would drain real lots on a rejected xuất.
  if (confirmNow) {
    lines.forEach((l, i) => {
      const available = allLots[i].reduce((s, lot) => s + Number(lot.quantity_remaining), 0);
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

  const batch = new Batch();
  let issueId: string;
  let code: string;

  if (id) {
    // Bấm vào dòng ở bảng để sửa: giữ nguyên mã phiếu, thay sạch dòng hàng — chỉ khi phiếu chưa "confirmed".
    const { data: existing } = await supabase.from("material_issues").select("code, status").eq("id", id).single();
    if (!existing) throw new Error("Không tìm thấy phiếu xuất");
    if (existing.status === "confirmed" || existing.status === "cancelled")
      throw new Error("Phiếu đã chốt, không sửa được nữa");
    batch.update("material_issues", { ...header, updated_at: new Date().toISOString() }, "id", id);
    batch.remove("material_issue_lines", "issue_id", id);
    code = existing.code;
    issueId = id;
  } else {
    code = await nextDocCode(supabase, "PX", "material_issues_code_seq");
    issueId = uuid();
    batch.insert("material_issues", [{ ...header, id: issueId, code, created_by: user?.email ?? null }]);
  }

  batch.insert(
    "material_issue_lines",
    lines.map((l, i) => ({
      issue_id: issueId,
      material_id: String(l.material_id),
      material_variant_id: l.material_variant_id || null,
      quantity: Number(l.quantity),
      unit_cost: unitCostByLine[i],
      note: String(l.note ?? "").trim() || null,
    }))
  );

  if (confirmNow) {
    const ledgerRows: Record<string, unknown>[] = [];
    for (const [i, lots] of lotsByLine.entries()) {
      const remainingById = new Map(lots.map((lot) => [lot.id, Number(lot.quantity_remaining)]));
      for (const p of planByLine[i]) {
        batch.update("material_lots", { quantity_remaining: (remainingById.get(p.lotId) ?? 0) - p.take }, "id", p.lotId);
        ledgerRows.push({
          direction: "out",
          material_lot_id: p.lotId,
          quantity: p.take,
          transaction_type: "adjust",
          ref_table: "material_issues",
          ref_id: issueId,
          note: `Xuất kho theo phiếu ${code}`,
          created_by_name: user?.email ?? null,
        });
      }
    }
    batch.insert("warehouse_transactions", ledgerRows);
  }

  await batch.commit(supabase);
  revalidatePath(PATH);
}

export async function createMaterialIssueDraft(formData: FormData) {
  return guard(() => saveIssue(formData, false));
}

export async function confirmMaterialIssue(formData: FormData) {
  return guard(() => saveIssue(formData, true));
}

// Ô trạng thái ngay trên dòng. 'confirmed' cố tình không đi qua đây: xuất kho
// là trừ lô thật theo FIFO, phải bấm "Đã nhập hàng" trong modal — cùng quy
// ước với setMaterialReceiptStatus bên nhap-npl.
export async function setMaterialIssueStatus(id: string, status: string) {
  await setDocStatus({
    table: "material_issues",
    id,
    status,
    freeStatuses: ["draft", "received"],
    notFound: "Không tìm thấy phiếu xuất",
    cancelNote: "Huỷ phiếu xuất NPL",
    reverse: reverseMaterialWarehouseDoc,
    extra: { updated_at: new Date().toISOString() },
    paths: [PATH],
  });
}
