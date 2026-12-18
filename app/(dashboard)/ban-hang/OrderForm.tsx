"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Image as ImageIcon,
  Trash2,
  UploadCloud,
  Printer,
  Save,
  ChevronDown,
  Check,
  ChevronLeft,
  ChevronRight,
  XCircle,
  AlertCircle,
  CheckCircle2,
  Contact,
  House,
  Phone,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MoneyInput, SpinnerInput } from "@/components/dashboard/MoneyInput";
import { Textarea } from "@/components/ui/textarea";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type { Vat } from "@/lib/settings";
import { normPhone, vnd, vndate } from "@/lib/format";
import { ORDER_STATUSES, isBackward, isLocked } from "@/lib/orderStatus";
import { Row } from "@/components/dashboard/Row";
import { Panel } from "@/components/dashboard/Panel";
import { PaymentQr } from "@/components/dashboard/PaymentQr";
import { ShareInvoiceButton } from "@/components/dashboard/ShareInvoiceButton";
import { Avatar } from "@/components/dashboard/Avatar";
import { type CustomerPick } from "@/lib/customer-picks";
import { toast } from "@/lib/toast";
import { updateCustomerContact } from "../khach-hang/actions";
import { lineKey, type CartLine, type Draft, type OrderProduct, type StaffOption } from "./types";
import { saveOrder } from "./actions";
import { updateOrder } from "../don-hang/actions";

// Điện thoại: tạo đơn chia 4 bước (desktop và sửa đơn vẫn một trang).
const STEPS = ["Thông tin", "Sản phẩm", "Thanh toán", "Giao hàng"];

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
  shippingUnits,
  vat,
  orderId,
  currentStatus,
  onSaved,
}: {
  draft: Draft;
  onChange: (next: Draft) => void;
  products: OrderProduct[];
  staff: StaffOption[];
  customers: CustomerPick[];
  shippingUnits: string[];
  vat: Vat;
  // Có orderId = đang sửa đơn cũ (/don-hang/[id]) chứ không phải tạo
  // đơn mới ở trang /ban-hang: lưu bằng updateOrder, footer dính đáy <main>
  // thay vì fixed, và nút lưu chính giữ nguyên trạng thái hiện tại.
  orderId?: string;
  currentStatus?: string;
  onSaved?: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const [step, setStep] = useState(0);
  const top = useRef<HTMLDivElement>(null);

  const patch = (p: Partial<Draft>) => onChange({ ...draft, ...p });

  const subtotal = draft.lines.reduce((s, l) => s + l.quantity * l.unit_price, 0);
  // Thuế tính trên tiền sau giảm giá (+ phí vận chuyển nếu cấu hình), làm tròn đồng.
  const taxBase = Math.max(0, subtotal - draft.discountAmount + (vat.onShipping ? draft.shippingFee : 0));
  const taxAmount = draft.applyTax ? Math.round((taxBase * vat.rate) / 100) : 0;
  const totalDue = Math.max(
    0,
    subtotal - draft.discountAmount + draft.shippingFee + draft.surcharge + taxAmount
  );
  const remaining = totalDue - (draft.cashReceived + draft.bankTransferAmount);

  // ponytail: lô chưa gắn mẫu dùng chung nên tổng các dòng có thể lố; RPC vẫn chặn.
  const productByKey = new Map(products.map((p) => [lineKey(p.id, p.variant_id), p]));
  const blocking = draft.lines
    .map((l) => ({ line: l, issue: lineIssue(l, productByKey.get(lineKey(l.product_id, l.variant_id))) }))
    .find((x) => x.issue);

  const wizard = !orderId;
  const at = (n: number) => wizard && step !== n && "max-md:hidden";
  const blockingMessage =
    blocking &&
    (blocking.issue === "qty"
      ? `Số lượng "${blocking.line.product_name}" phải lớn hơn 0`
      : `"${blocking.line.product_name}" vượt tồn kho hiện có`);

  // Bấm bước nào cũng được; chỉ chặn khi đi qua bước Sản phẩm mà dòng hàng sai.
  function goStep(n: number) {
    if (n > 1 && blockingMessage) {
      setStep(1);
      setError(blockingMessage);
    } else {
      setStep(n);
      setError(null);
    }
    top.current?.scrollIntoView();
  }

  function addProduct(p: OrderProduct) {
    patch({
      lines: [
        ...draft.lines,
        {
          product_id: p.id,
          variant_id: p.variant_id,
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
    if (blockingMessage) {
      setStep(1);
      setError(blockingMessage);
      return;
    }
    // Khách gõ tay mà trùng SĐT khách cũ: RPC sẽ đổi tên khách cũ theo tên mới gõ.
    const phone = draft.customerPhone.trim();
    const owner = !draft.customerId && phone && customers.find((c) => normPhone(c.phone ?? "") === normPhone(phone));
    if (owner) {
      setStep(0);
      setError(`SĐT ${phone} là của khách "${owner.name}". Chọn khách đó ở ô Khách hàng, hoặc nhập số khác.`);
      return;
    }
    startTransition(async () => {
      try {
        if (orderId) {
          const res = await updateOrder(orderId, { ...draft, status, taxAmount });
          if (res?.error) return setError(res.error);
          onSaved?.();
        } else {
          // Không còn trang chi tiết để redirect sang — báo bằng toast (kiểu
          // Pancake) và về thẳng danh sách, nơi đơn vừa tạo đã nằm trên cùng.
          const created = await saveOrder({ ...draft, status, taxAmount });
          if ("error" in created) return setError(created.error ?? "Có lỗi xảy ra");
          toast("Thành công", `Tạo đơn hàng thành công (${created.code})`);
          router.push("/don-hang");
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Có lỗi xảy ra");
      }
    });
  }

  return (
    <div ref={top} className={cn("space-y-4", wizard && "max-md:flex max-md:flex-1 max-md:flex-col")}>
      {wizard && (
        <ol className="flex md:hidden">
          {STEPS.map((label, i) => (
            <li key={label} className="relative flex-1">
              {i > 0 && (
                <span className={cn("absolute top-3 right-1/2 h-px w-full", i <= step ? "bg-primary" : "bg-border")} />
              )}
              <button
                type="button"
                onClick={() => goStep(i)}
                aria-current={i === step ? "step" : undefined}
                className={cn("relative z-10 flex w-full flex-col items-center gap-1 text-xs", i === step ? "font-semibold text-primary" : "text-muted-foreground")}
              >
                <span className={cn("flex size-6 items-center justify-center rounded-full border bg-card", i <= step && "border-primary bg-primary text-primary-foreground")}>
                  {i < step ? <Check className="size-3.5" /> : i + 1}
                </span>
                {label}
              </button>
            </li>
          ))}
        </ol>
      )}

      {/* Dưới lg các khung xếp một cột theo thứ tự feedback KOPOS: Thông tin →
          Khách hàng → Nhận hàng → Sản phẩm → Giá trị → Thanh toán → Vận chuyển
          → Ghi chú. Các div bọc thành `contents` để order-* xếp lại được; từ lg
          vẫn là 2 cột như cũ. */}
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[2fr_1fr]">
        <div className="max-lg:contents lg:flex lg:flex-col lg:gap-4">
          <div className={cn("max-lg:order-4", at(1))}>
            <ProductPanel locked={isLocked(currentStatus ?? "")} products={products} lines={draft.lines} onAdd={addProduct} onUpdateLine={updateLine} onRemoveLine={removeLine} />
          </div>
          <div className="max-lg:contents lg:grid lg:flex-1 lg:grid-cols-2 lg:gap-4">
            <div className={cn("max-lg:order-5", at(2))}>
              <OrderValuePanel draft={draft} patch={patch} subtotal={subtotal} taxAmount={taxAmount} vatRate={vat.rate} totalDue={totalDue} />
            </div>
            <div className="max-lg:contents lg:flex lg:flex-col lg:gap-4">
              <div className={cn("max-lg:order-6", at(2))}>
                <PaymentPanel draft={draft} patch={patch} remaining={remaining} totalDue={totalDue} />
              </div>
              <div className={cn("max-lg:order-8 lg:flex-1", at(3))}>
                <NotePanel draft={draft} patch={patch} />
              </div>
            </div>
          </div>
        </div>

        <div className="max-lg:contents lg:flex lg:flex-col lg:gap-4">
          <div className={cn("max-lg:order-1", at(0))}>
            <InfoPanel draft={draft} patch={patch} staff={staff} />
          </div>
          <div className={cn("max-lg:order-2", at(0))}>
            <CustomerPanel draft={draft} patch={patch} customers={customers} staff={staff} />
          </div>
          <div className={cn("max-lg:order-3", at(0))}>
            <ReceivingPanel draft={draft} patch={patch} customers={customers} />
          </div>
          <div className={cn("max-lg:order-7 lg:flex-1", at(3))}>
            <ShippingPanel draft={draft} patch={patch} units={shippingUnits} />
          </div>
        </div>
      </div>

      {error && (
        <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
      )}

      {/* Điện thoại: đẩy thanh nút xuống đáy khi bước ngắn. */}
      {!orderId && <div className="h-20 max-md:!mt-auto max-md:h-0" />}
      <FooterBar
        step={wizard ? step : undefined}
        onStep={goStep}
        totalDue={totalDue}
        pending={pending}
        onSave={save}
        orderId={orderId}
        primaryStatus={(currentStatus as (typeof ORDER_STATUSES)[number]["slug"]) ?? "new"}
      />
    </div>
  );
}


function ProductPanel({
  locked,
  products,
  lines,
  onAdd,
  onUpdateLine,
  onRemoveLine,
}: {
  locked?: boolean;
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
  const byKey = new Map(products.map((p) => [lineKey(p.id, p.variant_id), p]));

  return (
    <Panel title="Sản phẩm">
      {locked && <p className="mb-2 text-xs text-muted-foreground">Đơn đã gửi hàng — không sửa sản phẩm nữa.</p>}
      <div className={cn("relative", locked && "hidden")}>
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Nhập mã, tên sản phẩm để tìm và thêm vào đơn"
        />
        {filtered.length > 0 && (
          <div className="absolute z-10 mt-1 max-h-[60vh] w-full divide-y overflow-y-auto rounded-lg border bg-card shadow-lg">
            {filtered.map((p) => (
              <button
                key={lineKey(p.id, p.variant_id)}
                type="button"
                onClick={() => {
                  onAdd(p);
                  setQuery("");
                }}
                className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-muted focus:bg-muted focus:outline-none"
              >
                {p.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.image_url} alt="" className="size-14 shrink-0 rounded-lg border object-cover" />
                ) : (
                  <span className="flex size-14 shrink-0 items-center justify-center rounded-lg border bg-muted text-muted-foreground">
                    <ImageIcon className="size-6" />
                  </span>
                )}
                <span className="min-w-0 flex-1 space-y-1">
                  <span className="flex items-start justify-between gap-2">
                    <span className="font-medium">{p.title ?? p.name}</span>
                    <span className="shrink-0 font-semibold text-emerald-600">{p.sale_price ? vnd(p.sale_price) : "—"}</span>
                  </span>
                  <span className="flex flex-wrap gap-1 text-xs">
                    <span className="rounded-md border border-pink-300 bg-pink-50 px-1.5 py-0.5 text-pink-600 [overflow-wrap:anywhere]">{p.code}</span>
                    {p.attributes && <span className="rounded-md border bg-muted px-1.5 py-0.5">{p.attributes}</span>}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    Kho hiện tại: Có thể bán:{" "}
                    <span className={cn("font-semibold", p.stock > 0 ? "text-primary" : "text-destructive")}>
                      {p.stock.toLocaleString("vi-VN")}
                    </span>
                  </span>
                </span>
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
          const product = byKey.get(lineKey(l.product_id, l.variant_id));
          const issue = lineIssue(l, product);
          return (
            <div key={i} inert={locked} className={cn("relative rounded-xl border p-2 max-md:p-3", locked && "opacity-70")}>
              <div className="flex items-center gap-2 max-md:flex-wrap max-md:justify-between max-md:gap-1.5">
                <div className="flex flex-1 items-center gap-2 text-sm font-medium max-md:mb-1.5 max-md:basis-full max-md:border-b max-md:pb-2.5 max-md:pr-8">
                  {product?.image_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={product.image_url} alt="" className="size-12 shrink-0 rounded-md object-cover md:hidden" />
                  )}
                  {l.product_name}
                </div>
                <SpinnerInput
                  value={l.quantity}
                  onChange={(v) => onUpdateLine(i, { quantity: v })}
                  suffix={l.unit}
                  min={0.001}
                  invalid={!!issue}
                  mobileStepper
                  className="w-32 max-md:w-28 max-md:shrink-0"
                />
                <span className="text-sm font-semibold text-muted-foreground">x</span>
                <MoneyInput
                  value={l.unit_price}
                  onChange={(v) => onUpdateLine(i, { unit_price: v })}
                  className="w-32 max-md:min-w-0 max-md:w-auto max-md:flex-1"
                />
                <span className="text-sm text-muted-foreground max-md:hidden">=</span>
                <span className="w-28 text-right text-sm font-medium max-md:hidden">{vnd(l.quantity * l.unit_price)}</span>
                <button onClick={() => onRemoveLine(i)} aria-label="Xoá dòng" className="rounded p-1 text-muted-foreground hover:text-destructive max-md:absolute max-md:top-2 max-md:right-2">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 flex items-center justify-between border-t pt-2.5 md:hidden">
                <span className="text-sm font-semibold text-primary">Ghi chú:</span>
                <span className="text-base font-bold text-orange-500">{vnd(l.quantity * l.unit_price)}</span>
              </div>
              <Input
                value={l.note ?? ""}
                onChange={(e) => onUpdateLine(i, { note: e.target.value })}
                aria-label={`Ghi chú ${l.product_name}`}
                placeholder="Ghi chú: xay thô, rang đậm..."
                className="mt-2 h-8 text-sm"
              />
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
        {lines.length > 0 && (
          <div className="flex items-center justify-between rounded-lg bg-primary/5 px-3 py-2 text-sm md:hidden">
            Tổng tiền hàng
            <span className="text-base font-bold">{vnd(lines.reduce((s, l) => s + l.quantity * l.unit_price, 0))}</span>
          </div>
        )}
      </div>
    </Panel>
  );
}

function OrderValuePanel({
  draft,
  patch,
  subtotal,
  taxAmount,
  vatRate,
  totalDue,
}: {
  draft: Draft;
  patch: (p: Partial<Draft>) => void;
  subtotal: number;
  taxAmount: number;
  vatRate: number;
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
            Tính thuế đơn hàng ({vatRate}%)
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
  totalDue,
}: {
  draft: Draft;
  patch: (p: Partial<Draft>) => void;
  remaining: number;
  totalDue: number;
}) {
  // Chọn hình thức thì ô tiền tương ứng tự nhảy theo tổng đơn (COD: chưa thu nên về 0).
  const pickMethod = (m: string) =>
    patch({
      paymentMethod: m,
      cashReceived: m === "cash" ? totalDue : 0,
      bankTransferAmount: m === "bank_transfer" ? totalDue : 0,
    });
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
            onChange={(e) => pickMethod(e.target.value)}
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
      {/* Chuyển khoản tự điền đủ tiền (remaining = 0) nhưng khách vẫn cần mã để quét. */}
      {(remaining > 0 || draft.paymentMethod === "bank_transfer") && <PaymentQr amount={remaining > 0 ? remaining : totalDue} />}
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
          <Input value={new Date(draft.createdAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })} readOnly className="h-8 cursor-default" />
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

// Khung thẻ khách có nút X ở góc, dùng cho cả khách cũ lẫn khách mới.
function CardShell({ label, onRemove, children }: { label: string; onRemove: () => void; children: React.ReactNode }) {
  return (
    <div className="relative rounded-lg border border-primary/40 bg-primary/5 p-3">
      <button
        type="button"
        onClick={onRemove}
        aria-label={label}
        className="absolute -top-2 -right-2 rounded-full bg-card text-destructive hover:text-destructive/80"
      >
        <XCircle className="h-5 w-5" />
      </button>
      {children}
    </div>
  );
}

// Thẻ khách hàng của Pancake: chọn được khách có sẵn rồi thì thay vì một dòng
// chữ "đã liên kết", hiện hẳn avatar + tên + số liệu mua hàng, bấm vào là mở
// modal hồ sơ. Đây là lối duy nhất vào hồ sơ khách từ phía đơn hàng — danh
// sách Đơn hàng để tên khách trơn vì cả dòng đã dẫn sang chi tiết đơn.
function CustomerCard({
  pick,
  staff,
  onUnlink,
  children,
}: {
  pick: CustomerPick;
  staff: StaffOption[];
  onUnlink: () => void;
  /** SĐT + email, nằm ngoài nút mở hồ sơ. */
  children?: React.ReactNode;
}) {
  const { spentShipped, success, orders, lastOrderDate } = pick.stats;

  return (
    <CardShell label="Bỏ liên kết khách hàng" onRemove={onUnlink}>
      <div className="flex items-start gap-3 border-b pb-2.5">
        <Avatar name={pick.name} />
        <div className="min-w-0 flex-1">
          {/* Tab mới: rời trang này là mất đơn đang nhập. */}
          <a href={`/khach-hang/${pick.id}`} target="_blank" rel="noreferrer" className="block text-left font-medium hover:underline">
            {pick.name}
          </a>
          {children}
        </div>
      </div>
      <div className="mt-2.5 grid gap-1 text-xs">
        <span className="text-muted-foreground">
          Tổng: <span className="font-medium text-foreground">{vnd(spentShipped)}</span>
        </span>
        <span className="text-muted-foreground">
          Thành công: <span className="font-medium text-secondary">{success}</span>/{orders} đơn
        </span>
        <span className="text-muted-foreground">
          Lần mua cuối:{" "}
          <span className="font-medium text-foreground">
            {lastOrderDate ? vndate(lastOrderDate) : "Chưa có lịch sử mua hàng"}
          </span>
        </span>
      </div>
    </CardShell>
  );
}

// Hiện như chữ; bấm vào thành ô nhập, rời ô là lưu. Để trống = giữ giá trị cũ.
function ContactField({
  label,
  type,
  value,
  onSave,
}: {
  label: string;
  type: "tel" | "email";
  value: string;
  onSave: (v: string) => void;
}) {
  const [editing, setEditing] = useState(false);

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className={cn("block w-full truncate py-0.5 text-left text-sm", value ? "text-muted-foreground" : "text-primary")}
      >
        {value || `+ Thêm ${label}`}
      </button>
    );
  }

  return (
    <Input
      autoFocus
      type={type}
      aria-label={label}
      defaultValue={value}
      className="mt-1 bg-card"
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      onBlur={(e) => {
        const next = e.target.value.trim();
        setEditing(false);
        if (!next || next === value) return;
        if (!e.target.checkValidity()) {
          toast("Chưa lưu", `${label} không hợp lệ`);
          return;
        }
        onSave(next);
      }}
    />
  );
}

// Thông tin đi theo khách đã chọn; bỏ khách thì xoá hết.
const NO_CUSTOMER = { customerPhone: "", customerEmail: "", recipientName: "", recipientPhone: "", recipientAddress: "" };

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
      recipientName: c.name,
      recipientPhone: c.phone,
      recipientAddress: c.address,
    });
    setQuery(null);
  }

  function typeName(value: string) {
    setQuery(value);
    // Đang gắn khách cũ mà gõ tiếp là tìm người khác: bỏ luôn SĐT/email/địa chỉ của người cũ.
    patch({
      customerName: value,
      customerId: "",
      ...(selected && NO_CUSTOMER),
    });
  }

  function unlink() {
    patch({ customerId: "", customerName: "", ...NO_CUSTOMER });
  }

  // Khách cũ thì ghi thẳng vào hồ sơ; khách mới chưa có hồ sơ, lưu cùng đơn.
  function saveContact(field: "phone" | "email", value: string) {
    const key = field === "phone" ? "customerPhone" : "customerEmail";
    const before = draft[key];
    patch({
      [key]: value,
      // Người nhận đang theo số cũ của khách thì đổi theo.
      ...(field === "phone" && draft.recipientPhone === before && { recipientPhone: value }),
    });
    if (!selected) return;
    updateCustomerContact(selected.id, field, value).then(
      () => toast("Đã lưu", "Cập nhật hồ sơ khách"),
      () => toast("Chưa lưu được", "Không cập nhật được hồ sơ khách")
    );
  }

  const contacts = (
    <>
      <ContactField label="SĐT" type="tel" value={draft.customerPhone} onSave={(v) => saveContact("phone", v)} />
      <ContactField label="email" type="email" value={draft.customerEmail} onSave={(v) => saveContact("email", v)} />
    </>
  );

  return (
    <Panel title="Khách hàng">
      <div className="space-y-2">
        <div className="relative">
            <Search className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" />
            <Input
              aria-label="Tìm hoặc nhập tên khách"
              className="pl-8"
              value={selected ? "" : draft.customerName}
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
        {selected ? (
          <CustomerCard pick={selected} staff={staff} onUnlink={unlink}>
            {contacts}
          </CustomerCard>
        ) : (
          draft.customerName && (
            <CardShell label="Xoá khách hàng" onRemove={unlink}>
              <div className="flex items-start gap-3">
                <Avatar name={draft.customerName} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{draft.customerName}</p>
                  <p className="text-xs text-muted-foreground">Khách mới</p>
                  {contacts}
                </div>
              </div>
            </CardShell>
          )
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
  const [editing, setEditing] = useState(false);
  const saved = customers.find((c) => c.id === draft.customerId)?.addresses ?? [];
  const name = draft.recipientName || draft.customerName;
  const phone = draft.recipientPhone || draft.customerPhone;

  return (
    <Panel title="Nhận hàng">
      <div className="space-y-2">
        <FieldRow label="Dự kiến nhận hàng">
          <Input type="date" className="ml-auto w-32" value={draft.expectedDeliveryAt} onChange={(e) => patch({ expectedDeliveryAt: e.target.value })} />
        </FieldRow>
        <div className="space-y-2 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium text-muted-foreground">Địa chỉ giao hàng</span>
            <button type="button" aria-expanded={editing} onClick={() => setEditing(!editing)} className="font-semibold text-primary">
              {editing ? "Xong" : "Thay đổi"}
            </button>
          </div>
          <div className="space-y-2 rounded-lg bg-muted p-3">
          {editing ? (
            <>
              {saved.length > 0 && (
                <select
                  className="h-8 w-full truncate rounded-lg border border-input bg-card px-2"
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
              )}
              <button
                type="button"
                onClick={() => patch({ recipientName: "", recipientPhone: "", recipientAddress: "" })}
                className="text-sm font-semibold text-primary"
              >
                + Thêm địa chỉ mới
              </button>
              <div className="grid grid-cols-2 gap-2">
                <Input
                  className="bg-card"
                  placeholder={draft.customerName || "Tên người nhận"}
                  value={draft.recipientName}
                  onChange={(e) => patch({ recipientName: e.target.value })}
                />
                <Input
                  className="bg-card"
                  placeholder={draft.customerPhone || "Số điện thoại"}
                  value={draft.recipientPhone}
                  onChange={(e) => patch({ recipientPhone: e.target.value })}
                />
              </div>
              <Input
                className="bg-card"
                placeholder="Địa chỉ chi tiết"
                value={draft.recipientAddress}
                onChange={(e) => patch({ recipientAddress: e.target.value })}
              />
            </>
          ) : (
            <>
              <div className="flex items-start gap-2 font-semibold">
                <Contact className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <span>{name || "Chưa có người nhận"}</span>
              </div>
              {phone && (
                <div className="flex items-start gap-2 font-medium text-primary">
                  <Phone className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  <span>{phone}</span>
                </div>
              )}
              <div className="flex items-start gap-2 font-medium">
                <House className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <span className={draft.recipientAddress ? "text-primary" : "text-muted-foreground"}>
                  {draft.recipientAddress || "Chưa có địa chỉ"}
                </span>
              </div>
            </>
          )}
          </div>
        </div>
      </div>
    </Panel>
  );
}

function ShippingPanel({ draft, patch, units }: { draft: Draft; patch: (p: Partial<Draft>) => void; units: string[] }) {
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
          {/* Đơn cũ có thể mang tên đã bị bỏ khỏi cấu hình: vẫn giữ để select không rơi về rỗng. */}
          {(units.includes(draft.shippingUnit) || !draft.shippingUnit ? units : [...units, draft.shippingUnit]).map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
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
  step,
  onStep,
  totalDue,
  pending,
  onSave,
  orderId,
  primaryStatus,
}: {
  // Có step = đang tạo đơn theo bước trên điện thoại.
  step?: number;
  onStep: (n: number) => void;
  totalDue: number;
  orderId?: string;
  pending: boolean;
  onSave: (status: (typeof ORDER_STATUSES)[number]["slug"]) => void;
  primaryStatus: (typeof ORDER_STATUSES)[number]["slug"];
}) {
  // Chưa tới bước cuối thì điện thoại chỉ có Quay lại / Tiếp tục.
  const midway = step !== undefined && step < STEPS.length - 1;

  return (
    <div
      className={cn(
        "z-40 flex flex-wrap items-center justify-between gap-2 border-t bg-card px-4 py-2 md:py-4",
        // Mobile: sticky trong <main> để không đè lên thanh tab ở footer.
        orderId ? "sticky -bottom-3 -mx-3 -mb-3 max-md:pb-[max(0.5rem,env(safe-area-inset-bottom))] md:-bottom-4 md:-mx-4 md:-mb-4" : "fixed inset-x-0 bottom-0 md:left-48 max-md:sticky max-md:-bottom-3 max-md:-mx-3 max-md:-mb-3"
      )}
    >
      <div className={cn("text-sm", midway && "max-md:hidden", (step !== undefined || orderId) && "max-md:w-full")}>
        <p className={cn(orderId && "max-md:flex max-md:justify-between")}>
          Tiền cần thu: <span className="font-semibold">{vnd(totalDue)}</span>
        </p>
        {/* Sửa đơn trên điện thoại: COD trùng số trên, bỏ cho footer thấp. */}
        <p className={cn("text-muted-foreground", orderId && "max-md:hidden")}>COD: {vnd(totalDue)}</p>
      </div>
      <div className={cn("flex gap-2", step !== undefined && "max-md:w-full max-md:pb-[env(safe-area-inset-bottom)]", orderId && "max-md:w-full max-md:[&>button]:h-11")}>
        {!!step && (
          <Button type="button" variant="outline" className="h-11 md:hidden" onClick={() => onStep(step - 1)}>
            <ChevronLeft className="size-4" /> Quay lại
          </Button>
        )}
        {midway && (
          <Button type="button" className="h-11 flex-1 md:hidden" onClick={() => onStep(step + 1)}>
            Tiếp tục ({step + 2}/{STEPS.length}) <ChevronRight className="size-4" />
          </Button>
        )}
        {orderId && <ShareInvoiceButton id={orderId} />}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline" className={cn(step !== undefined && "max-md:hidden")}>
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

        <div className={cn("flex overflow-hidden rounded-md", (step !== undefined || orderId) && "max-md:flex-1 max-md:[&>button]:h-11", midway && "max-md:hidden")}>
          <Button
            type="button"
            disabled={pending}
            className="flex-1 rounded-r-none"
            onClick={() => onSave(primaryStatus)}
          >
            <Save className="mr-1.5 h-4 w-4" />
            {pending ? "Đang lưu..." : step !== undefined ? "Lưu đơn hàng" : <>Lưu<span className="ml-1 max-md:hidden">(F2)</span></>}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" disabled={pending} className="rounded-l-none border-l border-primary-foreground/20 px-2">
                <ChevronDown className="h-3.5 w-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {ORDER_STATUSES.filter((s) => s.slug !== primaryStatus && s.slug !== "new" && !isBackward(primaryStatus, s.slug)).map((s) => (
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

