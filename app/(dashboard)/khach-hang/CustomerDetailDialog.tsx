"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { Lock, History, Plus, X } from "lucide-react";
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
import { Avatar } from "@/components/dashboard/Avatar";
import { useServerAction } from "@/components/dashboard/useServerAction";
import { ExportButton } from "@/components/dashboard/ExportButton";
import { selectCls } from "@/components/dashboard/Field";
import { ALL_ORDER_STATUSES } from "@/lib/orderStatus";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { cn } from "@/lib/utils";
import type { CustomerRecord } from "@/lib/customer-picks";
import { num, vnd, vndate, vntime } from "@/lib/format";
import {
  addCustomerNote,
  getCustomerDetail,
  updateCustomer,
  type CustomerDetail,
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

function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_1fr] items-center gap-2 text-sm">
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
  levels,
  defaultOpen,
  children,
}: {
  customer: CustomerRecord;
  staff: Staff[];
  levels: string[];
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
        className="max-h-[92vh] max-w-[min(1400px,95vw)] overflow-y-auto p-0 sm:max-w-[min(1400px,95vw)]"
      >
        <DialogHeader className="border-b px-4 py-3">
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
              <span>{staff.find((s) => s.id === customer.assigned_staff_id)?.email ?? "—"}</span>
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

        <div className="flex gap-4 border-b px-4 text-sm">
          <span className="border-b-2 border-primary pb-2 font-medium text-primary">
            Thông tin khách hàng
          </span>
          {/* ponytail: tab "Liên hệ" của Pancake gắn với hộp thoại Facebook/Zalo,
              chưa nối kênh chat nào. */}
          <span className="pb-2 text-muted-foreground/50">Liên hệ</span>
        </div>

        <form className="grid gap-4 px-4 pb-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <input type="hidden" name="id" value={customer.id} />

          <div className="space-y-4">
            <Panel title="Thông tin cá nhân" divider="header">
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
                <select name="gender" defaultValue={customer.gender ?? ""} className={selectCls}>
                  <option value="">Giới tính</option>
                  <option value="nam">Nam</option>
                  <option value="nu">Nữ</option>
                  <option value="khac">Khác</option>
                </select>
              </InfoRow>
              <InfoRow label="Số điện thoại">
                <Input name="phone" defaultValue={customer.phone ?? ""} placeholder="Chưa có thông tin" />
              </InfoRow>
              <InfoRow label="Email">
                <Input name="email" type="email" defaultValue={customer.email ?? ""} placeholder="Chưa có thông tin" />
              </InfoRow>
              <InfoRow label="Địa chỉ">
                <Input name="address" defaultValue={customer.address ?? ""} placeholder="Chưa có thông tin" />
              </InfoRow>
              <InfoRow label="Loại khách">
                <select name="customer_type" defaultValue={customer.customer_type} className={selectCls}>
                  <option value="ban_le">Bán lẻ</option>
                  <option value="ban_si">Bán sỉ</option>
                </select>
              </InfoRow>
              <InfoRow label="Trạng thái">
                <select name="status" defaultValue={customer.status} className={selectCls}>
                  <option value="active">Đang hoạt động</option>
                  <option value="inactive">Ngừng hoạt động</option>
                </select>
              </InfoRow>
              <InfoRow label="Phân công cho">
                <select
                  name="assigned_staff_id"
                  defaultValue={customer.assigned_staff_id ?? ""}
                  className={selectCls}
                >
                  <option value="">— Chưa phân công —</option>
                  {staff.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.email}
                    </option>
                  ))}
                </select>
              </InfoRow>
            </Panel>

            <Panel title="Thông tin mua hàng" divider="header">
              <InfoRow label="Mã giới thiệu">
                <span className="flex h-9 items-center rounded-md border bg-muted px-3 font-mono text-sm">
                  {customer.referral_code}
                </span>
              </InfoRow>
              <InfoRow label="Người giới thiệu">
                {/* Chỉ dựng ô sau khi có detail: bấm Lưu lúc còn đang tải thì ô
                    rỗng sẽ được hiểu là "xoá người giới thiệu". Không render ô
                    thì action bỏ qua cột đó. */}
                {detail ? (
                  <Input
                    name="referrer_code"
                    defaultValue={detail.referrerCode ?? ""}
                    placeholder="Mã giới thiệu của người giới thiệu"
                  />
                ) : (
                  <span className="text-sm text-muted-foreground">…</span>
                )}
              </InfoRow>
              <InfoRow label="Số lần giới thiệu">
                <span className="text-sm">{detail ? num(detail.referralCount) : "…"}</span>
              </InfoRow>
              <InfoRow label="Lần mua cuối">
                <span className="text-sm">{detail ? vndate(lastOrderDate) : "…"}</span>
              </InfoRow>
              <InfoRow label="Cấp độ">
                <Input
                  name="level"
                  list="customer-levels"
                  defaultValue={customer.level ?? ""}
                  placeholder="Chọn cấp độ"
                />
                <datalist id="customer-levels">
                  {levels.map((l) => (
                    <option key={l} value={l} />
                  ))}
                </datalist>
              </InfoRow>
              <InfoRow label="Giảm giá theo level">
                <span>
                  <input type="hidden" name="has_level_discount" value="1" />
                  <Switch name="level_discount" defaultChecked={customer.level_discount} />
                </span>
              </InfoRow>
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
                        Đã mua (đơn xác nhận):{" "}
                        <span className="font-medium text-foreground">{vnd(detail.debtSummary.ordered)}</span>
                      </span>
                      <span>
                        Đã thu: <span className="font-medium text-foreground">{vnd(detail.debtSummary.paid)}</span>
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
                    <div key={n.id} className="rounded-lg bg-muted px-3 py-2 text-sm">
                      <p className="whitespace-pre-wrap">{n.content}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {n.created_by ?? "—"} · {vntime(n.created_at)}
                      </p>
                    </div>
                  ))}
                </div>
              </Panel>

              {/* Sổ địa chỉ suy ra từ địa chỉ mặc định + địa chỉ nhận hàng các
                  đơn cũ (buildCustomerPicks), nên nút + chỉ là sửa ô "Địa chỉ"
                  bên trái hoặc tạo đơn mới. */}
              <Panel
                title="Địa chỉ"
                divider="header"
                action={<Plus className="h-4 w-4 text-muted-foreground/50" />}
              >
                {detail?.addresses.length === 0 && (
                  <p className="text-sm text-muted-foreground">Trống</p>
                )}
                {detail?.addresses.map((a) => (
                  <div key={a.address} className="rounded-lg border px-3 py-2 text-sm">
                    <p className="font-medium">
                      {a.name || customer.name}
                      {a.phone && <span className="text-muted-foreground"> · {a.phone}</span>}
                    </p>
                    <p className="text-muted-foreground">{a.address}</p>
                  </div>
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
