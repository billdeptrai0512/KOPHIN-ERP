"use client";

import { Fragment, useRef, useState, useTransition } from "react";
import { Car, Check, ChevronDown, Clock, Gift, PackageCheck, ShieldCheck, Sparkles, Wallet, XCircle, Zap, type LucideIcon } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { toast } from "@/lib/toast";

// slug trùng tên với Pill của FilterPills nên danh sách trạng thái của một
// trang dùng thẳng được cho cả hai, khỏi map lại.
export type StatusOption = { slug: string; label: string; cls: string; hidden?: boolean };

// Ô trạng thái trong bảng, theo Pancake: nút đặc màu theo trạng thái, chữ căn
// trái, mũi tên bên phải, đổi được ngay tại dòng.
// Menu Radix (bàn phím, a11y có sẵn) thay <select> native vì cần icon từng dòng.
// Icon theo slug (icon là component, không truyền được từ server page sang).
// Trong menu là hành động ("Xác nhận đơn hàng"); ngoài nút vẫn hiện trạng thái
// ("Đã xác nhận") lấy từ label của option.
const ACTION_LABEL: Record<string, string> = { confirmed: "Xác nhận đơn hàng" };
// Nhóm trong menu, ngăn bằng divider: xác nhận lên đầu, rồi trước xử lý, đang
// giao, huỷ. Slug không có ở đây (trạng thái của module khác) xếp nhóm cuối.
const GROUPS = [["confirmed"], ["new", "pending", "priority"], ["packing", "awaiting_shipment", "shipped", "received", "paid"], ["cancelled"]];

const ICONS: Record<string, LucideIcon> = {
  new: Sparkles,
  pending: Clock,
  priority: Zap,
  confirmed: ShieldCheck,
  packing: Gift,
  awaiting_shipment: Check,
  shipped: Car,
  paid: Wallet,
  received: PackageCheck,
  cancelled: XCircle,
};

export function StatusSelect({
  value,
  options,
  action,
  // Phiếu đã chốt đường đi (ví dụ đã huỷ) thì còn đúng một lựa chọn — khoá lại
  // thay vì để người dùng bấm vào một menu chẳng đổi được gì.
  disabled,
}: {
  value: string;
  options: readonly StatusOption[];
  action: (status: string) => Promise<void>;
  disabled?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const down = useRef<{ x: number; y: number } | null>(null);
  const current = options.find((o) => o.slug === value);
  const locked = disabled || pending;

  // Đổi trạng thái có thể bị chối chính đáng (huỷ phiếu nhập mà hàng đã bán mất
  // một phần). Không bắt ở đây thì lỗi từ server action nổi lên error boundary
  // và sập cả trang vì một thao tác hỏng.
  const change = (next: string) =>
    startTransition(async () => {
      try {
        await action(next);
      } catch (err) {
        toast("Không đổi được trạng thái", err instanceof Error ? err.message : undefined, "error");
      }
    });

  const rest = options.filter((o) => o.slug !== value && !o.hidden);
  const groups = [
    ...GROUPS.map((g) => g.flatMap((slug) => rest.filter((o) => o.slug === slug))),
    rest.filter((o) => !GROUPS.flat().includes(o.slug)),
  ].filter((g) => g.length);

  return (
    // Cả <tr> là trigger mở modal nên phải chặn click nổi lên.
    <span onClick={(e) => e.stopPropagation()} className="inline-flex">
      <DropdownMenu modal={false} open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger
          disabled={locked}
          // Radix mở menu ngay lúc chạm xuống, nên lướt tay trúng nút là bật menu. Chặn đó, mở khi
          // "click" (không bắn sau cú lướt); bàn phím vẫn đi đường của Radix.
          onPointerDown={(e) => {
            e.preventDefault();
            down.current = { x: e.clientX, y: e.clientY };
          }}
          onClick={(e) => {
            // Chỉ mở khi là cú chạm thật, không phải cú lướt nhả trúng nút (click bàn phím không có pointerdown nên vẫn qua).
            const d = down.current;
            down.current = null;
            if (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) return;
            setOpen((o) => !o);
          }}
          className={cn(
            "flex w-[150px] items-center justify-between gap-1 rounded-md py-1 pl-2 pr-1.5 text-left text-xs font-medium text-white outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
            current?.cls,
            pending && "opacity-60",
            locked ? "cursor-default" : "cursor-pointer"
          )}
        >
          <span className="truncate">{current?.label ?? value}</span>
          {!disabled && <ChevronDown className="size-3 shrink-0" />}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-auto min-w-52 rounded-xl p-1.5">
          {groups.map((g, gi) => (
            <Fragment key={gi}>
              {gi > 0 && <DropdownMenuSeparator />}
              {g.map((o) => {
                const Icon = ICONS[o.slug];
                return (
                  <DropdownMenuItem
                    key={o.slug}
                    variant={o.slug === "cancelled" ? "destructive" : "default"}
                    onSelect={() => change(o.slug)}
                    className="gap-3 rounded-lg px-3 py-2 text-sm focus:bg-primary/10 focus:text-primary"
                  >
                    {Icon && <Icon className="size-4" />}
                    {ACTION_LABEL[o.slug] ?? o.label}
                  </DropdownMenuItem>
                );
              })}
            </Fragment>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </span>
  );
}
