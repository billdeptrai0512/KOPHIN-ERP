"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// Restocks every lot the order consumed and flips status to 'cancelled' — see cancel_order in
// 0006_order_atomic_rpc.sql. Previously 'cancelled' was a valid status value with no code path
// that ever set it, so stock deducted at order creation could never be returned.
export async function cancelOrder(orderId: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_order", { p_order_id: orderId });
  if (error) throw new Error(error.message);

  revalidatePath(`/don-hang/${orderId}`);
  revalidatePath("/don-hang");
  revalidatePath("/khach-hang");
}
