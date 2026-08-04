import { cn } from "@/lib/utils";

export function DataTable({
  headers,
  rows,
  empty,
  stickyLastColumn,
  footer,
}: {
  headers: string[];
  rows: React.ReactNode[][];
  empty: string;
  stickyLastColumn?: boolean;
  footer?: React.ReactNode[];
}) {
  const lastIndex = headers.length - 1;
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
                  stickyLastColumn && i === lastIndex && cn(stickyCls, "bg-muted")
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
          {rows.map((r, i) => (
            <tr key={i} className="border-b last:border-0">
              {r.map((c, j) => (
                <td
                  key={j}
                  className={cn(
                    "whitespace-nowrap px-4 py-2.5",
                    stickyLastColumn && j === lastIndex && cn(stickyCls, "bg-card")
                  )}
                >
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {footer && rows.length > 0 && (
          <tfoot>
            <tr className="border-t bg-muted/50 font-medium">
              {footer.map((c, i) => (
                <td key={i} className="whitespace-nowrap px-4 py-2.5">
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
