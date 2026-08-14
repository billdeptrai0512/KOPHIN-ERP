"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { Lock, History, Pencil, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { TagInput } from "@/components/ui/tag-input";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { DataTable } from "@/components/dashboard/DataTable";
import { Panel } from "@/components/dashboard/Panel";
import { ConfirmDialog } from "@/components/dashboard/ConfirmDialog";
import { Avatar } from "@/components/dashboard/Avatar";
import { useServerAction } from "@/components/dashboard/useServerAction";
import { ExportButton } from "@/components/dashboard/ExportButton";
import { Field, selectCls } from "@/components/dashboard/Field";
import { ALL_ORDER_STATUSES } from "@/lib/orderStatus";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { cn } from "@/lib/utils";
import type { CustomerAddress, CustomerRecord } from "@/lib/customer-picks";
import { num, vnd, vndate, vntime } from "@/lib/format";
import {
  addCustomerNote,
  deleteCustomerAddress,
  deleteCustomerNote,
  saveCustomerAddress,
  getCustomerDetail,
  updateCustomer,
  updateCustomerNote,
  type CustomerDetail,
  type CustomerNote,
} from "./actions";

type Staff = { id: string; email: string | null };

const RIGHT_TABS = [
  { slug: "mua-hang", label: "Mua hàng" },
  { slug: "doi-tra", label: "Đơn đổi trả" },
  { slug: "cong-no", label: "Công nợ" },
  { slug: "lich-su", label: "Lịch sử" },
] as const;

const ORDER_HEADERS = ["Mã", "Sản phẩm", "Thẻ", "Ngày", "Tổng tiền", "Trạng thái"];
const orderStatusLabel = (slug: string) =>
  ALL_ORDER_STATUSES.find((s) => s.slug === slug)?.label ?? slug;

// Dùng cho cả nút + lẫn nút sửa của từng dòng. Radix render qua portal nên
// <form> này không lồng trong form hồ sơ dù nút bấm nằm bên trong.
function AddressDialog({
  customerId,
  edit,
  onSaved,
  children,
}: {
  customerId: string;
  // Có edit là đang sửa dòng đó, không thì là thêm mới.
  edit?: CustomerAddress;
  onSaved: (address: CustomerAddress) => void;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const { pending, error, run } = useServerAction();

  function submit(formData: FormData) {
    formData.set("customer_id", customerId);
    run(async () => {
      const saved = await saveCustomerAddress(formData);
      if (saved) onSaved(saved);
      setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{edit ? "Sửa địa chỉ khách hàng" : "Thêm địa chỉ khách hàng"}</DialogTitle>
        </DialogHeader>
        <form className="space-y-3">
          <input type="hidden" name="old_address" value={edit?.address ?? ""} />
          <Field label="Tên người nhận">
            <Input name="name" defaultValue={edit?.name} placeholder="Nhập tên người nhận" />
          </Field>
          <Field label="Số điện thoại">
            <Input name="phone" defaultValue={edit?.phone} placeholder="Nhập số điện thoại" />
          </Field>
          {/* ponytail: chưa có dữ liệu tỉnh/quận/phường nên là ô nhập, không
              phải ô chọn như mockup. Lúc sửa gộp lại một ô: chuỗi đã lưu là
              hai phần ghép sẵn, tách ngược ra dễ sai hơn là để nguyên. */}
          {edit ? (
            <Field label="Địa chỉ">
              <Input name="street" defaultValue={edit.address} />
            </Field>
          ) : (
            <>
              <Field label="Địa chỉ">
                <Input name="area" placeholder="Tỉnh / Quận / Phường" />
              </Field>
              <Field label="Số nhà / Tên đường">
                <Input name="street" placeholder="Nhập số nhà / tên đường" />
              </Field>
            </>
          )}
          <div className="flex items-center justify-end gap-2 pt-1">
            {error && <span className="mr-auto text-sm text-destructive">{error}</span>}
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Hủy
              </Button>
            </DialogClose>
            <Button type="submit" disabled={pending} formAction={submit}>
              Lưu
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// Một dòng trong thẻ "Địa chỉ". Chỉ địa chỉ tự thêm mới có nút sửa/xoá: địa
// chỉ mặc định và địa chỉ suy từ đơn cũ không nằm trong customers.addresses.
function AddressRow({
  address,
  customerId,
  fallbackName,
  onChange,
}: {
  address: CustomerAddress;
  customerId: string;
  fallbackName: string;
  onChange: (next: CustomerAddress | null) => void;
}) {
  const { pending, run } = useServerAction();

  return (
    <div className="group flex items-start gap-2 rounded-lg border px-3 py-2 text-sm">
      <div className="min-w-0 flex-1">
        <p className="font-medium">
          {address.name || fallbackName}
          {address.phone && <span className="text-muted-foreground"> · {address.phone}</span>}
        </p>
        <p className="text-muted-foreground">{address.address}</p>
      </div>
      {address.saved && (
        <div className="flex shrink-0 items-center gap-2 text-muted-foreground opacity-0 group-hover:opacity-100 focus-within:opacity-100">
          <AddressDialog customerId={customerId} edit={address} onSaved={onChange}>
            <button type="button" aria-label="Sửa địa chỉ" disabled={pending}>
              <Pencil className="h-3.5 w-3.5" />
            </button>
          </AddressDialog>
          <ConfirmDialog
            message="Bạn có đồng ý xóa địa chỉ này"
            onConfirm={() =>
              run(async () => {
                await deleteCustomerAddress(customerId, address.address);
                onChange(null);
              })
            }
          >
            <button type="button" aria-label="Xoá địa chỉ" disabled={pending}>
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </ConfirmDialog>
        </div>
      )}
    </div>
  );
}

// Một dòng "Trao đổi". onChange(null) là đã xoá, ngược lại là nội dung mới —
// modal chỉ vá lại state chứ không tải lại cả hồ sơ vì một dòng chữ.
function NoteRow({
  note,
  onChange,
}: {
  note: CustomerNote;
  onChange: (next: CustomerNote | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const { pending, run } = useServerAction();

  function save(content: string) {
    const next = content.trim();
    setEditing(false);
    if (!next || next === note.content) return;
    run(async () => {
      await updateCustomerNote(note.id, next);
      onChange({ ...note, content: next });
    });
  }

  return (
    <div className="group rounded-lg bg-muted px-3 py-2 text-sm">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span>{note.created_by ?? "—"}</span>
        <span>{vntime(note.created_at)}</span>
        <button
          type="button"
          aria-label="Sửa ghi chú"
          disabled={pending}
          onClick={() => setEditing(true)}
          className="ml-auto opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <ConfirmDialog
          title="Cảnh báo"
          message="Bạn có đồng ý xóa ghi chú này"
          onConfirm={() =>
            run(async () => {
              await deleteCustomerNote(note.id);
              onChange(null);
            })
          }
        >
          <button
            type="button"
            aria-label="Xoá ghi chú"
            disabled={pending}
            className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </ConfirmDialog>
      </div>
      {editing ? (
        <Textarea
          autoFocus
          defaultValue={note.content}
          className="mt-1"
          onBlur={(e) => save(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setEditing(false);
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              save(e.currentTarget.value);
            }
          }}
        />
      ) : (
        <p className="mt-1 whitespace-pre-wrap">{note.content}</p>
      )}
    </div>
  );
}

// Nhãn và ô nhập là ô của *cùng một* lưới (display: contents) chứ mỗi dòng một
// lưới riêng: cột nhãn tự rộng bằng nhãn dài nhất, khỏi đặt cứng 110px làm
// "Giảm giá theo level" xuống dòng, mà các ô nhập vẫn thẳng hàng và full width.
function InfoGrid({ children }: { children: React.ReactNode }) {
  return (
    // Ô nhập full width nên tự chạm mép phải; chữ và công tắc thì không, phải
    // đẩy — nếu không cột phải trông so le.
    <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2.5 text-sm [&>*>*:last-child]:justify-self-end">
      {children}
    </div>
  );
}

function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="contents">
      <span className="text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

// Modal hồ sơ khách hàng: vừa xem (đơn hàng, công nợ, thu chi, địa chỉ) vừa
// sửa, thay cho trang /khach-hang/[id] cũ — Pancake không có trang chi tiết
// riêng, bấm vào dòng là mở thẳng modal này.
export function CustomerDetailDialog({
  customer,
  staff,
  defaultOpen,
  children,
}: {
  customer: CustomerRecord;
  staff: Staff[];
  // /khach-hang/[id] chuyển hướng về ?customer=<id> để link từ Đơn hàng vẫn mở
  // đúng hồ sơ — dòng khớp id sẽ bung sẵn modal.
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(!!defaultOpen);
  const [detail, setDetail] = useState<CustomerDetail | null>(null);
  const [tab, setTab] = useState<string>("mua-hang");
  const [note, setNote] = useState("");
  const { pending, error, run } = useServerAction();

  // Tải lúc mở chứ không nhận sẵn từ trang danh sách, và tải lại mỗi lần mở để
  // không hiện dữ liệu cũ sau khi vừa sửa ở modal khác.
  function load() {
    setDetail(null);
    setTab("mua-hang");
    run(async () => setDetail(await getCustomerDetail(customer.id)));
  }

  function onOpenChange(next: boolean) {
    if (next) load();
    setOpen(next);
  }

  useEffect(() => {
    if (defaultOpen) load();
    // Chỉ chạy lúc mount, cho trường hợp modal bung sẵn theo URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function submit(formData: FormData) {
    run(async () => {
      await updateCustomer(formData);
      setOpen(false);
    });
  }

  // Ô "Trao đổi" không dùng <form> lồng trong form hồ sơ (HTML không cho), gọi
  // thẳng server action. Ghi chú mới trả về luôn nên chỉ ghép vào state, khỏi
  // tải lại cả hồ sơ (đơn hàng, công nợ, thu chi) chỉ vì thêm một dòng chữ.
  function sendNote() {
    const content = note.trim();
    if (!content) return;
    const fd = new FormData();
    fd.set("customer_id", customer.id);
    fd.set("content", content);
    run(async () => {
      const saved = await addCustomerNote(fd);
      if (saved) setDetail((d) => (d ? { ...d, notes: [saved, ...d.notes] } : d));
      setNote("");
    });
  }

  const orders = detail?.orders ?? [];
  const active = orders.filter((o) => o.status !== "cancelled");
  const lastOrderDate = active[0]?.order_date ?? null;
  const spent = active.reduce((s, o) => s + o.total_amount, 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      {/* Header cao (avatar + 2 cột thông tin) nên nút X mặc định (absolute
          top-2 right-2) nằm chồng lên "Tạo đơn" — tự đặt X vào cuối hàng. */}
      <DialogContent
        showCloseButton={false}
        className="max-h-[92vh] max-w-[min(1400px,95vw)] overflow-y-auto bg-muted gap-0 p-0 sm:max-w-[min(1400px,95vw)]"
      >
        <DialogHeader className="border-b bg-card px-4 py-3">
          <DialogTitle className="flex flex-wrap items-center gap-4">
            <Avatar name={customer.name} className="size-12 text-lg" />
            <span className="flex flex-col gap-1">
              <span className="text-base">{customer.name}</span>
              <span className="text-xs font-normal text-muted-foreground">
                {customer.level || "Chưa có cấp độ"}
              </span>
            </span>
            <span className="h-10 w-px bg-border" />
            <span className="flex flex-col gap-1 text-xs font-normal">
              <span className="text-muted-foreground">Nhân viên tạo</span>
              <span>{customer.created_by ?? "—"}</span>
            </span>
            <span className="flex flex-col gap-1 text-xs font-normal">
              <span className="text-muted-foreground">Phân công cho</span>
              {/* Ô nằm ngoài <form> nên dùng thuộc tính form= để vẫn gửi kèm khi Lưu. */}
              <select
                form="customer-form"
                name="assigned_staff_id"
                defaultValue={customer.assigned_staff_id ?? ""}
                className="h-4 w-fit border-none bg-transparent p-0 text-xs font-normal"
              >
                <option value="">Chưa phân công</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.email}
                  </option>
                ))}
              </select>
            </span>
            <span className="ml-auto flex items-center gap-2">
              {/* ponytail: Pancake có nhật ký sửa hồ sơ và khoá hồ sơ — chưa có
                  bảng lịch sử thay đổi nào để đọc. */}
              <History className="h-4 w-4 text-muted-foreground/50" />
              <Lock className="h-4 w-4 text-muted-foreground/50" />
              <Button asChild size="sm">
                <Link href={`/ban-hang?customer=${customer.id}`}>Tạo đơn</Link>
              </Button>
              <span className="h-6 w-px bg-border" />
              <DialogClose asChild>
                <Button variant="ghost" size="icon-sm" aria-label="Đóng">
                  <X />
                </Button>
              </DialogClose>
            </span>
          </DialogTitle>
        </DialogHeader>

        {/* px-8: thụt bằng tiêu đề trong thẻ bên dưới (p-4 của form + p-4 của Panel) */}
        <div className="flex gap-4 border-b bg-card px-8 pt-3 text-sm">
          <span className="border-b-2 border-primary pb-2 font-medium text-primary">
            Thông tin khách hàng
          </span>
        </div>

        <form id="customer-form" className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <input type="hidden" name="id" value={customer.id} />

          <div className="space-y-4">
            <Panel title="Thông tin cá nhân" divider="header">
              <InfoGrid>
                <InfoRow label="Tên khách hàng">
                  <Input name="name" required defaultValue={customer.name} />
                </InfoRow>
                <InfoRow label="CCCD">
                  <Input name="cccd" defaultValue={customer.cccd ?? ""} placeholder="Nhập CCCD" />
                </InfoRow>
                <InfoRow label="Ngày sinh">
                  <Input name="birthday" type="date" defaultValue={customer.birthday ?? ""} />
                </InfoRow>
                <InfoRow label="Giới tính">
                  <select
                    name="gender"
                    defaultValue={customer.gender ?? ""}
                    // ponytail: :has() thay cho state — chưa chọn thì chữ mờ như placeholder
                    className={`${selectCls} [&:has(option[value='']:checked)]:text-muted-foreground`}
                  >
                    <option value="" hidden>
                      Giới tính
                    </option>
                    <option value="nam">Nam</option>
                    <option value="nu">Nữ</option>
                  </select>
                </InfoRow>
                <InfoRow label="Số điện thoại">
                  <Input name="phone" defaultValue={customer.phone ?? ""} placeholder="Chưa có thông tin" />
                </InfoRow>
                <InfoRow label="Email">
                  <Input name="email" type="email" defaultValue={customer.email ?? ""} placeholder="Chưa có thông tin" />
                </InfoRow>
              </InfoGrid>
            </Panel>

            <Panel title="Thông tin mua hàng" divider="header">
              <InfoGrid>
                <InfoRow label="Mã giới thiệu">
                  <span className="flex h-9 items-center rounded-md border bg-muted px-3 font-mono text-sm">
                    {customer.referral_code}
                  </span>
                </InfoRow>
                <InfoRow label="Số lần giới thiệu">
                  <span className="text-sm">{detail ? num(detail.referralCount) : "…"}</span>
                </InfoRow>
                <InfoRow label="Lần mua cuối">
                  <span className="text-sm">{detail ? vndate(lastOrderDate) : "…"}</span>
                </InfoRow>
                <InfoRow label="Giảm giá theo level">
                  <span>
                    <input type="hidden" name="has_level_discount" value="1" />
                    <Switch name="level_discount" defaultChecked={customer.level_discount} />
                  </span>
                </InfoRow>
              </InfoGrid>
              <div className="space-y-1.5 text-sm">
                <span className="text-muted-foreground">Thẻ</span>
                <TagInput name="tags" defaultValue={customer.tags ?? []} placeholder="Thêm thẻ rồi Enter" />
              </div>
            </Panel>

            <Panel title="Nguồn khách" divider="header">
              <TagInput
                name="sources"
                defaultValue={customer.sources ?? []}
                placeholder="Facebook, Zalo, Giới thiệu…"
              />
            </Panel>

            <Panel title="Thông tin xuất hóa đơn" divider="header">
              <InfoGrid>
                <InfoRow label="Tên đơn vị / công ty">
                  <Input
                    name="invoice_company_name"
                    defaultValue={customer.invoice_company_name ?? ""}
                    placeholder="Tên xuất trên hóa đơn"
                  />
                </InfoRow>
                <InfoRow label="Mã số thuế">
                  <Input
                    name="invoice_tax_code"
                    defaultValue={customer.invoice_tax_code ?? ""}
                    placeholder="Nhập mã số thuế"
                  />
                </InfoRow>
                <InfoRow label="Địa chỉ xuất hóa đơn">
                  <Input
                    name="invoice_address"
                    defaultValue={customer.invoice_address ?? ""}
                    placeholder="Có thể khác địa chỉ giao hàng"
                  />
                </InfoRow>
              </InfoGrid>
            </Panel>
          </div>

          <div className="space-y-4">
            <div className="rounded-xl border bg-card">
              <div className="flex gap-4 border-b px-4 text-sm">
                {RIGHT_TABS.map((t) => (
                  <button
                    key={t.slug}
                    type="button"
                    onClick={() => setTab(t.slug)}
                    className={cn(
                      "pt-2.5 pb-2",
                      tab === t.slug
                        ? "border-b-2 border-primary font-medium text-primary"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="space-y-3 p-4">
                {!detail && (
                  <p
                    className={cn(
                      "py-8 text-center text-sm",
                      error ? "text-destructive" : "text-muted-foreground"
                    )}
                  >
                    {error ?? "Đang tải…"}
                  </p>
                )}

                {detail && tab === "mua-hang" && (
                  <>
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold">Danh sách đơn hàng</h3>
                      <ExportButton
                        filename={`don-hang-${customer.name}`}
                        headers={ORDER_HEADERS}
                        rows={detail.orders.map((o) => [
                          o.code,
                          o.products,
                          o.tags.join(", "),
                          vndate(o.order_date),
                          o.total_amount,
                          orderStatusLabel(o.status),
                        ])}
                      />
                    </div>
                    <DataTable
                      headers={ORDER_HEADERS}
                      rows={detail.orders.map((o) => [
                        <span key="c" className="font-medium text-primary">
                          {o.code}
                        </span>,
                        <span key="p" className="whitespace-normal">
                          {o.products}
                        </span>,
                        o.tags.join(", ") || "—",
                        vndate(o.order_date),
                        vnd(o.total_amount),
                        <StatusBadge key="s" status={o.status} />,
                      ])}
                      empty="Chưa có đơn hàng"
                    />
                    <div className="flex flex-wrap gap-x-6 text-sm text-muted-foreground">
                      <span>
                        Đã mua: <span className="font-medium text-foreground">{num(active.length)}</span> lần
                      </span>
                      <span>
                        Đã nhận:{" "}
                        <span className="font-medium text-foreground">
                          {num(active.filter((o) => o.status === "shipped").length)}
                        </span>{" "}
                        lần
                      </span>
                      <span>
                        Đã chi: <span className="font-medium text-foreground">{vnd(spent)}</span>
                      </span>
                    </div>
                  </>
                )}

                {/* ponytail: chưa có luồng trả hàng (orders.status dừng ở
                    'shipped'), xem 0023 — tab để đúng mockup. */}
                {detail && tab === "doi-tra" && (
                  <p className="py-8 text-center text-sm text-muted-foreground">Chưa có đơn đổi trả</p>
                )}

                {detail && tab === "cong-no" && (
                  <>
                    <DataTable
                      headers={["Mã", "Nội dung", "Loại", "Tổng tiền", "Đã trả", "Hạn"]}
                      rows={detail.debts.map((d) => [
                        <span key="c" className="font-medium text-primary">
                          {d.code}
                        </span>,
                        d.name,
                        d.kind === "phai_thu" ? "Phải thu" : "Phải trả",
                        vnd(d.total),
                        vnd(d.paid),
                        vndate(d.due_date),
                      ])}
                      empty="Chưa có công nợ ghi nhận riêng"
                    />
                    <div className="flex flex-wrap gap-x-6 text-sm text-muted-foreground">
                      <span>
                        Tổng công nợ:{" "}
                        <span className="font-medium text-foreground">{vnd(detail.debtSummary.ordered)}</span>
                      </span>
                      <span>
                        Đã thanh toán:{" "}
                        <span className="font-medium text-foreground">{vnd(detail.debtSummary.paid)}</span>
                      </span>
                      <span>
                        Còn nợ:{" "}
                        <span className="font-medium text-destructive">{vnd(detail.debtSummary.balance)}</span>
                      </span>
                    </div>
                  </>
                )}

                {detail && tab === "lich-su" && (
                  <DataTable
                    headers={["Mã phiếu", "Ngày", "Loại", "Đơn", "Số tiền", "Ghi chú"]}
                    rows={detail.payments.map((p) => [
                      <span key="c" className="font-medium text-primary">
                        {p.code}
                      </span>,
                      vndate(p.paid_at),
                      p.direction === "thu" ? "Thu" : "Chi",
                      p.orderCode ?? "—",
                      vnd(p.amount),
                      p.note || "—",
                    ])}
                    empty="Chưa có phiếu thu chi"
                  />
                )}
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <Panel title="Trao đổi" divider="header">
                <Textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      sendNote();
                    }
                  }}
                  placeholder="Nhập nội dung ghi chú (Enter để gửi)"
                />
                <div className="space-y-2">
                  {detail?.notes.length === 0 && (
                    <p className="text-sm text-muted-foreground">Chưa có ghi chú</p>
                  )}
                  {detail?.notes.map((n) => (
                    <NoteRow
                      key={n.id}
                      note={n}
                      onChange={(next) =>
                        setDetail((d) =>
                          d
                            ? {
                                ...d,
                                notes: next
                                  ? d.notes.map((x) => (x.id === n.id ? next : x))
                                  : d.notes.filter((x) => x.id !== n.id),
                              }
                            : d
                        )
                      }
                    />
                  ))}
                </div>
              </Panel>

              {/* Sổ địa chỉ gộp địa chỉ nhập tay (customers.addresses) với các
                  địa chỉ nhận hàng của đơn cũ — xem buildCustomerPicks. */}
              <Panel
                title="Địa chỉ"
                divider="header"
                action={
                  <AddressDialog
                    customerId={customer.id}
                    onSaved={(a) =>
                      setDetail((d) =>
                        d ? { ...d, addresses: [...d.addresses, { ...a, saved: true }] } : d
                      )
                    }
                  >
                    <Button type="button" variant="ghost" size="icon-sm" aria-label="Thêm địa chỉ">
                      <Plus className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  </AddressDialog>
                }
              >
                {detail?.addresses.length === 0 && (
                  <p className="text-sm text-muted-foreground">Trống</p>
                )}
                {detail?.addresses.map((a) => (
                  <AddressRow
                    key={a.address}
                    address={a}
                    customerId={customer.id}
                    fallbackName={customer.name}
                    onChange={(next) =>
                      setDetail((d) =>
                        d
                          ? {
                              ...d,
                              addresses: next
                                ? d.addresses.map((x) =>
                                    x.address === a.address ? { ...next, saved: true } : x
                                  )
                                : d.addresses.filter((x) => x.address !== a.address),
                            }
                          : d
                      )
                    }
                  />
                ))}
              </Panel>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t pt-3 lg:col-span-2">
            {error && <span className="text-sm text-destructive">{error}</span>}
            <Badge variant="outline" className="mr-auto font-mono">
              {customer.referral_code}
            </Badge>
            <Button type="submit" disabled={pending} formAction={submit}>
              Lưu thay đổi
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
