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
  redirect("/cau-hinh?saved=1");
}
