"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { guard } from "@/lib/action-result";
import { parseJsonArray } from "@/lib/utils";
import { assertNoDuplicate, assertPositiveQty } from "@/lib/lines";

const PATH = "/san-xuat/dinh-muc";

// ponytail: "Đồng bộ định mức cho tất cả mẫu mã" applies one shared material
// list + cost figures to every selected product/mẫu mã — there's no
// per-variant BOM table to diverge into, so this is the only mode.
async function createBomRaw(formData: FormData) {
  const supabase = await createClient();
  // Nhiều mẫu mã của cùng một sản phẩm dùng chung định mức (boms không có cột mẫu mã):
  // gộp theo product_id, không thì upsert trùng khoá làm cả lệnh lỗi.
  const products = [...new Map(parseJsonArray(formData.get("products")).map((p) => [String(p.product_id), p])).values()];
  const materialLines = parseJsonArray(formData.get("material_lines"));
  if (!products.length) throw new Error("Chưa chọn sản phẩm nào");
  if (!materialLines.length) throw new Error("Chưa có nguyên phụ liệu nào trong định mức");
  // Kiểm hết trước khi ghi gì: chi phí sản phẩm được cập nhật ngay bên dưới.
  assertPositiveQty(materialLines, "qty_per_unit");
  assertNoDuplicate(materialLines, (l) => String(l.material_id));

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

  const rows = products.flatMap((p) =>
    materialLines.map((l) => ({
      product_id: String(p.product_id),
      material_id: String(l.material_id),
      qty_per_unit: Number(l.qty_per_unit),
    }))
  );
  const { error } = await supabase.from("boms").upsert(rows, { onConflict: "product_id,material_id" });
  if (error) throw new Error(error.message);

  revalidatePath(PATH);
}

// Danh sách gom theo mẫu mã sản phẩm nên nút xoá bỏ cả định mức của sản phẩm
// đó, không phải từng dòng NPL — sửa từng dòng thì mở lại dialog.
export async function deleteBomForProduct(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("boms")
    .delete()
    .eq("product_id", String(formData.get("product_id")));
  if (error) throw new Error(error.message);
  revalidatePath(PATH);
}

export async function createBom(formData: FormData) {
  return guard(() => createBomRaw(formData));
}
