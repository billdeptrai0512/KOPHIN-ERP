"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseJsonArray } from "@/lib/utils";

const PATH = "/san-xuat/nguyen-phu-lieu";

// ponytail: non-atomic multi-step writes (material -> attributes -> variants), same
// ceiling noted in san-pham/actions.ts's createProduct — move to an RPC if partial
// failures under concurrent creation become a real problem.
// Mỗi NPL bắt buộc có ít nhất 1 mẫu mã — tồn kho, giá nhập/bán và sổ kho đều
// gắn theo mẫu mã, nên NPL không mẫu mã là dữ liệu treo.
const MIN_VARIANTS = "Mỗi nguyên phụ liệu phải có ít nhất 1 mẫu mã";

export async function createMaterial(formData: FormData) {
  const supabase = await createClient();
  const attributes = parseJsonArray(formData.get("attributes"));
  const variants = parseJsonArray(formData.get("variants"));
  if (!variants.length) throw new Error(MIN_VARIANTS);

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
      image_url: String(formData.get("image_url") ?? "").trim() || null,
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
        image_url: v.image_url || null,
      }))
    );
    if (variantsError) throw new Error(variantsError.message);
  }

  revalidatePath(PATH);
}

// Tab "Mẫu mã NPL" hiển thị mọi NPL, kể cả NPL chưa có bản ghi mẫu mã nào
// (dòng mặc định mã "1"). Lưu dòng đó lần đầu thì tạo mới bản ghi mẫu mã, và
// gắn luôn các lô đang trống mẫu mã của NPL vào nó cho khớp tồn kho.
export async function updateMaterialVariant(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("id") ?? "").trim();
  const materialId = String(formData.get("material_id"));
  const salePrice = String(formData.get("sale_price") ?? "").trim();
  const costPrice = String(formData.get("cost_price") ?? "").trim();
  const values = {
    code: String(formData.get("code")).trim(),
    sale_price: salePrice ? Number(salePrice) : null,
    cost_price: costPrice ? Number(costPrice) : null,
  };

  if (id) {
    const { error } = await supabase.from("material_variants").update(values).eq("id", id);
    if (error) throw new Error(error.message);
  } else {
    const { data: created, error } = await supabase
      .from("material_variants")
      .insert({ material_id: materialId, ...values })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    const { error: lotError } = await supabase
      .from("material_lots")
      .update({ material_variant_id: created.id })
      .eq("material_id", materialId)
      .is("material_variant_id", null);
    if (lotError) throw new Error(lotError.message);
  }

  revalidatePath(PATH);
}

export async function updateMaterial(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("id"));
  const attributes = parseJsonArray(formData.get("attributes"));
  const variants = parseJsonArray(formData.get("variants"));
  if (!variants.length) throw new Error(MIN_VARIANTS);

  const { error } = await supabase
    .from("materials")
    .update({
      code: String(formData.get("code")).trim(),
      name: String(formData.get("name")).trim(),
      unit: String(formData.get("unit")).trim(),
      category: String(formData.get("category") ?? "").trim() || null,
      material_type: String(formData.get("material_type") ?? "").trim() || null,
      supplier_id: String(formData.get("supplier_id") ?? "").trim() || null,
      note: String(formData.get("note") ?? "").trim() || null,
      image_url: String(formData.get("image_url") ?? "").trim() || null,
      low_stock_alert: formData.get("low_stock_alert") === "on",
      low_stock_threshold: Number(formData.get("low_stock_threshold")) || 0,
    })
    .eq("id", id);
  if (error) throw new Error(error.message);

  // ponytail: thuộc tính không được bảng nào tham chiếu nên xoá sạch rồi chèn
  // lại là đủ; mẫu mã thì material_lots trỏ vào nên phải upsert theo id.
  const { error: attrDeleteError } = await supabase.from("material_attributes").delete().eq("material_id", id);
  if (attrDeleteError) throw new Error(attrDeleteError.message);
  if (attributes.length) {
    const { error: attrError } = await supabase.from("material_attributes").insert(
      attributes.map((a: any) => ({ material_id: id, name: String(a.name), value: String(a.value) }))
    );
    if (attrError) throw new Error(attrError.message);
  }

  const keptIds = variants.map((v: any) => v.id).filter(Boolean);
  const removed = supabase.from("material_variants").delete().eq("material_id", id);
  const { error: variantDeleteError } = await (keptIds.length
    ? removed.not("id", "in", `(${keptIds.join(",")})`)
    : removed);
  if (variantDeleteError) throw new Error(variantDeleteError.message);

  if (variants.length) {
    const { error: variantsError } = await supabase.from("material_variants").upsert(
      variants.map((v: any) => ({
        ...(v.id ? { id: v.id } : {}),
        material_id: id,
        code: String(v.code),
        barcode: v.barcode || null,
        cost_price: v.cost_price ? Number(v.cost_price) : null,
        sale_price: v.sale_price ? Number(v.sale_price) : null,
        image_url: v.image_url || null,
      }))
    );
    if (variantsError) throw new Error(variantsError.message);
  }

  revalidatePath(PATH);
}
