"use client";

import { useEffect } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ShareInvoiceButton } from "@/components/dashboard/ShareInvoiceButton";

// Mở trang là bật hộp thoại in luôn (như Pancake); nút để in lại / chia sẻ.
export function PrintActions({ id, code }: { id: string; code: string }) {
  useEffect(() => {
    window.print();
  }, []);

  return (
    <div className="mb-4 flex justify-end gap-2 print:hidden">
      <ShareInvoiceButton id={id} code={code} />
      <Button onClick={() => window.print()}>
        <Printer className="mr-1.5 size-4" /> In
      </Button>
    </div>
  );
}
