import { randomUUID } from "node:crypto";
import type { createClient } from "@/lib/supabase/server";

type Db = Awaited<ReturnType<typeof createClient>>;
type Row = Record<string, unknown>;

// Gom các lệnh ghi của một phiếu rồi chạy một lần trong một giao dịch (hàm apply_ops, migration 0045):
// lỗi giữa chừng thì không còn phiếu mồ côi/kho trừ dở. Id tạo sẵn ở đây nên các bảng sau tham chiếu
// được bảng trước mà không cần đọc lại.
export const uuid = () => randomUUID();

export class Batch {
  private ops: Row[] = [];
  insert(table: string, rows: Row[]) {
    if (rows.length) this.ops.push({ op: "insert", table, rows });
  }
  update(table: string, set: Row, col: string, val: string) {
    this.ops.push({ op: "update", table, set, col, val });
  }
  remove(table: string, col: string, val: string) {
    this.ops.push({ op: "delete", table, col, val });
  }
  async commit(db: Db) {
    if (!this.ops.length) return;
    // ponytail: kiểu Supabase chưa có hàm này — bỏ cast sau khi sinh lại database.types.ts.
    const rpc = (db as unknown as { rpc: (fn: string, args: object) => Promise<{ error: { message: string } | null }> }).rpc;
    const { error } = await rpc.call(db, "apply_ops", { ops: this.ops });
    if (error) throw new Error(error.message);
  }
}
