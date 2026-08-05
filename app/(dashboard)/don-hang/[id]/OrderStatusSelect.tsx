"use client";

import { useState, useTransition } from "react";
import { ORDER_STATUSES } from "@/lib/orderStatus";
import { updateOrderStatus } from "../actions";

export function OrderStatusSelect({ orderId, status }: { orderId: string; status: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onChange(next: string) {
    if (next === status) return;
    setError(null);
    startTransition(async () => {
      try {
        await updateOrderStatus(orderId, next);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Có lỗi xảy ra");
      }
    });
  }

  return (
    <div className="flex items-center gap-2">
      <select
        className="h-8 rounded-full border bg-muted px-2.5 text-xs font-medium disabled:opacity-60"
        value={status}
        disabled={pending}
        onChange={(e) => onChange(e.target.value)}
      >
        {ORDER_STATUSES.map((s) => (
          <option key={s.slug} value={s.slug}>
            {s.label}
          </option>
        ))}
      </select>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
