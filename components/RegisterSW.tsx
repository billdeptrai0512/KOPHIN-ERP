"use client";

import { useEffect } from "react";

// Còn khung nào (từ chỗ chạm trở ra) cuộn được theo trục x/y không. d: quãng ngón tay đi trên trục đó.
function canScroll(el: Element | null, x: boolean, d: number) {
  if (!d) return false;
  for (; el; el = el.parentElement) {
    const page = el === document.documentElement; // trang in, theo dõi đơn: cuộn cả trang
    if (!page && !/auto|scroll/.test(getComputedStyle(el)[x ? "overflowX" : "overflowY"])) continue;
    const pos = x ? el.scrollLeft : el.scrollTop;
    const max = x ? el.scrollWidth - el.clientWidth : el.scrollHeight - el.clientHeight;
    if (d > 0 ? pos > 0 : pos < max - 1) return true;
  }
  return false;
}

export function RegisterSW() {
  useEffect(() => {
    navigator.serviceWorker?.register("/sw.js").catch(() => {});

    // iOS bỏ qua user-scalable=no và vẫn kéo giật cả trang dù đã có overscroll-behavior,
    // nên chặn thẳng: chụm, và vuốt ở chỗ không còn gì để cuộn (header, thanh dưới, mép danh sách).
    let x = 0;
    let y = 0;
    const start = (e: TouchEvent) => ({ clientX: x, clientY: y } = e.touches[0]);
    const move = (e: TouchEvent) => {
      const el = e.target as Element;
      // Đang gõ: để yên cho kéo con trỏ, chọn chữ trong ô.
      if (el === document.activeElement && el.matches("input,textarea")) return;
      const dx = e.touches[0].clientX - x;
      const dy = e.touches[0].clientY - y;
      // Xét cả hai trục: nhích đầu tiên hay lệch ngang, chặn nhầm là mất luôn cú vuốt.
      const scrolls = (!dx && !dy) || canScroll(el, true, dx) || canScroll(el, false, dy);
      if (e.touches.length > 1 || !scrolls) e.preventDefault();
    };
    const pinch = (e: Event) => e.preventDefault(); // sự kiện riêng của Safari

    document.addEventListener("touchstart", start, { passive: true });
    document.addEventListener("touchmove", move, { passive: false });
    document.addEventListener("gesturestart", pinch);
    return () => {
      document.removeEventListener("touchstart", start);
      document.removeEventListener("touchmove", move);
      document.removeEventListener("gesturestart", pinch);
    };
  }, []);
  return null;
}
