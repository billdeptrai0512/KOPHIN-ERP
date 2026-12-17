"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseJsonArray, nextDocCode } from "@/lib/utils";
import { guard } from "@/lib/action-result";
import { reverseProductWarehouseDoc } from "@/lib/warehouse-cancel";
import { setDocStatus } from "@/lib/doc-status";
import { assertNoDuplicate, assertPositiveQty } from "@/lib/lines";

const PATH = "/kho-hang/xuat-hang";

// ponytail: non-atomic multi-step writes (issue -> lines -> FIFO lot
// deduction -> ledger), same ceiling noted in san-xuat/xuat-npl/actions.ts —
// move to an RPC if partial failures under concurrent confirmation become
// a real problem. Stock is validated before any insert so a rejected xuất
// leaves no header/lines behind (a validate-after-insert order used to
// orphan a "confirmed" issue with nothing actually deducted).
async function saveIssue(formData: FormData, confirmNow: boolean) {
  const supabase = await createClient();
  const lines = parseJsonArray(formData.get("lines"));
  if (!lines.length) throw new Error("Chưa có sản phẩm nào trong phiếu");
  assertPositiveQty(lines);
  assertNoDuplicate(lines, (l) => String(l.product_id));

  const id = String(formData.get("id") ?? "").trim();
  const supplierId = String(formData.get("supplier_id") ?? "").trim() || null;

  async function fetchLots(l: any) {
    const { data } = await supabase
      .from("product_lots")
      .select("id, quantity_remaining")
      .eq("product_id", String(l.product_id))
      .order("produced_at", { ascending: true })
      .order("created_at", { ascending: true });
    return data ?? [];
  }

  // Lô âm (kiểm thiếu hàng) vẫn tính vào tồn: kiểm theo tồn ròng như màn hình
  // hiển thị, còn FIFO chỉ trừ vào các lô dương.
  const allLots = confirmNow ? await Promise.all(lines.map(fetchLots)) : [];
  const lotsByLine = allLots.map((ls) => ls.filter((lot) => Number(lot.quantity_remaining) > 0));

  if (confirmNow) {
    lines.forEach((l, i) => {
      const available = allLots[i].reduce((s, lot) => s + Number(lot.quantity_remaining), 0);
      const required = Number(l.quantity);
      if (available < required - 0.0001) {
        throw new Error(`Không đủ tồn kho cho sản phẩm (thiếu ${(required - available).toFixed(3)})`);
      }
    });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const header = {
    supplier_id: supplierId,
    status: confirmNow ? "confirmed" : "draft",
    discount: Number(formData.get("discount")) || 0,
    note: String(formData.get("note") ?? "").trim() || null,
    confirmed_at: confirmNow ? new Date().toISOString() : null,
  };

  let code: string;
  let issueId: string;

  if (id) {
    // Bấm vào dòng ở bảng để sửa: giữ nguyên mã phiếu, thay sạch dòng hàng.
    const { data: existing } = await supabase
      .from("product_issues")
      .select("code, status")
      .eq("id", id)
      .single();
    if (!existing) throw new Error("Không tìm thấy phiếu xuất");
    // ponytail: phiếu đã xuất kho đã trừ lô theo FIFO + ghi sổ kho, sửa lại
    // phải hoàn hàng về đúng từng lô — chưa làm, nên chặn thẳng (modal cũng
    // khoá nút Lưu). Mở ra khi có luồng huỷ/đảo phiếu xuất.
    if (existing.status === "confirmed" || existing.status === "cancelled")
      throw new Error("Phiếu đã chốt, không sửa được nữa");

    const { error: updError } = await supabase.from("product_issues").update(header).eq("id", id);
    if (updError) throw new Error(updError.message);

    const { error: delError } = await supabase
      .from("product_issue_lines")
      .delete()
      .eq("issue_id", id);
    if (delError) throw new Error(delError.message);

    code = existing.code;
    issueId = id;
  } else {
    const { data, error } = await supabase
      .from("product_issues")
      .insert({ ...header, code: await nextDocCode(supabase, "PXH", "product_issues_code_seq"), created_by: user?.email ?? null })
      .select("id, code")
      .single();
    if (error) throw new Error(error.message);
    code = data.code;
    issueId = data.id;
  }

  const { error: linesError } = await supabase.from("product_issue_lines").insert(
    lines.map((l) => ({
      issue_id: issueId,
      product_id: String(l.product_id),
      unit_price: l.unit_price ? Number(l.unit_price) : null,
      quantity: Number(l.quantity),
      note: String(l.note ?? "").trim() || null,
    }))
  );
  if (linesError) throw new Error(linesError.message);

  if (confirmNow) {
    const ledgerRows: { direction: string; product_lot_id: string; quantity: number; transaction_type: string; ref_table: string; ref_id: string; note: string; created_by_name: string | null }[] = [];

    for (const [i, l] of lines.entries()) {
      let required = Number(l.quantity);
      const lots = lotsByLine[i];

      for (const lot of lots) {
        if (required <= 0) break;
        const take = Math.min(required, Number(lot.quantity_remaining));

        const { error: updError } = await supabase
          .from("product_lots")
          .update({ quantity_remaining: Number(lot.quantity_remaining) - take })
          .eq("id", lot.id);
        if (updError) throw new Error(updError.message);

        ledgerRows.push({
          direction: "out",
          product_lot_id: lot.id,
          quantity: take,
          transaction_type: "adjust",
          ref_table: "product_issues",
          ref_id: issueId,
          note: `Xuất kho theo phiếu ${code}`,
          created_by_name: user?.email ?? null,
        });

        required -= take;
      }
    }

    const { error: txError } = await supabase.from("warehouse_transactions").insert(ledgerRows);
    if (txError) throw new Error(txError.message);
  }

  revalidatePath(PATH);
}

export async function createProductIssueDraft(formData: FormData) {
  return guard(() => saveIssue(formData, false));
}

export async function confirmProductIssue(formData: FormData) {
  return guard(() => saveIssue(formData, true));
}

// Ô trạng thái ngay trên dòng. 'confirmed' cố tình không đi qua đây: xuất kho
// là trừ lô theo FIFO, phải bấm "Hoàn thành" trong modal.
export async function setProductIssueStatus(id: string, status: string) {
  await setDocStatus({
    table: "product_issues",
    id,
    status,
    freeStatuses: ["draft", "in_transit"],
    notFound: "Không tìm thấy phiếu xuất",
    cancelNote: "Huỷ phiếu xuất hàng",
    reverse: reverseProductWarehouseDoc,
    paths: [PATH, "/kho-hang/xuat-nhap-kho", "/san-pham"],
  });
}
