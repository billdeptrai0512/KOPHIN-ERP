import { MoreVertical } from "lucide-react";
import { cn } from "@/lib/utils";

// Thẻ trắng bo góc có tiêu đề — khối dựng nên form bán hàng và modal hồ sơ
// khách. Trước đây mỗi file tự khai một bản, hai bản lệch padding nên cùng một
// loại thẻ lại trông khác nhau giữa hai modal.
//
// divider="header": gạch chân ngay dưới tiêu đề, thân thụt vào (modal hồ sơ).
// divider="body": gạch chân nằm dưới cả phần tiêu đề đã có margin (form đơn).
export function Panel({
  title,
  children,
  action,
  divider,
  className,
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  divider?: "header" | "body";
  className?: string;
}) {
  const header = divider === "header";

  return (
    <section className={cn("h-full rounded-xl border bg-card", header ? "" : "p-4", className)}>
      <div
        className={cn(
          "flex items-center justify-between",
          header ? "border-b px-4 py-2.5" : cn("mb-3", divider === "body" && "border-b pb-3")
        )}
      >
        <h3 className={cn("font-semibold", header && "text-sm")}>{title}</h3>
        {/* ponytail: inert kebab menu for visual parity with Pancake; wire up
            per-panel actions when there's something to put in it */}
        {action ??
          (header ? null : (
            <button type="button" disabled className="rounded p-1 text-muted-foreground/50 max-md:hidden">
              <MoreVertical className="h-4 w-4" />
            </button>
          ))}
      </div>
      <div className={cn(header && "space-y-2.5 p-4")}>{children}</div>
    </section>
  );
}
