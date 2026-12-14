import { cn } from "@/lib/utils";
import { ORDER_STATUSES } from "@/lib/orderStatus";

const orderLabel = (slug: string) => ORDER_STATUSES.find((s) => s.slug === slug)?.label ?? slug;

const MAP: Record<string, { label: string; cls: string }> = {
  // Lệnh sản xuất: nhãn phải khớp tab lọc ở /san-xuat (Mới / Sản xuất một phần).
  draft: { label: "Mới", cls: "bg-muted text-muted-foreground" },
  in_progress: { label: "Đang sản xuất", cls: "bg-primary/10 text-primary" },
  partial: { label: "Sản xuất một phần", cls: "bg-accent/15 text-accent" },
  completed: { label: "Hoàn thành", cls: "bg-secondary/15 text-secondary" },
  cancelled: { label: "Đã hủy", cls: "bg-destructive/10 text-destructive" },
  new: { label: orderLabel("new"), cls: "bg-muted text-muted-foreground" },
  pending: { label: orderLabel("pending"), cls: "bg-muted text-muted-foreground" },
  priority: { label: orderLabel("priority"), cls: "bg-accent/15 text-accent" },
  confirmed: { label: orderLabel("confirmed"), cls: "bg-secondary/15 text-secondary" },
  packing: { label: orderLabel("packing"), cls: "bg-primary/10 text-primary" },
  awaiting_shipment: { label: orderLabel("awaiting_shipment"), cls: "bg-primary/10 text-primary" },
  shipped: { label: orderLabel("shipped"), cls: "bg-secondary/15 text-secondary" },
  paid: { label: orderLabel("paid"), cls: "bg-secondary/15 text-secondary" },
};

export function StatusBadge({ status }: { status: string }) {
  const s = MAP[status] ?? { label: status, cls: "bg-muted text-muted-foreground" };
  return (
    <span className={cn("inline-block rounded-full px-2.5 py-0.5 text-xs font-medium", s.cls)}>
      {s.label}
    </span>
  );
}
