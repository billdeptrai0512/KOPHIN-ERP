# Kophin ERP + MES

Hệ thống ERP + MES cho xưởng rang cà phê Kophin. Cốt lõi: **truy vết theo lô (lot traceability)** — mọi lô thành phẩm truy ngược được về lô nguyên liệu + nhà cung cấp, và truy xuôi đến đơn hàng + khách đã mua.

Stack: Next.js (App Router) · Supabase (Postgres, Auth) · Tailwind + shadcn/ui · PWA.

## Luồng nghiệp vụ chính (MVP)

```
Nhập NPL theo lô → Lệnh sản xuất (trừ NPL theo định mức, FIFO) → Lô thành phẩm
→ Đơn bán theo lô → Thu tiền / công nợ → Truy vết lô 2 chiều
```

## Cài đặt

### 1. Tạo Supabase project

1. Vào [supabase.com](https://supabase.com) → New project (chọn region Singapore).
2. Vào **SQL Editor**, chạy lần lượt:
   - `supabase/migrations/0001_init_schema.sql` (schema + views + RLS)
   - `supabase/seed.sql` (dữ liệu demo — tùy chọn)
3. Vào **Project Settings → API**, copy `URL` và `anon public` key.

### 2. Cấu hình env

Sửa `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

### 3. Tạo user đăng nhập

Supabase Dashboard → **Authentication → Users → Add user** (email + password).

Đăng nhập Google (tùy chọn): **Authentication → Sign In / Up → Google** — bật provider,
điền Client ID/Secret từ Google Cloud Console, thêm redirect URL
`https://xxxx.supabase.co/auth/v1/callback`.

### 4. Chạy

```bash
npm install
npm run dev
```

Mở http://localhost:3000 → đăng nhập → dùng thử luồng:
Sản phẩm (tạo SP + NPL + định mức) → Kho hàng / Nhập NPL → Sản xuất (tạo + hoàn thành lệnh)
→ Đơn hàng (bán theo lô) → Tài chính / Thu chi → Kho hàng / **Truy vết lô**.

## Cấu trúc

- `app/(dashboard)/*` — các module; mutations là Server Actions trong `actions.ts` cạnh page
- `lib/supabase/` — browser/server client (@supabase/ssr), session refresh trong `proxy.ts`
- `supabase/` — migration + seed
- `public/manifest.json`, `public/sw.js` — PWA (cài được từ Chrome/Android)

## Ghi chú thiết kế

- 1 kho duy nhất; multi-kho thêm sau khi có nhu cầu thật.
- Các module Bán hàng (POS), Quảng cáo, Thống kê, Cấu hình là placeholder.
- Tồn kho trừ trực tiếp trên `quantity_remaining` của lô; sổ kho `warehouse_transactions` ghi mọi biến động.
