"use client";

import { Fragment, useState } from "react";
import { ChevronDown, ChevronRight, Video } from "lucide-react";
import { num, vnd } from "@/lib/format";
import { Thumb } from "@/components/dashboard/Thumb";
import { BulkCheckbox } from "@/components/dashboard/BulkSelect";
import { ProductActiveToggle } from "./ProductActiveToggle";
import { ProductFormDialog, type ProductEdit } from "./ProductFormDialog";

export type ProductVariantLine = {
  code: string;
  attributes: string;
  imageUrl: string | null;
  received: number;
  sellable: number;
  remaining: number;
  salePrice: number;
  lastCost: number;
  remainingMoney: number;
};

export type ProductListRow = {
  id: string;
  code: string;
  name: string;
  unit: string;
  active: boolean;
  imageUrl: string | null;
  videoUrl: string | null;
  category: string;
  variantCount: number;
  received: number;
  sellable: number;
  awaiting: number;
  remaining: number;
  salePrice: number;
  incoming: number;
  remainingMoney: number;
  edit: ProductEdit;
  variants: ProductVariantLine[];
};

// Cột "Video" của Pancake là ô xem trước clip sản phẩm. Bên mình chỉ lưu URL
// (0020) nên hiện thành link mở tab mới, chưa nhúng player.
function VideoCell({ url }: { url: string | null }) {
  const icon = <Video className="size-4" />;
  if (!url) {
    return (
      <span className="inline-flex size-8 items-center justify-center rounded border bg-muted text-muted-foreground">
        {icon}
      </span>
    );
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      onClick={(e) => e.stopPropagation()}
      className="inline-flex size-8 items-center justify-center rounded border bg-muted text-primary hover:bg-muted/70"
    >
      {icon}
    </a>
  );
}

export function ProductRows({
  rows,
  suppliers,
  categories,
  materials,
}: {
  rows: ProductListRow[];
  suppliers: { id: string; name: string }[];
  categories: string[];
  materials: { id: string; name: string; unit: string }[];
}) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  return (
    <>
      {rows.map((p) => (
        <Fragment key={p.id}>
          <ProductFormDialog
            suppliers={suppliers}
            categories={categories}
            materials={materials}
            product={p.edit}
            trigger={
              <tr className="cursor-pointer border-b last:border-0 hover:bg-muted/40">
                <td className="px-4 py-2.5">
                  <BulkCheckbox id={p.id} />
                </td>
                <td className="px-2 py-2.5">
                  {p.variants.length > 0 && (
                    <button
                      type="button"
                      aria-label={expanded[p.id] ? "Thu gọn mẫu mã" : "Mở rộng mẫu mã"}
                      onClick={(e) => {
                        e.stopPropagation();
                        setExpanded((s) => ({ ...s, [p.id]: !s[p.id] }));
                      }}
                      className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      {expanded[p.id] ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                    </button>
                  )}
                </td>
                <td className="px-2 py-2.5" onClick={(e) => e.stopPropagation()}>
                  <ProductActiveToggle id={p.id} active={p.active} />
                </td>
                <td data-label="Mã SP" className="whitespace-nowrap px-4 py-2.5 font-medium text-primary">{p.code}</td>
                <td data-label="Tên" className="whitespace-nowrap px-4 py-2.5">{p.name}</td>
                <td data-label="Ảnh" className="px-4 py-2.5">
                  <Thumb src={p.imageUrl} alt={p.name} />
                </td>
                <td data-mobile="hide" className="whitespace-nowrap px-4 py-2.5">{p.category || "—"}</td>
                <td data-mobile="hide" className="whitespace-nowrap px-4 py-2.5 text-right">{num(p.variantCount)}</td>
                <td data-mobile="hide" className="px-4 py-2.5">
                  <VideoCell url={p.videoUrl} />
                </td>
                <td data-mobile="hide" className="whitespace-nowrap px-4 py-2.5 text-right">{num(p.received)}</td>
                <td data-label="Có thể bán" className="whitespace-nowrap px-4 py-2.5 text-right">{num(p.sellable)}</td>
                <td data-mobile="hide" className="whitespace-nowrap px-4 py-2.5 text-right">{num(p.awaiting)}</td>
                <td data-label="Tồn kho" className="whitespace-nowrap px-4 py-2.5 text-right">{num(p.remaining)}</td>
                <td data-label="Giá bán" className="whitespace-nowrap px-4 py-2.5 text-right">{vnd(p.salePrice)}</td>
                <td data-mobile="hide" className="whitespace-nowrap px-4 py-2.5 text-right">{num(p.incoming)}</td>
                <td data-mobile="hide" className="whitespace-nowrap px-4 py-2.5 text-right">{vnd(p.remainingMoney)}</td>
              </tr>
            }
          />

          {expanded[p.id] &&
            p.variants.map((v) => (
              <tr key={`${p.id}-${v.code}`} className="border-b bg-muted/20 last:border-0">
                <td />
                <td />
                <td />
                <td data-label="Mẫu mã" className="px-4 py-2.5" colSpan={2}>
                  <div className="flex items-center gap-2">
                    <Thumb src={v.imageUrl} alt={v.code} />
                    <div>
                      <div className="font-medium">{v.code}</div>
                      <div className="text-xs text-muted-foreground">{v.attributes || "—"}</div>
                    </div>
                  </div>
                </td>
                <td data-mobile="hide" colSpan={4} className="px-4 py-2.5 text-xs text-muted-foreground">
                  Giá nhập cuối: {vnd(v.lastCost)}
                </td>
                <td data-label="Nhập" className="whitespace-nowrap px-4 py-2.5 text-right">{num(v.received)}</td>
                <td data-label="Có thể bán" className="whitespace-nowrap px-4 py-2.5 text-right">{num(v.sellable)}</td>
                <td />
                <td data-label="Tồn kho" className="whitespace-nowrap px-4 py-2.5 text-right">{num(v.remaining)}</td>
                <td data-label="Giá bán" className="whitespace-nowrap px-4 py-2.5 text-right">{vnd(v.salePrice)}</td>
                <td />
                <td data-mobile="hide" className="whitespace-nowrap px-4 py-2.5 text-right">{vnd(v.remainingMoney)}</td>
              </tr>
            ))}
        </Fragment>
      ))}
    </>
  );
}
