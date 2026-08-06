"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { emptyDraft, type Draft } from "./types";
import { OrderForm } from "./OrderForm";
import type { CustomerPick } from "@/lib/customer-picks";

type Product = {
  id: string;
  code: string;
  name: string;
  unit: string;
  sale_price: number | null;
  allow_negative_stock: boolean;
  stock: number;
};
type Staff = { id: string; email: string | null };

export function OrderBuilder({
  products,
  staff,
  customers,
  currentUserId,
}: {
  products: Product[];
  staff: Staff[];
  customers: CustomerPick[];
  currentUserId: string;
}) {
  const [drafts, setDrafts] = useState<Draft[]>([emptyDraft(currentUserId)]);
  const [activeIndex, setActiveIndex] = useState(0);

  function addTab() {
    setDrafts((d) => [...d, emptyDraft(currentUserId)]);
    setActiveIndex(drafts.length);
  }

  function closeTab(index: number) {
    if (drafts.length === 1) {
      setDrafts([emptyDraft(currentUserId)]);
      setActiveIndex(0);
      return;
    }
    setDrafts((d) => d.filter((_, i) => i !== index));
    setActiveIndex((i) => (index <= i ? Math.max(0, i - 1) : i));
  }

  function updateDraft(index: number, next: Draft) {
    setDrafts((d) => d.map((draft, i) => (i === index ? next : draft)));
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1 border-b">
        {drafts.map((draft, i) => (
          <button
            key={draft.key}
            onClick={() => setActiveIndex(i)}
            className={cn(
              "flex items-center gap-2 rounded-t-lg border border-b-0 px-3 py-1.5 text-sm",
              i === activeIndex
                ? "border-border bg-card font-medium text-primary"
                : "border-transparent text-muted-foreground hover:bg-muted"
            )}
          >
            Đơn mới
            <X
              className="h-3.5 w-3.5 hover:text-destructive"
              onClick={(e) => {
                e.stopPropagation();
                closeTab(i);
              }}
            />
          </button>
        ))}
        <button
          onClick={addTab}
          className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
          aria-label="Thêm đơn mới"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      <OrderForm
        draft={drafts[activeIndex]}
        onChange={(next) => updateDraft(activeIndex, next)}
        products={products}
        staff={staff}
        customers={customers}
      />
    </div>
  );
}
