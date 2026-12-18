"use client";

import { useRef } from "react";
import { useRouter } from "next/navigation";
import { Slot } from "radix-ui";
import { Link2, Printer } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useBulk } from "@/components/dashboard/BulkSelect";
import { ShareInvoiceButton } from "@/components/dashboard/ShareInvoiceButton";
import { copyTrackLink } from "./[id]/CopyTrackLink";

const HOLD_MS = 500;

// Bấm cả dòng là sang trang chi tiết đơn; nhấn giữ (điện thoại) thì tick chọn đơn,
// đang chọn thì chạm dòng khác để tick thêm. Hộp thao tác nhanh mở bằng nút ⋯.
// Link/nút/ô tick trong dòng tự lo việc của nó.
export function RowLink({
  href,
  id,
  code,
  token,
  children,
}: {
  href: string;
  id: string;
  code: string;
  token?: string | null;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { selected, toggle, menu, setMenu } = useBulk();
  const open = menu === id;
  const setOpen = (v: boolean) => setMenu(v ? id : null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Vừa nhấn giữ xong thì nhả tay không được tính là bấm mở đơn.
  const held = useRef(false);

  const cancel = () => clearTimeout(timer.current);
  const interactive = (e: React.SyntheticEvent) => (e.target as Element).closest("a,button,input,select,label");

  return (
    <>
      <Slot.Root
        onPointerDown={(e: React.PointerEvent) => {
          held.current = false;
          if (e.pointerType !== "touch" || interactive(e)) return;
          timer.current = setTimeout(() => {
            held.current = true;
            if (!selected.includes(id)) toggle(id);
          }, HOLD_MS);
        }}
        onPointerUp={cancel}
        onPointerCancel={cancel}
        onContextMenu={(e: React.MouseEvent) => {
          // Android hiện menu hệ thống khi giữ — dùng hộp của mình thay thế.
          if (!interactive(e)) e.preventDefault();
        }}
        onClick={(e: React.MouseEvent) => {
          if (held.current) return void (held.current = false);
          if (interactive(e)) return;
          if (selected.length && window.matchMedia("(pointer: coarse)").matches) toggle(id);
          else router.push(href);
        }}
      >
        {children}
      </Slot.Root>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xs gap-2 pointer-coarse:select-none pointer-coarse:[-webkit-touch-callout:none]">
          <DialogHeader>
            <DialogTitle>{code}</DialogTitle>
          </DialogHeader>
          <button type="button" onClick={() => copyTrackLink(token, code).then(() => setOpen(false))} className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-muted">
            <Link2 className="size-4" /> Sao chép link theo dõi
          </button>
          <a href={`/in/${id}`} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm hover:bg-muted">
            <Printer className="size-4" /> In hoá đơn
          </a>
          <ShareInvoiceButton id={id} code={code} />
        </DialogContent>
      </Dialog>
    </>
  );
}
