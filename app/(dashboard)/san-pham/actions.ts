"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseJsonArray } from "@/lib/utils";

const PATH = "/san-pham";
const SUPPLIER_PATH = "/san-pham/nha-cung-cap";

function productValues(formData: FormData) {
  return {
    code: String(formData.get("code")).trim(),
    name: String(formData.get("name")).trim(),
    unit: String(formData.get("unit")).trim(),
    sale_price: Number(formData.get("sale_price")) || null,
    keyword: String(formData.get("keyword") ?? "").trim() || null,
    product_type: String(formData.get("product_type") ?? "san_pham"),
    description: String(formData.get("description") ?? "").trim() || null,
    internal_note: String(formData.get("internal_note") ?? "").trim() || null,
    category: String(formData.get("category") ?? "").trim() || null,
    material: String(formData.get("material") ?? "").trim() || null,
    tags: parseJsonArray(formData.get("tags")),
    supplier_id: String(formData.get("supplier_id") ?? "").trim() || null,
    purchase_link: String(formData.get("purchase_link") ?? "").trim() || null,
    image_url: String(formData.get("image_url") ?? "").trim() || null,
    video_url: String(formData.get("video_url") ?? "").trim() || null,
    charge_by_weight: formData.get("charge_by_weight") === "on",
    hide_name_on_print: formData.get("hide_name_on_print") === "on",
    low_stock_alert: formData.get("low_stock_alert") === "on",
    low_stock_threshold: Number(formData.get("low_stock_threshold")) || 0,
    allow_negative_stock: formData.get("allow_negative_stock") === "on",
    hide_on_order_print: formData.get("hide_on_order_print") === "on",
  };
}

function variantValues(v: any, productId: string) {
  return {
    product_id: productId,
    code: String(v.code),
    attribute_values: v.attribute_values ?? {},
    barcode: v.barcode || null,
    cost_price: v.cost_price ? Number(v.cost_price) : null,
    sale_price: v.sale_price ? Number(v.sale_price) : null,
    weight_g: v.weight_g ? Number(v.weight_g) : null,
    length_cm: v.length_cm ? Number(v.length_cm) : null,
    width_cm: v.width_cm ? Number(v.width_cm) : null,
    height_cm: v.height_cm ? Number(v.height_cm) : null,
    image_url: v.image_url || null,
  };
}

// ponytail: non-atomic multi-step writes (product -> units -> variants), same
// ceiling noted in ban-hang/actions.ts — move to an RPC if partial failures
// under concurrent creation become a real problem.
export async function createProduct(formData: FormData) {
  const supabase = await createClient();
  const units = parseJsonArray(formData.get("units"));
  const variants = parseJsonArray(formData.get("variants"));

  const { data: product, error } = await supabase
    .from("products")
    .insert(productValues(formData))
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
    const { error: variantsError } = await supabase
      .from("product_variants")
      .insert(variants.map((v: any) => variantValues(v, product.id)));
    if (variantsError) throw new Error(variantsError.message);
  }

  revalidatePath(PATH);
}

export async function updateProduct(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("id"));
  const units = parseJsonArray(formData.get("units"));
  const variants = parseJsonArray(formData.get("variants"));

  const { error } = await supabase.from("products").update(productValues(formData)).eq("id", id);
  if (error) throw new Error(error.message);

  // Đơn vị quy đổi không được bảng nào tham chiếu nên xoá sạch rồi chèn lại;
  // mẫu mã thì product_lots trỏ vào (0020) nên phải upsert theo id.
  const { error: unitsDeleteError } = await supabase.from("product_units").delete().eq("product_id", id);
  if (unitsDeleteError) throw new Error(unitsDeleteError.message);
  if (units.length) {
    const { error: unitsError } = await supabase.from("product_units").insert(
      units.map((u: any) => ({
        product_id: id,
        unit_name: String(u.unit_name),
        conversion_factor: Number(u.conversion_factor),
      }))
    );
    if (unitsError) throw new Error(unitsError.message);
  }

  // Bỏ bớt giá trị thuộc tính là mất mẫu mã tương ứng. Mẫu mã đã có lô hàng
  // thì khoá ngoại của product_lots chặn lại — đúng ý: xoá được thì tồn kho
  // của lô đó thành mồ côi.
  const keptIds = variants.map((v: any) => v.id).filter(Boolean);
  const removed = supabase.from("product_variants").delete().eq("product_id", id);
  const { error: variantDeleteError } = await (keptIds.length
    ? removed.not("id", "in", `(${keptIds.join(",")})`)
    : removed);
  if (variantDeleteError) throw new Error(variantDeleteError.message);

  if (variants.length) {
    const { error: variantsError } = await supabase
      .from("product_variants")
      .upsert(variants.map((v: any) => ({ ...(v.id ? { id: v.id } : {}), ...variantValues(v, id) })));
    if (variantsError) throw new Error(variantsError.message);
  }

  revalidatePath(PATH);
}

export async function toggleProductActive(id: string, active: boolean) {
  const supabase = await createClient();
  const { error } = await supabase.from("products").update({ is_active: active }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath(PATH);
}

// "Cập nhật nhanh" của thanh chọn nhiều dòng. Chỉ có is_active là thứ đáng sửa
// hàng loạt ở màn này (giá bán / danh mục còn tuỳ từng sản phẩm).
export async function bulkSetProductActive(ids: string[], value: string) {
  if (!ids.length) return;
  const supabase = await createClient();
  const { error } = await supabase
    .from("products")
    .update({ is_active: value === "active" })
    .in("id", ids);
  if (error) throw new Error(error.message);
  revalidatePath(PATH);
}

function supplierValues(formData: FormData) {
  return {
    code: String(formData.get("code") ?? "").trim() || null,
    name: String(formData.get("name")).trim(),
    phone: String(formData.get("phone") ?? "").trim() || null,
    type: String(formData.get("type") ?? "san_pham"),
    status: String(formData.get("status") ?? "active"),
    description: String(formData.get("description") ?? "").trim() || null,
    tags: parseJsonArray(formData.get("tags")),
    image_url: String(formData.get("image_url") ?? "").trim() || null,
    bank_name: String(formData.get("bank_name") ?? "").trim() || null,
    bank_account_holder: String(formData.get("bank_account_holder") ?? "").trim() || null,
    bank_account_number: String(formData.get("bank_account_number") ?? "").trim() || null,
    address: String(formData.get("address") ?? "").trim() || null,
  };
}

export async function createSupplier(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("suppliers").insert(supplierValues(formData));
  if (error) throw new Error(error.message);
  revalidatePath(SUPPLIER_PATH);
}

export async function updateSupplier(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("suppliers")
    .update(supplierValues(formData))
    .eq("id", String(formData.get("id")));
  if (error) throw new Error(error.message);
  revalidatePath(SUPPLIER_PATH);
}
