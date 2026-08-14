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
import {
  draftFromOrder,
  type Draft,
  type OrderProduct,
  type StaffOption,
} from "../ban-hang/types";
import type { CustomerPick } from "@/lib/customer-picks";

// Bấm vào dòng đơn là mở lại đúng form bán hàng với dữ liệu đơn đó (giống
// Pancake) thay vì sang một trang chi tiết chỉ để xem. Dialog của Radix chỉ
// mount DialogContent lúc mở nên bọc từng dòng không dựng sẵn N cái form.
export function OrderEditDialog({
  order,
  items,
  products,
  staff,
  customers,
  defaultOpen,
  children,
}: {
  order: Record<string, any>;
  items: Record<string, any>[];
  products: OrderProduct[];
  staff: StaffOption[];
  customers: CustomerPick[];
  // Trang chi tiết /don-hang/[id] cũ đã bị xoá — chỗ nào từng link tới đó (Tổng
  // quan, truy vết lô) giờ trỏ /don-hang?order=<id>, dòng khớp id bung sẵn modal.
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(!!defaultOpen);
  const [draft, setDraft] = useState<Draft | null>(defaultOpen ? draftFromOrder(order, items) : null);

  // Dựng draft lúc mở, và dựng lại mỗi lần mở để bỏ các sửa đổi dở dang của
  // lần trước nếu người dùng đóng modal mà không lưu.
  function onOpenChange(next: boolean) {
    if (next) setDraft(draftFromOrder(order, items));
    setOpen(next);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-h-[92vh] max-w-[min(1400px,95vw)] overflow-y-auto bg-muted gap-0 p-0 sm:max-w-[min(1400px,95vw)]">
        <DialogHeader className="border-b bg-card px-4 py-3">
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
