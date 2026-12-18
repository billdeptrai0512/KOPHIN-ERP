import { createClient } from "@/lib/supabase/server";
import type { BankSettings } from "@/lib/bank";

// Đơn vị VC do khách cấu hình (app_settings.shipping_units); orders.shipping_unit lưu thẳng tên.
export const DEFAULT_SHIPPING_UNITS = ["Tự giao", "GHN", "SPX"];

export type AppSettings = BankSettings & {
  shop_name?: string | null;
  shop_address?: string | null;
  shop_phone?: string | null;
  shop_tax_code?: string | null;
  shop_logo_url?: string | null;
  invoice_footer?: string | null;
  shipping_units?: string[] | null;
  vat_rate?: number | null;
  vat_on_shipping?: boolean | null;
};

// select("*") chứ không liệt kê cột: cột của migration chưa chạy (0037) chỉ
// thiếu đi, không làm hỏng cả truy vấn.
export async function getSettings(): Promise<AppSettings | null> {
  const { data } = await (await createClient()).from("app_settings").select("*").eq("id", 1).maybeSingle();
  return data;
}

// Chưa cấu hình thì dùng danh sách mặc định.
export async function getShippingUnits(): Promise<string[]> {
  const s = await getSettings();
  return s?.shipping_units?.length ? s.shipping_units : DEFAULT_SHIPPING_UNITS;
}

// Thuế GTGT do khách cấu hình (cột từ 0042): mặc định 8%, không tính trên phí vận chuyển.
export type Vat = { rate: number; onShipping: boolean };
export async function getVat(): Promise<Vat> {
  const s = await getSettings();
  return { rate: Number(s?.vat_rate ?? 8), onShipping: !!s?.vat_on_shipping };
}
