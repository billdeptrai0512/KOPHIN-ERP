import { cn } from "@/lib/utils";
import { ORDER_STATUSES, ORDER_STATUS_BG } from "@/lib/orderStatus";

const MAP: Record<string, { label: string; cls: string }> = {
  // Lệnh sản xuất: nhãn phải khớp tab lọc ở /san-xuat (Mới / Sản xuất một phần).
  draft: { label: "Mới", cls: "bg-muted text-muted-foreground" },
  in_progress: { label: "Đang sản xuất", cls: "bg-primary/10 text-primary" },
  partial: { label: "Sản xuất một phần", cls: "bg-accent/15 text-accent" },
  completed: { label: "Hoàn thành", cls: "bg-secondary/15 text-secondary" },
  cancelled: { label: "Đã hủy", cls: `${ORDER_STATUS_BG.cancelled} text-white` },
  ...Object.fromEntries(ORDER_STATUSES.map((o) => [o.slug, { label: o.label, cls: `${ORDER_STATUS_BG[o.slug]} text-white` }])),
};

export function StatusBadge({ status }: { status: string }) {
  const s = MAP[status] ?? { label: status, cls: "bg-muted text-muted-foreground" };
  return (
    <span className={cn("inline-block rounded-full px-2.5 py-0.5 text-xs font-medium", s.cls)}>
      {s.label}
    </span>
  );
}
