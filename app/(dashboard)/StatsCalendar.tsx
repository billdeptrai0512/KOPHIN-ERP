"use client";

import { useRouter } from "next/navigation";
import { Calendar } from "lucide-react";
import { DateForm, SheetButton } from "./don-hang/MobileFilters";

// Nút lịch ở hàng mốc ngày của Tổng quan — cùng bảng chọn thời gian với /don-hang.
export function StatsCalendar({ from, to, tfrom = "", tto = "", today, metric }: { from: string; to: string; tfrom?: string; tto?: string; today: string; metric: string }) {
  const router = useRouter();

  return (
    <SheetButton
      title="Chọn thời gian"
      trigger={
        <button type="button" aria-label="Chọn thời gian" className="absolute top-0 right-0 flex h-10 w-12 items-center justify-center rounded-lg border bg-card">
          <Calendar className="size-5" />
        </button>
      }
    >
      {(close) => (
        <DateForm
          params={{ from, to, tfrom, tto }}
          today={today}
          onApply={(v) => {
            // Chỉ chọn một đầu thì coi là đúng một ngày; "Đặt lại" (cả hai rỗng) về "Hôm nay".
            const a = v.from || v.to;
            const b = v.to || v.from;
            const qs = new URLSearchParams({ range: "custom", m: metric, from: a, to: b });
            if (v.tfrom) qs.set("tfrom", v.tfrom);
            if (v.tto) qs.set("tto", v.tto);
            router.push(a ? `/?${qs}` : `/?m=${metric}`);
            close();
          }}
        />
      )}
    </SheetButton>
  );
}
