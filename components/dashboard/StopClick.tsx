"use client";

// Nút hành động nằm trong dòng bấm-để-mở-modal: chặn click nổi lên <tr>, không
// thì bấm Xoá là vừa xoá vừa mở modal chi tiết.
export function StopClick({ children }: { children: React.ReactNode }) {
  return <span onClick={(e) => e.stopPropagation()}>{children}</span>;
}
