"use client";

import { useOptimistic, useRef, useState, useTransition } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/lib/toast";
import { createOrderTag, setOrderTags } from "./actions";

export type TagDef = { name: string; color: string };

// Thẻ của đơn ngay trên dòng: dropdown chọn nhiều từ danh mục thẻ (Cấu hình),
// gõ tên chưa có thì tạo luôn. Cả <tr> bấm được để mở đơn nên chặn click.
export function OrderTags({ id, tags, catalog }: { id: string; tags: string[]; catalog: TagDef[] }) {
  const [shown, setShown] = useOptimistic(tags);
  const [, startTransition] = useTransition();
  const [q, setQ] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const touch = useRef(false);
  const color = (name: string) => catalog.find((t) => t.name === name)?.color ?? "#94a3b8";

  const save = (next: string[], create?: string) =>
    startTransition(async () => {
      setShown(next);
      try {
        if (create) await createOrderTag(create);
        await setOrderTags(id, next);
      } catch (err) {
        toast("Không lưu được thẻ", err instanceof Error ? err.message : undefined, "error");
      }
    });

  const term = q.trim().toLowerCase();
  const list = catalog.filter((t) => t.name.toLowerCase().includes(term));
  const canCreate = term && !catalog.some((t) => t.name.toLowerCase() === term);
  const create = () => {
    save([...shown, q.trim()], q.trim());
    setQ("");
  };

  return (
    <span onClick={(e) => e.stopPropagation()} className="inline-flex">
      <DropdownMenu
        modal={false}
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          setQ("");
          // Cảm ứng: không tự focus ô tìm, kẻo bàn phím bật lên che danh sách.
          if (o && !touch.current) requestAnimationFrame(() => search.current?.focus());
        }}
      >
        <DropdownMenuTrigger
          // ponytail: vòng qua hành vi mặc định của Radix. Radix mở menu ngay lúc chạm (pointerdown) — vuốt cuộn danh sách mà bắt đầu
          // trên thẻ là menu bật ra. Cảm ứng thì chỉ mở khi nhấc tay (click).
          onPointerDown={(e) => {
            touch.current = e.pointerType !== "mouse";
            if (touch.current) e.preventDefault();
          }}
          onClick={() => touch.current && setOpen((o) => !o)}
          className="flex max-w-56 flex-wrap items-center gap-1 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
          {shown.length ? (
            shown.map((t) => (
              <span key={t} className="inline-flex items-center gap-1 rounded-full border bg-card px-2 text-xs leading-5">
                <span className="size-1.5 rounded-full" style={{ background: color(t) }} />
                {t}
              </span>
            ))
          ) : (
            <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary hover:bg-primary/15">
              Thêm thẻ
            </span>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64 rounded-xl p-2">
          <div className="mb-1 flex gap-2">
            <label className="relative flex-1">
              <input
                ref={search}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                // Không để menu nuốt phím gõ (typeahead của Radix).
                onKeyDown={(e) => {
                  if (e.key !== "Escape" && e.key !== "ArrowDown") e.stopPropagation();
                  if (e.key === "Enter" && canCreate) create();
                }}
                placeholder="Tìm thẻ đơn hàng"
                className="h-9 w-full rounded-lg border bg-card pl-3 pr-8 text-sm outline-none focus:border-primary"
              />
              <Search className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            </label>
            <button
              type="button"
              aria-label="Bỏ hết thẻ của đơn"
              disabled={!shown.length}
              onClick={() => save([])}
              className="grid size-9 place-items-center rounded-lg border text-muted-foreground hover:text-destructive disabled:opacity-40"
            >
              <Trash2 className="size-4" />
            </button>
          </div>
          <div className="max-h-72 overflow-y-auto">
            {list.map((t) => {
              const on = shown.includes(t.name);
              return (
                <DropdownMenuCheckboxItem
                  key={t.name}
                  checked={on}
                  onSelect={(e) => e.preventDefault()}
                  onCheckedChange={() => save(on ? shown.filter((x) => x !== t.name) : [...shown, t.name])}
                  className="gap-2 rounded-lg py-1.5"
                >
                  <span className="size-2 shrink-0 rounded-full" style={{ background: t.color }} />
                  {t.name}
                </DropdownMenuCheckboxItem>
              );
            })}
            {canCreate && (
              <DropdownMenuItem
                onSelect={(e) => {
                  e.preventDefault();
                  create();
                }}
                className="gap-2 rounded-lg py-1.5 text-primary"
              >
                <Plus className="size-4" /> Tạo thẻ “{q.trim()}”
              </DropdownMenuItem>
            )}
            {!list.length && !canCreate && (
              <p className="px-2 py-3 text-center text-sm text-muted-foreground">Chưa có thẻ — gõ tên để tạo</p>
            )}
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
    </span>
  );
}
