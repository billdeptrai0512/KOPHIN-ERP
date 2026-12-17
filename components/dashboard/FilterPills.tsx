import Link from "next/link";
import { cn } from "@/lib/utils";
import { HScroll } from "./HScroll";

export type Pill = { slug: string; label: string };

// Hàng tab lọc dùng chung cho các màn danh sách. Hai kiểu:
// - "scroll": hàng tab trạng thái, cuộn ngang khi nhiều tab (Đơn hàng, Kho
//   hàng, Thu chi, Công nợ).
// - "segmented": nhóm nút gọn trong 1 hàng, đứng cạnh ô tìm kiếm (Khách hàng).
export function FilterPills({
  pills,
  active,
  href,
  count,
  variant = "scroll",
}: {
  pills: readonly Pill[];
  active: string;
  href: (slug: string) => string;
  // Bỏ trống thì không hiện số bên cạnh nhãn.
  count?: (slug: string) => number;
  variant?: "scroll" | "segmented";
}) {
  return (
    <HScroll
      className={cn(
        "flex gap-1 rounded-lg bg-muted p-1",
        variant === "scroll" ? "overflow-x-auto [scrollbar-width:none]" : "w-fit shrink-0 whitespace-nowrap max-md:w-full max-md:[&>a]:flex-1 max-md:[&>a]:justify-center"
      )}
    >
      {pills.map((p) => (
        <Link
          key={p.slug}
          href={href(p.slug)}
          className={cn(
            "flex items-center gap-1.5 rounded-md py-1.5 text-sm font-medium transition-colors",
            variant === "scroll" ? "shrink-0 whitespace-nowrap px-3" : "px-4",
            active === p.slug
              ? "bg-card text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          {p.label}
          {/* Số đếm là "viên thuốc" tròn có nền như Pancake, không phải chữ trơn. */}
          {count && (
            <span
              className={cn(
                "min-w-5 rounded-full px-1.5 text-center text-xs leading-5",
                active === p.slug ? "bg-primary/10 text-primary" : "bg-background text-muted-foreground"
              )}
            >
              {count(p.slug)}
            </span>
          )}
        </Link>
      ))}
    </HScroll>
  );
}

// Link tab giữ nguyên các tham số khác (ô tìm kiếm, view đang xem). Tab "tất
// cả" — slug rỗng hoặc "all" — bỏ hẳn param cho URL sạch.
export function pillHref(
  path: string,
  param: string,
  slug: string,
  extra: Record<string, string> = {}
) {
  const qs = new URLSearchParams({
    ...extra,
    ...(slug && slug !== "all" ? { [param]: slug } : {}),
  }).toString();
  return qs ? `${path}?${qs}` : path;
}
