"use client";

import { useTransition } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

// slug trùng tên với Pill của FilterPills nên danh sách trạng thái của một
// trang dùng thẳng được cho cả hai, khỏi map lại.
export type StatusOption = { slug: string; label: string; cls: string };

// Ô trạng thái trong bảng, theo Pancake: nút đặc màu theo trạng thái, chữ căn
// trái, mũi tên bên phải, đổi được ngay tại dòng.
// ponytail: <select> thường thay vì dropdown tự dựng — có sẵn bàn phím, a11y,
// và menu native; đổi khi cần icon/màu trong từng option.
export function StatusSelect({
  value,
  options,
  action,
}: {
  value: string;
  options: readonly StatusOption[];
  action: (status: string) => Promise<void>;
}) {
  const [pending, startTransition] = useTransition();
  const current = options.find((o) => o.slug === value);

  return (
    // Cả <tr> là trigger mở modal nên phải chặn click nổi lên.
    <span
      onClick={(e) => e.stopPropagation()}
      className={cn(
        "relative inline-flex w-[150px] rounded-md text-xs font-medium text-white",
        current?.cls,
        pending && "opacity-60"
      )}
    >
      <select
        value={value}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.value;
          startTransition(() => action(next));
        }}
        className="w-full cursor-pointer appearance-none rounded-md bg-transparent py-1 pl-2 pr-6 outline-none"
      >
        {options.map((o) => (
          <option key={o.slug} value={o.slug} className="bg-card text-foreground">
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 h-3 w-3 -translate-y-1/2" />
    </span>
  );
}
