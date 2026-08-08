"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

// Modal "Thông tin chi tiết phiếu ..." dùng chung cho phiếu nhập / xuất / kiểm
// NPL, định mức và lệnh sản xuất: khung y hệt modal lập phiếu của Pancake —
// cột trái là Thông tin, cột phải là bảng dòng — nhưng chỉ để xem. Nền xám,
// hai cột là hai thẻ trắng, giống các modal còn lại.
//
// ponytail: read-only. Phía Kho hàng (kiểm / nhập / xuất) đã sửa được ngay
// trong modal lập phiếu, còn 5 loại phiếu ở đây chưa có server action update
// — mở modal xem trước đã.
export function DocDetailDialog({
  title,
  code,
  status,
  info,
  headers,
  rows,
  // Cột số canh phải cho dễ so hàng (chỉ số cột, tính từ 0).
  alignRight = [],
  summary,
  children,
}: {
  title: string;
  code?: string;
  status?: React.ReactNode;
  info: [label: string, value: React.ReactNode][];
  headers: string[];
  rows: React.ReactNode[][];
  alignRight?: number[];
  summary?: React.ReactNode;
  children: React.ReactNode;
}) {
  const right = (i: number) => alignRight.includes(i) && "text-right";

  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-5xl overflow-hidden gap-0 bg-muted p-0 sm:max-w-5xl">
        <DialogHeader className="border-b bg-card px-4 py-3">
          <DialogTitle className="flex flex-wrap items-center gap-2 pr-10">
            {title}
            {code && <span className="font-mono text-primary">{code}</span>}
            {status}
          </DialogTitle>
        </DialogHeader>

        <div className="grid max-h-[calc(90vh-60px)] grid-cols-1 gap-3 overflow-y-auto p-3 md:grid-cols-[300px_1fr] md:overflow-hidden">
          <section className="h-fit overflow-y-auto rounded-xl border bg-card">
            <h4 className="border-b px-4 py-2.5 text-sm font-semibold">Thông tin</h4>
            <dl className="px-4 py-1">
              {info.map(([label, value]) => (
                <div
                  key={label}
                  className="flex items-baseline justify-between gap-3 border-b border-dashed py-2 text-sm last:border-0"
                >
                  <dt className="shrink-0 text-muted-foreground">{label}</dt>
                  <dd className="min-w-0 text-right break-words">{value || "—"}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="flex min-h-64 flex-col overflow-hidden rounded-xl border bg-card">
            <div className="flex-1 overflow-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-muted/60">
                  <tr className="border-b text-left whitespace-nowrap">
                    {headers.map((h, i) => (
                      <th
                        key={h}
                        className={cn("px-3 py-2.5 text-xs font-medium text-muted-foreground", right(i))}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={headers.length} className="px-4 py-16 text-center text-muted-foreground">
                        Trống
                      </td>
                    </tr>
                  )}
                  {rows.map((r, i) => (
                    <tr key={i} className="border-b last:border-0 hover:bg-muted/30">
                      {r.map((c, j) => (
                        <td key={j} className={cn("whitespace-nowrap px-3 py-2", right(j))}>
                          {c}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {summary && (
              <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t bg-muted/40 px-4 py-2.5 text-sm">
                {summary}
              </div>
            )}
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
