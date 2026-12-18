export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      app_settings: {
        Row: {
          bank_account: string | null
          bank_account_name: string | null
          bank_bin: string | null
          id: number
          invoice_footer: string | null
          shipping_units: string[]
          shop_address: string | null
          shop_name: string | null
          shop_logo_url: string | null
          shop_phone: string | null
          shop_tax_code: string | null
          updated_at: string
          vat_on_shipping: boolean
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          bank_account?: string | null
          bank_account_name?: string | null
          bank_bin?: string | null
          id?: number
          invoice_footer?: string | null
          shipping_units?: string[]
          shop_address?: string | null
          shop_name?: string | null
          shop_logo_url?: string | null
          shop_phone?: string | null
          shop_tax_code?: string | null
          updated_at?: string
          vat_on_shipping?: boolean
          vat_rate?: number
        }
        Update: {
          bank_account?: string | null
          bank_account_name?: string | null
          bank_bin?: string | null
          id?: number
          invoice_footer?: string | null
          shipping_units?: string[]
          shop_address?: string | null
          shop_name?: string | null
          shop_logo_url?: string | null
          shop_phone?: string | null
          shop_tax_code?: string | null
          updated_at?: string
          vat_on_shipping?: boolean
          vat_rate?: number
        }
        Relationships: []
      }
      boms: {
        Row: {
          id: string
          material_id: string
          product_id: string
          qty_per_unit: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          material_id: string
          product_id: string
          qty_per_unit: number
        }
        Update: {
          id?: string
          material_id?: string
          product_id?: string
          qty_per_unit?: number
        }
        Relationships: [
          {
            foreignKeyName: "boms_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boms_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_notes: {
        Row: {
          content: string
          created_at: string
          created_by: string | null
          customer_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          created_by?: string | null
          customer_id: string
          id?: string
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_notes_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_notes_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "v_customer_debt"
            referencedColumns: ["customer_id"]
          },
          {
            foreignKeyName: "customer_notes_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "v_product_lot_downstream"
            referencedColumns: ["customer_id"]
          },
        ]
      }
      customers: {
        Row: {
          address: string | null
          addresses: NonNullable<Json>
          assigned_staff_id: string | null
          birthday: string | null
          cccd: string | null
          created_at: string
          created_by: string | null
          customer_type: string
          email: string | null
          gender: string | null
          id: string
          invoice_address: string | null
          invoice_company_name: string | null
          invoice_tax_code: string | null
          level: string | null
          level_discount: boolean
          name: string
          phone: string | null
          referral_code: string
          referred_by: string | null
          sources: string[]
          status: string
          tags: string[]
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          addresses?: NonNullable<Json>
          assigned_staff_id?: string | null
          birthday?: string | null
          cccd?: string | null
          created_at?: string
          created_by?: string | null
          customer_type?: string
          email?: string | null
          gender?: string | null
          id?: string
          invoice_address?: string | null
          invoice_company_name?: string | null
          invoice_tax_code?: string | null
          level?: string | null
          level_discount?: boolean
          name: string
          phone?: string | null
          referral_code?: string
          referred_by?: string | null
          sources?: string[]
          status?: string
          tags?: string[]
        }
        Update: {
          address?: string | null
          addresses?: NonNullable<Json>
          assigned_staff_id?: string | null
          birthday?: string | null
          cccd?: string | null
          created_at?: string
          created_by?: string | null
          customer_type?: string
          email?: string | null
          gender?: string | null
          id?: string
          invoice_address?: string | null
          invoice_company_name?: string | null
          invoice_tax_code?: string | null
          level?: string | null
          level_discount?: boolean
          name?: string
          phone?: string | null
          referral_code?: string
          referred_by?: string | null
          sources?: string[]
          status?: string
          tags?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "customers_referred_by_fkey"
            columns: ["referred_by"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customers_referred_by_fkey"
            columns: ["referred_by"]
            isOneToOne: false
            referencedRelation: "v_customer_debt"
            referencedColumns: ["customer_id"]
          },
          {
            foreignKeyName: "customers_referred_by_fkey"
            columns: ["referred_by"]
            isOneToOne: false
            referencedRelation: "v_product_lot_downstream"
            referencedColumns: ["customer_id"]
          },
        ]
      }
      debts: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          customer_id: string | null
          description: string | null
          due_date: string | null
          id: string
          kind: string
          name: string
          paid_amount: number
          ref_code: string | null
          status: string
          supplier_id: string | null
          total_amount: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          kind: string
          name: string
          paid_amount?: number
          ref_code?: string | null
          status?: string
          supplier_id?: string | null
          total_amount?: number
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          kind?: string
          name?: string
          paid_amount?: number
          ref_code?: string | null
          status?: string
          supplier_id?: string | null
          total_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "debts_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "debts_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "v_customer_debt"
            referencedColumns: ["customer_id"]
          },
          {
            foreignKeyName: "debts_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "v_product_lot_downstream"
            referencedColumns: ["customer_id"]
          },
          {
            foreignKeyName: "debts_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      material_attributes: {
        Row: {
          created_at: string
          id: string
          material_id: string
          name: string
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          material_id: string
          name: string
          value: string
        }
        Update: {
          created_at?: string
          id?: string
          material_id?: string
          name?: string
          value?: string
        }
        Relationships: [
          {
            foreignKeyName: "material_attributes_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
        ]
      }
      material_issue_lines: {
        Row: {
          id: string
          issue_id: string
          material_id: string
          material_variant_id: string | null
          note: string | null
          quantity: number
          unit_cost: number | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          issue_id: string
          material_id: string
          material_variant_id?: string | null
          note?: string | null
          quantity: number
          unit_cost?: number | null
        }
        Update: {
          id?: string
          issue_id?: string
          material_id?: string
          material_variant_id?: string | null
          note?: string | null
          quantity?: number
          unit_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "material_issue_lines_issue_id_fkey"
            columns: ["issue_id"]
            isOneToOne: false
            referencedRelation: "material_issues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_issue_lines_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_issue_lines_material_variant_id_fkey"
            columns: ["material_variant_id"]
            isOneToOne: false
            referencedRelation: "material_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      material_issues: {
        Row: {
          code: string
          confirmed_at: string | null
          created_at: string
          created_by: string | null
          id: string
          note: string | null
          production_order_id: string | null
          shipping_fee: number
          status: string
          supplier_id: string | null
          updated_at: string
          warehouse_id: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          confirmed_at?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          production_order_id?: string | null
          shipping_fee?: number
          status?: string
          supplier_id?: string | null
          updated_at?: string
          warehouse_id?: string | null
        }
        Update: {
          code?: string
          confirmed_at?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          production_order_id?: string | null
          shipping_fee?: number
          status?: string
          supplier_id?: string | null
          updated_at?: string
          warehouse_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "material_issues_production_order_id_fkey"
            columns: ["production_order_id"]
            isOneToOne: false
            referencedRelation: "production_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_issues_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_issues_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      material_lots: {
        Row: {
          created_at: string
          id: string
          lot_code: string
          material_id: string
          material_variant_id: string | null
          note: string | null
          quantity_received: number
          quantity_remaining: number
          received_at: string
          supplier_id: string | null
          unit_cost: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lot_code: string
          material_id: string
          material_variant_id?: string | null
          note?: string | null
          quantity_received: number
          quantity_remaining: number
          received_at?: string
          supplier_id?: string | null
          unit_cost?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          lot_code?: string
          material_id?: string
          material_variant_id?: string | null
          note?: string | null
          quantity_received?: number
          quantity_remaining?: number
          received_at?: string
          supplier_id?: string | null
          unit_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "material_lots_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_lots_material_variant_id_fkey"
            columns: ["material_variant_id"]
            isOneToOne: false
            referencedRelation: "material_variants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_lots_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      material_receipt_lines: {
        Row: {
          id: string
          lot_code: string
          material_id: string
          material_variant_id: string | null
          note: string | null
          quantity: number
          receipt_id: string
          unit_cost: number | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          lot_code: string
          material_id: string
          material_variant_id?: string | null
          note?: string | null
          quantity: number
          receipt_id: string
          unit_cost?: number | null
        }
        Update: {
          id?: string
          lot_code?: string
          material_id?: string
          material_variant_id?: string | null
          note?: string | null
          quantity?: number
          receipt_id?: string
          unit_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "material_receipt_lines_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_receipt_lines_material_variant_id_fkey"
            columns: ["material_variant_id"]
            isOneToOne: false
            referencedRelation: "material_variants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_receipt_lines_receipt_id_fkey"
            columns: ["receipt_id"]
            isOneToOne: false
            referencedRelation: "material_receipts"
            referencedColumns: ["id"]
          },
        ]
      }
      material_receipts: {
        Row: {
          code: string
          confirmed_at: string | null
          created_at: string
          created_by: string | null
          debt_code: string | null
          debt_status: string | null
          discount: number
          expected_at: string | null
          id: string
          kind: string
          note: string | null
          shipping_fee: number
          status: string
          supplier_id: string | null
          updated_at: string
          warehouse_id: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          confirmed_at?: string | null
          created_at?: string
          created_by?: string | null
          debt_code?: string | null
          debt_status?: string | null
          discount?: number
          expected_at?: string | null
          id?: string
          kind?: string
          note?: string | null
          shipping_fee?: number
          status?: string
          supplier_id?: string | null
          updated_at?: string
          warehouse_id?: string | null
        }
        Update: {
          code?: string
          confirmed_at?: string | null
          created_at?: string
          created_by?: string | null
          debt_code?: string | null
          debt_status?: string | null
          discount?: number
          expected_at?: string | null
          id?: string
          kind?: string
          note?: string | null
          shipping_fee?: number
          status?: string
          supplier_id?: string | null
          updated_at?: string
          warehouse_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "material_receipts_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_receipts_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      material_stocktake_lines: {
        Row: {
          counted_qty: number | null
          id: string
          material_id: string
          material_variant_id: string | null
          note: string | null
          stocktake_id: string
          system_qty: number
        }
        ComputedFields: never
        Insert: {
          counted_qty?: number | null
          id?: string
          material_id: string
          material_variant_id?: string | null
          note?: string | null
          stocktake_id: string
          system_qty?: number
        }
        Update: {
          counted_qty?: number | null
          id?: string
          material_id?: string
          material_variant_id?: string | null
          note?: string | null
          stocktake_id?: string
          system_qty?: number
        }
        Relationships: [
          {
            foreignKeyName: "material_stocktake_lines_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_stocktake_lines_material_variant_id_fkey"
            columns: ["material_variant_id"]
            isOneToOne: false
            referencedRelation: "material_variants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_stocktake_lines_stocktake_id_fkey"
            columns: ["stocktake_id"]
            isOneToOne: false
            referencedRelation: "material_stocktakes"
            referencedColumns: ["id"]
          },
        ]
      }
      material_stocktakes: {
        Row: {
          checked_at: string | null
          code: string
          completed_at: string | null
          created_at: string
          created_by: string | null
          id: string
          note: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          checked_at?: string | null
          code: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          checked_at?: string | null
          code?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      material_variants: {
        Row: {
          barcode: string | null
          code: string
          cost_price: number | null
          created_at: string
          id: string
          image_url: string | null
          material_id: string
          sale_price: number | null
        }
        ComputedFields: never
        Insert: {
          barcode?: string | null
          code: string
          cost_price?: number | null
          created_at?: string
          id?: string
          image_url?: string | null
          material_id: string
          sale_price?: number | null
        }
        Update: {
          barcode?: string | null
          code?: string
          cost_price?: number | null
          created_at?: string
          id?: string
          image_url?: string | null
          material_id?: string
          sale_price?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "material_variants_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
        ]
      }
      materials: {
        Row: {
          category: string | null
          code: string
          created_at: string
          id: string
          image_url: string | null
          low_stock_alert: boolean
          low_stock_threshold: number
          material_type: string | null
          name: string
          note: string | null
          supplier_id: string | null
          unit: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          code: string
          created_at?: string
          id?: string
          image_url?: string | null
          low_stock_alert?: boolean
          low_stock_threshold?: number
          material_type?: string | null
          name: string
          note?: string | null
          supplier_id?: string | null
          unit: string
        }
        Update: {
          category?: string | null
          code?: string
          created_at?: string
          id?: string
          image_url?: string | null
          low_stock_alert?: boolean
          low_stock_threshold?: number
          material_type?: string | null
          name?: string
          note?: string | null
          supplier_id?: string | null
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "materials_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      order_code_counter: {
        Row: {
          id: boolean
          last: number
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          last: number
        }
        Update: {
          id?: boolean
          last?: number
        }
        Relationships: []
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          line_total: number | null
          order_id: string
          product_lot_id: string
          quantity: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          line_total?: never
          order_id: string
          product_lot_id: string
          quantity: number
          unit_price: number
        }
        Update: {
          created_at?: string
          id?: string
          line_total?: never
          order_id?: string
          product_lot_id?: string
          quantity?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_product_lot_downstream"
            referencedColumns: ["order_id"]
          },
          {
            foreignKeyName: "order_items_product_lot_id_fkey"
            columns: ["product_lot_id"]
            isOneToOne: false
            referencedRelation: "product_lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_lot_id_fkey"
            columns: ["product_lot_id"]
            isOneToOne: false
            referencedRelation: "v_product_lot_upstream"
            referencedColumns: ["product_lot_id"]
          },
        ]
      }
      order_tags: {
        Row: {
          color: string
          created_at: string
          name: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          name: string
        }
        Update: {
          color?: string
          created_at?: string
          name?: string
        }
        Relationships: []
      }
      orders: {
        Row: {
          assigned_staff_id: string | null
          bank_transfer_amount: number
          care_staff_id: string | null
          carrier_fee: number | null
          cash_received: number
          charge_return_fee_only: boolean
          code: string
          created_at: string
          customer_id: string | null
          discount_amount: number
          expected_delivery_at: string | null
          free_shipping: boolean
          handover_deadline_at: string | null
          id: string
          line_notes: NonNullable<Json>
          note_internal: string | null
          note_invoice: string | null
          note_print: string | null
          order_date: string
          payment_method: string | null
          recipient_address: string | null
          recipient_name: string | null
          recipient_phone: string | null
          shipping_fee: number
          shipping_unit: string | null
          status: string
          subtotal: number
          surcharge: number
          tags: string[]
          tax_amount: number
          total_amount: number
          track_token: string
          tracking_code: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_staff_id?: string | null
          bank_transfer_amount?: number
          care_staff_id?: string | null
          carrier_fee?: number | null
          cash_received?: number
          charge_return_fee_only?: boolean
          code: string
          created_at?: string
          customer_id: string | null
          discount_amount?: number
          expected_delivery_at?: string | null
          free_shipping?: boolean
          handover_deadline_at?: string | null
          id?: string
          line_notes?: NonNullable<Json>
          note_internal?: string | null
          note_invoice?: string | null
          note_print?: string | null
          order_date?: string
          payment_method?: string | null
          recipient_address?: string | null
          recipient_name?: string | null
          recipient_phone?: string | null
          shipping_fee?: number
          shipping_unit?: string | null
          status?: string
          subtotal?: number
          surcharge?: number
          tags?: string[]
          tax_amount?: number
          total_amount?: number
          track_token?: string
          tracking_code?: string | null
          updated_at?: string
        }
        Update: {
          assigned_staff_id?: string | null
          bank_transfer_amount?: number
          care_staff_id?: string | null
          carrier_fee?: number | null
          cash_received?: number
          charge_return_fee_only?: boolean
          code?: string
          created_at?: string
          customer_id?: string | null
          discount_amount?: number
          expected_delivery_at?: string | null
          free_shipping?: boolean
          handover_deadline_at?: string | null
          id?: string
          line_notes?: NonNullable<Json>
          note_internal?: string | null
          note_invoice?: string | null
          note_print?: string | null
          order_date?: string
          payment_method?: string | null
          recipient_address?: string | null
          recipient_name?: string | null
          recipient_phone?: string | null
          shipping_fee?: number
          shipping_unit?: string | null
          status?: string
          subtotal?: number
          surcharge?: number
          tags?: string[]
          tax_amount?: number
          total_amount?: number
          track_token?: string
          tracking_code?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "v_customer_debt"
            referencedColumns: ["customer_id"]
          },
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "v_product_lot_downstream"
            referencedColumns: ["customer_id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          code: string
          created_at: string
          created_by: string | null
          customer_id: string | null
          debt_id: string | null
          direction: string
          id: string
          method: string | null
          note: string | null
          order_id: string | null
          paid_at: string
          status: string
          tags: string[]
        }
        ComputedFields: never
        Insert: {
          amount: number
          code: string
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          debt_id?: string | null
          direction: string
          id?: string
          method?: string | null
          note?: string | null
          order_id?: string | null
          paid_at?: string
          status?: string
          tags?: string[]
        }
        Update: {
          amount?: number
          code?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          debt_id?: string | null
          direction?: string
          id?: string
          method?: string | null
          note?: string | null
          order_id?: string | null
          paid_at?: string
          status?: string
          tags?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "payments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "v_customer_debt"
            referencedColumns: ["customer_id"]
          },
          {
            foreignKeyName: "payments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "v_product_lot_downstream"
            referencedColumns: ["customer_id"]
          },
          {
            foreignKeyName: "payments_debt_id_fkey"
            columns: ["debt_id"]
            isOneToOne: false
            referencedRelation: "debts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_product_lot_downstream"
            referencedColumns: ["order_id"]
          },
        ]
      }
      product_issue_lines: {
        Row: {
          id: string
          issue_id: string
          note: string | null
          product_id: string
          quantity: number
          unit_price: number | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          issue_id: string
          note?: string | null
          product_id: string
          quantity: number
          unit_price?: number | null
        }
        Update: {
          id?: string
          issue_id?: string
          note?: string | null
          product_id?: string
          quantity?: number
          unit_price?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "product_issue_lines_issue_id_fkey"
            columns: ["issue_id"]
            isOneToOne: false
            referencedRelation: "product_issues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_issue_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_issues: {
        Row: {
          code: string
          confirmed_at: string | null
          created_at: string
          created_by: string | null
          discount: number
          id: string
          note: string | null
          status: string
          supplier_id: string | null
          tags: string[]
        }
        ComputedFields: never
        Insert: {
          code: string
          confirmed_at?: string | null
          created_at?: string
          created_by?: string | null
          discount?: number
          id?: string
          note?: string | null
          status?: string
          supplier_id?: string | null
          tags?: string[]
        }
        Update: {
          code?: string
          confirmed_at?: string | null
          created_at?: string
          created_by?: string | null
          discount?: number
          id?: string
          note?: string | null
          status?: string
          supplier_id?: string | null
          tags?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "product_issues_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      product_lots: {
        Row: {
          created_at: string
          id: string
          lot_code: string
          produced_at: string
          product_id: string
          product_variant_id: string | null
          production_order_id: string | null
          quantity_produced: number
          quantity_remaining: number
          receipt_id: string | null
          supplier_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lot_code: string
          produced_at?: string
          product_id: string
          product_variant_id?: string | null
          production_order_id?: string | null
          quantity_produced: number
          quantity_remaining: number
          receipt_id?: string | null
          supplier_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          lot_code?: string
          produced_at?: string
          product_id?: string
          product_variant_id?: string | null
          production_order_id?: string | null
          quantity_produced?: number
          quantity_remaining?: number
          receipt_id?: string | null
          supplier_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_lots_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_lots_product_variant_id_fkey"
            columns: ["product_variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_lots_production_order_id_fkey"
            columns: ["production_order_id"]
            isOneToOne: false
            referencedRelation: "production_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_lots_receipt_id_fkey"
            columns: ["receipt_id"]
            isOneToOne: false
            referencedRelation: "product_receipts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_lots_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      product_receipt_lines: {
        Row: {
          id: string
          lot_code: string
          note: string | null
          product_id: string
          quantity: number
          receipt_id: string
          unit_cost: number | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          lot_code: string
          note?: string | null
          product_id: string
          quantity: number
          receipt_id: string
          unit_cost?: number | null
        }
        Update: {
          id?: string
          lot_code?: string
          note?: string | null
          product_id?: string
          quantity?: number
          receipt_id?: string
          unit_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "product_receipt_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_receipt_lines_receipt_id_fkey"
            columns: ["receipt_id"]
            isOneToOne: false
            referencedRelation: "product_receipts"
            referencedColumns: ["id"]
          },
        ]
      }
      product_receipts: {
        Row: {
          code: string
          confirmed_at: string | null
          created_at: string
          created_by: string | null
          debt_code: string | null
          debt_status: string | null
          discount: number
          expected_at: string | null
          id: string
          kind: string
          note: string | null
          shipping_fee: number
          status: string
          supplier_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          confirmed_at?: string | null
          created_at?: string
          created_by?: string | null
          debt_code?: string | null
          debt_status?: string | null
          discount?: number
          expected_at?: string | null
          id?: string
          kind?: string
          note?: string | null
          shipping_fee?: number
          status?: string
          supplier_id?: string | null
          updated_at?: string
        }
        Update: {
          code?: string
          confirmed_at?: string | null
          created_at?: string
          created_by?: string | null
          debt_code?: string | null
          debt_status?: string | null
          discount?: number
          expected_at?: string | null
          id?: string
          kind?: string
          note?: string | null
          shipping_fee?: number
          status?: string
          supplier_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_receipts_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      product_stocktake_lines: {
        Row: {
          counted_qty: number | null
          id: string
          note: string | null
          product_id: string
          stocktake_id: string
          system_qty: number
        }
        ComputedFields: never
        Insert: {
          counted_qty?: number | null
          id?: string
          note?: string | null
          product_id: string
          stocktake_id: string
          system_qty?: number
        }
        Update: {
          counted_qty?: number | null
          id?: string
          note?: string | null
          product_id?: string
          stocktake_id?: string
          system_qty?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_stocktake_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_stocktake_lines_stocktake_id_fkey"
            columns: ["stocktake_id"]
            isOneToOne: false
            referencedRelation: "product_stocktakes"
            referencedColumns: ["id"]
          },
        ]
      }
      product_stocktakes: {
        Row: {
          checked_at: string | null
          code: string
          completed_at: string | null
          created_at: string
          created_by: string | null
          id: string
          note: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          checked_at?: string | null
          code: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          checked_at?: string | null
          code?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      product_units: {
        Row: {
          conversion_factor: number
          created_at: string
          id: string
          product_id: string
          unit_name: string
        }
        ComputedFields: never
        Insert: {
          conversion_factor: number
          created_at?: string
          id?: string
          product_id: string
          unit_name: string
        }
        Update: {
          conversion_factor?: number
          created_at?: string
          id?: string
          product_id?: string
          unit_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_units_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_variants: {
        Row: {
          attribute_values: NonNullable<Json>
          barcode: string | null
          code: string
          cost_price: number | null
          created_at: string
          height_cm: number | null
          id: string
          image_url: string | null
          length_cm: number | null
          product_id: string
          sale_price: number | null
          weight_g: number | null
          width_cm: number | null
        }
        ComputedFields: never
        Insert: {
          attribute_values?: NonNullable<Json>
          barcode?: string | null
          code: string
          cost_price?: number | null
          created_at?: string
          height_cm?: number | null
          id?: string
          image_url?: string | null
          length_cm?: number | null
          product_id: string
          sale_price?: number | null
          weight_g?: number | null
          width_cm?: number | null
        }
        Update: {
          attribute_values?: NonNullable<Json>
          barcode?: string | null
          code?: string
          cost_price?: number | null
          created_at?: string
          height_cm?: number | null
          id?: string
          image_url?: string | null
          length_cm?: number | null
          product_id?: string
          sale_price?: number | null
          weight_g?: number | null
          width_cm?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      production_order_consumptions: {
        Row: {
          created_at: string
          id: string
          material_lot_id: string
          production_order_id: string
          qty_consumed: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          material_lot_id: string
          production_order_id: string
          qty_consumed: number
        }
        Update: {
          created_at?: string
          id?: string
          material_lot_id?: string
          production_order_id?: string
          qty_consumed?: number
        }
        Relationships: [
          {
            foreignKeyName: "production_order_consumptions_material_lot_id_fkey"
            columns: ["material_lot_id"]
            isOneToOne: false
            referencedRelation: "material_lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_order_consumptions_material_lot_id_fkey"
            columns: ["material_lot_id"]
            isOneToOne: false
            referencedRelation: "v_product_lot_upstream"
            referencedColumns: ["material_lot_id"]
          },
          {
            foreignKeyName: "production_order_consumptions_production_order_id_fkey"
            columns: ["production_order_id"]
            isOneToOne: false
            referencedRelation: "production_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      production_orders: {
        Row: {
          actual_qty: number | null
          assigned_staff_id: string | null
          code: string
          completed_at: string | null
          created_at: string
          created_by: string | null
          id: string
          material_warehouse_id: string | null
          note: string | null
          payment_status: string | null
          planned_qty: number
          product_id: string
          product_variant_id: string | null
          status: string
          tags: string[]
          warehouse_id: string | null
          workshop_id: string | null
        }
        ComputedFields: never
        Insert: {
          actual_qty?: number | null
          assigned_staff_id?: string | null
          code: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          material_warehouse_id?: string | null
          note?: string | null
          payment_status?: string | null
          planned_qty: number
          product_id: string
          product_variant_id?: string | null
          status?: string
          tags?: string[]
          warehouse_id?: string | null
          workshop_id?: string | null
        }
        Update: {
          actual_qty?: number | null
          assigned_staff_id?: string | null
          code?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          material_warehouse_id?: string | null
          note?: string | null
          payment_status?: string | null
          planned_qty?: number
          product_id?: string
          product_variant_id?: string | null
          status?: string
          tags?: string[]
          warehouse_id?: string | null
          workshop_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "production_orders_material_warehouse_id_fkey"
            columns: ["material_warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_orders_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_orders_product_variant_id_fkey"
            columns: ["product_variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_orders_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_orders_workshop_id_fkey"
            columns: ["workshop_id"]
            isOneToOne: false
            referencedRelation: "workshops"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          allow_negative_stock: boolean
          category: string | null
          charge_by_weight: boolean
          code: string
          created_at: string
          depreciation_cost: number | null
          description: string | null
          hide_name_on_print: boolean
          hide_on_order_print: boolean
          id: string
          image_url: string | null
          internal_note: string | null
          is_active: boolean
          keyword: string | null
          low_stock_alert: boolean
          low_stock_threshold: number
          material: string | null
          name: string
          outside_service_cost: number | null
          processing_cost: number | null
          product_type: string
          purchase_link: string | null
          sale_price: number | null
          supplier_id: string | null
          tags: string[]
          unit: string
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          allow_negative_stock?: boolean
          category?: string | null
          charge_by_weight?: boolean
          code: string
          created_at?: string
          depreciation_cost?: number | null
          description?: string | null
          hide_name_on_print?: boolean
          hide_on_order_print?: boolean
          id?: string
          image_url?: string | null
          internal_note?: string | null
          is_active?: boolean
          keyword?: string | null
          low_stock_alert?: boolean
          low_stock_threshold?: number
          material?: string | null
          name: string
          outside_service_cost?: number | null
          processing_cost?: number | null
          product_type?: string
          purchase_link?: string | null
          sale_price?: number | null
          supplier_id?: string | null
          tags?: string[]
          unit: string
          video_url?: string | null
        }
        Update: {
          allow_negative_stock?: boolean
          category?: string | null
          charge_by_weight?: boolean
          code?: string
          created_at?: string
          depreciation_cost?: number | null
          description?: string | null
          hide_name_on_print?: boolean
          hide_on_order_print?: boolean
          id?: string
          image_url?: string | null
          internal_note?: string | null
          is_active?: boolean
          keyword?: string | null
          low_stock_alert?: boolean
          low_stock_threshold?: number
          material?: string | null
          name?: string
          outside_service_cost?: number | null
          processing_cost?: number | null
          product_type?: string
          purchase_link?: string | null
          sale_price?: number | null
          supplier_id?: string | null
          tags?: string[]
          unit?: string
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "products_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          address: string | null
          bank_account_holder: string | null
          bank_account_number: string | null
          bank_name: string | null
          code: string | null
          created_at: string
          description: string | null
          id: string
          image_url: string | null
          name: string
          phone: string | null
          status: string
          tags: string[]
          type: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          bank_account_holder?: string | null
          bank_account_number?: string | null
          bank_name?: string | null
          code?: string | null
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          name: string
          phone?: string | null
          status?: string
          tags?: string[]
          type?: string
        }
        Update: {
          address?: string | null
          bank_account_holder?: string | null
          bank_account_number?: string | null
          bank_name?: string | null
          code?: string | null
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          name?: string
          phone?: string | null
          status?: string
          tags?: string[]
          type?: string
        }
        Relationships: []
      }
      warehouse_transactions: {
        Row: {
          created_at: string
          created_by: string | null
          created_by_name: string | null
          direction: string
          id: string
          material_lot_id: string | null
          note: string | null
          product_lot_id: string | null
          quantity: number
          ref_id: string | null
          ref_table: string | null
          transaction_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          direction: string
          id?: string
          material_lot_id?: string | null
          note?: string | null
          product_lot_id?: string | null
          quantity: number
          ref_id?: string | null
          ref_table?: string | null
          transaction_type: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          direction?: string
          id?: string
          material_lot_id?: string | null
          note?: string | null
          product_lot_id?: string | null
          quantity?: number
          ref_id?: string | null
          ref_table?: string | null
          transaction_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "warehouse_transactions_material_lot_id_fkey"
            columns: ["material_lot_id"]
            isOneToOne: false
            referencedRelation: "material_lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "warehouse_transactions_material_lot_id_fkey"
            columns: ["material_lot_id"]
            isOneToOne: false
            referencedRelation: "v_product_lot_upstream"
            referencedColumns: ["material_lot_id"]
          },
          {
            foreignKeyName: "warehouse_transactions_product_lot_id_fkey"
            columns: ["product_lot_id"]
            isOneToOne: false
            referencedRelation: "product_lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "warehouse_transactions_product_lot_id_fkey"
            columns: ["product_lot_id"]
            isOneToOne: false
            referencedRelation: "v_product_lot_upstream"
            referencedColumns: ["product_lot_id"]
          },
        ]
      }
      warehouses: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      workshops: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
    }
    Views: {
      v_customer_debt: {
        Row: {
          customer_id: string | null
          debt_balance: number | null
          name: string | null
          phone: string | null
          total_ordered: number | null
          total_paid: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_product_lot_downstream: {
        Row: {
          customer_id: string | null
          customer_name: string | null
          line_total: number | null
          order_code: string | null
          order_date: string | null
          order_id: string | null
          product_lot_id: string | null
          quantity: number | null
          status: string | null
          unit_price: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "order_items_product_lot_id_fkey"
            columns: ["product_lot_id"]
            isOneToOne: false
            referencedRelation: "product_lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_lot_id_fkey"
            columns: ["product_lot_id"]
            isOneToOne: false
            referencedRelation: "v_product_lot_upstream"
            referencedColumns: ["product_lot_id"]
          },
        ]
      }
      v_product_lot_upstream: {
        Row: {
          material_lot_code: string | null
          material_lot_id: string | null
          material_name: string | null
          material_unit: string | null
          product_lot_code: string | null
          product_lot_id: string | null
          production_order_code: string | null
          qty_consumed: number | null
          received_at: string | null
          supplier_name: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_staff: {
        Row: {
          email: string | null
          id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      allocate_order_stock: {
        Args: {
          p_code: string
          p_label: string
          p_lines: Json
          p_order_id: string
        }
        Returns: undefined
      }
      apply_ops: { Args: { ops: Json }; Returns: undefined }
      cancel_order: { Args: { p_order_id: string }; Returns: undefined }
      complete_production_order: {
        Args: { p_actual_qty: number; p_lot_code: string; p_order_id: string }
        Returns: undefined
      }
      create_sales_order: {
        Args: { payload: Json }
        Returns: {
          code: string
          id: string
        }[]
      }
      list_staff: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          id: string
        }[]
      }
      next_doc_code: {
        Args: { p_prefix: string; p_seq: string }
        Returns: string
      }
      next_order_code: { Args: Record<PropertyKey, never>; Returns: string }
      release_order_stock: {
        Args: { p_code: string; p_label: string; p_order_id: string }
        Returns: undefined
      }
      resolve_order_customer: { Args: { payload: Json }; Returns: string }
      return_order: { Args: { p_order_id: string }; Returns: undefined }
      track_order: { Args: { p_token: string }; Returns: Json }
      update_sales_order: {
        Args: { p_order_id: string; payload: Json }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
