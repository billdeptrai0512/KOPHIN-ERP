// Kiểm tra dòng phiếu ở server — client đã chặn nhưng action gọi thẳng được,
// và Number("") = 0, Number("abc") = NaN đều lọt qua các phép so sánh tồn kho.

type Line = Record<string, unknown>;

export function assertPositiveQty(lines: Line[], field = "quantity") {
  if (lines.some((l) => !(Number(l[field]) > 0) || !Number.isFinite(Number(l[field])))) {
    throw new Error("Số lượng mỗi dòng phải lớn hơn 0");
  }
}

// Hai dòng cùng một mục lập kế hoạch FIFO độc lập trên cùng số tồn: từng dòng
// qua kiểm tra dù tổng vượt kho, và lệnh update lô sau ghi đè lệnh trước.
export function assertNoDuplicate(lines: Line[], key: (l: Line) => string) {
  if (new Set(lines.map(key)).size !== lines.length) {
    throw new Error("Một mục bị thêm 2 lần trong phiếu — gộp lại thành 1 dòng");
  }
}

// Số đếm kiểm kho: để trống = chưa kiểm (không điều chỉnh), có số thì phải ≥ 0.
export const isCounted = (v: unknown) => v !== "" && v !== null && v !== undefined;
export function assertCounted(lines: Line[]) {
  if (lines.some((l) => isCounted(l.counted_qty) && !(Number(l.counted_qty) >= 0))) {
    throw new Error("Số đếm phải là số không âm");
  }
}
