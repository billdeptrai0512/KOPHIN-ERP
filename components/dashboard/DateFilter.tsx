"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SheetButton } from "@/app/(dashboard)/don-hang/MobileFilters";
import { DAY, RANGES, isoDay } from "@/lib/stats";
import { cn } from "@/lib/utils";

// Lọc theo ngày tạo của các trang chứng từ. Mobile: nút lịch mở bảng trượt (như Đơn hàng);
// desktop: hai ô ngày ngay trên thanh công cụ. Từ/đến nằm trên URL (from, to), `params`
// là các tham số còn lại cần giữ (q, status, view...).
export function DateFilter({
  path,
  params,
  from = "",
  to = "",
  className,
}: {
  path: string;
  params: Record<string, string>;
  from?: string;
  to?: string;
  className?: string;
}) {
  const router = useRouter();
  const go = (next: { from: string; to: string }) => {
    const qs = new URLSearchParams(Object.entries({ ...params, ...next }).filter(([, v]) => v)).toString();
    router.push(qs ? `${path}?${qs}` : path);
  };
  const active = !!(from || to);

  return (
    <>
      <div className="flex items-center gap-2 text-sm max-md:hidden">
        <Input type="date" aria-label="Từ ngày" value={from} onChange={(e) => go({ from: e.target.value, to })} className="h-9 w-36 px-2" />
        <span className="text-muted-foreground">–</span>
        <Input type="date" aria-label="Đến ngày" value={to} onChange={(e) => go({ from, to: e.target.value })} className="h-9 w-36 px-2" />
      </div>
      <SheetButton
        title="Chọn thời gian"
        trigger={
          <button
            type="button"
            aria-label="Chọn thời gian"
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-lg border bg-card md:hidden",
              className ?? "max-md:order-3",
              active && "border-primary text-primary"
            )}
          >
            <Calendar className="size-5" />
          </button>
        }
      >
        {(close) => (
          <DateSheet
            from={from}
            to={to}
            onApply={(v) => {
              go(v);
              close();
            }}
          />
        )}
      </SheetButton>
    </>
  );
}

function DateSheet({ from, to, onApply }: { from: string; to: string; onApply: (v: { from: string; to: string }) => void }) {
  const [v, setV] = useState({ from, to });
  const today = Date.now();
  const presets = RANGES.map((r) => {
    const end = today - r.back * DAY;
    return { label: r.label, from: isoDay(end - (r.days - 1) * DAY), to: isoDay(end) };
  });
  const field = (key: "from" | "to", label: string) => (
    <label className="block space-y-1 text-xs text-muted-foreground">
      {label}
      <Input type="date" value={v[key]} onChange={(e) => setV({ ...v, [key]: e.target.value })} className="h-11 w-full rounded-lg border bg-card px-3 text-sm text-foreground" />
    </label>
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onApply(v);
      }}
    >
      <div className="divide-y px-4 [&>*]:py-3">
        <div className="grid grid-cols-2 gap-2">
          {presets.map((p) => {
            const on = p.from === v.from && p.to === v.to;
            return (
              <Button key={p.label} type="button" variant={on ? "default" : "secondary"} className={cn("h-10", !on && "bg-muted text-foreground hover:bg-muted")} onClick={() => setV({ from: p.from, to: p.to })}>
                {p.label}
              </Button>
            );
          })}
        </div>
        <div className="grid grid-cols-2 gap-3">
          {field("from", "Từ ngày")}
          {field("to", "Đến ngày")}
        </div>
      </div>
      <div className="flex gap-3 border-t p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Button type="button" variant="outline" className="h-11 flex-1" onClick={() => onApply({ from: "", to: "" })}>
          Xoá lọc
        </Button>
        <Button type="submit" className="h-11 flex-1">
          Áp dụng
        </Button>
      </div>
    </form>
  );
}
