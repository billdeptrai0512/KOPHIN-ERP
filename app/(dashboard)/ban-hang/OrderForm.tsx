"use client";

import { useState, useTransition } from "react";
import {
  Trash2,
  UploadCloud,
  Printer,
  Save,
  ChevronDown,
  ChevronUp,
  MoreVertical,
  XCircle,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { vnd, num } from "@/lib/format";
import { ORDER_STATUSES } from "@/lib/orderStatus";
import type { Draft } from "./types";
import { saveOrder } from "./actions";

type Product = {
  id: string;
  code: string;
  name: string;
  unit: string;
  sale_price: number | null;
  allow_negative_stock: boolean;
  stock: number;
};
type Staff = { id: string; email: string | null };

export function OrderForm({
  draft,
  onChange,
  products,
  staff,
}: {
  draft: Draft;
  onChange: (next: Draft) => void;
  products: Product[];
  staff: Staff[];
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const patch = (p: Partial<Draft>) => onChange({ ...draft, ...p });

  const subtotal = draft.lines.reduce((s, l) => s + l.quantity * l.unit_price, 0);
  const taxAmount = draft.applyTax ? subtotal * 0.08 : 0;
  const totalDue = Math.max(
    0,
    subtotal - draft.discountAmount + draft.shippingFee + draft.surcharge + taxAmount
  );
  const remaining = totalDue - (draft.cashReceived + draft.bankTransferAmount);

  const productById = new Map(products.map((p) => [p.id, p]));
  const blockingLine = draft.lines.find((l) => {
    if (!(l.quantity > 0)) return true;
    const product = productById.get(l.product_id);
    return !!product && !product.allow_negative_stock && l.quantity > product.stock;
  });

  function addProduct(p: Product) {
    patch({
      lines: [
        ...draft.lines,
        {
          product_id: p.id,
          product_name: p.name,
          unit: p.unit,
          quantity: 1,
          unit_price: Number(p.sale_price ?? 0),
        },
      ],
    });
  }

  function updateLine(i: number, p: Partial<Draft["lines"][number]>) {
    patch({ lines: draft.lines.map((l, idx) => (idx === i ? { ...l, ...p } : l)) });
  }

  function removeLine(i: number) {
    patch({ lines: draft.lines.filter((_, idx) => idx !== i) });
  }

  function save(status: (typeof ORDER_STATUSES)[number]["slug"]) {
    setError(null);
    if (blockingLine) {
      setError(
        !(blockingLine.quantity > 0)
          ? `Số lượng "${blockingLine.product_name}" phải lớn hơn 0`
          : `"${blockingLine.product_name}" vượt tồn kho hiện có`
      );
      return;
    }
    startTransition(async () => {
      try {
        await saveOrder({ ...draft, status });
      } catch (e) {
        setError(e instanceof Error ? e.message : "Có lỗi xảy ra");
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[2fr_1fr]">
        <div className="space-y-4">
          <ProductPanel products={products} lines={draft.lines} onAdd={addProduct} onUpdateLine={updateLine} onRemoveLine={removeLine} />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <OrderValuePanel draft={draft} patch={patch} subtotal={subtotal} taxAmount={taxAmount} totalDue={totalDue} />
            <div className="space-y-4">
              <PaymentPanel draft={draft} patch={patch} remaining={remaining} />
              <NotePanel draft={draft} patch={patch} />
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <InfoPanel draft={draft} patch={patch} staff={staff} />
          <CustomerPanel draft={draft} patch={patch} />
          <ReceivingPanel draft={draft} patch={patch} />
          <ShippingPanel draft={draft} patch={patch} />
        </div>
      </div>

      {error && (
        <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
      )}

      <div className="h-20" />
      <FooterBar totalDue={totalDue} pending={pending} onSave={save} />
    </div>
  );
}

function Panel({
  title,
  children,
  action,
  divider,
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  divider?: boolean;
}) {
  return (
    <section className="rounded-xl border bg-card p-4">
      <div className={cn("mb-3 flex items-center justify-between", divider && "border-b pb-3")}>
        <h3 className="font-semibold">{title}</h3>
        {/* ponytail: inert kebab menu for visual parity with Pancake; wire up per-panel actions when there's something to put in it */}
        {action ?? (
          <button type="button" disabled className="rounded p-1 text-muted-foreground/50">
            <MoreVertical className="h-4 w-4" />
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

function ProductPanel({
  products,
  lines,
  onAdd,
  onUpdateLine,
  onRemoveLine,
}: {
  products: Product[];
  lines: Draft["lines"];
  onAdd: (p: Product) => void;
  onUpdateLine: (i: number, p: Partial<Draft["lines"][number]>) => void;
  onRemoveLine: (i: number) => void;
}) {
  const [query, setQuery] = useState("");
  const filtered =
    query.trim().length === 0
      ? []
      : products.filter(
        (p) =>
          p.name.toLowerCase().includes(query.toLowerCase()) ||
          p.code.toLowerCase().includes(query.toLowerCase())
      );
  const byId = new Map(products.map((p) => [p.id, p]));

  return (
    <Panel title="Sản phẩm">
      <div className="relative">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Nhập mã, tên sản phẩm để tìm và thêm vào đơn"
        />
        {filtered.length > 0 && (
          <div className="absolute z-10 mt-1 w-full divide-y overflow-hidden rounded-lg border bg-card shadow-lg">
            {filtered.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  onAdd(p);
                  setQuery("");
                }}
                className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-muted focus:bg-muted focus:outline-none"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  {p.name.charAt(0).toUpperCase()}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block truncate font-medium">{p.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {p.code} · Tồn: {p.stock}
                  </span>
                </span>
                <span className="shrink-0 text-muted-foreground">{p.sale_price ? vnd(p.sale_price) : "—"}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-3 space-y-2">
        {lines.length === 0 && (
          <p className="py-10 text-center text-sm text-muted-foreground">Giỏ hàng trống</p>
        )}
        {lines.map((l, i) => {
          const product = byId.get(l.product_id);
          const overStock = !!product && !product.allow_negative_stock && l.quantity > product.stock;
          const invalidQty = !(l.quantity > 0);
          return (
            <div key={i} className="rounded-lg border p-2">
              <div className="flex items-center gap-2">
                <div className="flex-1 text-sm font-medium">{l.product_name}</div>
                <SpinnerInput
                  value={l.quantity}
                  onChange={(v) => onUpdateLine(i, { quantity: v })}
                  suffix={l.unit}
                  min={0.001}
                  invalid={overStock || invalidQty}
                  className="w-32"
                />
                <span className="text-sm text-muted-foreground">x</span>
                <MoneyInput
                  value={l.unit_price}
                  onChange={(v) => onUpdateLine(i, { unit_price: v })}
                  className="w-32"
                />
                <span className="text-sm text-muted-foreground">=</span>
                <span className="w-28 text-right text-sm font-medium">{vnd(l.quantity * l.unit_price)}</span>
                <button onClick={() => onRemoveLine(i)} className="rounded p-1 text-muted-foreground hover:text-destructive">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              {invalidQty && (
                <p className="mt-1 text-xs text-destructive">Số lượng phải lớn hơn 0</p>
              )}
              {!invalidQty && overStock && (
                <p className="mt-1 text-xs text-destructive">
                  Vượt tồn kho (còn {product!.stock} {l.unit})
                </p>
              )}
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

function OrderValuePanel({
  draft,
  patch,
  subtotal,
  taxAmount,
  totalDue,
}: {
  draft: Draft;
  patch: (p: Partial<Draft>) => void;
  subtotal: number;
  taxAmount: number;
  totalDue: number;
}) {
  // Free shipping and a manual shipping fee are mutually exclusive: setting one clears the other.
  const setFreeShipping = (checked: boolean) => patch({ freeShipping: checked, shippingFee: checked ? 0 : draft.shippingFee });
  const setShippingFee = (v: number) => patch({ shippingFee: v, freeShipping: v > 0 ? false : draft.freeShipping });

  return (
    <Panel title="Giá trị đơn hàng" divider>
      <div className="space-y-4">
        <div className="flex flex-col gap-2 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={draft.freeShipping} onChange={(e) => setFreeShipping(e.target.checked)} />
            Miễn phí giao hàng
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={draft.chargeReturnFeeOnly}
              onChange={(e) => patch({ chargeReturnFeeOnly: e.target.checked })}
            />
            Chỉ thu phí nếu hoàn
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={draft.applyTax} onChange={(e) => patch({ applyTax: e.target.checked })} />
            Tính thuế đơn hàng (8%)
          </label>
        </div>

        <div className="space-y-3 border-t pt-5">
          <FieldRow label="Giảm giá">
            <MoneyInput value={draft.discountAmount} onChange={(v) => patch({ discountAmount: v })} />
          </FieldRow>
          <FieldRow label="Phí vận chuyển">
            <MoneyInput value={draft.shippingFee} onChange={setShippingFee} />
          </FieldRow>
          <FieldRow label="Phụ thu">
            <MoneyInput value={draft.surcharge} onChange={(v) => patch({ surcharge: v })} />
          </FieldRow>
        </div>

        <div className="space-y-3 border-t pt-5 text-sm">
          <Row label="Tổng số tiền" value={vnd(subtotal)} />
          <Row label="Giảm giá" value={`-${vnd(draft.discountAmount)}`} tone="destructive" />
          <div className={cn(!draft.applyTax && "invisible")}>
            <Row label="Thuế ước tính" value={vnd(taxAmount)} />
          </div>
          <div className="flex items-center justify-between border-t pt-4">
            <span className="font-medium">Tiền cần thu</span>
            <span className="font-bold text-secondary">{vnd(totalDue)}</span>
          </div>
        </div>
      </div>
    </Panel>
  );
}

function PaymentPanel({
  draft,
  patch,
  remaining,
}: {
  draft: Draft;
  patch: (p: Partial<Draft>) => void;
  remaining: number;
}) {
  const status =
    remaining > 0
      ? { label: "Còn thiếu", amount: remaining, bg: "bg-destructive/10", Icon: XCircle, iconColor: "text-destructive" }
      : remaining < 0
        ? { label: "Trả lại khách", amount: -remaining, bg: "bg-amber-500/15", Icon: AlertCircle, iconColor: "text-amber-500" }
        : {
            label: "Đã thanh toán đủ",
            amount: draft.cashReceived + draft.bankTransferAmount,
            bg: "bg-emerald-500/15",
            Icon: CheckCircle2,
            iconColor: "text-emerald-500",
          };

  return (
    <Panel title="Thanh toán" divider>
      <div className="space-y-4">
        <FieldRow label="Tiền khách đưa">
          <MoneyInput value={draft.cashReceived} onChange={(v) => patch({ cashReceived: v })} />
        </FieldRow>
        <FieldRow label="Tiền chuyển khoản">
          <MoneyInput value={draft.bankTransferAmount} onChange={(v) => patch({ bankTransferAmount: v })} />
        </FieldRow>
      </div>
      <div className={cn("mt-3 flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-foreground", status.bg)}>
        <span className="flex items-center gap-1.5">
          <status.Icon className={cn("h-4 w-4", status.iconColor)} />
          {status.label}
        </span>
        <span>{vnd(status.amount)}</span>
      </div>
    </Panel>
  );
}

function NotePanel({ draft, patch }: { draft: Draft; patch: (p: Partial<Draft>) => void }) {
  const [tab, setTab] = useState<"invoice" | "internal" | "print">("internal");
  const tabs = [
    { key: "invoice" as const, label: "Hóa đơn", value: draft.noteInvoice, field: "noteInvoice" as const },
    { key: "internal" as const, label: "Nội bộ", value: draft.noteInternal, field: "noteInternal" as const },
    { key: "print" as const, label: "Để in", value: draft.notePrint, field: "notePrint" as const },
  ];
  const current = tabs.find((t) => t.key === tab)!;

  return (
    <Panel title="Ghi chú">
      <div className="mb-2 flex w-full gap-1 rounded-lg bg-muted p-1">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              "flex-1 rounded-md px-3 py-1 text-sm font-medium",
              tab === t.key ? "bg-card shadow-sm" : "text-muted-foreground"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      <Textarea
        value={current.value}
        onChange={(e) => patch({ [current.field]: e.target.value } as Partial<Draft>)}
        placeholder="Viết ghi chú..."
        className="h-[121px]"
      />
      <button
        type="button"
        className="mt-3 flex w-28 flex-col items-center gap-1 rounded-lg border border-dashed p-3 text-xs text-muted-foreground hover:bg-muted"
      >
        <UploadCloud className="h-5 w-5" />
        Tải lên
      </button>
    </Panel>
  );
}

function InfoPanel({
  draft,
  patch,
  staff,
}: {
  draft: Draft;
  patch: (p: Partial<Draft>) => void;
  staff: Staff[];
}) {
  return (
    <Panel title="Thông tin">
      <div className="space-y-3 text-sm">
        <FieldRow label="Tạo lúc" wide>
          <Input value={new Date(draft.createdAt).toLocaleString("vi-VN")} readOnly className="h-8 cursor-default" />
        </FieldRow>
        <FieldRow label="NV xử lý" wide>
          <StaffSelect
            staff={staff}
            value={draft.assignedStaffId}
            placeholder="— Chưa chọn —"
            onChange={(v) => patch({ assignedStaffId: v })}
          />
        </FieldRow>
        <FieldRow label="NV chăm sóc" wide>
          <StaffSelect
            staff={staff}
            value={draft.careStaffId}
            placeholder="Chọn NV chăm sóc"
            onChange={(v) => patch({ careStaffId: v })}
          />
        </FieldRow>
        <Dialog>
          <DialogTrigger asChild>
            <Button type="button" variant="outline" size="sm">
              + Thêm thẻ
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Quản lý thẻ</DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground">Tính năng gắn thẻ đang phát triển.</p>
          </DialogContent>
        </Dialog>
      </div>
    </Panel>
  );
}

function StaffSelect({
  staff,
  value,
  placeholder,
  onChange,
}: {
  staff: Staff[];
  value: string;
  placeholder: string;
  onChange: (v: string) => void;
}) {
  return (
    <select
      className="h-9 w-full rounded-md border bg-muted px-3 text-sm"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">{placeholder}</option>
      {staff.map((s) => (
        <option key={s.id} value={s.id}>
          {s.email}
        </option>
      ))}
    </select>
  );
}

function CustomerPanel({ draft, patch }: { draft: Draft; patch: (p: Partial<Draft>) => void }) {
  return (
    <Panel title="Khách hàng">
      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <Input placeholder="Tên khách hàng *" value={draft.customerName} onChange={(e) => patch({ customerName: e.target.value })} />
          <Input placeholder="SĐT" value={draft.customerPhone} onChange={(e) => patch({ customerPhone: e.target.value })} />
        </div>
        <Input placeholder="Địa chỉ email" value={draft.customerEmail} onChange={(e) => patch({ customerEmail: e.target.value })} />
      </div>
    </Panel>
  );
}

function ReceivingPanel({ draft, patch }: { draft: Draft; patch: (p: Partial<Draft>) => void }) {
  return (
    <Panel title="Nhận hàng">
      <div className="space-y-2">
        <FieldRow label="Dự kiến nhận hàng" wide>
          <Input type="date" value={draft.expectedDeliveryAt} onChange={(e) => patch({ expectedDeliveryAt: e.target.value })} />
        </FieldRow>
        <div className="grid grid-cols-2 gap-2">
          <Input placeholder="Tên người nhận" value={draft.recipientName} onChange={(e) => patch({ recipientName: e.target.value })} />
          <Input placeholder="Số điện thoại" value={draft.recipientPhone} onChange={(e) => patch({ recipientPhone: e.target.value })} />
        </div>
        <Input
          placeholder="Địa chỉ chi tiết"
          value={draft.recipientAddress}
          onChange={(e) => patch({ recipientAddress: e.target.value })}
        />
      </div>
    </Panel>
  );
}

function ShippingPanel({ draft, patch }: { draft: Draft; patch: (p: Partial<Draft>) => void }) {
  return (
    <Panel
      title="Vận chuyển"
      action={
        <select
          className="h-8 w-28 truncate rounded-lg border border-input bg-muted px-2 text-sm"
          value={draft.shippingUnit}
          onChange={(e) => patch({ shippingUnit: e.target.value })}
        >
          <option value="">Đơn vị VC</option>
          <option value="ghn">Giao Hàng Nhanh</option>
          <option value="ghtk">Giao Hàng Tiết Kiệm</option>
          <option value="viettelpost">Viettel Post</option>
          <option value="self">Tự giao</option>
        </select>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <Input placeholder="Mã vận đơn" value={draft.trackingCode} onChange={(e) => patch({ trackingCode: e.target.value })} />
        <MoneyInput label="Phí" value={draft.carrierFee} onChange={(v) => patch({ carrierFee: v })} />
      </div>
    </Panel>
  );
}

function FooterBar({
  totalDue,
  pending,
  onSave,
}: {
  totalDue: number;
  pending: boolean;
  onSave: (status: (typeof ORDER_STATUSES)[number]["slug"]) => void;
}) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-50 flex items-center justify-between border-t bg-card px-4 py-4 md:left-60">
      <div className="text-sm">
        <p>
          Tiền cần thu: <span className="font-semibold">{vnd(totalDue)}</span>
        </p>
        <p className="text-muted-foreground">COD: {vnd(totalDue)}</p>
      </div>
      <div className="flex gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline">
              <Printer className="mr-1.5 h-4 w-4" />
              In (F4)
              <ChevronDown className="ml-1.5 h-3.5 w-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {["Hóa đơn bán hàng", "Phiếu giao hàng", "Tem vận đơn"].map((t) => (
              <DropdownMenuItem key={t} disabled>
                {t}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="flex overflow-hidden rounded-md">
          <Button
            type="button"
            disabled={pending}
            className="rounded-r-none"
            onClick={() => onSave("confirmed")}
          >
            <Save className="mr-1.5 h-4 w-4" />
            {pending ? "Đang lưu..." : "Lưu (F2)"}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" disabled={pending} className="rounded-l-none border-l border-primary-foreground/20 px-2">
                <ChevronDown className="h-3.5 w-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {ORDER_STATUSES.filter((s) => s.slug !== "confirmed").map((s) => (
                <DropdownMenuItem key={s.slug} onClick={() => onSave(s.slug)}>
                  {s.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  );
}

function FieldRow({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <Label className="shrink-0 text-sm text-muted-foreground">{label}</Label>
      <div className={wide ? "w-[200px]" : "w-36"}>{children}</div>
    </div>
  );
}

const DIGITS_ONLY = /\D/g;
const DECIMAL_CHARS = /[^\d.]/g;

// Shared layout for "number field with a suffix and left-side spinner buttons" —
// used for money (đ, dot-grouped) and product quantity (unit, decimal) fields.
function SpinnerInput({
  value,
  onChange,
  suffix,
  label,
  className,
  invalid,
  step = 1,
  min = 0,
  formatThousands,
}: {
  value: number;
  onChange: (v: number) => void;
  suffix: string;
  label?: string;
  className?: string;
  invalid?: boolean;
  step?: number;
  min?: number;
  formatThousands?: boolean;
}) {
  // Reformatting on every keystroke fights the caret, so while editing we track the
  // raw text the user typed and only show the formatted form once blurred.
  const [text, setText] = useState<string | null>(null);
  const stripPattern = formatThousands ? DIGITS_ONLY : DECIMAL_CHARS;

  return (
    <div className={cn("group relative", className)}>
      {label ? (
        <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
          {label}
        </span>
      ) : (
        <div className="pointer-events-none absolute left-1 top-1/2 flex -translate-y-1/2 flex-col opacity-0 transition-opacity group-focus-within:pointer-events-auto group-focus-within:opacity-100">
          <button
            type="button"
            tabIndex={-1}
            onClick={() => onChange(value + step)}
            className="flex h-3.5 w-4 items-center justify-center text-muted-foreground hover:text-foreground"
          >
            <ChevronUp className="h-3 w-3" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={() => onChange(Math.max(min, value - step))}
            className="flex h-3.5 w-4 items-center justify-center text-muted-foreground hover:text-foreground"
          >
            <ChevronDown className="h-3 w-3" />
          </button>
        </div>
      )}
      <Input
        type="text"
        inputMode={formatThousands ? "numeric" : "decimal"}
        value={text ?? (formatThousands ? num(value) : String(value))}
        onFocus={() => setText(value === 0 ? "" : String(value))}
        onBlur={() => setText(null)}
        onChange={(e) => {
          const raw = e.target.value.replace(stripPattern, "");
          setText(raw);
          const n = Number(raw);
          onChange(Number.isFinite(n) ? n : 0);
        }}
        className={cn(
          "text-right [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
          label ? "pl-10" : "pl-7",
          suffix.length > 1 ? "pr-12" : "pr-6",
          invalid && "border-destructive"
        )}
      />
      <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
        {suffix}
      </span>
    </div>
  );
}

function MoneyInput({
  value,
  onChange,
  label,
  className,
}: {
  value: number;
  onChange: (v: number) => void;
  label?: string;
  className?: string;
}) {
  return (
    <SpinnerInput value={value} onChange={onChange} suffix="đ" label={label} className={className} formatThousands />
  );
}

function Row({ label, value, bold, tone }: { label: string; value: string; bold?: boolean; tone?: "destructive" }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className={cn(bold && "font-semibold", tone === "destructive" && "text-destructive")}>{value}</span>
    </div>
  );
}
