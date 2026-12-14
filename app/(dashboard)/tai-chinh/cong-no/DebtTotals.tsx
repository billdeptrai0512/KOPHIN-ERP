"use client";

import { useBulkSelected } from "@/components/dashboard/BulkSelect";
import { PaymentQr } from "@/components/dashboard/PaymentQr";
import { vnd } from "@/lib/format";

// Hai thẻ tổng công nợ phải thu / phải trả (phần chưa tất toán). Tick dòng nào
// thì thẻ chuyển sang tổng của các dòng đang chọn, kèm mã QR cho phần phải thu.
export function DebtTotals({
  receivable,
  payable,
  outstanding,
}: {
  receivable: number;
  payable: number;
  outstanding: Record<string, { kind: string; amount: number }>;
}) {
  // Lọc lại theo bảng hiện tại: dòng đã tick rồi bị bộ lọc giấu đi (hoặc công
  // nợ đã huỷ) thì không tính.
  const selected = useBulkSelected().filter((id) => id in outstanding);
  let r = receivable;
  let p = payable;
  if (selected.length) {
    r = p = 0;
    for (const id of selected) {
      const d = outstanding[id];
      if (d.kind === "phai_thu") r += d.amount;
      else p += d.amount;
    }
  }

  return (
    <div className="space-y-2">
      {selected.length > 0 && <p className="text-sm text-muted-foreground">Tổng của {selected.length} công nợ đang chọn</p>}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border bg-card p-4">
          <p className="text-sm text-muted-foreground">Phải thu</p>
          <p className="text-lg font-semibold text-secondary">{vnd(r)}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-sm text-muted-foreground">Phải trả</p>
          <p className="text-lg font-semibold text-destructive">{vnd(p)}</p>
        </div>
      </div>
      {selected.length > 0 && r > 0 && (
        // key theo số tiền: đổi lựa chọn thì nút QR về trạng thái đóng.
        <div className="max-w-xs">
          <PaymentQr key={r} amount={r} />
        </div>
      )}
    </div>
  );
}
