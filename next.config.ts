import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  allowedDevOrigins: ["*.trycloudflare.com"],
  // Huy hiệu "N" đè lên nút góc header mobile (lọc/chuông); lỗi vẫn hiện bình thường.
  devIndicators: false,
};

export default nextConfig;
