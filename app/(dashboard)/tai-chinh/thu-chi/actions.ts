"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function recordPayment(formData: FormData) {
  const supabase = await createClient();
  const amount = Number(formData.get("amount"));
  if (!amount || amount <= 0) throw new Error("Số tiền không hợp lệ");

  const { error } = await supabase.from("payments").insert({
    customer_id: String(formData.get("customer_id")) || null,
    order_id: String(formData.get("order_id")) || null,
    direction: String(formData.get("direction")),
    amount,
    method: String(formData.get("method")) || null,
    paid_at: String(formData.get("paid_at")) || undefined,
    note: String(formData.get("note") ?? "").trim() || null,
  });
  if (error) throw new Error(error.message);

  revalidatePath("/tai-chinh/thu-chi");
  revalidatePath("/khach-hang");
}
