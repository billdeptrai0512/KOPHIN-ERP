import Link from "next/link";
import { cn } from "@/lib/utils";
import { TopbarSlot } from "./TopbarSlot";

type Tab = { key: string; label: string; href: string };

// Tab chuyển chế độ xem của trang: mobile nằm trên header (giữa logo và chuông),
// desktop nằm trong thanh công cụ của trang.
export function ViewTabs({ tabs, active }: { tabs: readonly Tab[]; active: string }) {
  const row = (className: string) => (
    <div className={cn("flex shrink-0 gap-1 rounded-lg p-1 whitespace-nowrap", className)}>
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          className={cn(
            "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
            active === t.key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
          )}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
  return (
    <>
      <TopbarSlot>{row("h-10 flex-1 bg-card/60 shadow-sm [&>a]:flex-1 [&>a]:text-center")}</TopbarSlot>
      {row("w-fit bg-muted max-md:hidden")}
    </>
  );
}
