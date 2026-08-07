import { cn } from "@/lib/utils";

export function DataTable({
  headers,
  rows,
  empty,
  stickyLastColumn,
  footer,
  rowWrapper,
}: {
  headers: string[];
  rows: React.ReactNode[][];
  empty: string;
  stickyLastColumn?: boolean;
  footer?: React.ReactNode[];
  // Bọc <tr> để cả dòng mở được modal (ví dụ sửa đơn ở /don-hang). Nhận sẵn
  // <tr> đã dựng thay vì tự render lại bảng — trước đó chỗ nào cần dòng bấm
  // được đều phải chép tay lại thead/tbody.
  rowWrapper?: (row: React.ReactNode, index: number) => React.ReactNode;
}) {
  const lastIndex = headers.length - 1;
  // Cột "Trạng thái" luôn ghim bên phải như Pancake — bật sẵn ở đây thay vì bắt
  // từng bảng nhớ truyền stickyLastColumn (cột này luôn đứng cuối).
  const sticky = stickyLastColumn || headers[lastIndex] === "Trạng thái";
  const stickyCls = "sticky right-0 z-10 border-l";

  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted/50 text-left">
            {headers.map((h, i) => (
              <th
                key={h}
                className={cn(
                  "whitespace-nowrap px-4 py-2.5 font-medium",
                  sticky && i === lastIndex && cn(stickyCls, "bg-muted")
                )}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={headers.length} className="px-4 py-8 text-center text-muted-foreground">
                {empty}
              </td>
            </tr>
          )}
          {rows.map((r, i) => {
            const tr = (
              <tr
                key={i}
                className={cn("border-b last:border-0", rowWrapper && "cursor-pointer hover:bg-muted/50")}
              >
                {r.map((c, j) => (
                  <td
                    key={j}
                    className={cn(
                      "whitespace-nowrap px-4 py-2.5",
                      sticky && j === lastIndex && cn(stickyCls, "bg-card")
                    )}
                  >
                    {c}
                  </td>
                ))}
              </tr>
            );
            return rowWrapper ? rowWrapper(tr, i) : tr;
          })}
        </tbody>
        {footer && rows.length > 0 && (
          <tfoot>
            <tr className="border-t bg-muted/50 font-medium">
              {footer.map((c, i) => (
                <td
                  key={i}
                  className={cn(
                    "whitespace-nowrap px-4 py-2.5",
                    sticky && i === lastIndex && cn(stickyCls, "bg-muted")
                  )}
                >
                  {c}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
