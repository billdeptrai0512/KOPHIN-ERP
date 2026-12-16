"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpDown, Filter, RotateCcw, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SheetButton } from "../don-hang/MobileFilters";

const TYPES = [
  { slug: "", label: "Tất cả" },
  { slug: "ban_si", label: "Bán sỉ" },
  { slug: "ban_le", label: "Bán lẻ" },
];
const SORTS = [
  { slug: "", label: "Mới tạo trước" },
  { slug: "name_asc", label: "Tên A → Z" },
];

// Nút lọc của /khach-hang: bảng trượt như /don-hang (loại khách + sắp xếp), hiện cả
// desktop vì không còn hàng tab Sỉ/Lẻ. Lựa chọn nằm trên URL, giữ q.
export function CustomerFilters({ type, q, sort }: { type: string; q: string; sort: string }) {
  const router = useRouter();
  const go = (t: string, s: string) => {
    const qs = new URLSearchParams(Object.entries({ q, sort: s, type: t }).filter(([, v]) => v)).toString();
    router.push(qs ? `/khach-hang?${qs}` : "/khach-hang");
  };

  return (
    <div className="flex divide-x rounded-lg border bg-card">
      <SheetButton
        title="Bộ lọc khách hàng"
        className="md:left-1/2 md:max-w-md md:-translate-x-1/2"
        trigger={
          <button type="button" aria-label="Bộ lọc" className={cn("flex h-10 w-12 items-center justify-center", (type || sort) && "text-primary")}>
            <Filter className="size-5" />
          </button>
        }
      >
        {(close) => <Form type={type} sort={sort} onApply={(t, s) => { go(t, s); close(); }} />}
      </SheetButton>
    </div>
  );
}

function Form({ type, sort, onApply }: { type: string; sort: string; onApply: (t: string, s: string) => void }) {
  const [t, setT] = useState(type);
  const [s, setS] = useState(sort);
  return (
    <div>
      <div className="space-y-4 p-4">
        <div>
          <span className="mb-2 flex items-center gap-2 font-semibold">
            <Users className="size-4 text-primary" />
            Loại khách hàng
          </span>
          <div className="flex gap-2">
            {TYPES.map((o) => (
              <button
                key={o.slug}
                type="button"
                onClick={() => setT(o.slug)}
                className={cn("flex h-10 flex-1 items-center justify-center rounded-lg border", t === o.slug && "border-primary bg-primary/10 font-medium")}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <span className="mb-2 flex items-center gap-2 font-semibold">
            <ArrowUpDown className="size-4 text-primary" />
            Sắp xếp khách hàng
          </span>
          <div className="space-y-3">
            {SORTS.map((o) => (
              <label key={o.slug} className="flex items-center gap-2">
                <input type="radio" checked={s === o.slug} onChange={() => setS(o.slug)} className="size-5 accent-primary" />
                {o.label}
              </label>
            ))}
          </div>
        </div>
      </div>
      <div className="flex gap-3 border-t p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Button type="button" variant="outline" className="h-11 flex-1" onClick={() => onApply("", "")}>
          <RotateCcw className="size-4" /> Đặt lại
        </Button>
        <Button type="button" className="h-11 flex-1" onClick={() => onApply(t, s)}>
          Áp dụng
        </Button>
      </div>
    </div>
  );
}
