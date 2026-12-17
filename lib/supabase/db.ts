import type { CustomerAddress } from "@/lib/customer-picks";
import type { Database as Generated } from "./database.types";

// Kiểu sinh từ `supabase gen types` (database.types.ts, đừng sửa tay), chỉ ghi
// đè customers.addresses: jsonb sinh ra `Json`, còn code dùng đúng mảng địa chỉ.
type Tables = Generated["public"]["Tables"];
type Customers = Tables["customers"];
type WithAddresses<T> = Omit<T, "addresses"> & { addresses?: CustomerAddress[] };

export type Database = Omit<Generated, "public"> & {
  public: Omit<Generated["public"], "Tables"> & {
    Tables: Omit<Tables, "customers"> & {
      customers: {
        Row: Omit<Customers["Row"], "addresses"> & { addresses: CustomerAddress[] };
        Insert: WithAddresses<Customers["Insert"]>;
        Update: WithAddresses<Customers["Update"]>;
        Relationships: Customers["Relationships"];
      };
    };
  };
};
