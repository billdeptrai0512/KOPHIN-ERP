import { cookies } from "next/headers";

// Thứ tự + độ rộng cột người dùng tự chỉnh, lưu cookie theo từng bảng để server
// render đúng ngay từ đầu (không nháy bố cục). Ghi từ TableLayoutControls.
export type TableLayout = { o?: string[]; w?: Record<string, number> };

export async function getTableLayout(tableId: string): Promise<TableLayout> {
  try {
    return JSON.parse((await cookies()).get(`dt-${tableId}`)?.value ?? "{}");
  } catch {
    return {};
  }
}
