"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Trash2,
  UploadCloud,
  Printer,
  Save,
  ChevronDown,
  MoreVertical,
  XCircle,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MoneyInput, SpinnerInput } from "@/components/dashboard/MoneyInput";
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
import { vnd, vndate } from "@/lib/format";
import { ORDER_STATUSES } from "@/lib/orderStatus";
import { Row } from "@/components/dashboard/Row";
import { Panel } from "@/components/dashboard/Panel";
import { PaymentQr } from "@/components/dashboard/PaymentQr";
import { ShareInvoiceButton } from "@/components/dashboard/ShareInvoiceButton";
import { Avatar } from "@/components/dashboard/Avatar";
import { type CustomerPick } from "@/lib/customer-picks";
import { CustomerDetailDialog } from "../khach-hang/CustomerDetailDialog";
import { toast } from "@/lib/toast";
import type { CartLine, Draft, OrderProduct, StaffOption } from "./types";
import { saveOrder } from "./actions";
import { updateOrder } from "../don-hang/actions";

// Luật chặn lưu của 1 dòng hàng. Cảnh báo đỏ dưới từng dòng và lỗi lúc bấm Lưu
// phải dùng chung luật này, nếu không sẽ có dòng đỏ mà vẫn lưu được (hoặc
// ngược lại).
function lineIssue(l: CartLine, product?: OrderProduct): "qty" | "stock" | null {
  if (!(l.quantity > 0)) return "qty";
  if (product && !product.allow_negative_stock && l.quantity > product.stock) return "stock";
  return null;
}

export function OrderForm({
  draft,
  onChange,
  products,
  staff,
  customers,
  orderId,
  currentStatus,
  onSaved,
}: {
  draft: Draft;
  onChange: (next: Draft) => void;
  products: OrderProduct[];
  staff: StaffOption[];
  customers: CustomerPick[];
  // Có orderId = đang sửa đơn cũ trong modal (/don-hang) chứ không phải tạo
  // đơn mới ở trang /ban-hang: lưu bằng updateOrder, footer dính đáy modal
  // thay vì đáy viewport, và nút lưu chính giữ nguyên trạng thái hiện tại.
  orderId?: string;
  currentStatus?: string;
  onSaved?: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const patch = (p: Partial<Draft>) => onChange({ ...draft, ...p });

  const subtotal = draft.lines.reduce((s, l) => s + l.quantity * l.unit_price, 0);
  const taxAmount = draft.applyTax ? subtotal * 0.08 : 0;
  const totalDue = Math.max(
    0,
    subtotal - draft.discountAmount + draft.shippingFee + draft.surcharge + taxAmount
  );
  const remaining = totalDue - (draft.cashReceived + draft.bankTransferAmount);

  const productById = new Map(products.map((p) => [p.id, p]));
  const blocking = draft.lines
    .map((l) => ({ line: l, issue: lineIssue(l, productById.get(l.product_id)) }))
    .find((x) => x.issue);

  function addProduct(p: OrderProduct) {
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
    if (blocking) {
      setError(
        blocking.issue === "qty"
          ? `Số lượng "${blocking.line.product_name}" phải lớn hơn 0`
          : `"${blocking.line.product_name}" vượt tồn kho hiện có`
      );
      return;
    }
    startTransition(async () => {
      try {
        if (orderId) {
          await updateOrder(orderId, { ...draft, status });
          onSaved?.();
        } else {
          // Không còn trang chi tiết để redirect sang — báo bằng toast (kiểu
          // Pancake) và về thẳng danh sách, nơi đơn vừa tạo đã nằm trên cùng.
          const created = await saveOrder({ ...draft, status });
          toast("Thành công", `Tạo đơn hàng thành công (${created.code})`);
          router.push("/don-hang");
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Có lỗi xảy ra");
      }
    });
  }

  return (
    <div className="space-y-4">
      {/* Dưới lg các khung xếp một cột theo thứ tự feedback KOPOS: Thông tin →
          Khách hàng → Nhận hàng → Sản phẩm → Giá trị → Thanh toán → Vận chuyển
          → Ghi chú. Các div bọc thành `contents` để order-* xếp lại được; từ lg
          vẫn là 2 cột như cũ. */}
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[2fr_1fr]">
        <div className="max-lg:contents lg:space-y-4">
          <div className="max-lg:order-4">
            <ProductPanel products={products} lines={draft.lines} onAdd={addProduct} onUpdateLine={updateLine} onRemoveLine={removeLine} />
          </div>
          <div className="max-lg:contents lg:grid lg:grid-cols-2 lg:gap-4">
            <div className="max-lg:order-5">
              <OrderValuePanel draft={draft} patch={patch} subtotal={subtotal} taxAmount={taxAmount} totalDue={totalDue} />
            </div>
            <div className="max-lg:contents lg:space-y-4">
              <div className="max-lg:order-6">
                <PaymentPanel draft={draft} patch={patch} remaining={remaining} />
              </div>
              <div className="max-lg:order-8">
                <NotePanel draft={draft} patch={patch} />
              </div>
            </div>
          </div>
        </div>

        <div className="max-lg:contents lg:space-y-4">
          <div className="max-lg:order-1">
            <InfoPanel draft={draft} patch={patch} staff={staff} />
          </div>
          <div className="max-lg:order-2">
            <CustomerPanel draft={draft} patch={patch} customers={customers} staff={staff} />
          </div>
          <div className="max-lg:order-3">
            <ReceivingPanel draft={draft} patch={patch} customers={customers} />
          </div>
          <div className="max-lg:order-7">
            <ShippingPanel draft={draft} patch={patch} />
          </div>
        </div>
      </div>

      {error && (
        <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
      )}

      {!orderId && <div className="h-20" />}
      <FooterBar
        totalDue={totalDue}
        pending={pending}
        onSave={save}
        embedded={!!orderId}
        orderId={orderId}
        primaryStatus={(currentStatus as (typeof ORDER_STATUSES)[number]["slug"]) ?? "new"}
      />
    </div>
  );
}


function ProductPanel({
  products,
  lines,
  onAdd,
  onUpdateLine,
  onRemoveLine,
}: {
  products: OrderProduct[];
  lines: Draft["lines"];
  onAdd: (p: OrderProduct) => void;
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
          const issue = lineIssue(l, product);
          return (
            <div key={i} className="rounded-lg border p-2">
              <div className="flex items-center gap-2 max-md:flex-wrap">
                <div className="flex-1 text-sm font-medium max-md:basis-full">{l.product_name}</div>
                <SpinnerInput
                  value={l.quantity}
                  onChange={(v) => onUpdateLine(i, { quantity: v })}
                  suffix={l.unit}
                  min={0.001}
                  invalid={!!issue}
                  className="w-32 max-md:w-28"
                />
                <span className="text-sm text-muted-foreground">x</span>
                <MoneyInput
                  value={l.unit_price}
                  onChange={(v) => onUpdateLine(i, { unit_price: v })}
                  className="w-32 max-md:w-28"
                />
                <span className="text-sm text-muted-foreground max-md:hidden">=</span>
                <span className="w-28 text-right text-sm font-medium max-md:ml-auto">{vnd(l.quantity * l.unit_price)}</span>
                <button onClick={() => onRemoveLine(i)} className="rounded p-1 text-muted-foreground hover:text-destructive">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              {issue === "qty" && (
                <p className="mt-1 text-xs text-destructive">Số lượng phải lớn hơn 0</p>
              )}
              {issue === "stock" && (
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
    <Panel title="Giá trị đơn hàng" divider="body">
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
    <Panel title="Thanh toán" divider="body">
      <div className="space-y-4">
        <FieldRow label="Hình thức thanh toán">
          <select
            className="h-9 w-full rounded-lg border border-input bg-background px-2 text-sm"
            value={draft.paymentMethod}
            onChange={(e) => patch({ paymentMethod: e.target.value })}
          >
            <option value="">Chưa chọn</option>
            <option value="cash">Tiền mặt</option>
            <option value="bank_transfer">Chuyển khoản</option>
            <option value="cod">COD</option>
          </select>
        </FieldRow>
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
      {remaining > 0 && <PaymentQr amount={remaining} />}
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
  staff: StaffOption[];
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
  staff: StaffOption[];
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

// Thẻ khách hàng của Pancake: chọn được khách có sẵn rồi thì thay vì một dòng
// chữ "đã liên kết", hiện hẳn avatar + tên + số liệu mua hàng, bấm vào là mở
// modal hồ sơ. Đây là lối duy nhất vào hồ sơ khách từ phía đơn hàng — danh
// sách Đơn hàng để tên khách trơn vì cả dòng đã là nút mở modal sửa đơn.
function CustomerCard({
  pick,
  customers,
  staff,
  onUnlink,
}: {
  pick: CustomerPick;
  customers: CustomerPick[];
  staff: StaffOption[];
  onUnlink: () => void;
}) {
  const { spentShipped, success, orders, lastOrderDate } = pick.stats;

  return (
    <div className="relative rounded-lg border border-primary/40 bg-primary/5 p-3">
      <button
        type="button"
        onClick={onUnlink}
        aria-label="Bỏ liên kết khách hàng"
        className="absolute -top-2 -right-2 rounded-full bg-card text-destructive hover:text-destructive/80"
      >
        <XCircle className="h-5 w-5" />
      </button>

      <CustomerDetailDialog customer={pick.record} staff={staff}>
        <button type="button" className="w-full text-left">
          <span className="flex items-center gap-3 border-b pb-2.5">
            <Avatar name={pick.name} />
            <span className="font-medium hover:underline">{pick.name}</span>
          </span>
          <span className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
            <span className="text-muted-foreground">
              Tổng: <span className="font-medium text-foreground">{vnd(spentShipped)}</span>
            </span>
            <span className="text-muted-foreground">
              Thành công: <span className="font-medium text-secondary">{success}</span>/{orders} đơn
            </span>
            <span className="col-span-2 text-muted-foreground">
              Lần mua cuối:{" "}
              <span className="font-medium text-foreground">
                {lastOrderDate ? vndate(lastOrderDate) : "Chưa có lịch sử mua hàng"}
              </span>
            </span>
          </span>
        </button>
      </CustomerDetailDialog>
    </div>
  );
}

function CustomerPanel({
  draft,
  patch,
  customers,
  staff,
}: {
  draft: Draft;
  patch: (p: Partial<Draft>) => void;
  customers: CustomerPick[];
  staff: StaffOption[];
}) {
  const [query, setQuery] = useState<string | null>(null);
  const selected = customers.find((c) => c.id === draft.customerId);

  // Gõ vào ô tên/SĐT là tìm khách có sẵn; chỉ khi bấm chọn mới gắn customerId.
  // Gõ tay tiếp thì bỏ liên kết — nếu không, sửa tên khách A sẽ âm thầm ghi đè
  // hồ sơ khách A trong khi người dùng tưởng đang nhập khách mới.
  const matches =
    query === null || query.trim() === ""
      ? []
      : customers
          .filter((c) => `${c.name} ${c.phone}`.toLowerCase().includes(query.trim().toLowerCase()))
          .slice(0, 6);

  function pick(c: CustomerPick) {
    patch({
      customerId: c.id,
      customerName: c.name,
      customerPhone: c.phone,
      customerEmail: c.email,
    });
    setQuery(null);
  }

  function typeName(value: string) {
    setQuery(value);
    patch({ customerName: value, customerId: "" });
  }

  function unlink() {
    patch({ customerId: "", customerName: "", customerPhone: "", customerEmail: "" });
  }

  return (
    <Panel title="Khách hàng">
      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <div className="relative">
            <Input
              placeholder="Tên khách hàng *"
              value={draft.customerName}
              onChange={(e) => typeName(e.target.value)}
              onBlur={() => setTimeout(() => setQuery(null), 150)}
            />
            {matches.length > 0 && (
              <div className="absolute z-20 mt-1 w-full divide-y overflow-hidden rounded-lg border bg-card shadow-lg">
                {matches.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(c)}
                    className="block w-full px-3 py-2 text-left text-sm hover:bg-muted"
                  >
                    <span className="block font-medium">{c.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {c.phone || "Chưa có SĐT"}
                      {c.addresses.length > 0 && ` · ${c.addresses.length} địa chỉ`}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <Input
            placeholder="SĐT"
            value={draft.customerPhone}
            onChange={(e) => patch({ customerPhone: e.target.value })}
          />
        </div>
        <Input
          placeholder="Địa chỉ email"
          value={draft.customerEmail}
          onChange={(e) => patch({ customerEmail: e.target.value })}
        />
        {selected && (
          <CustomerCard pick={selected} customers={customers} staff={staff} onUnlink={unlink} />
        )}
      </div>
    </Panel>
  );
}

function ReceivingPanel({
  draft,
  patch,
  customers,
}: {
  draft: Draft;
  patch: (p: Partial<Draft>) => void;
  customers: CustomerPick[];
}) {
  const selected = customers.find((c) => c.id === draft.customerId);
  const saved = selected?.addresses ?? [];

  return (
    <Panel
      title="Nhận hàng"
      action={
        saved.length > 0 ? (
          <select
            className="h-8 w-32 truncate rounded-lg border border-input bg-muted px-2 text-sm"
            value=""
            onChange={(e) => {
              const a = saved[Number(e.target.value)];
              if (!a) return;
              patch({
                recipientAddress: a.address,
                recipientName: a.name || draft.recipientName,
                recipientPhone: a.phone || draft.recipientPhone,
              });
            }}
          >
            <option value="">Địa chỉ cũ</option>
            {saved.map((a, i) => (
              <option key={a.address} value={i}>
                {a.address}
              </option>
            ))}
          </select>
        ) : undefined
      }
    >
      <div className="space-y-2">
        <FieldRow label="Dự kiến nhận hàng" wide>
          <Input type="date" value={draft.expectedDeliveryAt} onChange={(e) => patch({ expectedDeliveryAt: e.target.value })} />
        </FieldRow>
        <FieldRow label="Hạn bàn giao" wide>
          <Input type="date" value={draft.handoverDeadlineAt} onChange={(e) => patch({ handoverDeadlineAt: e.target.value })} />
        </FieldRow>
        {/* Bỏ trống thì giao cho chính khách hàng — placeholder cho thấy giá trị
            sẽ dùng, khỏi bắt nhập lại tên/SĐT vừa gõ ở panel Khách hàng. */}
        <div className="grid grid-cols-2 gap-2">
          <Input
            placeholder={draft.customerName || "Tên người nhận"}
            value={draft.recipientName}
            onChange={(e) => patch({ recipientName: e.target.value })}
          />
          <Input
            placeholder={draft.customerPhone || "Số điện thoại"}
            value={draft.recipientPhone}
            onChange={(e) => patch({ recipientPhone: e.target.value })}
          />
        </div>
        <Input
          placeholder={selected?.address || "Địa chỉ chi tiết"}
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
  embedded,
  orderId,
  primaryStatus,
}: {
  totalDue: number;
  orderId?: string;
  pending: boolean;
  onSave: (status: (typeof ORDER_STATUSES)[number]["slug"]) => void;
  embedded?: boolean;
  primaryStatus: (typeof ORDER_STATUSES)[number]["slug"];
}) {
  return (
    <div
      className={cn(
        "z-40 flex flex-wrap items-center justify-between gap-2 border-t bg-card px-4 py-2 md:py-4",
        // Mobile: sticky trong <main> để không đè lên thanh tab ở footer.
        embedded ? "sticky bottom-0" : "fixed inset-x-0 bottom-0 md:left-60 max-md:sticky max-md:-bottom-3 max-md:-mx-3"
      )}
    >
      <div className="text-sm">
        <p>
          Tiền cần thu: <span className="font-semibold">{vnd(totalDue)}</span>
        </p>
        <p className="text-muted-foreground">COD: {vnd(totalDue)}</p>
      </div>
      <div className="flex gap-2">
        {orderId && <ShareInvoiceButton id={orderId} />}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline">
              <Printer className="mr-1.5 h-4 w-4" />
              In (F4)
              <ChevronDown className="ml-1.5 h-3.5 w-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {/* Đơn chưa lưu thì chưa có id để in. ponytail: Tem vận đơn do đơn vị
                vận chuyển cấp — chờ tích hợp GHN/GHTK. */}
            {[
              ["Hóa đơn bán hàng", ""],
              ["Phiếu giao hàng", "/giao-hang"],
            ].map(([label, path]) => (
              <DropdownMenuItem key={label} disabled={!orderId} onClick={() => window.open(`/in/${orderId}${path}`, "_blank")}>
                {label}
              </DropdownMenuItem>
            ))}
            <DropdownMenuItem disabled>Tem vận đơn</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="flex overflow-hidden rounded-md">
          <Button
            type="button"
            disabled={pending}
            className="rounded-r-none"
            onClick={() => onSave(primaryStatus)}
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
              {ORDER_STATUSES.filter((s) => s.slug !== primaryStatus).map((s) => (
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

