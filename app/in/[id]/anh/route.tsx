import { ImageResponse } from "next/og";
import { getInvoice } from "@/lib/invoice";
import { num, vntime } from "@/lib/format";

// Font mặc định của next/og không có ký tự "₫" — viết "đ".
const vnd = (n: number) => `${num(n)} đ`;

// Ảnh PNG của hoá đơn để chia sẻ thẳng cho khách (Zalo/Messenger) — dựng bằng
// next/og có sẵn, khỏi thêm thư viện chụp DOM. Satori chỉ hiểu flexbox.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const inv = await getInvoice(id);
  if (!inv) return new Response("Không tìm thấy đơn hàng", { status: 404 });

  const line = { display: "flex", justifyContent: "space-between" } as const;
  const totals: [string, number][] = [
    ["Tổng tiền hàng", inv.subtotal],
    ["Giảm giá", -inv.discount],
    ["Phí vận chuyển + phụ thu", inv.extra],
    ["Thuế", inv.tax],
  ];

  return new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: "#fff", color: "#111", padding: 40, fontSize: 24 }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", borderBottom: "2px dashed #999", paddingBottom: 16, marginBottom: 16 }}>
          <div style={{ display: "flex", background: "#00324b", color: "#fff", padding: "6px 20px", borderRadius: 8, fontSize: 30, fontWeight: 700 }}>
            <span style={{ color: "#f37b4d" }}>KO</span>
            <span>POS</span>
          </div>
          <div style={{ fontSize: 30, fontWeight: 700, marginTop: 12 }}>HOÁ ĐƠN BÁN HÀNG</div>
          <div style={{ color: "#555" }}>{`${inv.code} · ${vntime(inv.createdAt)}`}</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", marginBottom: 16 }}>
          <div>{`Khách hàng: ${inv.name}`}</div>
          {inv.phone ? <div>{`SĐT: ${inv.phone}`}</div> : null}
          {inv.address ? <div>{`Địa chỉ: ${inv.address}`}</div> : null}
        </div>

        {inv.items.map((it, i) => (
          <div key={i} style={{ display: "flex", flexDirection: "column", borderBottom: "1px dashed #ccc", padding: "8px 0" }}>
            <div style={{ fontWeight: 700 }}>{it.name}</div>
            <div style={{ ...line, color: "#555" }}>
              <span>{`${num(it.quantity)} ${it.unit} × ${num(it.price)}`}</span>
              <span style={{ color: "#111" }}>{vnd(it.quantity * it.price)}</span>
            </div>
          </div>
        ))}

        <div style={{ display: "flex", flexDirection: "column", marginTop: 16 }}>
          {totals
            .filter(([, v]) => v !== 0)
            .map(([label, v]) => (
              <div key={label} style={line}>
                <span>{label}</span>
                <span>{vnd(v)}</span>
              </div>
            ))}
          <div style={{ ...line, borderTop: "2px solid #111", marginTop: 8, paddingTop: 8, fontSize: 30, fontWeight: 700 }}>
            <span>Tổng cộng</span>
            <span>{vnd(inv.total)}</span>
          </div>
          {inv.remaining > 0 ? (
            <div style={{ ...line, color: "#c0392b", fontWeight: 700 }}>
              <span>Còn phải thu</span>
              <span>{vnd(inv.remaining)}</span>
            </div>
          ) : null}
        </div>

        <div style={{ display: "flex", justifyContent: "center", marginTop: 24, fontStyle: "italic", color: "#555" }}>
          Cảm ơn quý khách!
        </div>
      </div>
    ),
    // ponytail: chiều cao ước theo số dòng hàng — tên quá dài xuống dòng có thể
    // bị cắt đáy; tăng hệ số nếu gặp.
    { width: 720, height: 500 + inv.items.length * 80 + (inv.address ? 34 : 0) }
  );
}
