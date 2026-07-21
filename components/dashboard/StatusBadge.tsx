import { cn } from "@/lib/utils";

const MAP: Record<string, { label: string; cls: string }> = {
  draft: { label: "Nháp", cls: "bg-muted text-muted-foreground" },
  in_progress: { label: "Đang sản xuất", cls: "bg-primary/10 text-primary" },
  completed: { label: "Hoàn thành", cls: "bg-secondary/15 text-secondary" },
  cancelled: { label: "Đã hủy", cls: "bg-destructive/10 text-destructive" },
  confirmed: { label: "Đã chốt", cls: "bg-secondary/15 text-secondary" },
};

export function StatusBadge({ status }: { status: string }) {
  const s = MAP[status] ?? { label: status, cls: "bg-muted text-muted-foreground" };
  return (
    <span className={cn("inline-block rounded-full px-2.5 py-0.5 text-xs font-medium", s.cls)}>
      {s.label}
    </span>
  );
}
