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
    <div className="rounded-xl border bg-card p-4 shadow-sm">
      <div className="flex items-center gap-3">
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
      <p className="mt-3 text-2xl font-semibold">{value}</p>
      {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}
