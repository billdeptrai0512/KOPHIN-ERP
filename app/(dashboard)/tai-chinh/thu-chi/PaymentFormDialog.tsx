"use client";

import { useState } from "react";
import { MinusCircle, Plus, PlusCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { MoneyInput } from "@/components/dashboard/MoneyInput";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, selectCls } from "@/components/dashboard/Field";
import { makeSubmitThen } from "@/components/dashboard/submitThen";
import { TagInput } from "@/components/ui/tag-input";
import { recordPayment } from "./actions";

type Option = { id: string; name: string; code?: string };

// Không có `payment` = nút "Tạo thu chi"; có kèm `payment.id` = bấm vào dòng ở
// bảng để sửa, `children` là <tr> làm trigger. Có `payment` mà không có id là
// phiếu mới điền sẵn — nút "Thanh toán" ở modal công nợ dùng đường này.
export function PaymentFormDialog({
  customers,
  orders = [],
  payment,
  children,
}: {
  customers: Option[];
  orders?: { id: string; code: string }[];
  payment?: any;
  children?: React.ReactNode;
}) {
  const initialDirection = payment?.direction ?? "thu";
  const [open, setOpen] = useState(false);
  const [direction, setDirection] = useState<"thu" | "chi">(initialDirection);
  const submitThen = makeSubmitThen(setOpen, () => setDirection(initialDirection));

  const today = new Date().toISOString().slice(0, 10);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children ?? <Button>Tạo thu chi</Button>}</DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto bg-muted gap-0 p-0 sm:max-w-3xl">
        <DialogHeader className="border-b bg-card px-4 py-3">
          <DialogTitle>
            {payment?.id ? `Thay đổi thông tin phiếu #${payment.code}` : "Tạo mới"}
          </DialogTitle>
        </DialogHeader>

        <form>
          {payment?.id && (
            <>
              <input type="hidden" name="id" value={payment.id} />
              {/* Giữ nguyên trạng thái khi bấm "Lưu"; nút "Hoàn thành" ghi đè. */}
              <input type="hidden" name="status" value={payment.status} />
            </>
          )}
          {/* Phiếu lập từ nút "Thanh toán" của công nợ — giữ liên kết để
              debts.paid_amount tính lại được. */}
          <input type="hidden" name="debt_id" value={payment?.debt_id ?? ""} />

          {/* Nền modal xám, phần nhập nằm trong một thẻ trắng như Pancake. */}
          <div className="m-4 space-y-4 rounded-xl border bg-card p-4">
            <div className="grid gap-4 border-b pb-4 sm:grid-cols-2">
              <Field label="Mô tả:">
                <Input name="note" defaultValue={payment?.note ?? ""} placeholder="Nhập tên" />
              </Field>
              <Field label="Loại phiếu:">
                <div className="flex gap-1 rounded-lg bg-background p-1 text-sm">
                  {(["thu", "chi"] as const).map((d) => (
                    <label
                      key={d}
                      className={`flex-1 cursor-pointer rounded-md px-3 py-1 text-center font-medium ${
                        direction === d ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                      }`}
                    >
                      <input
                        type="radio"
                        name="direction"
                        value={d}
                        className="sr-only"
                        checked={direction === d}
                        onChange={() => setDirection(d)}
                      />
                      Phiếu {d}
                    </label>
                  ))}
                </div>
              </Field>
            </div>

            {/* Phiếu quảng cáo là luồng riêng của Pancake (gắn tài khoản ads) —
                để đúng chỗ, chưa nối được gì. */}
            <div className="flex w-fit gap-1 rounded-lg bg-background p-1 text-sm">
              <span className="rounded-md bg-card px-3 py-1 font-medium shadow-sm">
                Phiếu {direction} mặc định
              </span>
              <span className="px-3 py-1 text-muted-foreground/50">Phiếu {direction} quảng cáo</span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Thẻ:">
                <TagInput name="tags" defaultValue={payment?.tags ?? []} placeholder="Nhập thẻ rồi Enter" />
              </Field>
              <Field label="Loại thu/chi:">
                <select disabled className={selectCls}>
                  <option>Khác</option>
                </select>
              </Field>

              <Field label="Khách hàng:">
                <select
                  name="customer_id"
                  defaultValue={payment?.customer_id ?? ""}
                  className={selectCls}
                >
                  <option value="">Chọn khách hàng</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Đơn hàng liên quan:">
                <select name="order_id" defaultValue={payment?.order_id ?? ""} className={selectCls}>
                  <option value="">Chọn đơn hàng</option>
                  {orders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.code}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Kho hàng:">
                <select disabled className={selectCls}>
                  <option>Chọn kho hàng</option>
                </select>
              </Field>
              <Field label="Số dư thay đổi:">
                <div className="flex items-center gap-2">
                  {/* Dấu +/- cho biết phiếu làm quỹ tăng hay giảm, như Pancake. */}
                  {direction === "thu" ? (
                    <PlusCircle className="h-4 w-4 shrink-0 text-secondary" />
                  ) : (
                    <MinusCircle className="h-4 w-4 shrink-0 text-destructive" />
                  )}
                  <MoneyInput
                    name="amount"
                    defaultValue={Number(payment?.amount) || 0}
                    className="flex-1"
                  />
                </div>
              </Field>

              <Field label="Hình thức thanh toán:">
                <select name="method" defaultValue={payment?.method ?? "cash"} className={selectCls}>
                  <option value="cash">Tiền mặt</option>
                  <option value="bank_transfer">Chuyển khoản</option>
                </select>
              </Field>
              <Field label="Phát sinh lúc:">
                <Input
                  name="paid_at"
                  type="date"
                  defaultValue={payment?.paid_at?.slice(0, 10) ?? today}
                />
              </Field>

              <Field label="Thời gian phân bổ:">
                <div className="flex items-center gap-2">
                  <Input disabled placeholder="Ngày bắt đầu" />
                  <span className="text-muted-foreground">→</span>
                  <Input disabled placeholder="Ngày kết thúc" />
                </div>
              </Field>
              <Field label="Nguồn thu / chi:">
                <select disabled className={selectCls}>
                  <option>Chọn nguồn</option>
                </select>
              </Field>

              <Field label="Ghi chú:">
                <Textarea disabled placeholder="Nội dung, lý do, ghi chú..." />
              </Field>
              <Field label="Hình ảnh:">
                <div className="flex h-24 w-24 flex-col items-center justify-center gap-1 rounded-lg border border-dashed text-muted-foreground/50">
                  <Plus className="h-4 w-4" />
                  <span className="text-xs">Tải lên</span>
                </div>
              </Field>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t bg-card px-4 py-3">
            {/* ponytail: hai ô này Pancake dùng cho sổ kế toán và khoá phiếu —
                chưa có cột nào để ghi, để đúng chỗ chờ khách chốt. */}
            <div className="mr-auto flex gap-4 text-sm text-muted-foreground/50">
              <label className="flex items-center gap-2">
                <input type="checkbox" disabled /> Hạch toán tài chính
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" disabled /> Khoá
              </label>
            </div>
            <Button type="submit" variant="outline" formAction={(fd) => submitThen(recordPayment, fd)}>
              {payment?.id ? "Lưu" : "Lưu (Mới)"}
            </Button>
            <Button
              type="submit"
              formAction={(fd) => {
                fd.set("status", "hoan_thanh");
                return submitThen(recordPayment, fd);
              }}
            >
              {direction === "thu" ? "Duyệt thu" : "Duyệt chi"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
