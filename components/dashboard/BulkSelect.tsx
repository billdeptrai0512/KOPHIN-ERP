"use client";

import { createContext, useContext, useState, useTransition } from "react";
import { MoreHorizontal, Printer, Rocket, X } from "lucide-react";
import { cn } from "@/lib/utils";

// Chọn nhiều dòng ở bảng danh sách, theo Pancake: ô tick đứng trước cột đầu,
// và ngay khi tick dòng đầu tiên thì hàng tab lọc biến thành hàng hành động
// ("Đã chọn: n", in, ba chấm, Cập nhật nhanh).
//
// Phải là context chứ không gộp vào một component: ô tick nằm trong <table>,
// hàng hành động nằm trên bảng — hai nhánh cây khác nhau, chung một state.
const Ctx = createContext<{
  selected: string[];
  toggle: (id: string) => void;
  replace: (ids: string[]) => void;
  // Đơn đang mở hộp thao tác nhanh (nút ⋯ khi chỉ chọn một dòng).
  menu: string | null;
  setMenu: (id: string | null) => void;
} | null>(null);

export function useBulk() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("BulkCheckbox/BulkBar phải nằm trong <BulkSelect>");
  return ctx;
}

// Các id đang tick — cho component khác (vd. tổng công nợ đã chọn) đọc.
export const useBulkSelected = () => useBulk().selected;

export function BulkSelect({ children }: { children: React.ReactNode }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [menu, setMenu] = useState<string | null>(null);
  return (
    <Ctx.Provider
      value={{
        selected,
        toggle: (id) =>
          setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id])),
        replace: setSelected,
        menu,
        setMenu,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

// Ô tick của một dòng. Cả <tr> thường là trigger mở modal nên phải chặn click
// nổi lên, không thì tick một cái là modal bung ra.
export function BulkCheckbox({ id }: { id: string }) {
  const { selected, toggle } = useBulk();
  return (
    <input
      type="checkbox"
      className="size-4 cursor-pointer align-middle"
      checked={selected.includes(id)}
      onClick={(e) => e.stopPropagation()}
      onChange={() => toggle(id)}
      aria-label="Chọn dòng"
    />
  );
}

// Ô tick ở header: tick hết / bỏ hết những dòng đang hiển thị.
export function BulkCheckAll({ ids }: { ids: string[] }) {
  const { selected, replace } = useBulk();
  const on = ids.length > 0 && ids.every((i) => selected.includes(i));
  const some = ids.some((i) => selected.includes(i));
  return (
    <input
      type="checkbox"
      className="size-4 cursor-pointer align-middle"
      checked={on}
      ref={(el) => {
        if (el) el.indeterminate = some && !on;
      }}
      onChange={() => replace(on ? [] : ids)}
      aria-label="Chọn tất cả"
    />
  );
}

// Chưa chọn gì thì hiện `children` (hàng tab lọc); chọn rồi thì thay bằng hàng
// hành động. ponytail: "Cập nhật nhanh" là <select> đội lốt nút thay vì modal
// nhiều trường như Pancake — mỗi trang chỉ có đúng một thứ đáng sửa hàng loạt.
export function BulkBar({
  ids,
  options,
  action,
  rowMenu,
  children,
}: {
  ids: string[];
  options: { value: string; label: string }[];
  action: (ids: string[], value: string) => Promise<void>;
  rowMenu?: boolean;
  children: React.ReactNode;
}) {
  const { selected, replace, setMenu } = useBulk();
  const [pending, startTransition] = useTransition();

  if (selected.length === 0) return <>{children}</>;

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted p-1">
      <span className="pl-2">
        <BulkCheckAll ids={ids} />
      </span>
      <span className="flex items-center gap-1.5 rounded-md bg-card px-3 py-1.5 text-sm font-medium shadow-sm">
        Đã chọn: {selected.length}
        <button
          type="button"
          onClick={() => replace([])}
          aria-label="Bỏ chọn tất cả"
          className="text-muted-foreground hover:text-foreground"
        >
          <X className="size-3.5" />
        </button>
      </span>
      {/* ponytail: in phiếu và menu ba chấm chưa có gì để nhét vào — giữ đúng
          chỗ như Pancake, xem PLACEHOLDERS.md. */}
      <button type="button" disabled className="rounded p-1.5 text-muted-foreground/50">
        <Printer className="size-4" />
      </button>
      <button
        type="button"
        disabled={!rowMenu || selected.length !== 1}
        onClick={() => setMenu(selected[0])}
        aria-label="Thao tác nhanh"
        className="rounded p-1.5 disabled:text-muted-foreground/50"
      >
        <MoreHorizontal className="size-4" />
      </button>
      <label
        className={cn(
          "relative ml-auto flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground",
          pending && "opacity-60"
        )}
      >
        <Rocket className="size-4" />
        Cập nhật nhanh
        <select
          value=""
          disabled={pending}
          onChange={(e) => {
            const value = e.target.value;
            if (!value) return;
            startTransition(async () => {
              await action(selected, value);
              replace([]);
            });
          }}
          className="absolute inset-0 cursor-pointer opacity-0"
          aria-label="Cập nhật nhanh"
        >
          <option value="">Chọn thay đổi</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
