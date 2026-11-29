import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { DAY, METRICS, RANGES, delta, periods, summarize, type Metric, type StatOrder } from "@/lib/stats";
import { num, vnd } from "@/lib/format";
import { cn } from "@/lib/utils";

const PAGE = 1000;

export async function MobileStats({ range, metric }: { range?: string; metric?: string }) {
  const current = RANGES.find((x) => x.slug === range) ?? RANGES[0];
  const m = METRICS.find((x) => x.slug === metric)?.slug ?? "sales";
  const { start, prevStart, days, shift } = periods(current.slug);

  // ponytail: ẩn bằng CSS nên desktop cũng chạy truy vấn này, và gom số ở JS.
  // Khi đơn nhiều thì chuyển sang RPC trả sẵn số theo giờ/ngày.
  // Supabase cắt ở 1000 dòng mỗi lần gọi — lật trang để không thiếu doanh số.
  const supabase = await createClient();
  const orders: StatOrder[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("orders")
      .select("status, total_amount, created_at, order_items(quantity)")
      .gte("created_at", new Date(prevStart).toISOString())
      .lt("created_at", new Date(start + days * DAY).toISOString())
      .order("created_at")
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) {
      return <p className="rounded-xl border bg-card p-4 text-destructive">Không tải được số liệu.</p>;
    }
    orders.push(...(data as StatOrder[]));
    if (data.length < PAGE) break;
  }

  const cur = summarize(orders, start, days);
  const prev = summarize(orders, prevStart, days);
  const prevLabel = days === 1 ? `Trước đó ${shift} ngày` : `${days} ngày trước đó`;
  const labels = cur.series[m].map((_, i) =>
    days === 1
      ? `${String(i).padStart(2, "0")}h`
      : new Date(start + i * DAY).toLocaleDateString("vi-VN", {
          day: "2-digit",
          month: "2-digit",
          timeZone: "Asia/Ho_Chi_Minh",
        })
  );
  const format = (k: Metric, v: number) => (k === "sales" ? vnd(v) : num(v));
  const href = (nextRange: string, nextMetric: string) => `/?range=${nextRange}&m=${nextMetric}`;

  return (
    <div className="space-y-3">
      <nav aria-label="Khoảng thời gian" className="-mx-3 -mt-3 grid grid-cols-4 gap-2 border-b bg-card p-3">
        {RANGES.map((x) => (
          <Link
            key={x.slug}
            href={href(x.slug, m)}
            aria-current={x.slug === current.slug ? "page" : undefined}
            className={cn(
              "whitespace-nowrap rounded-lg border py-2 text-center text-sm",
              x.slug === current.slug && "border-primary text-primary"
            )}
          >
            {x.label}
          </Link>
        ))}
      </nav>

      <section className="rounded-xl border bg-card p-4">
        <h2 className="mb-3 border-b pb-3 text-base font-medium">Hàng chốt</h2>
        <div className="space-y-2 text-sm font-semibold">
          {(["sales", "qty"] as const).map((k) => (
            <p key={k} className="flex justify-between gap-2">
              {format(k, cur.total[k])}
              {k === "qty" && " Sản phẩm"}
              <Delta value={delta(cur.total[k], prev.total[k])} />
            </p>
          ))}
        </div>
      </section>

      <section className="rounded-xl border bg-card">
        <h2 className="border-b p-4 text-base font-medium">Thống kê chung</h2>
        <div className="flex overflow-x-auto border-b">
          {METRICS.map((x) => (
            <Link
              key={x.slug}
              href={href(current.slug, x.slug)}
              scroll={false}
              aria-current={x.slug === m ? "page" : undefined}
              className={cn(
                "flex-1 whitespace-nowrap border-b-2 border-transparent px-3 py-2",
                x.slug === m && "border-primary"
              )}
            >
              <span className="block text-sm text-muted-foreground">{x.label}</span>
              <span className={cn("block font-semibold", x.slug === m && "text-primary")}>
                {format(x.slug, cur.total[x.slug])}
              </span>
              <span className="block text-sm">
                <Delta value={delta(cur.total[x.slug], prev.total[x.slug])} />
              </span>
            </Link>
          ))}
        </div>
        <LineChart current={cur.series[m]} previous={prev.series[m]} labels={labels} />
        <div className="flex justify-center gap-4 border-t p-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="w-6 border-t-2 border-primary" />
            {current.label}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-6 border-t-2 border-dashed border-muted-foreground" />
            {prevLabel}
          </span>
        </div>
      </section>
    </div>
  );
}

function Delta({ value }: { value: number | null }) {
  if (value === null) return <span className="font-normal text-muted-foreground">—</span>;
  const up = value >= 0;
  return (
    <span className={cn("font-normal", up ? "text-secondary" : "text-destructive")}>
      {up ? "↑" : "↓"} {Math.abs(value).toLocaleString("vi-VN", { maximumFractionDigits: 2 })}%
    </span>
  );
}

const compact = new Intl.NumberFormat("vi-VN", { notation: "compact", maximumFractionDigits: 1 });

// ponytail: SVG vẽ tay cho đúng một biểu đồ 2 đường, không có tooltip — cần
// chạm xem số hoặc thêm loại biểu đồ thì chuyển sang thư viện.
function LineChart({
  current,
  previous,
  labels,
}: {
  current: number[];
  previous: number[];
  labels: string[];
}) {
  const W = 340, H = 200, L = 40, R = 18, T = 12, B = 24;
  const peak = Math.max(...current, ...previous, 4);
  // Làm tròn đỉnh trục lên số "đẹp", chia 4 vạch.
  const unit = 10 ** Math.floor(Math.log10(peak / 4));
  const step = ([1, 2, 2.5, 5, 10].find((k) => k * unit * 4 >= peak) ?? 10) * unit;
  const slot = (W - L - R) / (current.length - 1);
  const x = (i: number) => L + i * slot;
  const y = (v: number) => H - B - (v / (step * 4)) * (H - T - B);
  const points = (s: number[]) => s.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  const every = Math.ceil(labels.length / 6);
  const ticks = [0, 1, 2, 3, 4].map((k) => k * step);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Biểu đồ so với kỳ trước">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="stroke-border" />
          <text x={L - 6} y={y(t) + 3} textAnchor="end" className="fill-muted-foreground text-[10px]">
            {compact.format(t)}
          </text>
        </g>
      ))}
      {labels.map((l, i) =>
        i % every === 0 ? (
          <text key={i} x={x(i)} y={H - 8} textAnchor="middle" className="fill-muted-foreground text-[10px]">
            {l}
          </text>
        ) : null
      )}
      <polyline points={points(previous)} fill="none" strokeDasharray="4 3" strokeWidth="1.5" className="stroke-muted-foreground" />
      <polyline points={points(current)} fill="none" strokeWidth="2" strokeLinejoin="round" className="stroke-primary" />
    </svg>
  );
}
