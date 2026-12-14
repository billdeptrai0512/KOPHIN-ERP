import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { vnd, num } from "@/lib/format";
import { DataTable } from "@/components/dashboard/DataTable";
import { ExportButton } from "@/components/dashboard/ExportButton";
import { SearchBox } from "@/components/dashboard/SearchBox";
import { Thumb } from "@/components/dashboard/Thumb";
import { BulkSelect, BulkBar, BulkCheckAll } from "@/components/dashboard/BulkSelect";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { TopbarSlot } from "@/components/layout/TopbarSlot";
import { ProductFormDialog } from "./ProductFormDialog";
import { ProductRows, type ProductListRow } from "./ProductRows";
import { bulkSetProductActive } from "./actions";

const PRODUCT_VIEWS = [
  { key: "list", label: "Sản phẩm" },
  { key: "mau-ma", label: "Mẫu mã" },
] as const;

const PRODUCT_HEADERS = [
  "Mã SP",
  "Tên sản phẩm",
  "Hình ảnh",
  "Danh mục",
  "Số mẫu mã",
  "Video",
  "Tổng nhập",
  "Có thể bán",
  "Chờ vận chuyển",
  "Tổng tồn kho",
  "Giá bán",
  "Sắp về",
  "Tổng tiền còn lại",
];

const VARIANT_HEADERS = [
  "Mã sản phẩm",
  "Mã mẫu",
  "Thuộc tính mẫu mã",
  "Hình ảnh",
  "Tên sản phẩm",
  "Barcode",
  "Tốc độ bán",
  "Tổng nhập",
  "Chờ hàng",
  "Có thể bán",
  "Chờ chuyển kho",
  "Chờ xuất hàng",
  "Tồn kho",
  "Đang hoàn",
  "Đang giao",
  "Đang chuyển kho",
  "Giá nhập TB",
  "Tổng tiền còn lại",
  "Giá bán",
  "Sản phẩm lỗi",
];

// Phiếu nhập chưa xác nhận = hàng "sắp về" / "chờ hàng"; xác nhận xong mới sinh
// lô nên lúc đó số đã nằm trong tồn kho.
const INCOMING_STATUSES = ["draft", "approved", "partial"];

type Stats = { received: number; remaining: number };
const EMPTY_STATS: Stats = { received: 0, remaining: 0 };

// Khung tổng dưới bảng; mobile xếp lưới 2 cột, nhãn trên số, đưa lên đầu thân
// trang (order-first, ngay sau thanh tìm — trang mobile là flex cột).
const SUMMARY_CLS =
  "max-md:order-first flex flex-wrap gap-4 rounded-xl border bg-card px-4 py-2.5 text-sm max-md:grid max-md:grid-cols-2 max-md:p-4 max-md:[&>span]:flex max-md:[&>span]:flex-col max-md:[&>span>span]:text-base max-md:[&>span>span]:font-semibold";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; q?: string }>;
}) {
  const { view = "list", q = "" } = await searchParams;
  const supabase = await createClient();

  const [products, suppliers, variants, units, lots, receiptLines, awaitingItems, issueLines] = await Promise.all([
    supabase.from("products").select("*").order("code"),
    supabase.from("suppliers").select("id, name").order("name"),
    supabase.from("product_variants").select("*").order("code"),
    supabase.from("product_units").select("product_id, unit_name, conversion_factor"),
    supabase
      .from("product_lots")
      .select("product_id, product_variant_id, quantity_produced, quantity_remaining"),
    supabase
      .from("product_receipt_lines")
      .select("product_id, unit_cost, quantity, product_receipts!inner(status, created_at)"),
    supabase
      .from("order_items")
      .select("quantity, product_lots(product_id), orders!inner(status)")
      .eq("orders.status", "awaiting_shipment"),
    supabase
      .from("product_issue_lines")
      .select("product_id, quantity, product_issues!inner(status)")
      .eq("product_issues.status", "draft"),
  ]);

  const allProducts = (products.data ?? []) as any[];
  const variantRows = (variants.data ?? []) as any[];
  const keyword = q.trim().toLowerCase();
  const productRows = keyword
    ? allProducts.filter((p) => `${p.code} ${p.name}`.toLowerCase().includes(keyword))
    : allProducts;

  const categorySet = new Set<string>();
  const materialSet = new Set<string>();
  for (const p of allProducts) {
    if (p.category) categorySet.add(p.category);
    if (p.material) materialSet.add(p.material);
  }
  const categories = [...categorySet];
  const materialKinds = [...materialSet];

  const variantsByProduct = new Map<string, any[]>();
  for (const v of variantRows) {
    const rows = variantsByProduct.get(v.product_id) ?? [];
    rows.push(v);
    variantsByProduct.set(v.product_id, rows);
  }

  const unitsByProduct = new Map<string, { unit_name: string; conversion_factor: string }[]>();
  for (const u of units.data ?? []) {
    const rows = unitsByProduct.get(u.product_id) ?? [];
    rows.push({ unit_name: u.unit_name, conversion_factor: String(u.conversion_factor) });
    unitsByProduct.set(u.product_id, rows);
  }

  // Lô chưa gắn mẫu mã (phiếu nhập hàng, xem 0020) vẫn cộng vào tổng của sản
  // phẩm nhưng không chia được xuống mẫu mã — cùng cách NPL xử lý.
  const statsByProduct = new Map<string, Stats>();
  const statsByVariant = new Map<string, Stats>();
  for (const l of lots.data ?? []) {
    for (const [map, key] of [
      [statsByProduct, l.product_id],
      [statsByVariant, l.product_variant_id],
    ] as const) {
      if (!key) continue;
      const s = map.get(key) ?? { ...EMPTY_STATS };
      s.received += Number(l.quantity_produced);
      s.remaining += Number(l.quantity_remaining);
      map.set(key, s);
    }
  }

  // Giá vốn chỉ có ở phiếu nhập hàng — lô do sản xuất sinh ra không mang đơn
  // giá. "Giá nhập cuối" định giá phần tồn, "Giá nhập TB" là bình quân gia
  // quyền theo số lượng đã nhập.
  const costByProduct = new Map<string, { last: number; amount: number; qty: number; at: string }>();
  const incomingByProduct = new Map<string, number>();
  for (const line of (receiptLines.data ?? []) as any[]) {
    const status = line.product_receipts?.status;
    if (INCOMING_STATUSES.includes(status)) {
      incomingByProduct.set(line.product_id, (incomingByProduct.get(line.product_id) ?? 0) + Number(line.quantity));
      continue;
    }
    if (status !== "confirmed") continue;
    const cost = Number(line.unit_cost ?? 0);
    const at = String(line.product_receipts?.created_at ?? "");
    const c = costByProduct.get(line.product_id) ?? { last: 0, amount: 0, qty: 0, at: "" };
    c.amount += Number(line.quantity) * cost;
    c.qty += Number(line.quantity);
    if (cost && at >= c.at) {
      c.last = cost;
      c.at = at;
    }
    costByProduct.set(line.product_id, c);
  }

  const awaitingByProduct = new Map<string, number>();
  for (const it of (awaitingItems.data ?? []) as any[]) {
    const pid = it.product_lots?.product_id;
    if (!pid) continue;
    awaitingByProduct.set(pid, (awaitingByProduct.get(pid) ?? 0) + Number(it.quantity));
  }

  const pendingIssueByProduct = new Map<string, number>();
  for (const line of (issueLines.data ?? []) as any[]) {
    pendingIssueByProduct.set(
      line.product_id,
      (pendingIssueByProduct.get(line.product_id) ?? 0) + Number(line.quantity)
    );
  }

  // Giá bán ở cấp sản phẩm: cột products.sale_price, không có thì lấy mẫu mã
  // đầu tiên có giá (mẫu mã là nơi Pancake đặt giá thật).
  const salePriceByFirstVariant = new Map<string, number>();
  for (const v of variantRows) {
    if (v.sale_price != null && !salePriceByFirstVariant.has(v.product_id)) {
      salePriceByFirstVariant.set(v.product_id, Number(v.sale_price));
    }
  }
  const salePrice = (p: any) => Number(p.sale_price ?? 0) || (salePriceByFirstVariant.get(p.id) ?? 0);

  const lastCost = (productId: string) => costByProduct.get(productId)?.last ?? 0;
  const avgCost = (productId: string) => {
    const c = costByProduct.get(productId);
    return c && c.qty ? c.amount / c.qty : 0;
  };

  const listRows: ProductListRow[] = productRows.map((p) => {
    const stats = statsByProduct.get(p.id) ?? EMPTY_STATS;
    const productVariants = variantsByProduct.get(p.id) ?? [];
    const cost = lastCost(p.id);
    return {
      id: p.id,
      code: p.code,
      name: p.name,
      unit: p.unit,
      active: p.is_active ?? true,
      imageUrl: p.image_url ?? null,
      videoUrl: p.video_url ?? null,
      category: p.category ?? "",
      variantCount: productVariants.length,
      received: stats.received,
      // Đơn hàng trừ thẳng product_lots ngay lúc tạo (RPC create_sales_order,
      // 0006) nên hàng đã đặt không còn nằm trong tồn — "Có thể bán" vì thế
      // luôn bằng "Tổng tồn kho". Pancake tách hai cột vì bên đó giữ chỗ chứ
      // chưa trừ kho; giữ đủ cột để khớp giao diện.
      sellable: stats.remaining,
      awaiting: awaitingByProduct.get(p.id) ?? 0,
      remaining: stats.remaining,
      salePrice: salePrice(p),
      incoming: incomingByProduct.get(p.id) ?? 0,
      remainingMoney: stats.remaining * cost,
      edit: {
        id: p.id,
        code: p.code,
        name: p.name,
        unit: p.unit,
        sale_price: p.sale_price == null ? "" : String(p.sale_price),
        keyword: p.keyword ?? "",
        product_type: p.product_type ?? "san_pham",
        description: p.description ?? "",
        internal_note: p.internal_note ?? "",
        category: p.category ?? "",
        material: p.material ?? "",
        tags: p.tags ?? [],
        supplier_id: p.supplier_id ?? null,
        purchase_link: p.purchase_link ?? "",
        image_url: p.image_url ?? "",
        video_url: p.video_url ?? "",
        charge_by_weight: p.charge_by_weight ?? false,
        allow_negative_stock: p.allow_negative_stock ?? true,
        hide_name_on_print: p.hide_name_on_print ?? false,
        hide_on_order_print: p.hide_on_order_print ?? false,
        low_stock_alert: p.low_stock_alert ?? false,
        low_stock_threshold: Number(p.low_stock_threshold ?? 0),
        units: unitsByProduct.get(p.id) ?? [],
        variants: productVariants.map((v) => ({
          id: v.id,
          code: v.code,
          attribute_values: v.attribute_values ?? {},
          barcode: v.barcode ?? "",
          cost_price: v.cost_price == null ? "" : String(v.cost_price),
          sale_price: v.sale_price == null ? "" : String(v.sale_price),
          weight_g: v.weight_g == null ? "" : String(v.weight_g),
          image_url: v.image_url ?? "",
        })),
      },
      variants: productVariants.map((v) => {
        const vs = statsByVariant.get(v.id) ?? EMPTY_STATS;
        const vCost = Number(v.cost_price ?? 0) || cost;
        return {
          code: v.code,
          attributes: Object.values(v.attribute_values ?? {}).join(" / "),
          imageUrl: v.image_url ?? p.image_url ?? null,
          received: vs.received,
          sellable: vs.remaining,
          remaining: vs.remaining,
          salePrice: Number(v.sale_price ?? 0) || salePrice(p),
          lastCost: vCost,
          remainingMoney: vs.remaining * vCost,
        };
      }),
    };
  });

  const listTotals = listRows.reduce(
    (acc, r) => ({
      received: acc.received + r.received,
      sellable: acc.sellable + r.sellable,
      awaiting: acc.awaiting + r.awaiting,
      remaining: acc.remaining + r.remaining,
      incoming: acc.incoming + r.incoming,
      sellableMoney: acc.sellableMoney + r.sellable * r.salePrice,
      remainingMoney: acc.remainingMoney + r.remainingMoney,
    }),
    { received: 0, sellable: 0, awaiting: 0, remaining: 0, incoming: 0, sellableMoney: 0, remainingMoney: 0 }
  );

  // Mỗi sản phẩm luôn là 1 dòng ở tab Mẫu mã: sản phẩm chưa có bản ghi mẫu mã
  // nào thì dùng dòng mặc định mang chính mã sản phẩm (giống Pancake). Dựng
  // đủ số liệu 1 lần ở đây rồi dùng lại cho cả bảng lẫn CSV, khỏi phải tính
  // trùng hai nơi.
  const variantList = productRows.flatMap((p) => {
    const vs = variantsByProduct.get(p.id) ?? [];
    const rows = vs.length ? vs : [{ id: "", code: p.code, attribute_values: {}, barcode: null, image_url: null }];
    return rows.map((v: any, i: number) => {
      const stats = (v.id && statsByVariant.get(v.id)) || EMPTY_STATS;
      const cost = Number(v.cost_price ?? 0) || lastCost(p.id);
      const first = i === 0;
      return {
        productCode: p.code,
        productName: p.name,
        productImageUrl: p.image_url ?? null,
        variantCode: v.code as string,
        attributes: Object.values(v.attribute_values ?? {}).join(" / "),
        imageUrl: v.image_url ?? p.image_url ?? null,
        barcode: v.barcode ?? "",
        received: stats.received,
        remaining: stats.remaining,
        avgCost: avgCost(p.id),
        lastCost: cost,
        salePrice: Number(v.sale_price ?? 0) || salePrice(p),
        remainingMoney: stats.remaining * cost,
        // Phiếu nhập / phiếu xuất / đơn hàng đều tham chiếu sản phẩm chứ không
        // tham chiếu mẫu mã, nên các số này chỉ gán cho dòng mẫu mã đầu tiên
        // của mỗi sản phẩm — cộng lên mọi dòng là nhân đôi số.
        incoming: first ? incomingByProduct.get(p.id) ?? 0 : null,
        pendingIssue: first ? pendingIssueByProduct.get(p.id) ?? 0 : null,
        awaiting: first ? awaitingByProduct.get(p.id) ?? 0 : null,
      };
    });
  });

  const variantTotals = variantList.reduce(
    (acc, v) => ({
      remaining: acc.remaining + v.remaining,
      sellableMoney: acc.sellableMoney + v.remaining * v.salePrice,
      remainingMoney: acc.remainingMoney + v.remainingMoney,
    }),
    { remaining: 0, sellableMoney: 0, remainingMoney: 0 }
  );

  const formProps = { suppliers: suppliers.data ?? [], categories, materials: materialKinds };
  const listIds = listRows.map((r) => r.id);
  // Tab Sản phẩm / Mẫu mã: desktop nằm trên thanh công cụ, mobile lên header.
  const viewTabs = (className: string) => (
    <div className={cn("flex shrink-0 gap-1 rounded-lg p-1 whitespace-nowrap", className)}>
      {PRODUCT_VIEWS.map((v) => (
        <Link
          key={v.key}
          href={`/san-pham?${new URLSearchParams({ view: v.key, ...(q ? { q } : {}) })}`}
          className={cn(
            "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
            view === v.key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
          )}
        >
          {v.label}
        </Link>
      ))}
    </div>
  );

  return (
    <div className="space-y-3 max-md:flex max-md:flex-col max-md:gap-3 max-md:space-y-0">
      <TopbarSlot>{viewTabs("h-10 flex-1 bg-card/60 shadow-sm [&>a]:flex-1 [&>a]:text-center")}</TopbarSlot>
      {/* Mobile: dải trắng tràn mép như Đơn hàng — ô tìm + nút tạo vuông 44px. */}
      <div className="flex flex-wrap items-center justify-between gap-2 max-md:order-first max-md:-mx-3 max-md:-mt-3 max-md:border-b max-md:bg-card max-md:p-3">
        <div className="flex items-center gap-3 max-md:w-full max-md:gap-2 max-md:[&>form]:flex-1 max-md:[&_input]:h-11">
          {viewTabs("w-fit bg-muted max-md:hidden")}
          <SearchBox
            action="/san-pham"
            hidden={{ view }}
            defaultValue={q}
            placeholder="Tìm mã, tên, barcode"
          />
          <ProductFormDialog
            {...formProps}
            trigger={
              <Button size="icon" aria-label="Tạo sản phẩm" className="size-11 shrink-0 md:hidden">
                <Plus className="size-5" />
              </Button>
            }
          />
        </div>
        {/* Mobile tạm ẩn Xuất / Nhập; tạo sản phẩm là nút + cạnh ô tìm. */}
        <div className="flex gap-2 max-md:hidden">
          {view === "mau-ma" ? (
            <ExportButton
              filename="mau-ma-san-pham"
              headers={VARIANT_HEADERS}
              rows={variantList.map((v) => [
                v.productCode,
                v.variantCode,
                v.attributes,
                v.imageUrl ?? "",
                v.productName,
                v.barcode,
                "",
                v.received,
                v.incoming ?? 0,
                v.remaining,
                0,
                v.pendingIssue ?? 0,
                v.remaining,
                0,
                v.awaiting ?? 0,
                0,
                v.avgCost,
                v.remainingMoney,
                v.salePrice,
                0,
              ])}
            />
          ) : (
            <ExportButton
              filename="san-pham"
              headers={PRODUCT_HEADERS}
              rows={listRows.map((r) => [
                r.code,
                r.name,
                r.imageUrl ?? "",
                r.category,
                r.variantCount,
                r.videoUrl ?? "",
                r.received,
                r.sellable,
                r.awaiting,
                r.remaining,
                r.salePrice,
                r.incoming,
                r.remainingMoney,
              ])}
            />
          )}
          <Button variant="outline" disabled>
            Nhập
          </Button>
          <ProductFormDialog {...formProps} />
        </div>
      </div>

      {view === "mau-ma" ? (
        <>
          <DataTable
            headers={VARIANT_HEADERS}
            empty="Chưa có mẫu mã nào"
            rows={variantList.map((v) => [
              <span key="p" className="font-medium text-primary">
                {v.productCode}
              </span>,
              v.variantCode,
              v.attributes || "—",
              <Thumb key="img" src={v.imageUrl} alt={v.productName} />,
              v.productName,
              v.barcode || "—",
              // ponytail: các cột dưới đây thuộc phần Pancake bên mình chưa
              // dựng (thống kê tốc độ bán, chuyển kho, đổi trả, hàng lỗi) —
              // giữ cột cho khớp giao diện, chưa có nguồn dữ liệu.
              "—",
              num(v.received),
              v.incoming == null ? "—" : num(v.incoming),
              num(v.remaining),
              num(0),
              v.pendingIssue == null ? "—" : num(v.pendingIssue),
              num(v.remaining),
              num(0),
              v.awaiting == null ? "—" : num(v.awaiting),
              num(0),
              vnd(v.avgCost),
              vnd(v.remainingMoney),
              vnd(v.salePrice),
              num(0),
            ])}
            footer={[
              "Tổng",
              ...Array(11).fill(""),
              num(variantTotals.remaining),
              "",
              "",
              "",
              "",
              vnd(variantTotals.remainingMoney),
              "",
              "",
            ]}
          />
          <div className={SUMMARY_CLS}>
            <span className="text-muted-foreground">
              Tổng có thể bán: <span className="font-medium text-foreground">{num(variantTotals.remaining)}</span>
            </span>
            <span className="text-muted-foreground">
              Tổng tiền có thể bán:{" "}
              <span className="font-medium text-foreground">{vnd(variantTotals.sellableMoney)}</span>
            </span>
            <span className="text-muted-foreground">
              Tổng tiền còn lại:{" "}
              <span className="font-medium text-foreground">{vnd(variantTotals.remainingMoney)}</span>
            </span>
          </div>
        </>
      ) : (
        <BulkSelect>
          <BulkBar
            ids={listIds}
            options={[
              { value: "active", label: "Đang kinh doanh" },
              { value: "inactive", label: "Ngừng kinh doanh" },
            ]}
            action={bulkSetProductActive}
          >
            {/* Màn này lọc bằng ô tìm kiếm chứ không có hàng tab — chưa chọn
                dòng nào thì thanh hành động không chiếm chỗ. */}
            {null}
          </BulkBar>
          <div id="dt-san-pham" className="mobile-cards overflow-x-auto rounded-xl border bg-card">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50 text-left whitespace-nowrap">
                  <th className="w-12 px-4 py-2.5">
                    <BulkCheckAll ids={listIds} />
                  </th>
                  <th className="w-8" />
                  <th className="w-12" />
                  {PRODUCT_HEADERS.map((h) => (
                    <th key={h} className="whitespace-nowrap px-4 py-2.5 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {listRows.length === 0 && (
                  <tr>
                    <td colSpan={PRODUCT_HEADERS.length + 3} className="px-4 py-8 text-center text-muted-foreground">
                      {q ? "Không tìm thấy sản phẩm nào" : "Chưa có sản phẩm"}
                    </td>
                  </tr>
                )}
                <ProductRows rows={listRows} {...formProps} />
              </tbody>
              {listRows.length > 0 && (
                <tfoot className="max-md:!hidden">
                  <tr className="border-t bg-muted/50 font-medium">
                    <td colSpan={9} className="px-4 py-2.5">
                      Tổng
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">{num(listTotals.received)}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">{num(listTotals.sellable)}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">{num(listTotals.awaiting)}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">{num(listTotals.remaining)}</td>
                    <td />
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">{num(listTotals.incoming)}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">{vnd(listTotals.remainingMoney)}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          <div className={SUMMARY_CLS}>
            <span className="text-muted-foreground">
              Số SP: <span className="font-medium text-foreground">{num(listRows.length)}</span>
            </span>
            <span className="text-muted-foreground">
              Tổng có thể bán: <span className="font-medium text-foreground">{num(listTotals.sellable)}</span>
            </span>
            {/* Định giá phần "có thể bán" theo giá bán, còn "Tổng tiền còn lại"
                theo giá nhập cuối — hai cách nhìn cùng một lượng tồn. */}
            <span className="text-muted-foreground">
              Tổng tiền có thể bán:{" "}
              <span className="font-medium text-foreground">{vnd(listTotals.sellableMoney)}</span>
            </span>
            <span className="text-muted-foreground">
              Tổng tiền còn lại: <span className="font-medium text-foreground">{vnd(listTotals.remainingMoney)}</span>
            </span>
          </div>
        </BulkSelect>
      )}
    </div>
  );
}
