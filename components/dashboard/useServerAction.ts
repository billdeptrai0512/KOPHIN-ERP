"use client";

import { useState, useTransition } from "react";

// Wraps the pending/error boilerplate around a fire-and-forget server action
// call (as opposed to submitThen.ts, which wraps a <form formAction={...}>).
export function useServerAction() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(action: () => Promise<void>) {
    setError(null);
    startTransition(async () => {
      try {
        await action();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Có lỗi xảy ra");
      }
    });
  }

  return { pending, error, run };
}
