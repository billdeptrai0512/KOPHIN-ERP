"use client";

import { useRef, useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "@/lib/toast";
import { Input } from "@/components/ui/input";
import { Thumb } from "./Thumb";

const BUCKET = "product-images"; // tạo ở migration 0043, đọc công khai

// Thu nhỏ ảnh chụp từ điện thoại (vài MB) về tối đa 1280px, JPEG — đỡ tốn dung lượng và tải nhanh.
async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * k);
  canvas.height = Math.round(bmp.height * k);
  const ctx = canvas.getContext("2d")!;
  // JPEG không có trong suốt: không tô trắng thì nền logo PNG thành đen.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("Không đọc được ảnh"))), "image/jpeg", 0.85));
}

// Ô ảnh: xem trước + nút tải ảnh lên Supabase Storage, vẫn cho dán URL tay.
// Có `onChange` là controlled (mẫu mã trong bảng); không có thì tự giữ giá trị và gửi qua `name`.
export function ImageField({
  name,
  defaultValue,
  value,
  onChange,
  className,
}: {
  name?: string;
  defaultValue?: string | null;
  value?: string;
  onChange?: (url: string) => void;
  className?: string;
}) {
  const [own, setOwn] = useState(defaultValue ?? "");
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const url = value ?? own;
  const set = (v: string) => {
    setOwn(v);
    onChange?.(v);
  };

  async function upload(f: File) {
    setBusy(true);
    try {
      const blob = await shrink(f);
      const path = `${crypto.randomUUID()}.jpg`;
      const supabase = createClient();
      const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg" });
      if (error) throw error;
      set(supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl);
    } catch (e) {
      toast("Không tải được ảnh", e instanceof Error ? e.message : undefined, "error");
    } finally {
      setBusy(false);
      if (file.current) file.current.value = "";
    }
  }

  return (
    <div className="flex items-center gap-2">
      <Thumb src={url} />
      <Input name={name} value={url} onChange={(e) => set(e.target.value)} placeholder="URL ảnh" className={className} />
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      <button
        type="button"
        disabled={busy}
        onClick={() => file.current?.click()}
        aria-label="Tải ảnh lên"
        className="flex size-9 shrink-0 items-center justify-center rounded-md border bg-card hover:bg-muted disabled:opacity-50"
      >
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
      </button>
    </div>
  );
}
