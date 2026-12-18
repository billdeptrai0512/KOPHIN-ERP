"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { OrderForm } from "../../ban-hang/OrderForm";
import { draftFromOrder, type OrderProduct, type StaffOption } from "../../ban-hang/types";
import type { Vat } from "@/lib/settings";
import type { CustomerPick } from "@/lib/customer-picks";
import { toast } from "@/lib/toast";
import { backOr } from "@/lib/back";

export function OrderDetail({
  order,
  items,
  products,
  staff,
  customers,
  shippingUnits,
  vat,
}: {
  order: Record<string, any>;
  items: Record<string, any>[];
  products: OrderProduct[];
  staff: StaffOption[];
  customers: CustomerPick[];
  shippingUnits: string[];
  vat: Vat;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState(() => draftFromOrder(order, items, products));

  // Tồn hiện tại đã trừ phần đơn này đang giữ; cộng lại, không thì sửa đơn bị báo vượt tồn oan.
  const available = products.map((p) => ({
    ...p,
    stock: items.reduce(
      (sum, it) =>
        it.product_lots?.product_id === p.id && (!p.variant_id || !it.product_variant_id || it.product_variant_id === p.variant_id)
          ? sum + Number(it.quantity)
          : sum,
      p.stock
    ),
  }));

  return (
    <OrderForm
      draft={draft}
      onChange={setDraft}
      products={available}
      staff={staff}
      customers={customers}
      shippingUnits={shippingUnits}
      vat={vat}
      orderId={order.id}
      currentStatus={order.status}
      onSaved={() => {
        toast("Thành công", `Đã lưu đơn ${order.code}`);
        backOr(router, "/don-hang");
      }}
    />
  );
}
