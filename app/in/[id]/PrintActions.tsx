"use client";

import { useEffect } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ShareInvoiceButton } from "@/components/dashboard/ShareInvoiceButton";

// Mở trang là bật hộp thoại in luôn (như Pancake); nút để in lại / chia sẻ.
// Không truyền id thì không có nút Chia sẻ (phiếu giao hàng).
export function PrintActions({ id, code }: { id?: string; code?: string }) {
  useEffect(() => {
    const go = () => window.print();
    if (document.readyState !== "complete") {
      window.addEventListener("load", go);
      return () => window.removeEventListener("load", go);
    }
    const t = setTimeout(go, 0);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="mb-4 flex justify-end gap-2 print:hidden">
      {id && <ShareInvoiceButton id={id} code={code} />}
      <Button onClick={() => window.print()}>
        <Printer className="mr-1.5 size-4" /> In
      </Button>
    </div>
  );
}
