import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  sub,
  icon,
  iconClass,
}: {
  label: string;
  value: string;
  sub?: string;
  icon?: React.ReactNode;
  iconClass?: string;
}) {
  return (
    <div className="h-full rounded-xl border bg-card p-4 shadow-sm">
      <CardHeader label={label} icon={icon} iconClass={iconClass} />
      <p className="mt-3 text-2xl font-semibold">{value}</p>
      {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

// Tiêu đề card dùng chung: icon tròn + nhãn, kẻ dưới. Card nội dung (Trạng thái
// đơn hàng, Cảnh báo tồn kho...) dùng lại để đồng bộ với StatCard.
export function CardHeader({
  label,
  icon,
  iconClass,
  className,
}: {
  label: string;
  icon?: React.ReactNode;
  iconClass?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-3 border-b pb-3", className)}>
      {icon && (
        <div
          className={cn(
            "flex h-9 w-9 items-center justify-center rounded-full",
            iconClass ?? "bg-primary/10 text-primary"
          )}
        >
          {icon}
        </div>
      )}
      <span className="text-sm font-medium text-muted-foreground">{label}</span>
    </div>
  );
}
