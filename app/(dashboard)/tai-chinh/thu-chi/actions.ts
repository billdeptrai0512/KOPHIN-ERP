"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { guard } from "@/lib/action-result";
import { nextDocCode, parseJsonArray } from "@/lib/utils";

// Tính lại số đã trả của một công nợ từ các phiếu đã hoàn thành trỏ vào nó.
// Cộng dồn thì lệch ngay khi phiếu bị sửa số tiền hoặc chuyển về nháp/huỷ —
// cộng lại từ đầu vẫn rẻ vì mỗi công nợ chỉ vài phiếu.
async function syncDebtPaid(
  supabase: Awaited<ReturnType<typeof createClient>>,
  debtId: string | null
) {
  if (!debtId) return;

  const [{ data: paidRows }, { data: debt }] = await Promise.all([
    supabase.from("payments").select("amount").eq("debt_id", debtId).eq("status", "hoan_thanh"),
    supabase.from("debts").select("total_amount, status").eq("id", debtId).single(),
  ]);
  if (!debt) return;

  const paid = (paidRows ?? []).reduce((s: number, p: any) => s + Number(p.amount), 0);
  // Công nợ đã huỷ thì để yên, không tự hồi sinh vì có phiếu trỏ vào.
  const status =
    debt.status === "da_huy"
      ? debt.status
      : paid <= 0
        ? "chua_giao_dich"
        : paid < Number(debt.total_amount)
          ? "thanh_toan_1_phan"
          : "da_giao_dich";

  const { error } = await supabase
    .from("debts")
    .update({ paid_amount: paid, status })
    .eq("id", debtId);
  if (error) throw new Error(error.message);
  revalidatePath("/tai-chinh/cong-no");
}

// Dùng chung cho tạo mới và sửa — có `id` (bấm vào dòng ở bảng) thì update.
async function recordPaymentRaw(formData: FormData) {
  const supabase = await createClient();
  const amount = Number(formData.get("amount"));
  if (!amount || amount <= 0) throw new Error("Số tiền không hợp lệ");

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const id = String(formData.get("id") ?? "").trim();
  const row = {
    customer_id: String(formData.get("customer_id")) || null,
    order_id: String(formData.get("order_id")) || null,
    debt_id: String(formData.get("debt_id") ?? "") || null,
    direction: String(formData.get("direction")),
    amount,
    method: String(formData.get("method")) || null,
    paid_at: String(formData.get("paid_at")) || undefined,
    note: String(formData.get("note") ?? "").trim() || null,
    // Nút "Lưu nháp" không set status nên rơi về 'nhap'; "Hoàn thành" set sẵn.
    status: String(formData.get("status") || "nhap"),
    // TagInput gửi 1 hidden input chứa JSON, không phải nhiều field trùng tên —
    // getAll() ở đây sẽ ra mảng 1 phần tử là chuỗi "[]".
    tags: parseJsonArray(formData.get("tags")),
  };

  // Không cho phiếu hoàn thành đẩy tổng đã trả vượt số công nợ.
  if (row.debt_id && row.status === "hoan_thanh") {
    const [{ data: others }, { data: debt }] = await Promise.all([
      supabase.from("payments").select("id, amount").eq("debt_id", row.debt_id).eq("status", "hoan_thanh"),
      supabase.from("debts").select("total_amount").eq("id", row.debt_id).single(),
    ]);
    const paidElse = (others ?? []).filter((p) => p.id !== id).reduce((s, p) => s + Number(p.amount), 0);
    if (debt && paidElse + amount > Number(debt.total_amount)) throw new Error("Số tiền vượt quá phần còn nợ của công nợ");
  }

  const { error } = id
    ? await supabase.from("payments").update(row).eq("id", id)
    : await supabase.from("payments").insert({
        ...row,
        code: await nextDocCode(supabase, "PTC", "payments_code_seq"),
        created_by: user?.email ?? null,
      });
  if (error) throw new Error(error.message);

  await syncDebtPaid(supabase, row.debt_id);

  revalidatePath("/tai-chinh/thu-chi");
  revalidatePath("/khach-hang");
}

export async function setPaymentStatus(id: string, status: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("payments")
    .update({ status })
    .eq("id", id)
    .select("debt_id")
    .single();
  if (error) throw new Error(error.message);

  // Chuyển phiếu về nháp/huỷ là trừ lại số đã trả của công nợ.
  await syncDebtPaid(supabase, data?.debt_id ?? null);

  revalidatePath("/tai-chinh/thu-chi");
  revalidatePath("/khach-hang");
}

export async function recordPayment(formData: FormData) {
  return guard(() => recordPaymentRaw(formData));
}
