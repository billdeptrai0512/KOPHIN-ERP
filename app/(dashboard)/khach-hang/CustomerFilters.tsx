"use client";

import { useRouter } from "next/navigation";
import { Filter, RotateCcw, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SheetButton } from "../don-hang/MobileFilters";

const TYPES = [
  { slug: "", label: "Tất cả" },
  { slug: "ban_si", label: "Bán sỉ" },
  { slug: "ban_le", label: "Bán lẻ" },
];

// Nút lọc của /khach-hang: bảng trượt như /don-hang, hiện cả desktop vì không còn
// hàng tab Sỉ/Lẻ. Lựa chọn nằm trên URL (type), giữ q và sort.
export function CustomerFilters({ type, q, sort }: { type: string; q: string; sort: string }) {
  const router = useRouter();
  const go = (t: string) => {
    const qs = new URLSearchParams(Object.entries({ q, sort, type: t }).filter(([, v]) => v)).toString();
    router.push(qs ? `/khach-hang?${qs}` : "/khach-hang");
  };

  return (
    <div className="flex divide-x rounded-lg border bg-card">
      <SheetButton
        title="Bộ lọc khách hàng"
        className="md:left-1/2 md:max-w-md md:-translate-x-1/2"
        trigger={
          <button type="button" aria-label="Bộ lọc" className={cn("flex h-10 w-12 items-center justify-center", type && "text-primary")}>
            <Filter className="size-5" />
          </button>
        }
      >
        {(close) => (
          <div>
            <div className="p-4">
              <span className="mb-2 flex items-center gap-2 font-semibold">
                <Users className="size-4 text-primary" />
                Loại khách hàng
              </span>
              <div className="flex gap-2">
                {TYPES.map((t) => (
                  <button
                    key={t.slug}
                    type="button"
                    onClick={() => {
                      go(t.slug);
                      close();
                    }}
                    className={cn("flex h-10 flex-1 items-center justify-center rounded-lg border", type === t.slug && "border-primary bg-primary/10 font-medium")}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex border-t p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <Button
                type="button"
                variant="outline"
                className="h-11 flex-1"
                onClick={() => {
                  go("");
                  close();
                }}
              >
                <RotateCcw className="size-4" /> Đặt lại
              </Button>
            </div>
          </div>
        )}
      </SheetButton>
    </div>
  );
}
