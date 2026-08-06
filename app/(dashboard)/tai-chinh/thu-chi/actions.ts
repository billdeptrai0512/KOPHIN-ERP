"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { genDocCode, parseJsonArray } from "@/lib/utils";

export async function recordPayment(formData: FormData) {
  const supabase = await createClient();
  const amount = Number(formData.get("amount"));
  if (!amount || amount <= 0) throw new Error("Số tiền không hợp lệ");

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { error } = await supabase.from("payments").insert({
    code: genDocCode("PTC"),
    customer_id: String(formData.get("customer_id")) || null,
    order_id: String(formData.get("order_id")) || null,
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
    created_by: user?.email ?? null,
  });
  if (error) throw new Error(error.message);

  revalidatePath("/tai-chinh/thu-chi");
  revalidatePath("/khach-hang");
}
