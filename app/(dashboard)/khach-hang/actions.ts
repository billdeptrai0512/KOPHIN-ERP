"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

function customerValues(formData: FormData) {
  return {
    name: String(formData.get("name")).trim(),
    phone: String(formData.get("phone") ?? "").trim() || null,
    email: String(formData.get("email") ?? "").trim() || null,
    address: String(formData.get("address") ?? "").trim() || null,
    customer_type: String(formData.get("customer_type") || "ban_le"),
    status: String(formData.get("status") || "active"),
    level: String(formData.get("level") ?? "").trim() || null,
    assigned_staff_id: String(formData.get("assigned_staff_id") ?? "") || null,
    birthday: String(formData.get("birthday") ?? "") || null,
  };
}

export async function createCustomer(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { error } = await supabase
    .from("customers")
    .insert({ ...customerValues(formData), created_by: user?.email ?? null });
  if (error) throw new Error(error.message);
  revalidatePath("/khach-hang");
}

export async function updateCustomer(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("customers")
    .update(customerValues(formData))
    .eq("id", String(formData.get("id")));
  if (error) throw new Error(error.message);
  revalidatePath("/khach-hang");
}
