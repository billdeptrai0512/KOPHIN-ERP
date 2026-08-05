"use client";

import { cn } from "@/lib/utils";
import { ORDER_STATUSES } from "@/lib/orderStatus";
import { statusClass } from "@/components/dashboard/StatusBadge";
import { useServerAction } from "@/components/dashboard/useServerAction";
import { updateOrderStatus } from "../actions";

export function OrderStatusSelect({ orderId, status }: { orderId: string; status: string }) {
  const { pending, error, run } = useServerAction();

  function onChange(next: string) {
    if (next === status) return;
    run(() => updateOrderStatus(orderId, next));
  }

  return (
    <div className="flex items-center gap-2">
      <select
        className={cn(
          "h-8 rounded-full border-0 px-2.5 text-xs font-medium disabled:opacity-60",
          statusClass(status)
        )}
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
