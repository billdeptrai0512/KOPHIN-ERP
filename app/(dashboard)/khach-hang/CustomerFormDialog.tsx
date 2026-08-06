"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field } from "@/components/dashboard/Field";
import { makeSubmitThen } from "@/components/dashboard/submitThen";
import { createCustomer, updateCustomer } from "./actions";

export type CustomerEdit = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  customer_type: string;
  status: string;
  level: string | null;
  assigned_staff_id: string | null;
  birthday: string | null;
};
type Staff = { id: string; email: string | null };

export function CustomerFormDialog({
  customer,
  staff,
  levels,
  children,
}: {
  customer?: CustomerEdit;
  staff: Staff[];
  levels: string[];
  children?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const submitThen = makeSubmitThen(setOpen);
  const editing = !!customer;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {children ?? <Button>Tạo khách hàng</Button>}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? "Sửa khách hàng" : "Tạo khách hàng"}</DialogTitle>
        </DialogHeader>

        <form className="space-y-3">
          {editing && <input type="hidden" name="id" value={customer.id} />}

          <Field label="Tên khách hàng *">
            <Input name="name" required defaultValue={customer?.name} placeholder="Tên khách hàng" />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Số điện thoại">
              <Input name="phone" defaultValue={customer?.phone ?? ""} placeholder="SĐT" />
            </Field>
            <Field label="Ngày sinh">
              <Input name="birthday" type="date" defaultValue={customer?.birthday ?? ""} />
            </Field>
          </div>

          <Field label="Email">
            <Input name="email" type="email" defaultValue={customer?.email ?? ""} placeholder="Địa chỉ email" />
          </Field>

          <Field label="Địa chỉ">
            <Input name="address" defaultValue={customer?.address ?? ""} placeholder="Địa chỉ" />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Loại khách hàng">
              <select
                name="customer_type"
                defaultValue={customer?.customer_type ?? "ban_le"}
                className="h-9 w-full rounded-md border bg-transparent px-3 text-sm"
              >
                <option value="ban_le">Bán lẻ</option>
                <option value="ban_si">Bán sỉ</option>
              </select>
            </Field>
            <Field label="Trạng thái">
              <select
                name="status"
                defaultValue={customer?.status ?? "active"}
                className="h-9 w-full rounded-md border bg-transparent px-3 text-sm"
              >
                <option value="active">Đang hoạt động</option>
                <option value="inactive">Ngừng hoạt động</option>
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Cấp độ khách hàng">
              <Input
                name="level"
                list="customer-levels"
                defaultValue={customer?.level ?? ""}
                placeholder="VD: Thân thiết"
              />
              <datalist id="customer-levels">
                {levels.map((l) => (
                  <option key={l} value={l} />
                ))}
              </datalist>
            </Field>
            <Field label="Phân công cho">
              <select
                name="assigned_staff_id"
                defaultValue={customer?.assigned_staff_id ?? ""}
                className="h-9 w-full rounded-md border bg-transparent px-3 text-sm"
              >
                <option value="">— Chưa phân công —</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.email}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="flex justify-end border-t pt-3">
            <Button
              type="submit"
              formAction={(fd) => submitThen(editing ? updateCustomer : createCustomer, fd)}
            >
              {editing ? "Lưu thay đổi" : "Tạo khách hàng"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
