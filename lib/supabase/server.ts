import { createServerClient } from "@supabase/ssr";
import type { Database } from "./db";
import { cookies } from "next/headers";
import { cache } from "react";

export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (list) => {
          try {
            list.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // called from a Server Component — middleware handles refresh
          }
        },
      },
    }
  );
}

// Proxy đã xác thực request; ở đây chỉ đọc lại claims (sub = user id, email).
export const getUser = cache(async () => (await (await createClient()).auth.getClaims()).data?.claims ?? null);
