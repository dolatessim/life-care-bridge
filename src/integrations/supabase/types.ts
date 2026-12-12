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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      admin_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: string
          metadata: Json | null
          new_value: Json | null
          old_value: Json | null
          target_table: string | null
          target_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: string
          metadata?: Json | null
          new_value?: Json | null
          old_value?: Json | null
          target_table?: string | null
          target_user_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: string
          metadata?: Json | null
          new_value?: Json | null
          old_value?: Json | null
          target_table?: string | null
          target_user_id?: string | null
        }
        Relationships: []
      }
      admin_audit_log_archive: {
        Row: {
          action: string
          actor_id: string | null
          archived_at: string
          created_at: string
          id: string
          metadata: Json | null
          new_value: Json | null
          old_value: Json | null
          target_table: string | null
          target_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          archived_at?: string
          created_at: string
          id: string
          metadata?: Json | null
          new_value?: Json | null
          old_value?: Json | null
          target_table?: string | null
          target_user_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          archived_at?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          new_value?: Json | null
          old_value?: Json | null
          target_table?: string | null
          target_user_id?: string | null
        }
        Relationships: []
      }
      blocked_times: {
        Row: {
          created_at: string
          end_time: string
          id: string
          professional_id: string
          reason: string | null
          start_time: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_time: string
          id?: string
          professional_id: string
          reason?: string | null
          start_time: string
        }
        Update: {
          created_at?: string
          end_time?: string
          id?: string
          professional_id?: string
          reason?: string | null
          start_time?: string
        }
        Relationships: [
          {
            foreignKeyName: "blocked_times_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocked_times_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles_admin"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocked_times_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocked_times_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles_self"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          billing_name: string | null
          client_id: string
          client_nif: string | null
          created_at: string
          health_data_consent_at: string | null
          id: string
          invoice_issued_at: string | null
          invoice_number: string | null
          is_online: boolean
          meeting_url: string | null
          notes: string | null
          payment_intent_id: string | null
          payment_status: string | null
          platform_fee: number
          professional_id: string
          scheduled_at: string | null
          service_id: string
          sessions_total: number
          sessions_used: number
          status: string
          total_amount: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_name?: string | null
          client_id: string
          client_nif?: string | null
          created_at?: string
          health_data_consent_at?: string | null
          id?: string
          invoice_issued_at?: string | null
          invoice_number?: string | null
          is_online?: boolean
          meeting_url?: string | null
          notes?: string | null
          payment_intent_id?: string | null
          payment_status?: string | null
          platform_fee: number
          professional_id: string
          scheduled_at?: string | null
          service_id: string
          sessions_total?: number
          sessions_used?: number
          status?: string
          total_amount: number
          updated_at?: string
        }
        Update: {
          billing_name?: string | null
          client_id?: string
          client_nif?: string | null
          created_at?: string
          health_data_consent_at?: string | null
          id?: string
          invoice_issued_at?: string | null
          invoice_number?: string | null
          is_online?: boolean
          meeting_url?: string | null
          notes?: string | null
          payment_intent_id?: string | null
          payment_status?: string | null
          platform_fee?: number
          professional_id?: string
          scheduled_at?: string | null
          service_id?: string
          sessions_total?: number
          sessions_used?: number
          status?: string
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookings_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles_admin"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles_self"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      favorites: {
        Row: {
          created_at: string
          id: string
          service_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          service_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          service_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      gdpr_requests: {
        Row: {
          created_at: string
          id: string
          request_type: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          request_type: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          request_type?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          is_read: boolean
          message: string
          metadata: Json | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean
          message: string
          metadata?: Json | null
          title: string
          type?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string
          metadata?: Json | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      professional_profiles: {
        Row: {
          bio: string | null
          created_at: string
          district: string | null
          experience_years: number | null
          id: string
          insurers: string[]
          is_verified: boolean | null
          license_body: string | null
          license_number: string | null
          license_verified: boolean
          location: string | null
          specialty: string
          stripe_account_id: string | null
          stripe_onboarding_complete: boolean
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          created_at?: string
          district?: string | null
          experience_years?: number | null
          id?: string
          insurers?: string[]
          is_verified?: boolean | null
          license_body?: string | null
          license_number?: string | null
          license_verified?: boolean
          location?: string | null
          specialty?: string
          stripe_account_id?: string | null
          stripe_onboarding_complete?: boolean
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          bio?: string | null
          created_at?: string
          district?: string | null
          experience_years?: number | null
          id?: string
          insurers?: string[]
          is_verified?: boolean | null
          license_body?: string | null
          license_number?: string | null
          license_verified?: boolean
          location?: string | null
          specialty?: string
          stripe_account_id?: string | null
          stripe_onboarding_complete?: boolean
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string
          gdpr_consent_at: string | null
          id: string
          marketing_consent: boolean
          nif: string | null
          phone: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string
          gdpr_consent_at?: string | null
          id?: string
          marketing_consent?: boolean
          nif?: string | null
          phone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string
          gdpr_consent_at?: string | null
          id?: string
          marketing_consent?: boolean
          nif?: string | null
          phone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          booking_id: string
          client_id: string
          comment: string | null
          created_at: string
          id: string
          professional_id: string
          rating: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          client_id: string
          comment?: string | null
          created_at?: string
          id?: string
          professional_id: string
          rating: number
          updated_at?: string
        }
        Update: {
          booking_id?: string
          client_id?: string
          comment?: string | null
          created_at?: string
          id?: string
          professional_id?: string
          rating?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles_admin"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles_self"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          category: string
          created_at: string
          description: string | null
          duration_minutes: number
          id: string
          is_active: boolean | null
          is_online: boolean
          name: string
          price: number
          professional_id: string
          sessions_count: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          description?: string | null
          duration_minutes?: number
          id?: string
          is_active?: boolean | null
          is_online?: boolean
          name: string
          price: number
          professional_id: string
          sessions_count?: number
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          description?: string | null
          duration_minutes?: number
          id?: string
          is_active?: boolean | null
          is_online?: boolean
          name?: string
          price?: number
          professional_id?: string
          sessions_count?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "services_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "services_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles_admin"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "services_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "services_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles_self"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      working_hours: {
        Row: {
          created_at: string
          day_of_week: number
          end_time: string
          id: string
          is_enabled: boolean
          professional_id: string
          start_time: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day_of_week: number
          end_time: string
          id?: string
          is_enabled?: boolean
          professional_id: string
          start_time: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          day_of_week?: number
          end_time?: string
          id?: string
          is_enabled?: boolean
          professional_id?: string
          start_time?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "working_hours_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "working_hours_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles_admin"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "working_hours_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "working_hours_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles_self"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      blocked_times_owner: {
        Row: {
          created_at: string | null
          end_time: string | null
          id: string | null
          professional_id: string | null
          reason: string | null
          start_time: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          end_time?: string | null
          id?: string | null
          professional_id?: string | null
          reason?: string | null
          start_time?: string | null
        }
        Update: {
          created_at?: string | null
          end_time?: string | null
          id?: string | null
          professional_id?: string | null
          reason?: string | null
          start_time?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "blocked_times_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocked_times_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles_admin"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocked_times_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocked_times_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles_self"
            referencedColumns: ["id"]
          },
        ]
      }
      blocked_times_public: {
        Row: {
          end_time: string | null
          id: string | null
          professional_id: string | null
          start_time: string | null
        }
        ComputedFields: never
        Insert: {
          end_time?: string | null
          id?: string | null
          professional_id?: string | null
          start_time?: string | null
        }
        Update: {
          end_time?: string | null
          id?: string | null
          professional_id?: string | null
          start_time?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "blocked_times_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocked_times_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles_admin"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocked_times_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocked_times_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles_self"
            referencedColumns: ["id"]
          },
        ]
      }
      professional_profiles_admin: {
        Row: {
          bio: string | null
          created_at: string | null
          district: string | null
          experience_years: number | null
          id: string | null
          insurers: string[] | null
          is_verified: boolean | null
          license_body: string | null
          license_number: string | null
          license_verified: boolean | null
          location: string | null
          specialty: string | null
          stripe_account_id: string | null
          stripe_onboarding_complete: boolean | null
          title: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          created_at?: string | null
          district?: string | null
          experience_years?: number | null
          id?: string | null
          insurers?: string[] | null
          is_verified?: boolean | null
          license_body?: string | null
          license_number?: string | null
          license_verified?: boolean | null
          location?: string | null
          specialty?: string | null
          stripe_account_id?: string | null
          stripe_onboarding_complete?: boolean | null
          title?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          bio?: string | null
          created_at?: string | null
          district?: string | null
          experience_years?: number | null
          id?: string | null
          insurers?: string[] | null
          is_verified?: boolean | null
          license_body?: string | null
          license_number?: string | null
          license_verified?: boolean | null
          location?: string | null
          specialty?: string | null
          stripe_account_id?: string | null
          stripe_onboarding_complete?: boolean | null
          title?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      professional_profiles_public: {
        Row: {
          bio: string | null
          created_at: string | null
          district: string | null
          experience_years: number | null
          id: string | null
          insurers: string[] | null
          is_verified: boolean | null
          license_body: string | null
          license_number: string | null
          license_verified: boolean | null
          location: string | null
          specialty: string | null
          stripe_onboarding_complete: boolean | null
          title: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          created_at?: string | null
          district?: string | null
          experience_years?: number | null
          id?: string | null
          insurers?: string[] | null
          is_verified?: boolean | null
          license_body?: string | null
          license_number?: string | null
          license_verified?: boolean | null
          location?: string | null
          specialty?: string | null
          stripe_onboarding_complete?: boolean | null
          title?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          bio?: string | null
          created_at?: string | null
          district?: string | null
          experience_years?: number | null
          id?: string | null
          insurers?: string[] | null
          is_verified?: boolean | null
          license_body?: string | null
          license_number?: string | null
          license_verified?: boolean | null
          location?: string | null
          specialty?: string | null
          stripe_onboarding_complete?: boolean | null
          title?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      professional_profiles_self: {
        Row: {
          bio: string | null
          created_at: string | null
          district: string | null
          experience_years: number | null
          id: string | null
          insurers: string[] | null
          is_verified: boolean | null
          license_body: string | null
          license_number: string | null
          license_verified: boolean | null
          location: string | null
          specialty: string | null
          stripe_account_id: string | null
          stripe_onboarding_complete: boolean | null
          title: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          created_at?: string | null
          district?: string | null
          experience_years?: number | null
          id?: string | null
          insurers?: string[] | null
          is_verified?: boolean | null
          license_body?: string | null
          license_number?: string | null
          license_verified?: boolean | null
          location?: string | null
          specialty?: string | null
          stripe_account_id?: string | null
          stripe_onboarding_complete?: boolean | null
          title?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          bio?: string | null
          created_at?: string | null
          district?: string | null
          experience_years?: number | null
          id?: string | null
          insurers?: string[] | null
          is_verified?: boolean | null
          license_body?: string | null
          license_number?: string | null
          license_verified?: boolean | null
          location?: string | null
          specialty?: string | null
          stripe_account_id?: string | null
          stripe_onboarding_complete?: boolean | null
          title?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      profiles_admin: {
        Row: {
          avatar_url: string | null
          created_at: string | null
          full_name: string | null
          gdpr_consent_at: string | null
          id: string | null
          marketing_consent: boolean | null
          nif: string | null
          phone: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string | null
          full_name?: string | null
          gdpr_consent_at?: string | null
          id?: string | null
          marketing_consent?: boolean | null
          nif?: string | null
          phone?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string | null
          full_name?: string | null
          gdpr_consent_at?: string | null
          id?: string | null
          marketing_consent?: boolean | null
          nif?: string | null
          phone?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      profiles_public: {
        Row: {
          avatar_url: string | null
          created_at: string | null
          full_name: string | null
          id: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string | null
          full_name?: string | null
          id?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string | null
          full_name?: string | null
          id?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      profiles_self: {
        Row: {
          avatar_url: string | null
          created_at: string | null
          full_name: string | null
          gdpr_consent_at: string | null
          id: string | null
          marketing_consent: boolean | null
          nif: string | null
          phone: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string | null
          full_name?: string | null
          gdpr_consent_at?: string | null
          id?: string | null
          marketing_consent?: boolean | null
          nif?: string | null
          phone?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string | null
          full_name?: string | null
          gdpr_consent_at?: string | null
          id?: string | null
          marketing_consent?: boolean | null
          nif?: string | null
          phone?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      reviews_public: {
        Row: {
          client_id: string | null
          comment: string | null
          created_at: string | null
          id: string | null
          professional_id: string | null
          rating: number | null
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          comment?: string | null
          created_at?: string | null
          id?: string | null
          professional_id?: string | null
          rating?: number | null
        }
        Update: {
          client_id?: string | null
          comment?: string | null
          created_at?: string | null
          id?: string | null
          professional_id?: string | null
          rating?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "reviews_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles_admin"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles_self"
            referencedColumns: ["id"]
          },
        ]
      }
      working_hours_public: {
        Row: {
          day_of_week: number | null
          end_time: string | null
          id: string | null
          is_enabled: boolean | null
          professional_id: string | null
          start_time: string | null
        }
        ComputedFields: never
        Insert: {
          day_of_week?: number | null
          end_time?: string | null
          id?: string | null
          is_enabled?: boolean | null
          professional_id?: string | null
          start_time?: string | null
        }
        Update: {
          day_of_week?: number | null
          end_time?: string | null
          id?: string | null
          is_enabled?: boolean | null
          professional_id?: string | null
          start_time?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "working_hours_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "working_hours_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles_admin"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "working_hours_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "working_hours_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional_profiles_self"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      admin_set_license_verified: {
        Args: { prof_id: string; verified: boolean }
        Returns: undefined
      }
      admin_set_professional_verified: {
        Args: { prof_id: string; verified: boolean }
        Returns: undefined
      }
      enforce_audit_log_retention: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_professional_avg_rating: {
        Args: { prof_id: string }
        Returns: {
          avg_rating: number
          review_count: number
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "client" | "professional"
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
    Enums: {
      app_role: ["admin", "client", "professional"],
    },
  },
} as const
