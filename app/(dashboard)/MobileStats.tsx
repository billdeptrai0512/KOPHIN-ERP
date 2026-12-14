import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { DAY, METRICS, RANGES, daysAgo, delta, forecast, isoDay, periods, summarize, type Metric, type StatOrder } from "@/lib/stats";
import { AutoSubmitForm } from "@/components/dashboard/AutoSubmitForm";
import { num, vnd } from "@/lib/format";
import { cn } from "@/lib/utils";

const PAGE = 1000;

const FORECAST_WINDOW = 30; // số ngày bán gần nhất để tính tốc độ bán
const FORECAST_COVER = 14; // gợi ý bổ sung đủ bán bao nhiêu ngày tới

export async function MobileStats({
  range,
  metric,
  from,
  to,
}: {
  range?: string;
  metric?: string;
  from?: string;
  to?: string;
}) {
  const custom = range === "custom";
  const preset = RANGES.find((x) => x.slug === range) ?? RANGES[0];
  const m = METRICS.find((x) => x.slug === metric)?.slug ?? "sales";
  const slug = custom ? "custom" : preset.slug;
  const { start, prevStart, days, shift } = periods(slug, from, to);
  const fromDay = isoDay(start);
  const toDay = isoDay(start + (days - 1) * DAY);
  const dm = (iso: string) => iso.slice(8, 10) + "/" + iso.slice(5, 7);
  const currentLabel = custom ? (days === 1 ? dm(fromDay) : `${dm(fromDay)} – ${dm(toDay)}`) : preset.label;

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
  const href = (nextRange: string, nextMetric: string) =>
    `/?range=${nextRange}&m=${nextMetric}` + (nextRange === "custom" ? `&from=${fromDay}&to=${toDay}` : "");

  return (
    <div className="space-y-3">
      <div className="-mx-3 -mt-3 space-y-2 border-b bg-card p-3">
        <nav aria-label="Khoảng thời gian" className="grid grid-cols-5 gap-1.5">
          {[...RANGES, { slug: "custom", label: "Tuỳ chỉnh" }].map((x) => {
            const active = custom ? x.slug === "custom" : x.slug === preset.slug;
            return (
              <Link
                key={x.slug}
                href={href(x.slug, m)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "whitespace-nowrap rounded-lg border py-2 text-center text-xs",
                  active && "border-primary text-primary"
                )}
              >
                {x.label}
              </Link>
            );
          })}
        </nav>
        {custom && (
          <AutoSubmitForm action="/" hidden={{ range: "custom", m }} className="flex gap-2 text-sm">
            <label className="min-w-0 flex-1">
              <span className="text-xs text-muted-foreground">Từ ngày</span>
              <input type="date" name="from" defaultValue={fromDay} required className="h-9 w-full rounded-lg border bg-muted px-2" />
            </label>
            <label className="min-w-0 flex-1">
              <span className="text-xs text-muted-foreground">Đến ngày</span>
              <input type="date" name="to" defaultValue={toDay} required className="h-9 w-full rounded-lg border bg-muted px-2" />
            </label>
          </AutoSubmitForm>
        )}
      </div>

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
              href={href(slug, x.slug)}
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
            {currentLabel}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-6 border-t-2 border-dashed border-muted-foreground" />
            {prevLabel}
          </span>
        </div>
      </section>

      <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-muted" />}>
        <Forecast />
      </Suspense>
    </div>
  );
}

// Dự báo đặt hàng NPL (cà phê nhân, bao bì...) cho xưởng: tốc độ tiêu hao NPL
// theo lệnh sản xuất FORECAST_WINDOW ngày qua so với tồn lô NPL hiện có.
export async function Forecast() {
  const supabase = await createClient();
  const since = daysAgo(FORECAST_WINDOW);
  // ponytail: chỉ tính NPL đã ghi tiêu hao vào lệnh SX; xuất NPL rời không tính.
  const rows: { qty_consumed: number | string; material_lots: { material_id: string } | null }[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("production_order_consumptions")
      .select("qty_consumed, material_lots(material_id)")
      .gte("created_at", since)
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) {
      return <p className="rounded-xl border bg-card p-4 text-destructive">Không tải được dự báo.</p>;
    }
    rows.push(...(data as unknown as typeof rows));
    if (data.length < PAGE) break;
  }
  const [materials, lots] = await Promise.all([
    supabase.from("materials").select("id, name, unit"),
    supabase.from("material_lots").select("material_id, quantity_remaining"),
  ]);

  const used = new Map<string, number>();
  for (const r of rows) {
    const id = r.material_lots?.material_id;
    if (id) used.set(id, (used.get(id) ?? 0) + Number(r.qty_consumed));
  }
  const stock = new Map<string, number>();
  for (const l of lots.data ?? []) stock.set(l.material_id, (stock.get(l.material_id) ?? 0) + Number(l.quantity_remaining));
  const byId = new Map((materials.data ?? []).map((p) => [p.id, p]));
  const list = forecast(used, stock, FORECAST_WINDOW, FORECAST_COVER).filter((f) => byId.has(f.id));
  const days = (d: number) => (d <= 0 ? "Hết hàng" : `Đủ dùng ${d >= 999 ? "> 999" : num(Math.floor(d))} ngày`);

  return (
    <section className="rounded-xl border bg-card p-4">
      <h2 className="border-b pb-3 text-base font-semibold">Dự báo đặt hàng</h2>
      <p className="py-2 text-xs text-muted-foreground">
        Nguyên phụ liệu · theo tiêu hao sản xuất {FORECAST_WINDOW} ngày qua · gợi ý nhập đủ dùng {FORECAST_COVER} ngày tới
      </p>
      {list.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Chưa có tiêu hao NPL trong {FORECAST_WINDOW} ngày qua</p>
      ) : (
        <ul className="divide-y text-sm">
          {list.map((f) => {
            const p = byId.get(f.id)!;
            return (
              <li key={f.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 py-2.5">
                <span className="truncate font-medium">{p.name}</span>
                <span className={cn("text-right font-semibold", f.suggest > 0 ? "text-destructive" : "text-secondary")}>
                  {f.suggest > 0 ? `Cần nhập ${num(f.suggest)} ${p.unit}` : "Đủ hàng"}
                </span>
                <span className="text-xs text-muted-foreground">
                  Dùng ~{num(+f.perDay.toFixed(2))} {p.unit}/ngày · tồn {num(f.stock)} {p.unit}
                </span>
                <span className="text-right text-xs text-muted-foreground">{days(f.daysLeft)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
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
