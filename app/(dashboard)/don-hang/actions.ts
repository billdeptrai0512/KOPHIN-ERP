"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ORDER_STATUSES } from "@/lib/orderStatus";
import type { SaveOrderPayload } from "../ban-hang/types";

// Restocks every lot the order consumed and flips status to 'cancelled' — see cancel_order in
// 0006_order_atomic_rpc.sql. Previously 'cancelled' was a valid status value with no code path
// that ever set it, so stock deducted at order creation could never be returned.
export async function cancelOrder(orderId: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_order", { p_order_id: orderId });
  if (error) throw new Error(error.message);

  revalidatePath("/don-hang");
  revalidatePath("/khach-hang");
}

// Moves an order along the shipping pipeline (pending -> ... -> shipped). Status was previously
// only ever set once, at creation, in the ban-hang builder — there was no way to advance an
// order afterward without cancelling and recreating it. 'cancelled' is deliberately excluded:
// it restores stock via cancel_order and must not be reachable from a plain status update.
export async function updateOrderStatus(orderId: string, status: string) {
  if (!ORDER_STATUSES.some((s) => s.slug === status)) {
    throw new Error("Trạng thái không hợp lệ");
  }
  const supabase = await createClient();
  const { data: order, error: fetchError } = await supabase
    .from("orders")
    .select("status")
    .eq("id", orderId)
    .single();
  if (fetchError) throw new Error(fetchError.message);
  if (order.status === "cancelled") {
    throw new Error("Đơn hàng đã huỷ, không thể đổi trạng thái");
  }

  const { error } = await supabase.from("orders").update({ status }).eq("id", orderId);
  if (error) throw new Error(error.message);

  revalidatePath("/don-hang");
}

// Ô trạng thái ngay trên dòng ở /don-hang (StatusSelect) — gom updateOrderStatus
// và cancelOrder lại sau một chữ ký duy nhất vì component đó chỉ biết gọi
// action(status), không phân biệt "huỷ" khỏi mọi trạng thái khác.
export async function setOrderStatus(orderId: string, status: string) {
  if (status === "cancelled") {
    await cancelOrder(orderId);
    return;
  }
  await updateOrderStatus(orderId, status);
}

// "Cập nhật nhanh" của thanh chọn nhiều dòng. Cùng hai chốt chặn như
// updateOrderStatus, nhưng đơn đã huỷ thì *bỏ qua* chứ không ném lỗi: chọn
// nhầm một đơn huỷ trong hai chục đơn mà hỏng cả lượt thì vô lý.
export async function bulkUpdateOrderStatus(ids: string[], status: string) {
  if (!ids.length) return;
  if (!ORDER_STATUSES.some((s) => s.slug === status)) {
    throw new Error("Trạng thái không hợp lệ");
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("orders")
    .update({ status })
    .in("id", ids)
    .neq("status", "cancelled");
  if (error) throw new Error(error.message);

  revalidatePath("/don-hang");
}

// Sửa đơn (kể cả dòng hàng). Cũng chạy trong 1 transaction như lúc tạo đơn —
// update_sales_order (0022) hoàn lại tồn của các dòng cũ rồi phân bổ FIFO lại
// theo dòng mới, nên đơn sửa hụt tồn sẽ rollback chứ không để kho lệch.
// Lỗi trả về bằng { error }: production che mất câu báo lỗi nếu throw (xem saveOrder).
export async function updateOrder(orderId: string, payload: SaveOrderPayload) {
  const supabase = await createClient();

  const { error } = await supabase.rpc("update_sales_order", {
    p_order_id: orderId,
    payload,
  });
  if (error) return { error: error.message };
  // Ghi chú theo dòng nằm ngoài RPC (khỏi sửa hai hàm SQL lớn). Cột chưa có (chưa chạy 0039) thì bỏ qua.
  const line_notes = payload.lines.filter((l) => l.note?.trim()).map((l) => ({ product_id: l.product_id, note: l.note!.trim() }));
  const { error: noteError } = await supabase.from("orders").update({ line_notes }).eq("id", orderId);
  if (noteError && !noteError.message.includes("line_notes")) return { error: noteError.message };

  revalidatePath("/don-hang");
  revalidatePath("/khach-hang");
  revalidatePath("/kho-hang/xuat-nhap-kho");
}

// Gắn/bỏ thẻ ngay trên dòng danh sách, không phải mở modal sửa cả đơn.
export async function setOrderTags(orderId: string, tags: string[]) {
  const clean = [...new Set(tags.map((t) => t.trim()).filter(Boolean))].slice(0, 20);
  const supabase = await createClient();
  const { error } = await supabase.from("orders").update({ tags: clean }).eq("id", orderId);
  if (error) throw new Error(error.message);
  revalidatePath("/don-hang");
}

// Tạo thẻ mới ngay từ dropdown (khách tự đặt tên); màu suy từ tên, đổi ở Cấu hình.
const TAG_COLORS = ["#0f766e", "#2563eb", "#0891b2", "#ea580c", "#16a34a", "#9333ea", "#db2777", "#ca8a04", "#64748b"];
export async function createOrderTag(name: string) {
  const clean = name.trim().slice(0, 40);
  if (!clean) throw new Error("Tên thẻ không được trống");
  const color = TAG_COLORS[[...clean].reduce((h, c) => h + c.charCodeAt(0), 0) % TAG_COLORS.length];
  const supabase = await createClient();
  const { error } = await supabase.from("order_tags").upsert({ name: clean, color }, { onConflict: "name", ignoreDuplicates: true });
  if (error) throw new Error(error.message);
  revalidatePath("/don-hang");
  revalidatePath("/cau-hinh");
  return { name: clean, color };
}
