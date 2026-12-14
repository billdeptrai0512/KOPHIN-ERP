import { cn } from "@/lib/utils";
import type { TableLayout } from "@/lib/tableLayout";
import { TableLayoutControls } from "./TableLayoutControls";

export function DataTable({
  headers: rawHeaders,
  rows: rawRows,
  empty,
  stickyLastColumn,
  stickyFirstColumn,
  footer: rawFooter,
  rowWrapper,
  tableId,
  columnKeys: rawKeys,
  mobileHide,
  layout,
}: {
  // ReactNode chứ không phải string: cột đầu có thể là ô tick "chọn tất cả".
  headers: React.ReactNode[];
  rows: React.ReactNode[][];
  empty: string;
  stickyLastColumn?: boolean;
  // Bảng rộng phải cuộn ngang: ghim cột đầu để còn biết đang đọc dòng của ai.
  stickyFirstColumn?: boolean;
  footer?: React.ReactNode[];
  // Bọc <tr> để cả dòng mở được modal (ví dụ sửa đơn ở /don-hang). Nhận sẵn
  // <tr> đã dựng thay vì tự render lại bảng — trước đó chỗ nào cần dòng bấm
  // được đều phải chép tay lại thead/tbody.
  rowWrapper?: (row: React.ReactNode, index: number) => React.ReactNode;
  // Cặp với <ColumnVisibilityMenu tableId=.../> để ẩn/hiện cột qua CSS — mỗi
  // cột có `data-col` để menu tắt/bật bằng `#dt-<tableId> [data-col="x"]`,
  // không cần DataTable tự quản lý state (nó là Server Component).
  tableId?: string;
  columnKeys?: string[];
  // Dưới md mỗi dòng thành một thẻ; liệt kê tên cột phụ để thẻ không quá dài.
  mobileHide?: string[];
  // Có prop này (đọc bằng getTableLayout(tableId)) thì người dùng kéo được độ
  // rộng và thứ tự cột. Ô tick đầu và cột ghim cuối luôn đứng yên.
  layout?: TableLayout;
}) {
  const lastIndex = rawHeaders.length - 1;
  // Cột "Trạng thái" luôn ghim bên phải như Pancake — bật sẵn ở đây thay vì bắt
  // từng bảng nhớ truyền stickyLastColumn (cột này luôn đứng cuối).
  const sticky = stickyLastColumn || rawHeaders[lastIndex] === "Trạng thái";
  const movable = rawHeaders
    .map((h, i) => (typeof h === "string" && !(sticky && i === lastIndex) ? i : -1))
    .filter((i) => i >= 0);
  const rank = (i: number) => {
    const at = layout?.o?.indexOf(rawHeaders[i] as string) ?? -1;
    return at < 0 ? 1000 + i : at;
  };
  const sorted = movable.toSorted((a, b) => rank(a) - rank(b));
  const perm = rawHeaders.map((_, i) => (movable.includes(i) ? sorted.shift()! : i));
  const pick = <T,>(arr: T[]) => perm.map((i) => arr[i]);
  const headers = pick(rawHeaders);
  const rows = rawRows.map(pick);
  const footer = rawFooter && pick(rawFooter);
  const columnKeys = rawKeys && pick(rawKeys);
  const widthStyle = (label?: string) => {
    const w = label ? layout?.w?.[label] : undefined;
    return w ? { width: w, minWidth: w, maxWidth: w } : undefined;
  };
  const stickyCls = "sticky right-0 z-10 border-l";
  const firstCls = "sticky left-0 z-10 border-r";
  // Ô nào cần ghim, và nền gì. Nền ô ghim buộc phải đục, nếu không nội dung
  // cuộn ngang qua sẽ lộ ra bên dưới — nên mọi nền dùng ở đây đều là màu đặc
  // (bg-muted / bg-card / group-hover:bg-muted) chứ không phải bg-muted/50.
  // Trước đó hàng và ô ghim dùng hai độ mờ khác nhau nên chỗ ghim hiện ra một
  // vệt sáng hơn phần còn lại của hàng.
  const pin = (i: number, bg: string) =>
    cn(
      sticky && i === lastIndex && cn(stickyCls, bg),
      stickyFirstColumn && i === 0 && cn(firstCls, bg)
    );

  // Dùng chung cho thân bảng và dòng tổng. Nhãn trong thẻ mobile lấy từ tiêu đề
  // cột (ô tick/ReactNode thì không có nhãn).
  const cell = (c: React.ReactNode, i: number, bg: string) => {
    const h = headers[i];
    const label = typeof h === "string" ? h : undefined;
    const ws = widthStyle(label);
    return (
      <td
        key={i}
        data-col={columnKeys?.[i]}
        data-label={label}
        data-mobile={label && mobileHide?.includes(label) ? "hide" : undefined}
        className={cn("whitespace-nowrap px-4 py-2.5", pin(i, bg))}
      >
        <div style={ws} className={cn(ws && "overflow-hidden text-ellipsis")}>
          {c}
        </div>
      </td>
    );
  };
  return (
    <div id={tableId && `dt-${tableId}`} className="mobile-cards relative overflow-x-auto rounded-xl border bg-card">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted text-left">
            {headers.map((h, i) => {
              const label = typeof h === "string" ? h : undefined;
              const can = !!layout && movable.includes(perm[i]);
              const ws = widthStyle(label);
              return (
                <th
                  key={i}
                  data-col={columnKeys?.[i]}
                  data-label={label}
                  draggable={can || undefined}
                  title={can ? "Kéo để đổi chỗ cột" : undefined}
                  className={cn(
                    "whitespace-nowrap px-4 py-2.5 font-medium",
                    can && "relative cursor-grab active:cursor-grabbing",
                    pin(i, "bg-muted")
                  )}
                >
                  <div style={ws} className={cn(ws && "overflow-hidden text-ellipsis")}>
                    {h}
                  </div>
                  {can && (
                    <span
                      data-resize
                      title="Kéo để đổi độ rộng, nhấp đúp để về mặc định"
                      className="absolute inset-y-0 -right-1 z-20 w-2 cursor-col-resize after:absolute after:inset-y-2 after:left-1/2 after:w-px after:bg-border hover:after:bg-primary max-md:hidden"
                    />
                  )}
                </th>
              );
            })}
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
                className={cn("group border-b bg-card last:border-0", rowWrapper && "cursor-pointer hover:bg-muted")}
              >
                {r.map((c, j) => cell(c, j, rowWrapper ? "bg-card group-hover:bg-muted" : "bg-card"))}
              </tr>
            );
            return rowWrapper ? rowWrapper(tr, i) : tr;
          })}
        </tbody>
        {footer && rows.length > 0 && (
          <tfoot>
            <tr className="border-t bg-muted font-medium">
              {footer.map((c, i) => cell(c, i, "bg-muted"))}
            </tr>
          </tfoot>
        )}
      </table>
      {layout && tableId && <TableLayoutControls tableId={tableId} />}
    </div>
  );
}
