"use client";

import { useEffect } from "react";

export function RegisterSW() {
  useEffect(() => {
    navigator.serviceWorker?.register("/sw.js").catch(() => {});
    // iOS bỏ qua user-scalable=no; chặn thẳng cử chỉ chụm (sự kiện riêng của Safari).
    const stop = (e: Event) => e.preventDefault();
    document.addEventListener("gesturestart", stop);
    return () => document.removeEventListener("gesturestart", stop);
  }, []);
  return null;
}
