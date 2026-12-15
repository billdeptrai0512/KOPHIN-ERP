"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { SaveOrderPayload } from "./types";

// Customer upsert, FIFO lot allocation, and stock deduction all happen inside the
// create_sales_order Postgres function (0006_order_atomic_rpc.sql) so the whole write is one
// transaction with row locks on product_lots — no TOCTOU window for two concurrent orders to
// oversell the same lot, and no partial state if a later insert fails.
//
// Trả về {id, code} thay vì redirect thẳng sang trang chi tiết (đã xoá) — nơi
// gọi tự quyết định báo thành công kiểu gì (toast) rồi điều hướng.
export async function saveOrder(payload: SaveOrderPayload) {
  const supabase = await createClient();

  const { data, error } = await supabase.rpc("create_sales_order", { payload }).single();
  if (error) throw new Error(error.message);
  const created = data as { id: string; code: string };
  // Ghi chú theo dòng nằm ngoài RPC (khỏi sửa hai hàm SQL lớn). Cột chưa có (chưa chạy 0039) thì bỏ qua.
  const line_notes = payload.lines.filter((l) => l.note?.trim()).map((l) => ({ product_id: l.product_id, note: l.note!.trim() }));
  const { error: noteError } = await supabase.from("orders").update({ line_notes }).eq("id", created.id);
  if (noteError && !noteError.message.includes("line_notes")) throw new Error(noteError.message);

  revalidatePath("/don-hang");
  revalidatePath("/khach-hang");
  return created;
}
