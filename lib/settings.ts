import { createClient } from "@/lib/supabase/server";
import type { BankSettings } from "@/lib/bank";

export type AppSettings = BankSettings & {
  shop_name?: string | null;
  shop_address?: string | null;
  shop_phone?: string | null;
  invoice_footer?: string | null;
};

// select("*") chứ không liệt kê cột: cột của migration chưa chạy (0037) chỉ
// thiếu đi, không làm hỏng cả truy vấn.
export async function getSettings(): Promise<AppSettings | null> {
  const { data } = await (await createClient()).from("app_settings").select("*").eq("id", 1).maybeSingle();
  return data;
}
