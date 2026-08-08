import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { DataTable } from "@/components/dashboard/DataTable";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { num, vntime } from "@/lib/format";
import { ExportButton } from "@/components/dashboard/ExportButton";

const ACTION_LABEL: Record<string, string> = { in: "Nhập kho", out: "Xuất kho", adjust: "Điều chỉnh kho" };

// Cột "Chi tiết" của Pancake dẫn về đúng phiếu đã làm kho biến động. Phiếu kho
// không có trang riêng (mở bằng modal ngay trên danh sách), nên link về danh
// sách đã lọc sẵn theo mã — bấm tiếp vào dòng là ra modal. Đơn hàng và lệnh sản
// xuất thì có trang riêng, đi thẳng.
const REF_ROUTE: Record<string, (id: string, code: string) => string> = {
  product_receipts: (_id, code) => `/kho-hang/nhap-hang?q=${encodeURIComponent(code)}`,
  product_issues: (_id, code) => `/kho-hang/xuat-hang?q=${encodeURIComponent(code)}`,
  product_stocktakes: (_id, code) => `/kho-hang/kiem-kho?q=${encodeURIComponent(code)}`,
  material_receipts: () => `/san-xuat/nhap-npl`,
  material_issues: () => `/san-xuat/xuat-npl`,
  material_stocktakes: () => `/san-xuat/kiem-npl`,
  orders: (id) => `/don-hang/${id}`,
  production_orders: (id) => `/san-xuat/${id}`,
};

const VIEWS = [
  { key: "san-pham", label: "Sản phẩm", warehouse: "Kho thành phẩm" },
  { key: "npl", label: "Nguyên phụ liệu", warehouse: "Kho nguyên liệu" },
] as const;

const PRODUCT_HEADERS = ["Hành động", "Chi tiết", "Sản phẩm", "Nhà cung cấp", "Thời điểm", "Thay đổi", "Có thể bán"];
const MATERIAL_HEADERS = ["Hành động", "Tên NPL", "Mô tả", "Thay đổi", "Tồn kho", "Thời điểm"];

// Các mốc lọc của Pancake. ponytail: chỉ làm preset, chưa làm lịch chọn ngày
// tuỳ ý — mốc tính theo giờ máy chủ, đủ dùng khi xưởng và server cùng múi giờ.
const RANGES = [
  { key: "hom-nay", label: "Hôm nay" },
  { key: "hom-qua", label: "Hôm qua" },
  { key: "7-ngay", label: "7 ngày qua" },
  { key: "30-ngay", label: "30 ngày qua" },
  { key: "90-ngay", label: "90 ngày qua" },
  { key: "thang-truoc", label: "Tháng trước" },
  { key: "dau-tuan", label: "Đầu tuần đến nay" },
  { key: "dau-thang", label: "Đầu tháng đến nay" },
  { key: "tat-ca", label: "Tất cả" },
] as const;

function rangeBounds(key: string): { from: Date | null; to: Date | null } {
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const daysAgo = (n: number) => {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return startOfDay(d);
  };
  const now = new Date();
  const today = startOfDay(now);

  switch (key) {
    case "hom-nay":
      return { from: today, to: null };
    case "hom-qua":
      return { from: daysAgo(1), to: today };
    case "7-ngay":
      return { from: daysAgo(7), to: null };
    case "90-ngay":
      return { from: daysAgo(90), to: null };
    case "thang-truoc":
      return {
        from: new Date(now.getFullYear(), now.getMonth() - 1, 1),
        to: new Date(now.getFullYear(), now.getMonth(), 1),
      };
    case "dau-tuan": {
      // Tuần bắt đầu thứ Hai (getDay() trả 0 cho Chủ nhật).
      const offset = (now.getDay() + 6) % 7;
      return { from: daysAgo(offset), to: null };
    }
    case "dau-thang":
      return { from: new Date(now.getFullYear(), now.getMonth(), 1), to: null };
    case "tat-ca":
      return { from: null, to: null };
    default:
      return { from: daysAgo(30), to: null };
  }
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; range?: string }>;
}) {
  const { view = "san-pham", range = "30-ngay" } = await searchParams;
  const isNpl = view === "npl";
  const current = VIEWS.find((v) => v.key === view) ?? VIEWS[0];
  const supabase = await createClient();

  const { data: txs } = isNpl
    ? await supabase
        .from("warehouse_transactions")
        .select(
          "id, direction, quantity, note, created_at, created_by_name, ref_table, ref_id, material_lots(material_id, materials(code, name, unit), suppliers(name))"
        )
        .not("material_lot_id", "is", null)
        .order("created_at", { ascending: true })
    : await supabase
        .from("warehouse_transactions")
        .select(
          "id, direction, quantity, note, created_at, created_by_name, ref_table, ref_id, product_lots(product_id, products(code, name), suppliers(name))"
        )
        .not("product_lot_id", "is", null)
        .order("created_at", { ascending: true });

  const all = txs ?? [];

  // Mã phiếu nguồn cho link ở cột "Chi tiết". Một câu cho mỗi loại bảng được
  // nhắc tới, chạy song song — rẻ hơn nhiều so với join 8 bảng vào sổ kho.
  const idsByTable = new Map<string, Set<string>>();
  for (const t of all) {
    if (!t.ref_table || !t.ref_id || !REF_ROUTE[t.ref_table]) continue;
    (idsByTable.get(t.ref_table) ?? idsByTable.set(t.ref_table, new Set()).get(t.ref_table)!).add(t.ref_id);
  }
  const codeByRef = new Map<string, string>();
  await Promise.all(
    [...idsByTable].map(async ([table, ids]) => {
      const { data } = await supabase.from(table).select("id, code").in("id", [...ids]);
      for (const row of data ?? []) codeByRef.set(`${table}:${row.id}`, row.code);
    })
  );
  const refLink = (t: any) => {
    const code = codeByRef.get(`${t.ref_table}:${t.ref_id}`);
    return code ? REF_ROUTE[t.ref_table](t.ref_id, code) : null;
  };

  // Số dư luỹ kế phải chạy trên TOÀN BỘ lịch sử rồi mới lọc theo khoảng thời
  // gian — lọc trước thì cột tồn kho của dòng đầu tiên sẽ sai.
  const runningByItem = new Map<string, number>();
  const withBalance = all.map((t: any) => {
    const lot = isNpl ? t.material_lots : t.product_lots;
    const itemId = (isNpl ? lot?.material_id : lot?.product_id) ?? "unknown";
    const delta = t.direction === "out" ? -Number(t.quantity) : Number(t.quantity);
    const balance = (runningByItem.get(itemId) ?? 0) + delta;
    runningByItem.set(itemId, balance);
    return { ...t, lot, delta, balance };
  });

  const { from, to } = rangeBounds(range);
  const rows = [...withBalance]
    .filter((t: any) => {
      const at = new Date(t.created_at);
      return (!from || at >= from) && (!to || at < to);
    })
    .reverse();

  const totalIn = rows.reduce((s: number, t: any) => s + (t.delta > 0 ? t.delta : 0), 0);
  const totalOut = rows.reduce((s: number, t: any) => s + (t.delta < 0 ? t.delta : 0), 0);

  const itemName = (t: any) => (isNpl ? t.lot?.materials : t.lot?.products);
  const rangeHref = (key: string) => `/kho-hang/xuat-nhap-kho?view=${view}&range=${key}`;

  const exportRows = rows.map((t: any) => {
    const item = itemName(t);
    const action = ACTION_LABEL[t.direction] ?? t.direction;
    return isNpl
      ? [
          action,
          item ? `${item.name} (${item.code})` : "",
          t.note ?? "",
          t.delta,
          t.balance,
          `${vntime(t.created_at)} ${t.created_by_name ?? ""}`.trim(),
        ]
      : [
          action,
          t.note ?? "",
          item ? `${item.name} (${item.code})` : "",
          t.lot?.suppliers?.name ?? "",
          `${vntime(t.created_at)} ${t.created_by_name ?? ""}`.trim(),
          t.delta,
          t.balance,
        ];
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex w-fit shrink-0 gap-1 rounded-lg bg-muted p-1 whitespace-nowrap">
          {VIEWS.map((v) => (
            <Link
              key={v.key}
              href={`/kho-hang/xuat-nhap-kho?view=${v.key}&range=${range}`}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                view === v.key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {v.label}
            </Link>
          ))}
        </div>
        <div className="flex gap-2">
          {!isNpl && (
            <Button variant="outline" disabled>
              Tính giá vốn
            </Button>
          )}
          <ExportButton
            filename={isNpl ? "xuat-nhap-kho-npl" : "xuat-nhap-kho-san-pham"}
            headers={isNpl ? MATERIAL_HEADERS : PRODUCT_HEADERS}
            rows={exportRows}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
        <span className="border-b-2 border-primary px-1 pb-2 text-sm font-medium text-primary">{current.label}</span>
        <div className="flex flex-wrap gap-1">
          {!isNpl && (
            // ponytail: lô thành phẩm bị trừ ngay lúc tạo đơn (create_sales_order,
            // 0006) chứ không giữ chỗ, nên "Có thể bán" và "Tồn kho" trong dữ liệu
            // của mình là cùng một con số — để select đó chạy thật thì phải có
            // khái niệm hàng giữ chỗ cho đơn chưa giao trước đã.
            <span className="rounded-md border bg-card px-2 py-1.5 text-sm text-muted-foreground">Có thể bán</span>
          )}
          {RANGES.map((r) => (
            <Link
              key={r.key}
              href={rangeHref(r.key)}
              className={cn(
                "rounded-md px-2 py-1.5 text-sm transition-colors",
                range === r.key ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {r.label}
            </Link>
          ))}
        </div>
      </div>

      <DataTable
        headers={isNpl ? MATERIAL_HEADERS : PRODUCT_HEADERS}
        rows={rows.map((t: any) => {
          const item = itemName(t);
          const action = (
            <div key="a">
              <div className={cn("font-medium", t.direction === "out" ? "text-destructive" : "text-primary")}>
                {ACTION_LABEL[t.direction] ?? t.direction}
              </div>
              <div className="text-xs text-muted-foreground">{current.warehouse}</div>
            </div>
          );
          const when = (
            <div key="w">
              <div>{vntime(t.created_at)}</div>
              <div className="text-xs text-muted-foreground">{t.created_by_name ?? "—"}</div>
            </div>
          );
          const delta = (
            <span key="d" className={t.delta >= 0 ? "text-secondary" : "text-destructive"}>
              {t.delta >= 0 ? `+${num(t.delta)}` : num(t.delta)}
            </span>
          );
          const href = refLink(t);
          const detail = !t.note ? (
            "—"
          ) : href ? (
            <Link key="r" href={href} className="text-primary hover:underline">
              {t.note}
            </Link>
          ) : (
            t.note
          );

          return isNpl
            ? [
                action,
                <div key="n">
                  <div>{item?.name ?? "—"}</div>
                  <div className="text-xs text-muted-foreground">{item?.code ?? "—"}</div>
                </div>,
                detail,
                delta,
                num(t.balance),
                when,
              ]
            : [
                action,
                detail,
                item ? `${item.name} (${item.code})` : "—",
                t.lot?.suppliers?.name ?? "—",
                when,
                delta,
                num(t.balance),
              ];
        })}
        empty="Chưa có phát sinh xuất - nhập kho"
      />

      <div className="flex flex-wrap gap-x-6 gap-y-1 rounded-xl border bg-card px-4 py-2.5 text-sm">
        <span>
          Tổng nhập: <span className="font-medium text-secondary">{num(totalIn)}</span>
        </span>
        <span>
          Tổng xuất: <span className="font-medium text-destructive">{num(totalOut)}</span>
        </span>
      </div>
    </div>
  );
}
