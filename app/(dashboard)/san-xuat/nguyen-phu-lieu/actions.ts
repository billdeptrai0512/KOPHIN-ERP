"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseJsonArray } from "@/lib/utils";

const PATH = "/san-xuat/nguyen-phu-lieu";

// ponytail: non-atomic multi-step writes (material -> attributes -> variants), same
// ceiling noted in san-pham/actions.ts's createProduct — move to an RPC if partial
// failures under concurrent creation become a real problem.
export async function createMaterial(formData: FormData) {
  const supabase = await createClient();
  const attributes = parseJsonArray(formData.get("attributes"));
  const variants = parseJsonArray(formData.get("variants"));

  const { data: material, error } = await supabase
    .from("materials")
    .insert({
      code: String(formData.get("code")).trim(),
      name: String(formData.get("name")).trim(),
      unit: String(formData.get("unit")).trim(),
      category: String(formData.get("category") ?? "").trim() || null,
      material_type: String(formData.get("material_type") ?? "").trim() || null,
      supplier_id: String(formData.get("supplier_id") ?? "").trim() || null,
      note: String(formData.get("note") ?? "").trim() || null,
      low_stock_alert: formData.get("low_stock_alert") === "on",
      low_stock_threshold: Number(formData.get("low_stock_threshold")) || 0,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  if (attributes.length) {
    const { error: attrError } = await supabase.from("material_attributes").insert(
      attributes.map((a: any) => ({
        material_id: material.id,
        name: String(a.name),
        value: String(a.value),
      }))
    );
    if (attrError) throw new Error(attrError.message);
  }

  if (variants.length) {
    const { error: variantsError } = await supabase.from("material_variants").insert(
      variants.map((v: any) => ({
        material_id: material.id,
        code: String(v.code),
        barcode: v.barcode || null,
        cost_price: v.cost_price ? Number(v.cost_price) : null,
        sale_price: v.sale_price ? Number(v.sale_price) : null,
      }))
    );
    if (variantsError) throw new Error(variantsError.message);
  }

  revalidatePath(PATH);
}

// ponytail: "Đồng bộ định mức cho tất cả mẫu mã" applies one shared material
// list + cost figures to every selected product/mẫu mã — there's no
// per-variant BOM table to diverge into, so this is the only mode.
export async function createBom(formData: FormData) {
  const supabase = await createClient();
  const products = parseJsonArray(formData.get("products"));
  const materialLines = parseJsonArray(formData.get("material_lines"));
  if (!products.length) throw new Error("Chưa chọn sản phẩm nào");
  if (!materialLines.length) throw new Error("Chưa có nguyên phụ liệu nào trong định mức");

  for (const p of products as any[]) {
    const { error: costError } = await supabase
      .from("products")
      .update({
        processing_cost: p.processing_cost ? Number(p.processing_cost) : null,
        depreciation_cost: p.depreciation_cost ? Number(p.depreciation_cost) : null,
        outside_service_cost: p.outside_service_cost ? Number(p.outside_service_cost) : null,
      })
      .eq("id", String(p.product_id));
    if (costError) throw new Error(costError.message);
  }

  const rows = products.flatMap((p: any) =>
    materialLines.map((l: any) => ({
      product_id: String(p.product_id),
      material_id: String(l.material_id),
      qty_per_unit: Number(l.qty_per_unit),
    }))
  );
  const { error } = await supabase.from("boms").upsert(rows, { onConflict: "product_id,material_id" });
  if (error) throw new Error(error.message);

  revalidatePath(PATH);
}

export async function deleteBomLine(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("boms")
    .delete()
    .eq("id", String(formData.get("id")));
  if (error) throw new Error(error.message);
  revalidatePath(PATH);
}
