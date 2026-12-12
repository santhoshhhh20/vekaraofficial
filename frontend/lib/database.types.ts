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
      addresses: {
        Row: {
          city: string
          created_at: string
          full_name: string
          id: string
          is_default: boolean
          landmark: string | null
          line1: string
          line2: string | null
          phone: string
          pincode: string
          state: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          city: string
          created_at?: string
          full_name: string
          id?: string
          is_default?: boolean
          landmark?: string | null
          line1: string
          line2?: string | null
          phone: string
          pincode: string
          state: string
          updated_at?: string
          user_id: string
        }
        Update: {
          city?: string
          created_at?: string
          full_name?: string
          id?: string
          is_default?: boolean
          landmark?: string | null
          line1?: string
          line2?: string | null
          phone?: string
          pincode?: string
          state?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "addresses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          diff: Json | null
          entity: string
          entity_id: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          diff?: Json | null
          entity: string
          entity_id?: string | null
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          diff?: Json | null
          entity?: string
          entity_id?: string | null
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      auth_credentials: {
        Row: {
          created_at: string
          email: string
          failed_attempts: number
          locked_until: string | null
          password_hash: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category_slug?: string | null
          created_at?: string
          email: string
          failed_attempts?: number
          locked_until?: string | null
          password_hash: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category_slug?: string | null
          created_at?: string
          email?: string
          failed_attempts?: number
          locked_until?: string | null
          password_hash?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "auth_credentials_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      auth_email_tokens: {
        Row: {
          attempts: number
          consumed_at: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          link_token_hash: string
          otp_hash: string
          purpose: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          consumed_at?: string | null
          created_at?: string
          email: string
          expires_at: string
          id?: string
          link_token_hash: string
          otp_hash: string
          purpose: string
          user_id?: string | null
        }
        Update: {
          attempts?: number
          consumed_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          link_token_hash?: string
          otp_hash?: string
          purpose?: string
          user_id?: string | null
        }
        Relationships: []
      }
      auth_sessions: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          revoked_at: string | null
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category_slug?: string | null
          created_at?: string
          expires_at: string
          id?: string
          revoked_at?: string | null
          role: string
          user_id: string
        }
        Update: {
          category_slug?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          revoked_at?: string | null
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      banners: {
        Row: {
          category_slug: string | null
          created_at: string
          cta_text: string | null
          cta_url: string | null
          ends_at: string | null
          id: string
          image_desktop_url: string
          image_mobile_url: string | null
          is_active: boolean
          position: number
          starts_at: string | null
          subtitle: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_slug?: string | null
          created_at?: string
          cta_text?: string | null
          cta_url?: string | null
          ends_at?: string | null
          id?: string
          image_desktop_url: string
          image_mobile_url?: string | null
          is_active?: boolean
          position?: number
          starts_at?: string | null
          subtitle?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          category_slug?: string | null
          created_at?: string
          cta_text?: string | null
          cta_url?: string | null
          ends_at?: string | null
          id?: string
          image_desktop_url?: string
          image_mobile_url?: string | null
          is_active?: boolean
          position?: number
          starts_at?: string | null
          subtitle?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      brands: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          logo_url: string | null
          name: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_slug?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          category_slug?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      cart_items: {
        Row: {
          cart_id: string
          created_at: string
          id: string
          quantity: number
          updated_at: string
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          cart_id: string
          created_at?: string
          id?: string
          quantity: number
          updated_at?: string
          variant_id: string
        }
        Update: {
          cart_id?: string
          created_at?: string
          id?: string
          quantity?: number
          updated_at?: string
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cart_items_cart_id_fkey"
            columns: ["cart_id"]
            isOneToOne: false
            referencedRelation: "carts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cart_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      carts: {
        Row: {
          created_at: string
          id: string
          session_id: string | null
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          category_slug?: string | null
          created_at?: string
          id?: string
          session_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          category_slug?: string | null
          created_at?: string
          id?: string
          session_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "carts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          parent_id: string | null
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_slug?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          parent_id?: string | null
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          category_slug?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          parent_id?: string | null
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      coupons: {
        Row: {
          code: string
          created_at: string
          expires_at: string | null
          id: string
          is_active: boolean
          max_uses: number | null
          min_order_paise: number
          type: string
          updated_at: string
          used_count: number
          value: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_uses?: number | null
          min_order_paise?: number
          type: string
          updated_at?: string
          used_count?: number
          value: number
        }
        Update: {
          code?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_uses?: number | null
          min_order_paise?: number
          type?: string
          updated_at?: string
          used_count?: number
          value?: number
        }
        Relationships: []
      }
      notifications_outbox: {
        Row: {
          attempts: number
          channel: string
          created_at: string
          event_type: string
          id: string
          idempotency_key: string
          last_error: string | null
          locked_until: string | null
          next_attempt_at: string
          payload: NonNullable<Json>
          provider_message_sid: string | null
          provider_status: string | null
          recipient: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          channel: string
          created_at?: string
          event_type: string
          id?: string
          idempotency_key: string
          last_error?: string | null
          locked_until?: string | null
          next_attempt_at?: string
          payload: NonNullable<Json>
          provider_message_sid?: string | null
          provider_status?: string | null
          recipient: string
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          channel?: string
          created_at?: string
          event_type?: string
          id?: string
          idempotency_key?: string
          last_error?: string | null
          locked_until?: string | null
          next_attempt_at?: string
          payload?: NonNullable<Json>
          provider_message_sid?: string | null
          provider_status?: string | null
          recipient?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      order_items: {
        Row: {
          color: string | null
          created_at: string
          id: string
          order_id: string
          price_paise: number
          product_id: string | null
          product_name: string
          quantity: number
          size: string
          sku: string
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          order_id: string
          price_paise: number
          product_id?: string | null
          product_name: string
          quantity: number
          size: string
          sku: string
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          order_id?: string
          price_paise?: number
          product_id?: string | null
          product_name?: string
          quantity?: number
          size?: string
          sku?: string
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
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      order_status_history: {
        Row: {
          actor_id: string | null
          created_at: string
          from_status: string | null
          id: string
          note: string | null
          order_id: string
          to_status: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          from_status?: string | null
          id?: string
          note?: string | null
          order_id: string
          to_status: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          from_status?: string | null
          id?: string
          note?: string | null
          order_id?: string
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_status_history_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_status_history_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          address_snapshot: NonNullable<Json>
          contact_snapshot: NonNullable<Json>
          created_at: string
          discount_paise: number
          id: string
          order_number: string
          payment_status: string
          sheet_synced_at: string | null
          shipping_paise: number
          status: string
          subtotal_paise: number
          tax_paise: number
          total_paise: number
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          address_snapshot: NonNullable<Json>
          contact_snapshot: NonNullable<Json>
          created_at?: string
          discount_paise?: number
          id?: string
          order_number: string
          payment_status?: string
          sheet_synced_at?: string | null
          shipping_paise?: number
          status?: string
          subtotal_paise: number
          tax_paise?: number
          total_paise: number
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          address_snapshot?: NonNullable<Json>
          contact_snapshot?: NonNullable<Json>
          created_at?: string
          discount_paise?: number
          id?: string
          order_number?: string
          payment_status?: string
          sheet_synced_at?: string | null
          shipping_paise?: number
          status?: string
          subtotal_paise?: number
          tax_paise?: number
          total_paise?: number
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount_paise: number
          cashfree_order_id: string
          cashfree_payment_session_id: string | null
          cf_payment_id: string | null
          created_at: string
          id: string
          method: string | null
          order_id: string
          raw_webhook_payload: Json | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_paise: number
          cashfree_order_id: string
          cashfree_payment_session_id?: string | null
          cf_payment_id?: string | null
          created_at?: string
          id?: string
          method?: string | null
          order_id: string
          raw_webhook_payload?: Json | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount_paise?: number
          cashfree_order_id?: string
          cashfree_payment_session_id?: string | null
          cf_payment_id?: string | null
          created_at?: string
          id?: string
          method?: string | null
          order_id?: string
          raw_webhook_payload?: Json | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      product_images: {
        Row: {
          alt_text: string | null
          created_at: string
          id: string
          position: number
          product_id: string
          url: string
        }
        ComputedFields: never
        Insert: {
          alt_text?: string | null
          created_at?: string
          id?: string
          position?: number
          product_id: string
          url: string
        }
        Update: {
          alt_text?: string | null
          created_at?: string
          id?: string
          position?: number
          product_id?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_images_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_relations: {
        Row: {
          created_at: string
          id: string
          product_id: string
          related_product_id: string
          relation_type: string
          score: number
        }
        ComputedFields: never
        Insert: {
          category_slug?: string | null
          created_at?: string
          id?: string
          product_id: string
          related_product_id: string
          relation_type: string
          score?: number
        }
        Update: {
          category_slug?: string | null
          created_at?: string
          id?: string
          product_id?: string
          related_product_id?: string
          relation_type?: string
          score?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_relations_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_relations_related_product_id_fkey"
            columns: ["related_product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_reviews: {
        Row: {
          body: string
          created_at: string
          id: string
          is_published: boolean
          is_verified_purchase: boolean
          product_id: string
          rating: number
          reviewer_name: string
          title: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          is_published?: boolean
          is_verified_purchase?: boolean
          product_id: string
          rating: number
          reviewer_name: string
          title?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          is_published?: boolean
          is_verified_purchase?: boolean
          product_id?: string
          rating?: number
          reviewer_name?: string
          title?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_reviews_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      product_variants: {
        Row: {
          color: string | null
          created_at: string
          id: string
          is_active: boolean
          product_id: string
          reserved_qty: number
          size: string
          sku: string
          stock_qty: number
          updated_at: string
          weight_grams: number
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          product_id: string
          reserved_qty?: number
          size: string
          sku: string
          stock_qty?: number
          updated_at?: string
          weight_grams?: number
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          product_id?: string
          reserved_qty?: number
          size?: string
          sku?: string
          stock_qty?: number
          updated_at?: string
          weight_grams?: number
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
      product_views: {
        Row: {
          created_at: string
          id: string
          product_id: string
          user_id: string | null
          viewed_at: string
        }
        ComputedFields: never
        Insert: {
          category_slug?: string | null
          created_at?: string
          id?: string
          product_id: string
          user_id?: string | null
          viewed_at?: string
        }
        Update: {
          category_slug?: string | null
          created_at?: string
          id?: string
          product_id?: string
          user_id?: string | null
          viewed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_views_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_views_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          brand_id: string
          category_id: string
          color: string | null
          created_at: string
          deleted_at: string | null
          description: string | null
          fabric: string | null
          fit: string | null
          gst_rate: number
          id: string
          mrp_paise: number
          name: string
          price_paise: number
          slug: string
          status: string
          tags: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand_id: string
          category_id: string
          color?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          fabric?: string | null
          fit?: string | null
          gst_rate?: number
          id?: string
          mrp_paise: number
          name: string
          price_paise: number
          slug: string
          status?: string
          tags?: string[]
          updated_at?: string
        }
        Update: {
          brand_id?: string
          category_id?: string
          color?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          fabric?: string | null
          fit?: string | null
          gst_rate?: number
          id?: string
          mrp_paise?: number
          name?: string
          price_paise?: number
          slug?: string
          status?: string
          tags?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          email_updates_opt_in: boolean
          email_verified: boolean
          email_verified_at: string | null
          full_name: string
          id: string
          phone: string | null
          phone_verified: boolean
          role: string
          updated_at: string
          whatsapp_consent_at: string | null
          whatsapp_opt_in: boolean
        }
        ComputedFields: never
        Insert: {
          category_slug?: string | null
          created_at?: string
          email?: string | null
          email_updates_opt_in?: boolean
          email_verified?: boolean
          email_verified_at?: string | null
          full_name: string
          id?: string
          phone?: string | null
          phone_verified?: boolean
          role?: string
          updated_at?: string
          whatsapp_consent_at?: string | null
          whatsapp_opt_in?: boolean
        }
        Update: {
          category_slug?: string | null
          created_at?: string
          email?: string | null
          email_updates_opt_in?: boolean
          email_verified?: boolean
          email_verified_at?: string | null
          full_name?: string
          id?: string
          phone?: string | null
          phone_verified?: boolean
          role?: string
          updated_at?: string
          whatsapp_consent_at?: string | null
          whatsapp_opt_in?: boolean
        }
        Relationships: []
      }
      refunds: {
        Row: {
          amount_paise: number
          cashfree_refund_id: string | null
          created_at: string
          id: string
          idempotency_key: string | null
          order_id: string
          payment_id: string | null
          reason: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_paise: number
          cashfree_refund_id?: string | null
          created_at?: string
          id?: string
          idempotency_key?: string | null
          order_id: string
          payment_id?: string | null
          reason?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount_paise?: number
          cashfree_refund_id?: string | null
          created_at?: string
          id?: string
          idempotency_key?: string | null
          order_id?: string
          payment_id?: string | null
          reason?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "refunds_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refunds_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      shipments: {
        Row: {
          awb: string | null
          courier: string | null
          created_at: string
          delivered_at: string | null
          id: string
          order_id: string
          out_for_delivery_at: string | null
          shipped_at: string | null
          status: string
          tracking_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          awb?: string | null
          courier?: string | null
          created_at?: string
          delivered_at?: string | null
          id?: string
          order_id: string
          out_for_delivery_at?: string | null
          shipped_at?: string | null
          status?: string
          tracking_url?: string | null
          updated_at?: string
        }
        Update: {
          awb?: string | null
          courier?: string | null
          created_at?: string
          delivered_at?: string | null
          id?: string
          order_id?: string
          out_for_delivery_at?: string | null
          shipped_at?: string | null
          status?: string
          tracking_url?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shipments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      site_settings: {
        Row: {
          created_at: string
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          category_slug?: string | null
          created_at?: string
          key: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          category_slug?: string | null
          created_at?: string
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      size_chart_rows: {
        Row: {
          chest_cm: number | null
          created_at: string
          id: string
          inseam_cm: number | null
          length_cm: number | null
          shoulder_cm: number | null
          size_chart_id: string
          size_label: string
          sort_order: number
          waist_cm: number | null
        }
        ComputedFields: never
        Insert: {
          chest_cm?: number | null
          created_at?: string
          id?: string
          inseam_cm?: number | null
          length_cm?: number | null
          shoulder_cm?: number | null
          size_chart_id: string
          size_label: string
          sort_order?: number
          waist_cm?: number | null
        }
        Update: {
          chest_cm?: number | null
          created_at?: string
          id?: string
          inseam_cm?: number | null
          length_cm?: number | null
          shoulder_cm?: number | null
          size_chart_id?: string
          size_label?: string
          sort_order?: number
          waist_cm?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "size_chart_rows_size_chart_id_fkey"
            columns: ["size_chart_id"]
            isOneToOne: false
            referencedRelation: "size_charts"
            referencedColumns: ["id"]
          },
        ]
      }
      size_charts: {
        Row: {
          brand_id: string
          category_id: string
          created_at: string
          id: string
          measurement_type: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand_id: string
          category_id: string
          created_at?: string
          id?: string
          measurement_type?: string
          name: string
          updated_at?: string
        }
        Update: {
          brand_id?: string
          category_id?: string
          created_at?: string
          id?: string
          measurement_type?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "size_charts_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "size_charts_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      size_profiles: {
        Row: {
          chest_cm: number | null
          created_at: string
          fit_preference: string
          id: string
          inseam_cm: number | null
          length_cm: number | null
          shoulder_cm: number | null
          updated_at: string
          user_id: string
          waist_cm: number | null
        }
        ComputedFields: never
        Insert: {
          chest_cm?: number | null
          created_at?: string
          fit_preference?: string
          id?: string
          inseam_cm?: number | null
          length_cm?: number | null
          shoulder_cm?: number | null
          updated_at?: string
          user_id: string
          waist_cm?: number | null
        }
        Update: {
          chest_cm?: number | null
          created_at?: string
          fit_preference?: string
          id?: string
          inseam_cm?: number | null
          length_cm?: number | null
          shoulder_cm?: number | null
          updated_at?: string
          user_id?: string
          waist_cm?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "size_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_reservations: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          order_id: string
          quantity: number
          status: string
          updated_at: string
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          category_slug?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          order_id: string
          quantity: number
          status?: string
          updated_at?: string
          variant_id: string
        }
        Update: {
          category_slug?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          order_id?: string
          quantity?: number
          status?: string
          updated_at?: string
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_reservations_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_reservations_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      wishlist_items: {
        Row: {
          created_at: string
          id: string
          product_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category_slug?: string | null
          created_at?: string
          id?: string
          product_id: string
          user_id: string
        }
        Update: {
          category_slug?: string | null
          created_at?: string
          id?: string
          product_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wishlist_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wishlist_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      apply_cashfree_payment_event: {
        Args: {
          p_amount_paise: number
          p_cashfree_order_id: string
          p_cf_payment_id: string
          p_event_key: string
          p_payload: Json
          p_payload_sha256: string
          p_payment_status: string
        }
        Returns: Json
      }
      begin_phone_otp: { Args: { p_phone_hash: string }; Returns: boolean }
      can_access_checkout_order: {
        Args: {
          p_cashfree_order_id: string
          p_guest_session: string | null
          p_user_id: string | null
        }
        Returns: boolean
      }
      claim_notification_outbox: {
        Args: { p_limit?: number }
        Returns: {
          attempts: number
          channel: string
          created_at: string
          event_type: string
          id: string
          idempotency_key: string
          last_error: string | null
          locked_until: string | null
          next_attempt_at: string
          payload: NonNullable<Json>
          provider_message_sid: string | null
          provider_status: string | null
          recipient: string
          status: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "notifications_outbox"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_phone_otp_attempt: {
        Args: { p_phone_hash: string }
        Returns: boolean
      }
      commit_order_stock: { Args: { p_order_id: string }; Returns: number }
      consume_rate_limit: {
        Args: {
          p_key_hash: string
          p_limit: number
          p_scope: string
          p_window_seconds: number
        }
        Returns: boolean
      }
      create_checkout_order: {
        Args: {
          p_address_snapshot: Json
          p_contact_snapshot: Json
          p_coupon_id?: string | null
          p_discount_paise: number
          p_idempotency_key: string
          p_items: Json
          p_owner_key: string
          p_request_hash: string
          p_shipping_paise: number
          p_subtotal_paise: number
          p_tax_paise: number
          p_total_paise: number
          p_user_id: string | null
        }
        Returns: string
      }
      create_order_shipment: {
        Args: {
          p_actor_id: string
          p_awb: string
          p_courier: string
          p_order_id: string
          p_tracking_url: string
        }
        Returns: string
      }
      delete_account_personal_data: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      expire_stock_reservations: { Args: { p_limit?: number }; Returns: number }
      finish_notification_attempt: {
        Args: {
          p_error?: string | null
          p_id: string
          p_provider_message_sid?: string | null
          p_provider_status?: string | null
          p_success: boolean
        }
        Returns: Json
      }
      finish_phone_otp: { Args: { p_phone_hash: string }; Returns: undefined }
      health_check: { Args: Record<PropertyKey, never>; Returns: string }
      merge_guest_cart: {
        Args: { p_session_id: string; p_user_id: string }
        Returns: string
      }
      process_cashfree_payment_webhook: {
        Args: {
          p_amount_paise: number
          p_cashfree_order_id: string
          p_cf_payment_id: string
          p_event_key: string
          p_payload: Json
          p_payload_sha256: string
          p_payment_status: string
        }
        Returns: Json
      }
      process_cashfree_refund_webhook: {
        Args: {
          p_amount_paise: number
          p_cf_refund_id: string | null
          p_event_key: string
          p_payload: Json
          p_payload_sha256: string
          p_refund_id: string | null
          p_refund_status: string
        }
        Returns: Json
      }
      product_co_occurrence: {
        Args: { p_limit?: number; p_product_id: string; p_since: string }
        Returns: {
          order_count: number
          product_id: string
        }[]
      }
      record_verified_webhook: {
        Args: {
          p_event_key: string
          p_payload_sha256: string
          p_provider: string
        }
        Returns: boolean
      }
      refresh_product_relations: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      release_order_stock: { Args: { p_order_id: string }; Returns: number }
      request_refund: {
        Args: {
          p_actor_id: string | null
          p_amount_paise: number
          p_idempotency_key: string
          p_order_id: string
          p_reason: string
        }
        Returns: string
      }
      reserve_stock: {
        Args: { p_order_id: string; p_quantity: number; p_variant_id: string }
        Returns: string
      }
      set_cart_item_quantity: {
        Args: { p_cart_id: string; p_quantity: number; p_variant_id: string }
        Returns: string
      }
      transition_order: {
        Args: {
          p_actor_id?: string | null
          p_note?: string | null
          p_order_id: string
          p_to_status: string
        }
        Returns: string
      }
      update_twilio_outbox_status: {
        Args: { p_error_code?: string | null; p_message_sid: string; p_status: string }
        Returns: boolean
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
