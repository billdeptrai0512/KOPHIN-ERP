"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseJsonArray, nextDocCode } from "@/lib/utils";
import { reverseProductWarehouseDoc } from "@/lib/warehouse-cancel";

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

  const id = String(formData.get("id") ?? "").trim();
  const supplierId = String(formData.get("supplier_id") ?? "").trim() || null;

  async function fetchLots(l: any) {
    const { data } = await supabase
      .from("product_lots")
      .select("id, quantity_remaining")
      .eq("product_id", String(l.product_id))
      .gt("quantity_remaining", 0)
      .order("produced_at", { ascending: true })
      .order("created_at", { ascending: true });
    return data ?? [];
  }

  const lotsByLine = confirmNow ? await Promise.all(lines.map(fetchLots)) : [];

  if (confirmNow) {
    lines.forEach((l: any, i: number) => {
      const available = lotsByLine[i].reduce((s, lot) => s + Number(lot.quantity_remaining), 0);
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
    lines.map((l: any) => ({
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
  await saveIssue(formData, false);
}

export async function confirmProductIssue(formData: FormData) {
  await saveIssue(formData, true);
}

// Ô trạng thái ngay trên dòng. 'confirmed' cố tình không đi qua đây: xuất kho
// là trừ lô theo FIFO, phải bấm "Hoàn thành" trong modal.
const FREE_STATUSES = ["draft", "in_transit"];

export async function setProductIssueStatus(id: string, status: string) {
  const supabase = await createClient();
  const { data: doc } = await supabase
    .from("product_issues")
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
      await reverseProductWarehouseDoc(
        supabase,
        "product_issues",
        id,
        `Huỷ phiếu xuất hàng ${doc.code}`,
        user?.email ?? null
      );
    }
  } else if (doc.status === "confirmed" || !FREE_STATUSES.includes(status)) {
    throw new Error("Trạng thái không hợp lệ");
  }

  const { error } = await supabase.from("product_issues").update({ status }).eq("id", id);
  if (error) throw new Error(error.message);

  revalidatePath(PATH);
  revalidatePath("/kho-hang/xuat-nhap-kho");
  revalidatePath("/san-pham");
}
