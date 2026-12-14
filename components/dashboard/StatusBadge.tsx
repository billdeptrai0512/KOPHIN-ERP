import { cn } from "@/lib/utils";
import { ORDER_STATUSES, ORDER_STATUS_BG } from "@/lib/orderStatus";

const orderLabel = (slug: string) => ORDER_STATUSES.find((s) => s.slug === slug)?.label ?? slug;

const MAP: Record<string, { label: string; cls: string }> = {
  // Lệnh sản xuất: nhãn phải khớp tab lọc ở /san-xuat (Mới / Sản xuất một phần).
  draft: { label: "Mới", cls: "bg-muted text-muted-foreground" },
  in_progress: { label: "Đang sản xuất", cls: "bg-primary/10 text-primary" },
  partial: { label: "Sản xuất một phần", cls: "bg-accent/15 text-accent" },
  completed: { label: "Hoàn thành", cls: "bg-secondary/15 text-secondary" },
  cancelled: { label: "Đã hủy", cls: `${ORDER_STATUS_BG.cancelled} text-white` },
  new: { label: orderLabel("new"), cls: `${ORDER_STATUS_BG.new} text-white` },
  pending: { label: orderLabel("pending"), cls: `${ORDER_STATUS_BG.pending} text-white` },
  priority: { label: orderLabel("priority"), cls: `${ORDER_STATUS_BG.priority} text-white` },
  confirmed: { label: orderLabel("confirmed"), cls: `${ORDER_STATUS_BG.confirmed} text-white` },
  packing: { label: orderLabel("packing"), cls: `${ORDER_STATUS_BG.packing} text-white` },
  awaiting_shipment: { label: orderLabel("awaiting_shipment"), cls: `${ORDER_STATUS_BG.awaiting_shipment} text-white` },
  shipped: { label: orderLabel("shipped"), cls: `${ORDER_STATUS_BG.shipped} text-white` },
  paid: { label: orderLabel("paid"), cls: `${ORDER_STATUS_BG.paid} text-white` },
};

export function StatusBadge({ status }: { status: string }) {
  const s = MAP[status] ?? { label: status, cls: "bg-muted text-muted-foreground" };
  return (
    <span className={cn("inline-block rounded-full px-2.5 py-0.5 text-xs font-medium", s.cls)}>
      {s.label}
    </span>
  );
}
