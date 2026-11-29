"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// Dropdown sắp xếp điều hướng qua query param, giữ nguyên các param khác
// (tìm kiếm, tab lọc) — cùng tinh thần với FilterPills/SearchBox nhưng cần
// "use client" vì phải đọc lại query hiện tại lúc đổi lựa chọn.
export function SortSelect({
  options,
  paramName = "sort",
}: {
  options: readonly { value: string; label: string }[];
  paramName?: string;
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
      <SelectTrigger className="md:w-44 max-md:data-[size=default]:h-10">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
