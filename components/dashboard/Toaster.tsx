"use client";

import { useSyncExternalStore } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import {
  ToastProvider,
  ToastViewport,
  ToastRoot,
  ToastTitle,
  ToastDescription,
  ToastClose,
} from "@/components/ui/toast";
import { dismissToast, getToasts, subscribeToasts } from "@/lib/toast";

// Mount một lần ở layout — mọi toast() gọi từ đâu trong dashboard cũng render
// ra đây, giống Pancake báo "Cập nhật thành công đơn hàng ..." mà không rời
// trang đang xem.
export function Toaster() {
  const toasts = useSyncExternalStore(subscribeToasts, getToasts, getToasts);

  return (
    <ToastProvider duration={3500}>
      {toasts.map((t) => (
        <ToastRoot key={t.id} onOpenChange={(open) => !open && dismissToast(t.id)}>
          {t.variant === "error" ? (
            <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
          )}
          <div className="min-w-0 flex-1">
            <ToastTitle>{t.title}</ToastTitle>
            {t.description && <ToastDescription>{t.description}</ToastDescription>}
          </div>
          <ToastClose>×</ToastClose>
        </ToastRoot>
      ))}
      <ToastViewport />
    </ToastProvider>
  );
}
