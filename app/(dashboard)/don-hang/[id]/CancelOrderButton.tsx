"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { cancelOrder } from "../actions";

export function CancelOrderButton({ orderId }: { orderId: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onClick() {
    if (!window.confirm("Huỷ đơn hàng này và hoàn lại tồn kho đã xuất?")) return;
    setError(null);
    startTransition(async () => {
      try {
        await cancelOrder(orderId);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Có lỗi xảy ra");
      }
    });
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
