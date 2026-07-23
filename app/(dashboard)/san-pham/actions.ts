"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

function parseJsonArray(raw: FormDataEntryValue | null): any[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(String(raw));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// ponytail: non-atomic multi-step writes (product -> units -> variants), same
// ceiling noted in ban-hang/actions.ts — move to an RPC if partial failures
// under concurrent creation become a real problem.
export async function createProduct(formData: FormData) {
  const supabase = await createClient();
  const tags = parseJsonArray(formData.get("tags"));
  const units = parseJsonArray(formData.get("units"));
  const variants = parseJsonArray(formData.get("variants"));

  const { data: product, error } = await supabase
    .from("products")
    .insert({
      code: String(formData.get("code")).trim(),
      name: String(formData.get("name")).trim(),
      unit: String(formData.get("unit")).trim(),
      sale_price: Number(formData.get("sale_price")) || null,
      keyword: String(formData.get("keyword") ?? "").trim() || null,
      product_type: String(formData.get("product_type") ?? "san_pham"),
      description: String(formData.get("description") ?? "").trim() || null,
      internal_note: String(formData.get("internal_note") ?? "").trim() || null,
      category: String(formData.get("category") ?? "").trim() || null,
      tags,
      supplier_id: String(formData.get("supplier_id") ?? "").trim() || null,
      purchase_link: String(formData.get("purchase_link") ?? "").trim() || null,
      charge_by_weight: formData.get("charge_by_weight") === "on",
      hide_name_on_print: formData.get("hide_name_on_print") === "on",
      low_stock_alert: formData.get("low_stock_alert") === "on",
      low_stock_threshold: Number(formData.get("low_stock_threshold")) || 0,
      allow_negative_stock: formData.get("allow_negative_stock") === "on",
      hide_on_order_print: formData.get("hide_on_order_print") === "on",
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  if (units.length) {
    const { error: unitsError } = await supabase.from("product_units").insert(
      units.map((u: any) => ({
        product_id: product.id,
        unit_name: String(u.unit_name),
        conversion_factor: Number(u.conversion_factor),
      }))
    );
    if (unitsError) throw new Error(unitsError.message);
  }

  if (variants.length) {
    const { error: variantsError } = await supabase.from("product_variants").insert(
      variants.map((v: any) => ({
        product_id: product.id,
        code: String(v.code),
        attribute_values: v.attribute_values ?? {},
        barcode: v.barcode || null,
        cost_price: v.cost_price ? Number(v.cost_price) : null,
        sale_price: v.sale_price ? Number(v.sale_price) : null,
        weight_g: v.weight_g ? Number(v.weight_g) : null,
        length_cm: v.length_cm ? Number(v.length_cm) : null,
        width_cm: v.width_cm ? Number(v.width_cm) : null,
        height_cm: v.height_cm ? Number(v.height_cm) : null,
      }))
    );
    if (variantsError) throw new Error(variantsError.message);
  }

  revalidatePath("/san-pham");
}

export async function toggleProductActive(id: string, active: boolean) {
  const supabase = await createClient();
  const { error } = await supabase.from("products").update({ is_active: active }).eq("id", id);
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
  const tags = parseJsonArray(formData.get("tags"));
  const { error } = await supabase.from("suppliers").insert({
    code: String(formData.get("code") ?? "").trim() || null,
    name: String(formData.get("name")).trim(),
    phone: String(formData.get("phone") ?? "").trim() || null,
    type: String(formData.get("type") ?? "san_pham"),
    status: String(formData.get("status") ?? "active"),
    description: String(formData.get("description") ?? "").trim() || null,
    tags,
    bank_name: String(formData.get("bank_name") ?? "").trim() || null,
    bank_account_holder: String(formData.get("bank_account_holder") ?? "").trim() || null,
    bank_account_number: String(formData.get("bank_account_number") ?? "").trim() || null,
    address: String(formData.get("address") ?? "").trim() || null,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/san-pham/nha-cung-cap");
}
