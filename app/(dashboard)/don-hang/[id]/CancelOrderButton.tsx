"use client";

import { Button } from "@/components/ui/button";
import { useServerAction } from "@/components/dashboard/useServerAction";
import { cancelOrder } from "../actions";

export function CancelOrderButton({ orderId }: { orderId: string }) {
  const { pending, error, run } = useServerAction();

  function onClick() {
    if (!window.confirm("Huỷ đơn hàng này và hoàn lại tồn kho đã xuất?")) return;
    run(() => cancelOrder(orderId));
  }

  return (
    <div className="flex items-center gap-2">
      <Button type="button" variant="outline" disabled={pending} onClick={onClick}>
        {pending ? "Đang huỷ..." : "Huỷ đơn"}
      </Button>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
