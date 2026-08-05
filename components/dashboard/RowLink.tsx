"use client";

import Link from "next/link";

// Link nằm trong một dòng bảng vốn đã là trigger mở modal: chặn bubble để bấm
// vào link chỉ chuyển trang chứ không bung modal kèm theo. Phải là client
// component riêng vì trang danh sách là server component, không truyền được
// event handler xuống.
export function RowLink({
  href,
  children,
  className,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Link href={href} className={className} onClick={(e) => e.stopPropagation()}>
      {children}
    </Link>
  );
}
