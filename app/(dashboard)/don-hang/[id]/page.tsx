import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { getOrderFormData } from "../../ban-hang/form-data";
import { OrderDetail } from "./OrderDetail";
import { CopyTrackLink } from "./CopyTrackLink";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const [orderRes, data] = await Promise.all([
    // order_items lấy unit_price/product_id để dựng lại các dòng hàng — xem draftFromOrder.
    supabase
      .from("orders")
      .select("*, customers(name, phone, email), order_items(quantity, unit_price, product_lots(product_id, products(name, unit)))")
      .eq("id", id)
      .maybeSingle(),
    getOrderFormData(),
  ]);
  const order = orderRes.data;
  if (!order) notFound();

  return (
    <div className="space-y-3">
      {/* Dính đầu trang: lướt xuống vẫn thấy mã đơn và trạng thái. */}
      <div className="sticky top-0 z-20 -mx-3 -mt-3 flex items-center gap-3 border-b bg-background px-3 py-2 md:-mx-4 md:-mt-4 md:px-4">
        {/* Điện thoại đã có nút quay lại trên header. */}
        <Link href="/don-hang" aria-label="Quay lại danh sách đơn" className="rounded-lg border bg-card p-1.5 hover:bg-muted max-md:hidden">
          <ChevronLeft className="size-4" />
        </Link>
        <h2 className="text-lg font-semibold">{order.code}</h2>
        <StatusBadge status={order.status} />
        <CopyTrackLink token={order.track_token} code={order.code} />
      </div>
      <OrderDetail
        // Đơn đổi (lưu, đổi trạng thái) thì dựng lại draft.
        key={order.updated_at}
        order={order}
        items={order.order_items ?? []}
        {...data}
      />
    </div>
  );
}
