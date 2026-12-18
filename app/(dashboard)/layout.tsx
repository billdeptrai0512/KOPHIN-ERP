import { redirect } from "next/navigation";
import { createClient, getUser } from "@/lib/supabase/server";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { AppTopbar } from "@/components/layout/AppTopbar";
import { BottomNav } from "@/components/layout/BottomNav";
import { Toaster } from "@/components/dashboard/Toaster";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const [
    user,
    { count: newOrders },
  ] = await Promise.all([
    getUser(),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "new"),
  ]);

  if (!user) redirect("/login");

  return (
    <div className="flex h-dvh overflow-hidden">
      <AppSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppTopbar userEmail={user.email} newOrders={newOrders ?? 0} />
        <main className="min-w-0 flex-1 overflow-x-hidden overflow-y-auto p-3 md:p-4">{children}</main>
        <BottomNav userEmail={user.email} />
      </div>
      <Toaster />
    </div>
  );
}
