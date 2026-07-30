"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { genDocCode } from "@/lib/utils";

const PATH = "/tai-chinh/cong-no";

export async function createDebt(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const partyType = String(formData.get("party_type") ?? "supplier");
  const partyId = String(formData.get("party_id") ?? "").trim() || null;

  const { error } = await supabase.from("debts").insert({
    code: genDocCode("CN"),
    name: String(formData.get("name")).trim(),
    description: String(formData.get("description") ?? "").trim() || null,
    kind: String(formData.get("kind") ?? "phai_tra"),
    party_type: partyType,
    supplier_id: partyType === "supplier" ? partyId : null,
    customer_id: partyType === "customer" ? partyId : null,
    total_amount: Number(formData.get("total_amount")) || 0,
    due_date: String(formData.get("due_date") ?? "").trim() || null,
    created_at: String(formData.get("created_at") ?? "").trim() || undefined,
    created_by: user?.email ?? null,
  });
  if (error) throw new Error(error.message);

  revalidatePath(PATH);
}
