"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Filter } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// Dropdown sắp xếp điều hướng qua query param, giữ nguyên các param khác
// (tìm kiếm, tab lọc) — cùng tinh thần với FilterPills/SearchBox nhưng cần
// "use client" vì phải đọc lại query hiện tại lúc đổi lựa chọn.
export function SortSelect({
  options,
  paramName = "sort",
  icon = false,
}: {
  options: readonly { value: string; label: string }[];
  paramName?: string;
  /** Nút tròn chỉ có icon lọc (header mobile), cạnh chuông. */
  icon?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function onChange(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value === options[0].value) params.delete(paramName);
    else params.set(paramName, value);
    router.push(params.toString() ? `${pathname}?${params.toString()}` : pathname);
  }

  return (
    <Select defaultValue={searchParams.get(paramName) ?? options[0].value} onValueChange={onChange}>
      {icon ? (
        <SelectTrigger
          aria-label="Sắp xếp"
          className="size-10 shrink-0 justify-center rounded-full border-0 bg-card p-0 shadow-sm [&_svg.lucide-chevron-down]:hidden"
        >
          <Filter className="size-5" />
        </SelectTrigger>
      ) : (
        <SelectTrigger className="md:w-44 max-md:data-[size=default]:h-10">
          <SelectValue />
        </SelectTrigger>
      )}
      {/* Nút icon ở góc header: kiểu item-aligned mặc định đẩy menu ra ngoài màn
          hình, nên xổ xuống ngay dưới nút, căn mép phải. */}
      <SelectContent {...(icon && { position: "popper", align: "end" } as const)}>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
