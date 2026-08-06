"use client";

import { useState } from "react";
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
import { Field } from "@/components/dashboard/Field";
import { makeSubmitThen } from "@/components/dashboard/submitThen";
import { TagInput } from "@/components/ui/tag-input";
import { recordPayment } from "./actions";

type Option = { id: string; name: string; code?: string };

export function PaymentFormDialog({
  customers,
  orders,
}: {
  customers: Option[];
  orders: { id: string; code: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [direction, setDirection] = useState<"thu" | "chi">("thu");
  const submitThen = makeSubmitThen(setOpen, () => setDirection("thu"));

  const today = new Date().toISOString().slice(0, 10);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>Tạo thu chi</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Tạo phiếu thu chi</DialogTitle>
        </DialogHeader>

        <form className="space-y-4">
          <div className="flex gap-1 rounded-lg bg-muted p-1 text-sm">
            {(["thu", "chi"] as const).map((d) => (
              <label
                key={d}
                className={`flex-1 cursor-pointer rounded-md px-3 py-1.5 text-center font-medium ${
                  direction === d ? "bg-card shadow-sm" : "text-muted-foreground"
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

          <Field label="Số tiền">
            <MoneyInput name="amount" />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Hình thức thanh toán">
              <select name="method" className="h-9 w-full rounded-md border bg-transparent px-3 text-sm">
                <option value="cash">Tiền mặt</option>
                <option value="bank_transfer">Chuyển khoản</option>
              </select>
            </Field>
            <Field label="Hiệu lực lúc">
              <Input name="paid_at" type="date" defaultValue={today} />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Khách hàng">
              <select name="customer_id" className="h-9 w-full rounded-md border bg-transparent px-3 text-sm">
                <option value="">— Không gắn khách —</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Đơn hàng">
              <select name="order_id" className="h-9 w-full rounded-md border bg-transparent px-3 text-sm">
                <option value="">— Không gắn đơn —</option>
                {orders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.code}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="Thẻ">
            <TagInput name="tags" placeholder="Nhập thẻ rồi Enter" />
          </Field>

          <Field label="Mô tả">
            <Textarea name="note" placeholder="Mô tả phiếu thu chi" />
          </Field>

          <div className="flex justify-end gap-2 border-t pt-3">
            <Button type="submit" variant="outline" formAction={(fd) => submitThen(recordPayment, fd)}>
              Lưu nháp
            </Button>
            <Button
              type="submit"
              formAction={(fd) => {
                fd.set("status", "hoan_thanh");
                return submitThen(recordPayment, fd);
              }}
            >
              Hoàn thành
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
