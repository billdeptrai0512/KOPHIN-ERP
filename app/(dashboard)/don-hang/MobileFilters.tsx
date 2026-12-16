"use client";

import { Input } from "@/components/ui/input";
import { vnFormat } from "@/components/ui/date-input";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpDown, Calendar, ChevronRight, Clock, CreditCard, FileText, Filter, RotateCcw, Truck, User, X, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ALL_ORDER_STATUSES } from "@/lib/orderStatus";
import { DAY, RANGES, isoDay } from "@/lib/stats";
import { cn } from "@/lib/utils";

// Nút lọc + lịch trên điện thoại (/don-hang), mỗi nút mở một bảng trượt từ dưới
// lên. Mọi lựa chọn nằm trên URL, trang server tự lọc.
type Params = Record<string, string>;
type Option = { value: string; label: string };


export function MobileFilters({
  params,
  today,
  customers,
  payments,
  shippingUnits,
}: {
  params: Params;
  today: string;
  customers: Option[];
  payments: Option[];
  shippingUnits: string[];
}) {
  const router = useRouter();
  const go = (next: Params) => {
    const qs = new URLSearchParams(Object.entries(next).filter(([, v]) => v)).toString();
    router.push(qs ? `/don-hang?${qs}` : "/don-hang");
  };

  const apply = (v: Params, close: () => void) => {
    go({ ...params, ...v });
    close();
  };
  const trigger = (label: string, Icon: typeof Filter, title: string, form: (onApply: (v: Params) => void) => React.ReactNode) => (
    <SheetButton
      title={title}
      trigger={
        <button type="button" aria-label={label} className="flex h-10 w-12 items-center justify-center">
          <Icon className="size-5" />
        </button>
      }
    >
      {(close) => form((v) => apply(v, close))}
    </SheetButton>
  );

  return (
    <div className="flex divide-x rounded-lg border bg-card md:hidden">
      {trigger("Bộ lọc", Filter, "Bộ lọc đơn hàng", (onApply) => (
        <FilterForm params={params} customers={customers} payments={payments} shippingUnits={shippingUnits} onApply={onApply} />
      ))}
      {trigger("Chọn thời gian", Calendar, "Chọn thời gian", (onApply) => (
        <DateForm params={params} today={today} onApply={onApply} />
      ))}
    </div>
  );
}

// Bảng trượt từ dưới lên.
export function SheetButton({
  trigger,
  title,
  className,
  children,
}: {
  trigger: React.ReactNode;
  title: string;
  className?: string;
  children: (close: () => void) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className={cn("top-auto bottom-0 left-0 flex max-h-[90dvh] max-w-full translate-x-0 translate-y-0 flex-col gap-0 rounded-b-none rounded-t-2xl p-0 sm:max-w-full", className)}
      >
        <div className="flex items-center justify-between border-b p-4 py-3">
          <DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
          <DialogClose aria-label="Đóng" className="p-1">
            <X className="size-5" />
          </DialogClose>
        </div>
        {children(() => setOpen(false))}
      </DialogContent>
    </Dialog>
  );
}

const SELECT = "h-11 w-full rounded-lg border bg-card px-3 text-sm";

// Theo mẫu khách duyệt: hai trạng thái này chỉ lọc bằng hàng tab.
const STATUS_CHIPS = ALL_ORDER_STATUSES.filter((s) => s.slug !== "priority" && s.slug !== "confirmed");
const SORT_CHOICES = [
  { value: "created_desc", label: "Đơn mới đến cũ" },
  { value: "created_asc", label: "Đơn cũ đến mới" },
];

const FOOTER = "flex gap-3 border-t p-4 pb-[max(1rem,env(safe-area-inset-bottom))]";

function Title({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <span className="mb-2 flex items-center gap-2 font-semibold">
      <Icon className="size-4 text-primary" />
      {children}
    </span>
  );
}

// <select> gốc (mở bộ chọn của máy), chỉ đổi mũi tên thành ">" theo mẫu.
function Pick({ name, title, icon, all, options, value }: { name: string; title: string; icon: LucideIcon; all: string; options: Option[]; value?: string }) {
  return (
    <label className="block">
      <Title icon={icon}>{title}</Title>
      <span className="relative block">
        <select name={name} defaultValue={value ?? ""} className={cn(SELECT, "appearance-none pr-9")}>
          <option value="">{all}</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronRight className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2" />
      </span>
    </label>
  );
}

function FilterForm({
  params,
  customers,
  payments,
  shippingUnits,
  onApply,
}: {
  params: Params;
  customers: Option[];
  payments: Option[];
  shippingUnits: string[];
  onApply: (v: Params) => void;
}) {
  const [statuses, setStatuses] = useState(() => (params.status ? params.status.split(",") : []));
  const chip = (key: string, label: string, checked: boolean, onChange: () => void) => (
    <label key={key} className={cn("flex h-10 grow basis-[30%] items-center justify-center gap-2 whitespace-nowrap rounded-lg border px-2", checked && "border-primary bg-primary/10")}>
      <input type="checkbox" checked={checked} onChange={onChange} className="size-4 accent-primary" />
      {label}
    </label>
  );

  return (
    <form
      className="flex min-h-0 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        const v = Object.fromEntries(new FormData(e.currentTarget)) as Params;
        if (v.sort === SORT_CHOICES[0].value) v.sort = "";
        onApply({ ...v, status: statuses.join(",") });
      }}
    >
      <div className="space-y-4 overflow-y-auto p-4">
        <div>
          <Title icon={FileText}>Trạng thái đơn</Title>
          <div className="flex flex-wrap gap-2">
            {chip("all", "Tất cả", !statuses.length, () => setStatuses([]))}
            {STATUS_CHIPS.map((s) =>
              chip(s.slug, s.label, statuses.includes(s.slug), () =>
                setStatuses((cur) => (cur.includes(s.slug) ? cur.filter((x) => x !== s.slug) : [...cur, s.slug]))
              )
            )}
          </div>
        </div>
        <Pick name="customer" title="Khách hàng" icon={User} all="Tất cả khách hàng" options={customers} value={params.customer} />
        <Pick
          name="ship"
          title="Phương thức giao hàng"
          icon={Truck}
          all="Tất cả phương thức"
          options={shippingUnits.map((u) => ({ value: u, label: u }))}
          value={params.ship}
        />
        <Pick name="pay" title="Phương thức thanh toán" icon={CreditCard} all="Tất cả phương thức" options={payments} value={params.pay} />
        <div>
          <Title icon={ArrowUpDown}>Sắp xếp đơn hàng</Title>
          <div className="space-y-3">
            {SORT_CHOICES.map((s) => (
              <label key={s.value} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="sort"
                  value={s.value}
                  defaultChecked={(params.sort || SORT_CHOICES[0].value) === s.value}
                  className="size-5 accent-primary"
                />
                {s.label}
              </label>
            ))}
          </div>
        </div>
      </div>
      <div className={FOOTER}>
        <Button
          type="button"
          variant="outline"
          className="h-11 flex-1"
          onClick={() => onApply({ status: "", customer: "", ship: "", pay: "", sort: "" })}
        >
          <RotateCcw className="size-4" /> Đặt lại
        </Button>
        <Button type="submit" className="h-11 flex-1">
          Áp dụng
        </Button>
      </div>
    </form>
  );
}

const vnDate = (d: string) => (d ? vnFormat(d) : "dd/mm/yyyy");

// Mốc nhanh chỉ điền ngày, để còn chỉnh giờ rồi mới "Áp dụng".
export function DateForm({
  params,
  today,
  onApply,
}: {
  params: Params;
  today: string;
  onApply: (v: Params) => void;
}) {
  const [v, setV] = useState({
    from: params.from ?? "",
    to: params.to ?? "",
    tfrom: params.tfrom || "00:00",
    tto: params.tto || "23:59",
  });
  const presets = RANGES.map((r) => {
    const end = Date.parse(today) - r.back * DAY;
    return { label: r.days > 1 ? `${r.label} trước` : r.label, from: isoDay(end - (r.days - 1) * DAY), to: isoDay(end) };
  });

  const active = presets.find((p) => p.from === v.from && p.to === v.to);
  const days = v.from === v.to ? vnDate(v.from) : `${vnDate(v.from)} - ${vnDate(v.to)}`;

  const date = (key: "from" | "to", label: string) => (
    <label className="block space-y-1 text-xs text-muted-foreground">
      {label}
      <Input
        type="date"
        value={v[key]}
        onChange={(e) => setV({ ...v, [key]: e.target.value })}
        className={cn(SELECT, "text-sm text-foreground")}
      />
    </label>
  );

  const time = (key: "tfrom" | "tto", label: string) => (
    <label className="block space-y-1 text-xs text-muted-foreground">
      {label}
      <input
        type="time"
        required
        value={v[key]}
        onChange={(e) => setV({ ...v, [key]: e.target.value })}
        className={cn(SELECT, "text-foreground")}
      />
    </label>
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        // Cả ngày thì khỏi ghi giờ lên URL.
        onApply({ ...v, tfrom: v.tfrom === "00:00" ? "" : v.tfrom, tto: v.tto === "23:59" ? "" : v.tto });
      }}
    >
      <div className="divide-y px-4 [&>*]:py-3">
        <div className="grid grid-cols-2 gap-2">
          {presets.map((p) => (
              <Button
                key={p.label}
                type="button"
                variant={p === active ? "default" : "secondary"}
                className={cn("h-10", p !== active && "bg-muted text-foreground hover:bg-muted")}
                onClick={() => setV({ ...v, from: p.from, to: p.to })}
              >
                {p.label}
              </Button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          {date("from", "Từ ngày")}
          {date("to", "Đến ngày")}
          {time("tfrom", "Từ giờ")}
          {time("tto", "Đến giờ")}
        </div>
        <div>
          <div className="flex items-center gap-3 rounded-xl bg-muted p-3">
          <Clock className="size-5 shrink-0 text-primary" />
          <p>
            Đang chọn: <span className="font-medium">{active?.label ?? (v.from || v.to ? "Tuỳ chỉnh" : "Mọi ngày")}</span>
            <br />
            Từ {v.tfrom} - {v.tto}
            {(v.from || v.to) && ` (${days})`}
          </p>
          </div>
        </div>
      </div>
      <div className={FOOTER}>
        <Button type="button" variant="outline" className="h-11 flex-1" onClick={() => onApply({ from: "", to: "", tfrom: "", tto: "" })}>
          <RotateCcw className="size-4" /> Đặt lại
        </Button>
        <Button type="submit" className="h-11 flex-1">
          Áp dụng
        </Button>
      </div>
    </form>
  );
}
