import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  allowedDevOrigins: ["*.trycloudflare.com"],
  // Huy hiệu "N" đè lên nút góc header mobile (lọc/chuông); lỗi vẫn hiện bình thường.
  devIndicators: false,
  // Quay lại trang vừa xem trong 30s thì hiện ngay từ cache client (mặc định tắt cho
  // trang động). Server action gọi revalidatePath vẫn xoá cache nên số liệu không cũ.
  experimental: { staleTimes: { dynamic: 30 } },
};

export default nextConfig;
