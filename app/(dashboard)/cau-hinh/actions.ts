"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { BANKS } from "@/lib/bank";

export async function saveBankSettings(form: FormData) {
  const bin = String(form.get("bank_bin") ?? "");
  const account = String(form.get("bank_account") ?? "").replace(/\s/g, "");
  // Tên chủ tài khoản in hoa, bỏ dấu — đúng cách app ngân hàng hiển thị.
  const name = String(form.get("bank_account_name") ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "D")
    .toUpperCase()
    .trim();

  if (bin && !BANKS.some((b) => b.bin === bin)) throw new Error("Ngân hàng không hợp lệ");
  if (account && !/^[0-9A-Za-z]{4,30}$/.test(account)) throw new Error("Số tài khoản không hợp lệ");

  const supabase = await createClient();
  const { error } = await supabase
    .from("app_settings")
    .upsert({ id: 1, bank_bin: bin || null, bank_account: account || null, bank_account_name: name || null, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);

  revalidatePath("/cau-hinh");
  redirect("/cau-hinh?saved=bank");
}

// Mẫu in: thông tin cửa hàng ở đầu hoá đơn / phiếu giao hàng (cột từ 0037).
export async function saveShopSettings(form: FormData) {
  const text = (k: string) => String(form.get(k) ?? "").trim() || null;
  const supabase = await createClient();
  const { error } = await supabase
    .from("app_settings")
    .update({
      shop_name: text("shop_name"),
      shop_address: text("shop_address"),
      shop_phone: text("shop_phone"),
      invoice_footer: text("invoice_footer"),
      // Chỉ gửi khi form có ô (cột 0048 đã tồn tại).
      ...(form.has("shop_tax_code") && { shop_tax_code: text("shop_tax_code"), shop_logo_url: text("shop_logo_url") }),
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1);
  if (error) throw new Error(error.message);
  revalidatePath("/cau-hinh");
  redirect("/cau-hinh?saved=shop");
}

// Thuế GTGT (cột từ 0042): tỷ lệ % và có tính trên phí vận chuyển hay không.
export async function saveVatSettings(form: FormData) {
  const rate = Number(form.get("vat_rate"));
  if (!(rate >= 0 && rate <= 100)) throw new Error("Thuế suất phải từ 0 đến 100");
  const { error } = await (await createClient())
    .from("app_settings")
    .update({ vat_rate: rate, vat_on_shipping: form.get("vat_on_shipping") === "on" })
    .eq("id", 1);
  if (error) throw new Error(error.message);
  revalidatePath("/cau-hinh");
  redirect("/cau-hinh?saved=vat");
}

// Kho hàng: thêm / đổi tên. ponytail: chưa cho xoá — phiếu nhập/xuất và lệnh
// sản xuất trỏ tới kho (khoá ngoại); cần thì làm "ngừng dùng" thay vì xoá.
export async function saveWarehouse(form: FormData) {
  const id = String(form.get("id") ?? "");
  const name = String(form.get("name") ?? "").trim();
  if (!name) throw new Error("Tên kho không được trống");
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("warehouses").update({ name }).eq("id", id)
    : await supabase.from("warehouses").insert({ name });
  if (error) throw new Error(error.message);
  revalidatePath("/cau-hinh");
}

// Đơn vị vận chuyển: mỗi dòng một tên (cột từ 0039). Đơn cũ giữ tên đã lưu.
export async function saveShippingUnits(form: FormData) {
  const units = [...new Set(String(form.get("units") ?? "").split("\n").map((u) => u.trim().slice(0, 40)).filter(Boolean))];
  if (!units.length) throw new Error("Cần ít nhất một đơn vị vận chuyển");
  const supabase = await createClient();
  const { error } = await supabase.from("app_settings").update({ shipping_units: units, updated_at: new Date().toISOString() }).eq("id", 1);
  if (error) throw new Error(error.message);
  revalidatePath("/cau-hinh");
  revalidatePath("/don-hang");
  revalidatePath("/ban-hang");
  redirect("/cau-hinh?saved=ship");
}

// Thẻ đơn hàng: thêm / đổi màu / xoá. Xoá thì trigger 0038 gỡ thẻ khỏi các đơn.
export async function saveOrderTag(form: FormData) {
  const name = String(form.get("name") ?? "").trim().slice(0, 40);
  const color = String(form.get("color") ?? "");
  if (!name) throw new Error("Tên thẻ không được trống");
  if (!/^#[0-9a-f]{6}$/i.test(color)) throw new Error("Màu không hợp lệ");
  const supabase = await createClient();
  const { error } = await supabase.from("order_tags").upsert({ name, color }, { onConflict: "name" });
  if (error) throw new Error(error.message);
  revalidatePath("/cau-hinh");
  revalidatePath("/don-hang");
}

export async function deleteOrderTag(form: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("order_tags").delete().eq("name", String(form.get("name") ?? ""));
  if (error) throw new Error(error.message);
  revalidatePath("/cau-hinh");
  revalidatePath("/don-hang");
}
