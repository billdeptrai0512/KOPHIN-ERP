"use client";

import { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";

// Đưa nội dung của trang vào khoảng trống giữa logo và chuông trên header mobile
// (#topbar-slot trong AppTopbar). Header nằm ở layout nên trang không render
// thẳng vào đó được.
export function TopbarSlot({ children }: { children: React.ReactNode }) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  // Layout effect: gắn trước khi trình duyệt vẽ, điều hướng client không bị chớp
  // header trống. (Lần tải đầu SSR vẫn trống tới lúc hydrate — portal không SSR được.)
  // eslint-disable-next-line react-hooks/set-state-in-effect -- chỉ tìm node DOM sau mount
  useLayoutEffect(() => setEl(document.getElementById("topbar-slot")), []);
  return el ? createPortal(children, el) : null;
}
