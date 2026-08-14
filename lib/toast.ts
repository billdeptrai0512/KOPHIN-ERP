"use client";

export type ToastMsg = {
  id: number;
  title: string;
  description?: string;
  variant: "success" | "error";
};

// ponytail: module state + subscriber list, không Context — toast() phải gọi
// được từ bất cứ đâu (server action callback, sự kiện ngoài React), không
// riêng trong cây có Provider.
let toasts: ToastMsg[] = [];
let listeners: (() => void)[] = [];
let nextId = 1;

function emit() {
  for (const l of listeners) l();
}

export function toast(title: string, description?: string, variant: ToastMsg["variant"] = "success") {
  toasts = [...toasts, { id: nextId++, title, description, variant }];
  emit();
}

export function dismissToast(id: number) {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

export function subscribeToasts(listener: () => void) {
  listeners.push(listener);
  return () => {
    listeners = listeners.filter((l) => l !== listener);
  };
}

export function getToasts() {
  return toasts;
}
