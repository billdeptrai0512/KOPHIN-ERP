"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { guard } from "@/lib/action-result";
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

// Định mức: thay cả bộ NPL của sản phẩm (xoá rồi chèn lại, giống đơn vị quy đổi).
// Không có trường "bom" (form cũ) thì để yên.
async function saveBom(supabase: Awaited<ReturnType<typeof createClient>>, productId: string, formData: FormData) {
  if (formData.get("bom") == null) return;
  const bom = parseJsonArray(formData.get("bom")) as { material_id: string; qty_per_unit: string }[];
  const { error: delError } = await supabase.from("boms").delete().eq("product_id", productId);
  if (delError) throw new Error(delError.message);
  if (!bom.length) return;
  const { error } = await supabase
    .from("boms")
    .insert(bom.map((b) => ({ product_id: productId, material_id: b.material_id, qty_per_unit: Number(b.qty_per_unit) })));
  if (error) throw new Error(error.message);
}

// ponytail: non-atomic multi-step writes (product -> units -> variants), same
// ceiling noted in ban-hang/actions.ts — move to an RPC if partial failures
// under concurrent creation become a real problem.
async function createProductRaw(formData: FormData) {
  const supabase = await createClient();
  const units = parseJsonArray(formData.get("units"));
  const variants = parseJsonArray(formData.get("variants"));

  const { data: product, error } = await supabase
    .from("products")
    .insert(productValues(formData))
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  await saveBom(supabase, product.id, formData);

  if (units.length) {
    const { error: unitsError } = await supabase.from("product_units").insert(
      units.map((u) => ({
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
      .insert(variants.map((v) => variantValues(v, product.id)));
    if (variantsError) throw new Error(variantsError.message);
  }

  revalidatePath(PATH);
  revalidatePath("/san-xuat/dinh-muc");
}

async function updateProductRaw(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("id"));
  const units = parseJsonArray(formData.get("units"));
  const variants = parseJsonArray(formData.get("variants"));

  const { error } = await supabase.from("products").update(productValues(formData)).eq("id", id);
  if (error) throw new Error(error.message);

  await saveBom(supabase, id, formData);

  // Đơn vị quy đổi không được bảng nào tham chiếu nên xoá sạch rồi chèn lại;
  // mẫu mã thì product_lots trỏ vào (0020) nên phải upsert theo id.
  const { error: unitsDeleteError } = await supabase.from("product_units").delete().eq("product_id", id);
  if (unitsDeleteError) throw new Error(unitsDeleteError.message);
  if (units.length) {
    const { error: unitsError } = await supabase.from("product_units").insert(
      units.map((u) => ({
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
  const keptIds = variants.map((v) => v.id).filter(Boolean);
  const removed = supabase.from("product_variants").delete().eq("product_id", id);
  const { error: variantDeleteError } = await (keptIds.length
    ? removed.not("id", "in", `(${keptIds.join(",")})`)
    : removed);
  if (variantDeleteError) throw new Error(variantDeleteError.message);

  if (variants.length) {
    const { error: variantsError } = await supabase
      .from("product_variants")
      .upsert(variants.map((v) => ({ ...(v.id ? { id: v.id } : {}), ...variantValues(v, id) })));
    if (variantsError) throw new Error(variantsError.message);
  }

  revalidatePath(PATH);
  revalidatePath("/san-xuat/dinh-muc");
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

async function createSupplierRaw(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("suppliers").insert(supplierValues(formData));
  if (error) throw new Error(error.message);
  revalidatePath(SUPPLIER_PATH);
}

async function updateSupplierRaw(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("suppliers")
    .update(supplierValues(formData))
    .eq("id", String(formData.get("id")));
  if (error) throw new Error(error.message);
  revalidatePath(SUPPLIER_PATH);
}

export type SupplierDetail = {
  debts: {
    code: string;
    name: string;
    kind: string;
    total: number;
    paid: number;
    due_date: string | null;
    status: string;
  }[];
  debtSummary: { receivable: number; payable: number; total: number };
  payments: {
    id: string;
    code: string;
    paid_at: string;
    direction: string;
    amount: number;
    note: string | null;
    debtCode: string;
  }[];
};

// Modal hồ sơ nhà cung cấp tải công nợ lúc mở, giống getCustomerDetail bên
// khách hàng — "Lịch sử công nợ" là các phiếu thu/chi đã nối vào công nợ của
// nhà cung cấp này qua payments.debt_id (0027); payments chưa có supplier_id
// riêng nên phải đi qua debts trước.
export async function getSupplierDetail(id: string): Promise<SupplierDetail> {
  const supabase = await createClient();

  const { data: debts } = await supabase
    .from("debts")
    .select("*")
    .eq("supplier_id", id)
    .order("created_at", { ascending: false });

  const debtIds = (debts ?? []).map((d) => d.id);
  const { data: payments } = debtIds.length
    ? await supabase
        .from("payments")
        .select("id, code, paid_at, direction, amount, note, debts(code)")
        .in("debt_id", debtIds)
        .order("paid_at", { ascending: false })
    : { data: [] };

  const active = (debts ?? []).filter((d) => d.status !== "da_huy");
  const sumOutstanding = (kind: string) =>
    active
      .filter((d) => d.kind === kind)
      .reduce((s, d) => s + Number(d.total_amount) - Number(d.paid_amount), 0);
  const receivable = sumOutstanding("phai_thu");
  const payable = sumOutstanding("phai_tra");

  return {
    debts: (debts ?? []).map((d) => ({
      code: d.code,
      name: d.name,
      kind: d.kind,
      total: Number(d.total_amount),
      paid: Number(d.paid_amount),
      due_date: d.due_date,
      status: d.status,
    })),
    debtSummary: { receivable, payable, total: receivable + payable },
    payments: (payments ?? []).map((p) => ({
      id: p.id,
      code: p.code,
      paid_at: p.paid_at,
      direction: p.direction,
      amount: Number(p.amount),
      note: p.note,
      debtCode: p.debts?.code ?? "—",
    })),
  };
}

export async function createProduct(formData: FormData) {
  return guard(() => createProductRaw(formData));
}

export async function updateProduct(formData: FormData) {
  return guard(() => updateProductRaw(formData));
}

export async function createSupplier(formData: FormData) {
  return guard(() => createSupplierRaw(formData));
}

export async function updateSupplier(formData: FormData) {
  return guard(() => updateSupplierRaw(formData));
}
