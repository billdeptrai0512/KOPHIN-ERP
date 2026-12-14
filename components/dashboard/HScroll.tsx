"use client";

import { useEffect, useRef } from "react";

// Hàng cuộn ngang đã ẩn thanh cuộn: chuột thường chỉ có bánh xe dọc, nên đổi
// deltaY thành cuộn ngang. Tới mép rồi thì để trang cuộn dọc như bình thường.
export function HScroll(props: React.ComponentProps<"div">) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; // touchpad đã cuộn ngang sẵn
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 0) return;
      const atEdge = e.deltaY < 0 ? el.scrollLeft <= 0 : el.scrollLeft >= max - 1;
      if (atEdge) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);
  return <div ref={ref} {...props} />;
}
