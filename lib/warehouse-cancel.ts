import type { createClient } from "@/lib/supabase/server";
import type { TablesInsert } from "@/lib/supabase/database.types";

type Db = Awaited<ReturnType<typeof createClient>>;

// Sổ kho quy ước: 'in' cộng, 'out' trừ, 'adjust' cộng theo dấu của chính
// quantity (phiếu kiểm ghi số âm khi thiếu hàng) — xem kho-hang/xuat-nhap-kho.
const delta = (t: { direction: string; quantity: number | string }) =>
  t.direction === "out" ? -Number(t.quantity) : Number(t.quantity);

// Huỷ một phiếu kho đã ghi sổ: đảo mọi bút toán của phiếu đó và đưa tồn từng
// lô về đúng như trước lúc lập phiếu.
//
// Một hàm lo được cả phiếu *sinh lô* (nhập hàng, kiểm kho) lẫn phiếu *trừ lô*
// (xuất hàng) vì cả hai quy về cùng một phép tính: tồn mới = tồn hiện tại trừ
// đi phần phiếu này đã cộng vào. Với phiếu nhập, phần đó đúng bằng cả lô nên
// lô về 0; với phiếu xuất, phần đó âm nên tồn được cộng trả.
//
// Chốt chặn duy nhất: không lô nào được âm sau khi đảo. Đó chính là trường hợp
// hàng của phiếu nhập đã bán/xuất đi mất một phần — muốn huỷ thì phải gỡ các
// đơn đã lấy hàng trước, chứ không thể tự quyết ở đây.
//
// Lô thành phẩm và lô NPL cùng cấu trúc (id, quantity_remaining) và
// warehouse_transactions có sẵn cả product_lot_id lẫn material_lot_id, nên một
// hàm chung tham số hoá bằng tên bảng/cột là đủ — không cần viết lại hai lần.
async function reverseWarehouseDoc(
  db: Db,
  lotTable: "product_lots" | "material_lots",
  lotIdField: "product_lot_id" | "material_lot_id",
  refTable: string,
  refId: string,
  note: string,
  createdBy: string | null
) {
  const { data: txs, error } = await db
    .from("warehouse_transactions")
    .select(`${lotIdField}, quantity, direction`)
    .eq("ref_table", refTable)
    .eq("ref_id", refId)
    .not(lotIdField, "is", null);
  if (error) throw new Error(error.message);
  if (!txs?.length) return;

  // Gộp theo lô: một lô có thể dính nhiều bút toán của cùng một phiếu.
  const undoByLot = new Map<string, number>();
  for (const t of txs as any[]) {
    const id = t[lotIdField] as string;
    undoByLot.set(id, (undoByLot.get(id) ?? 0) - delta(t));
  }

  const { data: lots, error: lotError } = await db
    .from(lotTable)
    .select("id, quantity_remaining")
    .in("id", [...undoByLot.keys()]);
  if (lotError) throw new Error(lotError.message);

  const next = new Map<string, number>();
  for (const lot of lots ?? []) {
    const value = Number(lot.quantity_remaining) + (undoByLot.get(lot.id) ?? 0);
    if (value < -0.0001) {
      throw new Error("Hàng của phiếu này đã xuất đi một phần, không huỷ được");
    }
    next.set(lot.id, value);
  }

  for (const [id, value] of next) {
    const { error: updError } = await db
      .from(lotTable)
      .update({ quantity_remaining: value })
      .eq("id", id);
    if (updError) throw new Error(updError.message);
  }

  // Bút toán đảo, một dòng cho mỗi lô — để Xuất – nhập kho đọc ra được là kho
  // đã động vì huỷ phiếu, chứ không phải số tự nhảy.
  const rows = [...undoByLot.entries()]
    .filter(([, d]) => Math.abs(d) >= 0.0001)
    .map(([id, d]) => ({
      direction: d >= 0 ? "in" : "out",
      [lotIdField]: id,
      quantity: Math.abs(d),
      transaction_type: "adjust",
      ref_table: refTable,
      ref_id: refId,
      note,
      created_by_name: createdBy,
    })) as TablesInsert<"warehouse_transactions">[];
  if (!rows.length) return;

  const { error: txError } = await db.from("warehouse_transactions").insert(rows);
  if (txError) throw new Error(txError.message);
}

export function reverseProductWarehouseDoc(
  db: Db,
  refTable: string,
  refId: string,
  note: string,
  createdBy: string | null
) {
  return reverseWarehouseDoc(db, "product_lots", "product_lot_id", refTable, refId, note, createdBy);
}

export function reverseMaterialWarehouseDoc(
  db: Db,
  refTable: string,
  refId: string,
  note: string,
  createdBy: string | null
) {
  return reverseWarehouseDoc(db, "material_lots", "material_lot_id", refTable, refId, note, createdBy);
}
