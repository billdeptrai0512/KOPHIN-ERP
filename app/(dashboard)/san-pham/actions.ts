"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function createProduct(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("products").insert({
    code: String(formData.get("code")).trim(),
    name: String(formData.get("name")).trim(),
    unit: String(formData.get("unit")).trim(),
    sale_price: Number(formData.get("sale_price")) || null,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/san-pham");
}

export async function createMaterial(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("materials").insert({
    code: String(formData.get("code")).trim(),
    name: String(formData.get("name")).trim(),
    unit: String(formData.get("unit")).trim(),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/san-pham");
}

export async function createBomLine(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("boms").insert({
    product_id: String(formData.get("product_id")),
    material_id: String(formData.get("material_id")),
    qty_per_unit: Number(formData.get("qty_per_unit")),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/san-pham");
}

export async function deleteBomLine(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("boms")
    .delete()
    .eq("id", String(formData.get("id")));
  if (error) throw new Error(error.message);
  revalidatePath("/san-pham");
}

export async function createSupplier(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("suppliers").insert({
    name: String(formData.get("name")).trim(),
    phone: String(formData.get("phone") ?? "").trim() || null,
    address: String(formData.get("address") ?? "").trim() || null,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/san-pham/nha-cung-cap");
}
