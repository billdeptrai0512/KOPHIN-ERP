"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/dashboard/MoneyInput";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field } from "@/components/dashboard/Field";
import { makeSubmitThen } from "@/components/dashboard/submitThen";
import { cn } from "@/lib/utils";
import { PaymentFormDialog } from "../thu-chi/PaymentFormDialog";
import { createDebt } from "./actions";

type Party = { id: string; name: string };

const toDateInput = (d: Date) => d.toISOString().slice(0, 10);

// Không có `debt` = nút "+ Tạo công nợ"; có = bấm vào dòng ở bảng để sửa,
// `children` là <tr> làm trigger.
export function DebtFormDialog({
  suppliers,
  customers,
  debt,
  children,
}: {
  suppliers: Party[];
  customers: Party[];
  debt?: any;
  children?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<"phai_tra" | "phai_thu">(debt?.kind ?? "phai_tra");
  const [partyType, setPartyType] = useState<"supplier" | "customer">(
    debt?.customer_id ? "customer" : "supplier"
  );
  const parties = partyType === "supplier" ? suppliers : customers;
  const submitThen = makeSubmitThen(setOpen);

  const [{ today, in30Days }] = useState(() => ({
    today: toDateInput(new Date()),
    in30Days: toDateInput(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)),
  }));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children ?? <Button>+ Tạo công nợ</Button>}</DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{debt ? `Công nợ ${debt.code}` : "Tạo công nợ"}</DialogTitle>
        </DialogHeader>

        <form action={(fd) => submitThen(createDebt, fd)} className="space-y-4">
          {debt && <input type="hidden" name="id" value={debt.id} />}
          <Field label="Tên công nợ">
            <Input name="name" required defaultValue={debt?.name ?? ""} placeholder="Nhập tên công nợ" />
          </Field>

          {/* ponytail: only VND is used anywhere in this app, so the currency
              picker is decorative for now — add real options if a second
              currency is actually needed. */}
          <Field label="Đơn vị tiền tệ">
            <Select defaultValue="VND">
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="VND">VND</SelectItem>
              </SelectContent>
            </Select>
          </Field>

          <Field label="Loại công nợ">
            <div className="flex gap-1 rounded-lg bg-muted p-1 text-sm">
              <button
                type="button"
                onClick={() => setKind("phai_tra")}
                className={cn(
                  "flex-1 whitespace-nowrap rounded-md px-3 py-1.5 font-medium",
                  kind === "phai_tra" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground"
                )}
              >
                Công nợ phải trả
              </button>
              <button
                type="button"
                onClick={() => setKind("phai_thu")}
                className={cn(
                  "flex-1 whitespace-nowrap rounded-md px-3 py-1.5 font-medium",
                  kind === "phai_thu" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground"
                )}
              >
                Công nợ phải thu
              </button>
            </div>
            <input type="hidden" name="kind" value={kind} />
          </Field>

          <Field label="Công nợ">
            <div className="flex items-center gap-4 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="party_type"
                  value="supplier"
                  checked={partyType === "supplier"}
                  onChange={() => {
                    setPartyType("supplier");
                    if (!debt) setKind("phai_tra");
                  }}
                />
                Nhà cung cấp
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="party_type"
                  value="customer"
                  checked={partyType === "customer"}
                  onChange={() => {
                    setPartyType("customer");
                    if (!debt) setKind("phai_thu");
                  }}
                />
                Khách hàng
              </label>
            </div>
          </Field>

          <Field label={partyType === "supplier" ? "Nhà cung cấp" : "Khách hàng"}>
            <Select key={partyType} name="party_id" defaultValue={(partyType === (debt?.customer_id ? "customer" : "supplier") && (debt?.supplier_id ?? debt?.customer_id)) || undefined}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder={partyType === "supplier" ? "Chọn nhà cung cấp" : "Chọn khách hàng"} />
              </SelectTrigger>
              <SelectContent>
                {parties.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field label="Tạo lúc">
            <Input name="created_at" type="date" defaultValue={debt?.created_at?.slice(0, 10) ?? today} />
          </Field>
          <Field label="Ngày đáo hạn">
            <Input name="due_date" type="date" defaultValue={debt?.due_date ?? in30Days} />
          </Field>

          <Field label={kind === "phai_tra" ? "Số tiền phải trả" : "Số tiền phải thu"}>
            <MoneyInput name="total_amount" defaultValue={Number(debt?.total_amount) || 0} />
          </Field>

          <Field label="Ghi chú">
            <Textarea name="description" defaultValue={debt?.description ?? ""} placeholder="Mô tả về công nợ" />
          </Field>

          <div className="flex justify-end gap-2">
            {/* Phải thu thì lập phiếu thu, phải trả thì lập phiếu chi, số tiền
                điền sẵn phần còn nợ. */}
            {debt && (
              <PaymentFormDialog
                // Modal thu chi chốt loại phiếu lúc dựng, nên đổi nút gạt thì
                // dựng lại.
                key={kind}
                customers={customers}
                payment={{
                  // Theo nút gạt đang chọn, không theo giá trị đã lưu — đổi
                  // loại công nợ rồi bấm Thanh toán vẫn ra đúng loại phiếu.
                  direction: kind === "phai_thu" ? "thu" : "chi",
                  debt_id: debt.id,
                  amount: Number(debt.total_amount) - Number(debt.paid_amount),
                  customer_id: debt.customer_id,
                  note: `Thanh toán công nợ ${debt.code}`,
                }}
              >
                <Button type="button" variant="secondary">
                  Thanh toán
                </Button>
              </PaymentFormDialog>
            )}
            <Button type="submit">{debt ? "Lưu" : "Tạo"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
