"use client";

import Form from "next/form";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

// Ô "Mã / Ghi chú" của Pancake. Form GET qua next/form: submit là điều hướng
// phía client (không tải lại cả trang), searchParams của trang tự nhận `q`.
// `hidden` giữ lại các tham số khác (tab/trạng thái) để tìm kiếm không làm
// văng người dùng về tab mặc định.
//
// Icon kính lúp là <button type="submit"> chứ không phải icon trang trí: trước
// đó form không có nút submit nào nên người dùng chuột không có cách nào tìm
// kiếm (Enter thì vẫn chạy nhờ implicit submission).
export function SearchBox({
  action,
  hidden = {},
  defaultValue = "",
  placeholder = "Mã / Ghi chú",
}: {
  action: string;
  hidden?: Record<string, string>;
  defaultValue?: string;
  placeholder?: string;
}) {
  return (
    <Form action={action} className="relative w-full md:max-w-xs">
      {Object.entries(hidden)
        .filter(([, v]) => v)
        .map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
      <button
        type="submit"
        aria-label="Tìm kiếm"
        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground/50 transition-colors hover:text-foreground"
      >
        <Search className="size-4" />
      </button>
      <Input
        name="q"
        defaultValue={defaultValue}
        // Xoá hết chữ thì tự về tất cả, khỏi bấm Enter thêm lần nữa.
        onChange={(e) => {
          if (!e.target.value && defaultValue) e.target.form?.requestSubmit();
        }} placeholder={placeholder}
        className="h-9 pl-8 max-md:h-10 max-md:placeholder:text-sm"
      />
    </Form>
  );
}
