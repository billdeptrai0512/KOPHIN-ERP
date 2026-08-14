"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { TagInput } from "@/components/ui/tag-input";
import { Thumb } from "@/components/dashboard/Thumb";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DataTable } from "@/components/dashboard/DataTable";
import { useServerAction } from "@/components/dashboard/useServerAction";
import { cn } from "@/lib/utils";
import { vnd, vndate } from "@/lib/format";
import { getSupplierDetail, updateSupplier, type SupplierDetail } from "../actions";
import { Field, StackedField } from "./Field";

const BANKS = [
  "Vietcombank",
  "Techcombank",
  "BIDV",
  "ACB",
  "MB Bank",
  "VPBank",
  "Agribank",
  "Sacombank",
  "TPBank",
  "VietinBank",
];

const RIGHT_TABS = [
  { slug: "cong-no", label: "Công nợ" },
  { slug: "lich-su", label: "Lịch sử công nợ" },
] as const;

const DEBT_STATUS_LABEL: Record<string, string> = {
  chua_giao_dich: "Chưa giao dịch",
  thanh_toan_1_phan: "Thanh toán 1 phần",
  da_giao_dich: "Đã giao dịch",
  da_huy: "Đã huỷ",
};
const DEBT_STATUS_CLS: Record<string, string> = {
  chua_giao_dich: "bg-muted text-muted-foreground",
  thanh_toan_1_phan: "bg-accent/15 text-accent",
  da_giao_dich: "bg-secondary/15 text-secondary",
  da_huy: "bg-destructive/10 text-destructive",
};

export type SupplierEdit = {
  id: string;
  code: string;
  name: string;
  phone: string;
  type: string;
  status: string;
  description: string;
  tags: string[];
  image_url: string;
  bank_name: string;
  bank_account_holder: string;
  bank_account_number: string;
  address: string;
};

// Modal hồ sơ nhà cung cấp: vừa sửa thông tin (bên trái, y hệt SupplierFormDialog
// lúc tạo) vừa xem công nợ (bên phải, giống Pancake và giống modal khách hàng) —
// thay cho việc dùng chung form tạo/sửa hẹp không có chỗ cho công nợ.
export function SupplierDetailDialog({
  supplier,
  children,
}: {
  supplier: SupplierEdit;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<SupplierDetail | null>(null);
  const [tab, setTab] = useState<(typeof RIGHT_TABS)[number]["slug"]>("cong-no");
  const [status, setStatus] = useState(supplier.status);
  const { pending, error, run } = useServerAction();

  function onOpenChange(next: boolean) {
    if (next) {
      setDetail(null);
      setTab("cong-no");
      run(async () => setDetail(await getSupplierDetail(supplier.id)));
    }
    setOpen(next);
  }

  function submit(formData: FormData) {
    run(async () => {
      await updateSupplier(formData);
      setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-[min(1100px,95vw)] overflow-y-auto bg-muted gap-0 p-0 sm:max-w-[min(1100px,95vw)]">
        <DialogHeader className="border-b bg-card px-4 py-3">
          <DialogTitle className="flex items-center gap-3">
            <Thumb src={supplier.image_url} alt={supplier.name} />
            {supplier.name}
            <span className="text-xs font-normal text-muted-foreground">{supplier.code || "—"}</span>
          </DialogTitle>
        </DialogHeader>

        <form className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
          <input type="hidden" name="id" value={supplier.id} />

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-sm text-muted-foreground">Trạng thái</Label>
              <Select name="status" defaultValue={status} onValueChange={setStatus}>
                <SelectTrigger className="w-full">
                  <span
                    className={cn(
                      "mr-1 inline-block size-2 shrink-0 rounded-full",
                      status === "active" ? "bg-secondary" : "bg-muted-foreground"
                    )}
                  />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Đang hoạt động</SelectItem>
                  <SelectItem value="inactive">Ngừng hoạt động</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-3 rounded-xl border bg-card p-4">
              <h4 className="text-sm font-semibold">Thông tin</h4>
              <Field label="Mã nhà cung cấp">
                <Input name="code" placeholder="Mã nhà cung cấp" defaultValue={supplier.code} />
              </Field>
              <Field label="Tên nhà cung cấp">
                <Input name="name" placeholder="Tên nhà cung cấp" required defaultValue={supplier.name} />
              </Field>
              <Field label="Số điện thoại">
                <Input name="phone" placeholder="SĐT" defaultValue={supplier.phone} />
              </Field>
              <Field label="Loại nhà cung cấp">
                <Select name="type" defaultValue={supplier.type || "san_pham"}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="san_pham">Sản phẩm</SelectItem>
                    <SelectItem value="npl">Nguyên phụ liệu</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <StackedField label="Mô tả">
                <Textarea name="description" placeholder="Mô tả nhà cung cấp" defaultValue={supplier.description} />
              </StackedField>
              <StackedField label="Hình ảnh (URL)">
                <div className="flex items-center gap-2">
                  <Thumb src={supplier.image_url} alt={supplier.name} />
                  <Input name="image_url" placeholder="https://..." defaultValue={supplier.image_url} />
                </div>
              </StackedField>
              <StackedField label="Thẻ">
                <TagInput name="tags" placeholder="Thêm thẻ..." defaultValue={supplier.tags} />
              </StackedField>
            </div>

            <div className="space-y-3 rounded-xl border bg-card p-4">
              <h4 className="text-sm font-semibold">Thanh toán</h4>
              <Field label="Ngân hàng">
                <Select name="bank_name" defaultValue={supplier.bank_name || undefined}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Chọn ngân hàng" />
                  </SelectTrigger>
                  <SelectContent>
                    {BANKS.map((b) => (
                      <SelectItem key={b} value={b}>
                        {b}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Chủ tài khoản">
                <Input name="bank_account_holder" placeholder="Chủ tài khoản" defaultValue={supplier.bank_account_holder} />
              </Field>
              <Field label="Số tài khoản">
                <Input name="bank_account_number" placeholder="Số tài khoản" defaultValue={supplier.bank_account_number} />
              </Field>
            </div>

            <div className="space-y-3 rounded-xl border bg-card p-4">
              <h4 className="text-sm font-semibold">Địa chỉ</h4>
              <Input name="address" placeholder="Địa chỉ" defaultValue={supplier.address} />
            </div>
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
                  <p className="py-8 text-center text-sm text-muted-foreground">Đang tải…</p>
                )}

                {detail && tab === "cong-no" && (
                  <>
                    <DataTable
                      headers={["Mã", "Nội dung", "Loại", "Tổng tiền", "Đã trả", "Hạn", "Trạng thái"]}
                      rows={detail.debts.map((d) => [
                        <span key="c" className="font-medium text-primary">
                          {d.code}
                        </span>,
                        d.name,
                        d.kind === "phai_thu" ? "Phải thu" : "Phải trả",
                        vnd(d.total),
                        vnd(d.paid),
                        vndate(d.due_date),
                        <Badge key="s" variant="outline" className={DEBT_STATUS_CLS[d.status] ?? "text-muted-foreground"}>
                          {DEBT_STATUS_LABEL[d.status] ?? d.status}
                        </Badge>,
                      ])}
                      empty="Chưa có công nợ ghi nhận"
                    />
                    <div className="flex flex-wrap gap-x-6 text-sm text-muted-foreground">
                      <span>
                        Phải thu: <span className="font-medium text-foreground">{vnd(detail.debtSummary.receivable)}</span>
                      </span>
                      <span>
                        Phải trả: <span className="font-medium text-foreground">{vnd(detail.debtSummary.payable)}</span>
                      </span>
                      <span>
                        Tổng nợ: <span className="font-medium text-destructive">{vnd(detail.debtSummary.total)}</span>
                      </span>
                    </div>
                  </>
                )}

                {detail && tab === "lich-su" && (
                  <DataTable
                    headers={["Mã phiếu", "Ngày", "Loại", "Công nợ", "Số tiền", "Ghi chú"]}
                    rows={detail.payments.map((p) => [
                      <span key="c" className="font-medium text-primary">
                        {p.code}
                      </span>,
                      vndate(p.paid_at),
                      p.direction === "thu" ? "Thu" : "Chi",
                      p.debtCode,
                      vnd(p.amount),
                      p.note || "—",
                    ])}
                    empty="Chưa có lịch sử thanh toán"
                  />
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t pt-3 lg:col-span-2">
            {error && <span className="text-sm text-destructive">{error}</span>}
            <Button type="submit" disabled={pending} formAction={submit}>
              Lưu thay đổi
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
