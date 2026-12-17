"use client";

import { CreateButton } from "@/components/dashboard/CreateButton";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { createSupplier } from "../actions";
import { SupplierFields } from "./SupplierFields";

// Chỉ dùng để *tạo* nhà cung cấp. Sửa nhà cung cấp đã có nằm ở
// SupplierDetailDialog — modal hồ sơ đầy đủ (có cả công nợ) mở khi bấm vào
// dòng trong danh sách.
export function SupplierFormDialog() {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <CreateButton label="Tạo nhà cung cấp" />
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Tạo nhà cung cấp</DialogTitle>
        </DialogHeader>
        <form
          action={async (fd) => {
            const r = await createSupplier(fd);
            if (r.error) return toast("Không lưu được", r.error, "error");
            setOpen(false);
          }}
          className="space-y-5"
        >
          <SupplierFields />

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Hủy
              </Button>
            </DialogClose>
            <Button type="submit">Tạo</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
