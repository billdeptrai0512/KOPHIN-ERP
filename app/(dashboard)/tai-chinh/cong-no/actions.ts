"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { guard } from "@/lib/action-result";
import { nextDocCode } from "@/lib/utils";

const PATH = "/tai-chinh/cong-no";

// Dùng chung cho tạo mới và sửa — có `id` (bấm vào dòng ở bảng) thì update.
async function createDebtRaw(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const partyType = String(formData.get("party_type") ?? "supplier");
  const partyId = String(formData.get("party_id") ?? "").trim() || null;

  const id = String(formData.get("id") ?? "").trim();
  const row = {
    name: String(formData.get("name")).trim(),
    description: String(formData.get("description") ?? "").trim() || null,
    kind: String(formData.get("kind") ?? "phai_tra"),
    supplier_id: partyType === "supplier" ? partyId : null,
    customer_id: partyType === "customer" ? partyId : null,
    total_amount: Number(formData.get("total_amount")) || 0,
    due_date: String(formData.get("due_date") ?? "").trim() || null,
    created_at: String(formData.get("created_at") ?? "").trim() || undefined,
  };

  const { error } = id
    ? await supabase.from("debts").update(row).eq("id", id)
    : await supabase.from("debts").insert({
        ...row,
        code: await nextDocCode(supabase, "CN", "debts_code_seq"),
        created_by: user?.email ?? null,
      });
  if (error) throw new Error(error.message);

  revalidatePath(PATH);
}

export async function setDebtStatus(id: string, status: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("debts").update({ status }).eq("id", id);
  if (error) throw new Error(error.message);

  revalidatePath(PATH);
}

export async function createDebt(formData: FormData) {
  return guard(() => createDebtRaw(formData));
}
