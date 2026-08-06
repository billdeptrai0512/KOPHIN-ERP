"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { OrderForm } from "../ban-hang/OrderForm";
import { draftFromOrder, type Draft } from "../ban-hang/types";
import type { CustomerPick } from "@/lib/customer-picks";

type Product = {
  id: string;
  code: string;
  name: string;
  unit: string;
  sale_price: number | null;
  allow_negative_stock: boolean;
  stock: number;
};
type Staff = { id: string; email: string | null };

// Bấm vào dòng đơn là mở lại đúng form bán hàng với dữ liệu đơn đó (giống
// Pancake) thay vì sang một trang chi tiết chỉ để xem. Dialog của Radix chỉ
// mount DialogContent lúc mở nên bọc từng dòng không dựng sẵn N cái form.
export function OrderEditDialog({
  order,
  items,
  products,
  staff,
  customers,
  children,
}: {
  order: Record<string, any>;
  items: Record<string, any>[];
  products: Product[];
  staff: Staff[];
  customers: CustomerPick[];
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);

  // Dựng draft lúc mở, và dựng lại mỗi lần mở để bỏ các sửa đổi dở dang của
  // lần trước nếu người dùng đóng modal mà không lưu.
  function onOpenChange(next: boolean) {
    if (next) setDraft(draftFromOrder(order, items));
    setOpen(next);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-h-[92vh] max-w-[min(1400px,95vw)] overflow-y-auto p-0 sm:max-w-[min(1400px,95vw)]">
        <DialogHeader className="border-b px-4 py-3">
          <DialogTitle className="flex items-center gap-3">
            {order.code}
            <StatusBadge status={order.status} />
          </DialogTitle>
        </DialogHeader>
        {draft && (
          <div className="px-4 pt-4">
            <OrderForm
              draft={draft}
              onChange={setDraft}
              products={products}
              staff={staff}
              customers={customers}
              orderId={order.id}
              currentStatus={order.status}
              onSaved={() => setOpen(false)}
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
