"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";

const TRIGGER = 70; // px kéo xuống thì làm mới

// Kéo xuống ở đầu trang rồi thả để tải lại dữ liệu (router.refresh). Chỉ nghe cử chỉ trên <main>;
// việc chặn kéo giật của trình duyệt đã có ở RegisterSW.
export function PullToRefresh() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [pull, setPull] = useState(0);
  const pullRef = useRef(0);

  useEffect(() => {
    const main = document.querySelector("main");
    if (!main) return;
    let startY: number | null = null;
    const set = (n: number) => setPull((pullRef.current = n));
    const start = (e: TouchEvent) => {
      // Đang gõ hoặc đã cuộn xuống thì không phải cú kéo làm mới.
      const inField = (e.target as Element).closest?.("input,textarea,select,[role=dialog]");
      startY = main.scrollTop === 0 && e.touches.length === 1 && !inField ? e.touches[0].clientY : null;
    };
    const move = (e: TouchEvent) => {
      if (startY == null) return;
      const dy = e.touches[0].clientY - startY;
      if (dy < 0) return (startY = null);
      set(Math.min(dy / 2, 100));
    };
    const end = () => {
      if (startY != null && pullRef.current * 2 >= TRIGGER) startTransition(() => router.refresh());
      startY = null;
      set(0);
    };
    main.addEventListener("touchstart", start, { passive: true });
    main.addEventListener("touchmove", move, { passive: true });
    main.addEventListener("touchend", end);
    main.addEventListener("touchcancel", end);
    return () => {
      main.removeEventListener("touchstart", start);
      main.removeEventListener("touchmove", move);
      main.removeEventListener("touchend", end);
      main.removeEventListener("touchcancel", end);
    };
  }, [router]);

  if (!pull && !pending) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-14 z-50 flex justify-center md:hidden" style={{ transform: `translateY(${pending ? 24 : pull}px)` }}>
      <span className="rounded-full border bg-card p-2 shadow">
        <RefreshCw className={`size-4 ${pending ? "animate-spin" : ""}`} style={pending ? undefined : { transform: `rotate(${pull * 4}deg)` }} />
      </span>
    </div>
  );
}
