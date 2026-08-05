import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { num, vnd } from "@/lib/format";
import { Thumb } from "@/components/dashboard/Thumb";
import { ExportButton } from "@/components/dashboard/ExportButton";
import { MaterialFormDialog } from "./MaterialFormDialog";
import { VariantDetailDialog } from "./VariantDetailDialog";

const TABS = [
  { key: "npl", label: "Nguyên phụ liệu" },
  { key: "mau-ma", label: "Mẫu mã NPL" },
] as const;

// Danh mục/Chất liệu/Đơn vị/Ghi chú vẫn còn nhưng chuyển hết vào modal — bảng
// bám theo Pancake để nhìn được tồn kho và giá trị kho ngay ở danh sách.
const NPL_HEADERS = [
  "Mã NPL",
  "Tên nguyên phụ liệu",
  "Nhà cung cấp",
  "Danh mục",
  "Giá nhập",
  "Giá bán",
  "Ảnh",
  "Tổng số lượng",
  "Tồn kho",
  "Tổng tiền nhập",
  "Giới hạn số lượng",
  "Tổng tiền còn lại",
];

const VARIANT_HEADERS = [
  "Tên nguyên phụ liệu",
  "Mã NPL",
  "Mã mẫu",
  "Tổng số lượng",
  "Tồn kho",
  "Giá nhập cuối",
  "Giá bán",
  "Tổng tiền nhập",
  "Thuộc tính",
  "Hình ảnh",
];

const TX_LABEL: Record<string, string> = { in: "Nhập kho", out: "Xuất kho", adjust: "Điều chỉnh" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab = "npl" } = await searchParams;
  const supabase = await createClient();

  const [materials, materialVariants, materialAttributes, suppliers, lots, transactions] = await Promise.all([
    supabase.from("materials").select("*, suppliers(name)").order("code"),
    supabase
      .from("material_variants")
      .select("id, material_id, code, barcode, cost_price, sale_price, image_url")
      .order("code"),
    supabase.from("material_attributes").select("material_id, name, value"),
    supabase.from("suppliers").select("id, name").eq("type", "npl").order("name"),
    supabase
      .from("material_lots")
      .select("id, material_id, material_variant_id, quantity_received, quantity_remaining, unit_cost")
      .order("received_at"),
    supabase
      .from("warehouse_transactions")
      .select("material_lot_id, direction, quantity, created_at")
      .not("material_lot_id", "is", null)
      .order("created_at"),
  ]);

  const materialRows = materials.data ?? [];
  const variantRows = materialVariants.data ?? [];
  const categories = [...new Set(materialRows.map((m: any) => m.category).filter(Boolean))] as string[];
  const materialTypes = [...new Set(materialRows.map((m: any) => m.material_type).filter(Boolean))] as string[];

  const attributesByMaterial = new Map<string, { name: string; value: string }[]>();
  for (const a of materialAttributes.data ?? []) {
    const arr = attributesByMaterial.get(a.material_id) ?? [];
    arr.push({ name: a.name, value: a.value });
    attributesByMaterial.set(a.material_id, arr);
  }

  const variantsByMaterial = new Map<string, any[]>();
  for (const v of variantRows) {
    const arr = variantsByMaterial.get(v.material_id) ?? [];
    arr.push(v);
    variantsByMaterial.set(v.material_id, arr);
  }

  // Mỗi NPL luôn là 1 dòng ở tab Mẫu mã NPL: NPL chưa có bản ghi mẫu mã thì
  // dùng dòng mặc định mã "1", và lô của nó cũng chưa gắn mẫu mã nào — nên gom
  // tồn kho theo khoá "mẫu mã nếu có, không thì chính NPL" (statsByKey), song
  // song với statsByMaterial gộp theo chính NPL (mọi mẫu mã cộng lại) cho bảng
  // NPL. "Tổng tiền nhập" là tiền đã bỏ ra theo đơn giá của từng lô, còn "Tổng
  // tiền còn lại" định giá phần tồn theo giá nhập cuối — đúng cách Pancake
  // tính (nên hai số lệch nhau khi giá nhập thay đổi giữa các lô).
  const lotKey = (l: any) => l.material_variant_id ?? l.material_id;
  type MaterialStats = { received: number; remaining: number; costIn: number; lastCost: number };
  const statsByKey = new Map<string, MaterialStats>();
  const statsByMaterial = new Map<string, MaterialStats>();
  for (const l of lots.data ?? []) {
    const cost = Number(l.unit_cost ?? 0);
    for (const [map, key] of [
      [statsByKey, lotKey(l)],
      [statsByMaterial, l.material_id],
    ] as const) {
      const s = map.get(key) ?? { received: 0, remaining: 0, costIn: 0, lastCost: 0 };
      s.received += Number(l.quantity_received);
      s.remaining += Number(l.quantity_remaining);
      s.costIn += Number(l.quantity_received) * cost;
      if (cost) s.lastCost = cost;
      map.set(key, s);
    }
  }

  // Giá bán ở cấp NPL: lấy mẫu mã đầu tiên có giá — NPL không mẫu mã chỉ có
  // đúng một dòng nên không có gì để chọn nhầm.
  const salePriceByMaterial = new Map<string, number>();
  for (const v of variantRows) {
    if (v.sale_price != null && !salePriceByMaterial.has(v.material_id)) {
      salePriceByMaterial.set(v.material_id, Number(v.sale_price));
    }
  }

  const nplTotals = materialRows.reduce(
    (acc: { received: number; remaining: number; costIn: number; remainingMoney: number }, m: any) => {
      const s = statsByMaterial.get(m.id);
      if (!s) return acc;
      acc.received += s.received;
      acc.remaining += s.remaining;
      acc.costIn += s.costIn;
      acc.remainingMoney += s.remaining * s.lastCost;
      return acc;
    },
    { received: 0, remaining: 0, costIn: 0, remainingMoney: 0 }
  );

  // Lịch sử điều chỉnh: sổ kho lọc theo các lô của mẫu mã đó,
  // "Tồn kho" là số dư cộng dồn theo thứ tự thời gian.
  const keyByLot = new Map((lots.data ?? []).map((l: any) => [l.id, lotKey(l)]));
  const historyByKey = new Map<string, { action: string; change: number; balance: number; at: string }[]>();
  for (const t of transactions.data ?? []) {
    const key = keyByLot.get(t.material_lot_id);
    if (!key) continue;
    const rows = historyByKey.get(key) ?? [];
    const change = t.direction === "out" ? -Number(t.quantity) : Number(t.quantity);
    rows.push({
      action: TX_LABEL[t.direction] ?? t.direction,
      change,
      balance: (rows[rows.length - 1]?.balance ?? 0) + change,
      at: t.created_at,
    });
    historyByKey.set(key, rows);
  }

  // 1 NPL không có mẫu mã => 1 dòng mặc định mã "1" (giống Pancake).
  const variantList = materialRows.flatMap((m: any) => {
    const vs = variantsByMaterial.get(m.id) ?? [];
    if (vs.length === 0)
      return [
        { id: "", key: m.id, material: m, code: "1", sale_price: null, cost_price: null, image_url: m.image_url },
      ];
    // Mẫu mã chưa có ảnh riêng thì mượn ảnh của NPL, khỏi để trống cả cột.
    return vs.map((v: any) => ({
      id: v.id,
      key: v.id,
      material: m,
      code: v.code,
      sale_price: v.sale_price,
      cost_price: v.cost_price,
      image_url: v.image_url ?? m.image_url,
    }));
  });

  const formProps = { categories, materialTypes, suppliers: suppliers.data ?? [] };

  // Bản thô cho nút Xuất: cùng thứ tự cột với bảng đang hiển thị, nhưng để số
  // trần (không format tiền/đơn vị) cho Excel còn tính toán được.
  const nplExportRows = materialRows.map((m: any) => {
    const s = statsByMaterial.get(m.id) ?? { received: 0, remaining: 0, costIn: 0, lastCost: 0 };
    return [
      m.code,
      m.name,
      m.suppliers?.name ?? "",
      m.category ?? "",
      s.lastCost,
      salePriceByMaterial.get(m.id) ?? 0,
      m.image_url ?? "",
      s.received,
      s.remaining,
      s.costIn,
      Number(m.low_stock_threshold ?? 0),
      s.remaining * s.lastCost,
    ];
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="flex gap-1 rounded-lg bg-muted p-1 w-fit">
          {TABS.map((t) => (
            <Link
              key={t.key}
              href={`/san-xuat/nguyen-phu-lieu?tab=${t.key}`}
              className={cn(
                "rounded-md px-4 py-1.5 text-sm font-medium transition-colors",
                tab === t.key
                  ? "bg-card shadow-sm text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {t.label}
            </Link>
          ))}
        </div>
        <div className="ml-auto flex gap-2">
          {tab === "npl" ? (
            <ExportButton filename="nguyen-phu-lieu" headers={NPL_HEADERS} rows={nplExportRows} />
          ) : (
            <ExportButton
              filename="mau-ma-npl"
              headers={VARIANT_HEADERS}
              rows={variantList.map((v) => {
                const s = statsByKey.get(v.key) ?? { received: 0, remaining: 0, costIn: 0, lastCost: 0 };
                return [
                  v.material.name,
                  v.material.code,
                  v.code,
                  s.received,
                  s.remaining,
                  s.lastCost || Number(v.cost_price ?? 0),
                  Number(v.sale_price ?? 0),
                  s.costIn,
                  (attributesByMaterial.get(v.material.id) ?? []).map((a) => `${a.name}: ${a.value}`).join("; "),
                  v.image_url ?? "",
                ];
              })}
            />
          )}
          <MaterialFormDialog {...formProps} />
        </div>
      </div>

      {tab === "npl" && (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50 text-left">
                {NPL_HEADERS.map((h) => (
                  <th key={h} className="whitespace-nowrap px-4 py-2.5 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {materialRows.length === 0 && (
                <tr>
                  <td colSpan={NPL_HEADERS.length} className="px-4 py-8 text-center text-muted-foreground">
                    Chưa có nguyên phụ liệu
                  </td>
                </tr>
              )}
              {materialRows.map((m: any) => (
                <MaterialFormDialog
                  key={m.id}
                  {...formProps}
                  material={{
                    id: m.id,
                    code: m.code,
                    name: m.name,
                    unit: m.unit,
                    category: m.category,
                    material_type: m.material_type,
                    supplier_id: m.supplier_id,
                    note: m.note,
                    image_url: m.image_url,
                    low_stock_alert: m.low_stock_alert,
                    low_stock_threshold: Number(m.low_stock_threshold ?? 0),
                    attributes: attributesByMaterial.get(m.id) ?? [],
                    variants: (variantsByMaterial.get(m.id) ?? []).map((v: any) => ({
                      id: v.id,
                      code: v.code,
                      barcode: v.barcode ?? "",
                      cost_price: v.cost_price == null ? "" : String(v.cost_price),
                      sale_price: v.sale_price == null ? "" : String(v.sale_price),
                      image_url: v.image_url ?? "",
                    })),
                  }}
                  trigger={
                    <tr className="cursor-pointer border-b last:border-0 hover:bg-muted/40">
                      <td className="whitespace-nowrap px-4 py-2.5 font-medium text-primary">{m.code}</td>
                      <td className="whitespace-nowrap px-4 py-2.5">{m.name}</td>
                      <td className="whitespace-nowrap px-4 py-2.5">{m.suppliers?.name || "—"}</td>
                      <td className="whitespace-nowrap px-4 py-2.5">{m.category || "—"}</td>
                      <td className="whitespace-nowrap px-4 py-2.5">{vnd(statsByMaterial.get(m.id)?.lastCost ?? 0)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5">{vnd(salePriceByMaterial.get(m.id) ?? 0)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <Thumb src={m.image_url} alt={m.name} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        {num(statsByMaterial.get(m.id)?.received ?? 0)} ({m.unit})
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        {num(statsByMaterial.get(m.id)?.remaining ?? 0)} ({m.unit})
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">{vnd(statsByMaterial.get(m.id)?.costIn ?? 0)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5">{num(m.low_stock_threshold ?? 0)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        {vnd((statsByMaterial.get(m.id)?.remaining ?? 0) * (statsByMaterial.get(m.id)?.lastCost ?? 0))}
                      </td>
                    </tr>
                  }
                />
              ))}
            </tbody>
            {materialRows.length > 0 && (
              <tfoot>
                <tr className="border-t bg-muted/50 font-medium">
                  <td className="whitespace-nowrap px-4 py-2.5">Tổng</td>
                  <td colSpan={6} />
                  <td className="whitespace-nowrap px-4 py-2.5">{num(nplTotals.received)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">{num(nplTotals.remaining)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">{vnd(nplTotals.costIn)}</td>
                  <td />
                  <td className="whitespace-nowrap px-4 py-2.5">{vnd(nplTotals.remainingMoney)}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}

      {tab === "mau-ma" && (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50 text-left">
                {VARIANT_HEADERS.map((h) => (
                  <th key={h} className="whitespace-nowrap px-4 py-2.5 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {variantList.length === 0 && (
                <tr>
                  <td colSpan={VARIANT_HEADERS.length} className="px-4 py-8 text-center text-muted-foreground">
                    Chưa có mẫu mã NPL
                  </td>
                </tr>
              )}
              {variantList.map((v) => {
                const m = v.material;
                const s = statsByKey.get(v.key) ?? { received: 0, remaining: 0, costIn: 0, lastCost: 0 };
                const lastCost = s.lastCost || Number(v.cost_price ?? 0);
                return (
                  <VariantDetailDialog
                    key={v.key}
                    variant={{
                      id: v.id,
                      materialId: m.id,
                      code: v.code,
                      sale_price: v.sale_price == null ? "" : String(v.sale_price),
                      cost_price: lastCost ? String(lastCost) : "",
                      materialCode: m.code,
                      materialName: m.name,
                      attributes: attributesByMaterial.get(m.id) ?? [],
                      received: s.received,
                      remaining: s.remaining,
                      history: historyByKey.get(v.key) ?? [],
                    }}
                    trigger={
                      <tr className="cursor-pointer border-b last:border-0 hover:bg-muted/40">
                        <td className="whitespace-nowrap px-4 py-2.5">{m.name}</td>
                        <td className="whitespace-nowrap px-4 py-2.5 font-medium text-primary">{m.code}</td>
                        <td className="whitespace-nowrap px-4 py-2.5">{v.code}</td>
                        <td className="whitespace-nowrap px-4 py-2.5">{num(s.received)}</td>
                        <td className="whitespace-nowrap px-4 py-2.5">{num(s.remaining)}</td>
                        <td className="whitespace-nowrap px-4 py-2.5">{vnd(lastCost)}</td>
                        <td className="whitespace-nowrap px-4 py-2.5">{vnd(v.sale_price)}</td>
                        <td className="whitespace-nowrap px-4 py-2.5">{vnd(s.costIn)}</td>
                        <td className="px-4 py-2.5">
                          {(attributesByMaterial.get(m.id) ?? []).map((a) => `${a.name}: ${a.value}`).join(", ") || "—"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5">
                          <Thumb src={v.image_url} alt={m.name} />
                        </td>
                      </tr>
                    }
                  />
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
