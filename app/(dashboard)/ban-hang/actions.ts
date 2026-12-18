"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { normPhone } from "@/lib/format";
import type { SaveOrderPayload } from "./types";

// Customer upsert, FIFO lot allocation, and stock deduction all happen inside the
// create_sales_order Postgres function (0006_order_atomic_rpc.sql) so the whole write is one
// transaction with row locks on product_lots — no TOCTOU window for two concurrent orders to
// oversell the same lot, and no partial state if a later insert fails.
//
// Trả về {id, code} thay vì redirect thẳng sang trang chi tiết (đã xoá) — nơi
// gọi tự quyết định báo thành công kiểu gì (toast) rồi điều hướng.
// Lỗi trả về bằng { error } chứ không throw: bản production của Next che mất câu
// báo lỗi của mọi thứ server action ném ra, người dùng không biết sai ở đâu.
export async function saveOrder(input: SaveOrderPayload) {
  const supabase = await createClient();
  const payload = { ...input, customerPhone: normPhone(input.customerPhone), recipientPhone: normPhone(input.recipientPhone) };

  const { data, error } = await supabase.rpc("create_sales_order", { payload }).single();
  if (error) return { error: error.message };
  const created = data as { id: string; code: string };
  // Ghi chú theo dòng nằm ngoài RPC (khỏi sửa hai hàm SQL lớn).
  const line_notes = payload.lines.filter((l) => l.note?.trim()).map((l) => ({ product_id: l.product_id, variant_id: l.variant_id ?? undefined, note: l.note!.trim() }));
  const { error: noteError } = await supabase.from("orders").update({ line_notes }).eq("id", created.id);
  // Đơn đã tạo xong: báo lỗi ở đây sẽ khiến người dùng lưu lại và ra đơn trùng.
  if (noteError) console.error("line_notes", created.id, noteError.message);

  revalidatePath("/don-hang");
  revalidatePath("/khach-hang");
  return { code: created.code };
}
