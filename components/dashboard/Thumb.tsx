// "use client" là bắt buộc, không phải cho tiện: Thumb được đặt trong prop
// `trigger` của MaterialFormDialog — tức một React element do Server Component
// tạo rồi truyền vào Client Component, và Radix bọc trigger đó bằng Slot. Nếu
// Thumb là Server Component, Slot nhận phải node chưa resolve và server render
// nổ "Primitive.button failed to slot onto its children" (client render thì
// vẫn qua, nên lỗi chỉ hiện khi load thẳng URL).
"use client";

import { useState } from "react";
import { ImageIcon } from "lucide-react";

// Ảnh NPL/mẫu mã là URL tự dán (xem 0018), không qua Supabase Storage — nên
// dùng thẳng <img> thay vì next/image để khỏi phải khai báo remotePatterns cho
// mọi host xưởng đang lưu ảnh.
export function Thumb({ src, alt }: { src?: string | null; alt?: string }) {
  // URL dán tay có thể chết → hiện ô trống như chưa có ảnh, thay vì chữ alt tràn ô.
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return (
      <span className="inline-flex size-8 items-center justify-center rounded border bg-muted text-muted-foreground">
        <ImageIcon className="size-4" />
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt ?? ""}
      onError={() => setBroken(true)}
      // Ảnh từ HTML server có thể hỏng trước khi hydrate (onError đã lỡ) → kiểm lúc gắn.
      ref={(el) => {
        if (el?.complete && !el.naturalWidth) setBroken(true);
      }}
      className="size-8 rounded border object-cover"
    />
  );
}
