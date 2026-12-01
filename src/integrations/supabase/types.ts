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
      app_config: {
        Row: {
          description: string | null
          id: string
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          id?: string
          key: string
          updated_at?: string
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          description?: string | null
          id?: string
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      event_image_quarantine: {
        Row: {
          created_at: string
          event_id: string
          id: string
          image_url: string
          reason: string
          shared_with: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          image_url: string
          reason: string
          shared_with?: number | null
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          image_url?: string
          reason?: string
          shared_with?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "event_image_quarantine_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_occurrences: {
        Row: {
          buy_url: string | null
          created_at: string
          end_datetime: string | null
          event_id: string
          id: string
          notes: string | null
          sold_out: boolean | null
          start_datetime: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          buy_url?: string | null
          created_at?: string
          end_datetime?: string | null
          event_id: string
          id?: string
          notes?: string | null
          sold_out?: boolean | null
          start_datetime: string
          updated_at?: string
        }
        Update: {
          buy_url?: string | null
          created_at?: string
          end_datetime?: string | null
          event_id?: string
          id?: string
          notes?: string | null
          sold_out?: boolean | null
          start_datetime?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_occurrences_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_source_runs: {
        Row: {
          created_at: string
          duration_ms: number | null
          errors: number
          finished_at: string | null
          id: string
          inserted: number
          meta: NonNullable<Json>
          skipped_dupes: number
          source_id: string
          started_at: string
          status: string
          updated: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_ms?: number | null
          errors?: number
          finished_at?: string | null
          id?: string
          inserted?: number
          meta?: NonNullable<Json>
          skipped_dupes?: number
          source_id: string
          started_at?: string
          status?: string
          updated?: number
        }
        Update: {
          created_at?: string
          duration_ms?: number | null
          errors?: number
          finished_at?: string | null
          id?: string
          inserted?: number
          meta?: NonNullable<Json>
          skipped_dupes?: number
          source_id?: string
          started_at?: string
          status?: string
          updated?: number
        }
        Relationships: [
          {
            foreignKeyName: "event_source_runs_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "event_source_coverage"
            referencedColumns: ["source_id"]
          },
          {
            foreignKeyName: "event_source_runs_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "event_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      event_sources: {
        Row: {
          adapter_key: string
          base_url: string
          canonical_source_id: string | null
          category_hints: string[]
          consecutive_errors: number
          created_at: string
          enabled: boolean
          id: string
          kind: string
          last_dry_run_at: string | null
          last_dry_run_result: Json | null
          last_dry_run_status: string | null
          last_error_at: string | null
          last_success_at: string | null
          legacy_refs: NonNullable<Json>
          legacy_source_id: string | null
          licence: string | null
          locality_slug: string
          municipality_id: string | null
          name: string
          notes: string | null
          paused_reason: string | null
          polling_interval: string | null
          priority: number
          priority_tier: string | null
          protected_source: boolean
          robots_ok: boolean
          schedule_cron: string | null
          scope: string | null
          slug: string
          source_type: string | null
          terms_reviewed_at: string | null
          trust_level: number | null
          updated_at: string
          write_confirmed_at: string | null
          write_confirmed_by: string | null
        }
        ComputedFields: never
        Insert: {
          adapter_key: string
          base_url: string
          canonical_source_id?: string | null
          category_hints?: string[]
          consecutive_errors?: number
          created_at?: string
          enabled?: boolean
          id?: string
          kind: string
          last_dry_run_at?: string | null
          last_dry_run_result?: Json | null
          last_dry_run_status?: string | null
          last_error_at?: string | null
          last_success_at?: string | null
          legacy_refs?: NonNullable<Json>
          legacy_source_id?: string | null
          licence?: string | null
          locality_slug?: string
          municipality_id?: string | null
          name: string
          notes?: string | null
          paused_reason?: string | null
          polling_interval?: string | null
          priority?: number
          priority_tier?: string | null
          protected_source?: boolean
          robots_ok?: boolean
          schedule_cron?: string | null
          scope?: string | null
          slug: string
          source_type?: string | null
          terms_reviewed_at?: string | null
          trust_level?: number | null
          updated_at?: string
          write_confirmed_at?: string | null
          write_confirmed_by?: string | null
        }
        Update: {
          adapter_key?: string
          base_url?: string
          canonical_source_id?: string | null
          category_hints?: string[]
          consecutive_errors?: number
          created_at?: string
          enabled?: boolean
          id?: string
          kind?: string
          last_dry_run_at?: string | null
          last_dry_run_result?: Json | null
          last_dry_run_status?: string | null
          last_error_at?: string | null
          last_success_at?: string | null
          legacy_refs?: NonNullable<Json>
          legacy_source_id?: string | null
          licence?: string | null
          locality_slug?: string
          municipality_id?: string | null
          name?: string
          notes?: string | null
          paused_reason?: string | null
          polling_interval?: string | null
          priority?: number
          priority_tier?: string | null
          protected_source?: boolean
          robots_ok?: boolean
          schedule_cron?: string | null
          scope?: string | null
          slug?: string
          source_type?: string | null
          terms_reviewed_at?: string | null
          trust_level?: number | null
          updated_at?: string
          write_confirmed_at?: string | null
          write_confirmed_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_sources_canonical_source_id_fkey"
            columns: ["canonical_source_id"]
            isOneToOne: false
            referencedRelation: "event_source_coverage"
            referencedColumns: ["source_id"]
          },
          {
            foreignKeyName: "event_sources_canonical_source_id_fkey"
            columns: ["canonical_source_id"]
            isOneToOne: false
            referencedRelation: "event_sources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_sources_municipality_id_fkey"
            columns: ["municipality_id"]
            isOneToOne: false
            referencedRelation: "municipalities"
            referencedColumns: ["id"]
          },
        ]
      }
      event_submissions: {
        Row: {
          captcha_passed: boolean
          created_at: string
          email_verified: boolean
          event_id: string | null
          id: string
          submitter_email: string
          submitter_user_id: string | null
          verification_token: string | null
        }
        ComputedFields: never
        Insert: {
          captcha_passed?: boolean
          created_at?: string
          email_verified?: boolean
          event_id?: string | null
          id?: string
          submitter_email: string
          submitter_user_id?: string | null
          verification_token?: string | null
        }
        Update: {
          captcha_passed?: boolean
          created_at?: string
          email_verified?: boolean
          event_id?: string | null
          id?: string
          submitter_email?: string
          submitter_user_id?: string | null
          verification_token?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_submissions_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_submissions_submitter_user_id_fkey"
            columns: ["submitter_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          accessibility_info: string | null
          address: string
          age_max: number | null
          age_min: number | null
          age_restriction: string | null
          audience: string | null
          buy_url: string | null
          capacity_info: string | null
          category: string
          confidence_score: number | null
          content_hash: string | null
          country: string | null
          created_at: string
          dedupe_key: string | null
          description: string
          description_full: string | null
          description_short: string | null
          end_at: string | null
          event_type: string | null
          expires_at: string | null
          external_id: string | null
          first_seen_at: string | null
          id: string
          image_status: string | null
          image_url: string | null
          is_family_friendly: boolean | null
          is_free: boolean
          is_outdoor: boolean | null
          language: string | null
          last_seen_at: string | null
          last_synced_at: string | null
          lat: number | null
          lifecycle_status: string | null
          lng: number | null
          locality_or_district: string | null
          location_id: string | null
          location_name_raw: string | null
          location_normalized: string | null
          minimum_age: number | null
          municipality_id: string | null
          organizer_user_id: string | null
          price_from: number | null
          price_info: string | null
          price_to: number | null
          province: string | null
          source: string | null
          source_id: string | null
          source_ref: string | null
          source_type: string
          start_at: string
          status: string
          tags: string[] | null
          ticket_url: string | null
          title: string
          title_normalized: string | null
          updated_at: string | null
          url: string | null
          venue_id: string | null
          venue_name: string
          venue_name_normalized: string | null
          venue_name_raw: string | null
          venue_normalized: string | null
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          accessibility_info?: string | null
          address?: string
          age_max?: number | null
          age_min?: number | null
          age_restriction?: string | null
          audience?: string | null
          buy_url?: string | null
          capacity_info?: string | null
          category?: string
          confidence_score?: number | null
          content_hash?: string | null
          country?: string | null
          created_at?: string
          dedupe_key?: string | null
          description?: string
          description_full?: string | null
          description_short?: string | null
          end_at?: string | null
          event_type?: string | null
          expires_at?: string | null
          external_id?: string | null
          first_seen_at?: string | null
          id?: string
          image_status?: string | null
          image_url?: string | null
          is_family_friendly?: boolean | null
          is_free?: boolean
          is_outdoor?: boolean | null
          language?: string | null
          last_seen_at?: string | null
          last_synced_at?: string | null
          lat?: number | null
          lifecycle_status?: string | null
          lng?: number | null
          locality_or_district?: string | null
          location_id?: string | null
          location_name_raw?: string | null
          location_normalized?: string | null
          minimum_age?: number | null
          municipality_id?: string | null
          organizer_user_id?: string | null
          price_from?: number | null
          price_info?: string | null
          price_to?: number | null
          province?: string | null
          source?: string | null
          source_id?: string | null
          source_ref?: string | null
          source_type?: string
          start_at: string
          status?: string
          tags?: string[] | null
          ticket_url?: string | null
          title: string
          title_normalized?: never
          updated_at?: string | null
          url?: string | null
          venue_id?: string | null
          venue_name: string
          venue_name_normalized?: never
          venue_name_raw?: string | null
          venue_normalized?: string | null
          verified_at?: string | null
        }
        Update: {
          accessibility_info?: string | null
          address?: string
          age_max?: number | null
          age_min?: number | null
          age_restriction?: string | null
          audience?: string | null
          buy_url?: string | null
          capacity_info?: string | null
          category?: string
          confidence_score?: number | null
          content_hash?: string | null
          country?: string | null
          created_at?: string
          dedupe_key?: string | null
          description?: string
          description_full?: string | null
          description_short?: string | null
          end_at?: string | null
          event_type?: string | null
          expires_at?: string | null
          external_id?: string | null
          first_seen_at?: string | null
          id?: string
          image_status?: string | null
          image_url?: string | null
          is_family_friendly?: boolean | null
          is_free?: boolean
          is_outdoor?: boolean | null
          language?: string | null
          last_seen_at?: string | null
          last_synced_at?: string | null
          lat?: number | null
          lifecycle_status?: string | null
          lng?: number | null
          locality_or_district?: string | null
          location_id?: string | null
          location_name_raw?: string | null
          location_normalized?: string | null
          minimum_age?: number | null
          municipality_id?: string | null
          organizer_user_id?: string | null
          price_from?: number | null
          price_info?: string | null
          price_to?: number | null
          province?: string | null
          source?: string | null
          source_id?: string | null
          source_ref?: string | null
          source_type?: string
          start_at?: string
          status?: string
          tags?: string[] | null
          ticket_url?: string | null
          title?: string
          title_normalized?: never
          updated_at?: string | null
          url?: string | null
          venue_id?: string | null
          venue_name?: string
          venue_name_normalized?: never
          venue_name_raw?: string | null
          venue_normalized?: string | null
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "events_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_municipality_id_fkey"
            columns: ["municipality_id"]
            isOneToOne: false
            referencedRelation: "municipalities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_organizer_user_id_fkey"
            columns: ["organizer_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "event_source_coverage"
            referencedColumns: ["source_id"]
          },
          {
            foreignKeyName: "events_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "event_sources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      favorites: {
        Row: {
          created_at: string
          event_id: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favorites_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      ingestion_errors: {
        Row: {
          created_at: string
          id: string
          message: string
          payload_sample: Json | null
          run_id: string | null
          source_id: string | null
          stage: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          payload_sample?: Json | null
          run_id?: string | null
          source_id?: string | null
          stage: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          payload_sample?: Json | null
          run_id?: string | null
          source_id?: string | null
          stage?: string
        }
        Relationships: [
          {
            foreignKeyName: "ingestion_errors_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "event_source_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ingestion_errors_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "event_source_coverage"
            referencedColumns: ["source_id"]
          },
          {
            foreignKeyName: "ingestion_errors_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "event_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      ingestion_write_tokens: {
        Row: {
          admin_user_id: string
          created_at: string
          diff_summary: NonNullable<Json>
          expires_at: string
          id: string
          phase: string
          source_id: string
          token_hash: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          admin_user_id: string
          created_at?: string
          diff_summary?: NonNullable<Json>
          expires_at: string
          id?: string
          phase?: string
          source_id: string
          token_hash: string
          used_at?: string | null
        }
        Update: {
          admin_user_id?: string
          created_at?: string
          diff_summary?: NonNullable<Json>
          expires_at?: string
          id?: string
          phase?: string
          source_id?: string
          token_hash?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ingestion_write_tokens_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "event_source_coverage"
            referencedColumns: ["source_id"]
          },
          {
            foreignKeyName: "ingestion_write_tokens_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "event_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      locality_aliases: {
        Row: {
          alias: string
          alias_normalized: string | null
          created_at: string
          id: string
          location_id: string | null
          municipio_slug: string
        }
        ComputedFields: never
        Insert: {
          alias: string
          alias_normalized?: never
          created_at?: string
          id?: string
          location_id?: string | null
          municipio_slug: string
        }
        Update: {
          alias?: string
          alias_normalized?: never
          created_at?: string
          id?: string
          location_id?: string | null
          municipio_slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "locality_aliases_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      locations: {
        Row: {
          country: string
          created_at: string
          id: string
          is_enabled: boolean
          is_in_province_malaga: boolean
          name: string
          needs_review: boolean
          normalized_name: string
          province: string
        }
        ComputedFields: never
        Insert: {
          country?: string
          created_at?: string
          id?: string
          is_enabled?: boolean
          is_in_province_malaga?: boolean
          name: string
          needs_review?: boolean
          normalized_name: string
          province?: string
        }
        Update: {
          country?: string
          created_at?: string
          id?: string
          is_enabled?: boolean
          is_in_province_malaga?: boolean
          name?: string
          needs_review?: boolean
          normalized_name?: string
          province?: string
        }
        Relationships: []
      }
      municipalities: {
        Row: {
          active: boolean
          comarca: string
          created_at: string
          id: string
          ine_code: string
          latitude: number | null
          longitude: number | null
          name: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          comarca: string
          created_at?: string
          id?: string
          ine_code: string
          latitude?: number | null
          longitude?: number | null
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          comarca?: string
          created_at?: string
          id?: string
          ine_code?: string
          latitude?: number | null
          longitude?: number | null
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      municipality_aliases: {
        Row: {
          alias: string
          alias_normalized: string
          alias_type: string
          created_at: string
          id: string
          municipality_id: string
        }
        ComputedFields: never
        Insert: {
          alias: string
          alias_normalized: string
          alias_type?: string
          created_at?: string
          id?: string
          municipality_id: string
        }
        Update: {
          alias?: string
          alias_normalized?: string
          alias_type?: string
          created_at?: string
          id?: string
          municipality_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "municipality_aliases_municipality_id_fkey"
            columns: ["municipality_id"]
            isOneToOne: false
            referencedRelation: "municipalities"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_prefs: {
        Row: {
          categories: string[] | null
          enable_categories: boolean
          enable_daily_digest: boolean
          enable_favorites: boolean
          enable_nearby: boolean
          id: string
          quiet_hours_end: string | null
          quiet_hours_start: string | null
          radius_km: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          categories?: string[] | null
          enable_categories?: boolean
          enable_daily_digest?: boolean
          enable_favorites?: boolean
          enable_nearby?: boolean
          id?: string
          quiet_hours_end?: string | null
          quiet_hours_start?: string | null
          radius_km?: number
          user_id: string
        }
        Update: {
          categories?: string[] | null
          enable_categories?: boolean
          enable_daily_digest?: boolean
          enable_favorites?: boolean
          enable_nearby?: boolean
          id?: string
          quiet_hours_end?: string | null
          quiet_hours_start?: string | null
          radius_km?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_prefs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      pharmacies_directory: {
        Row: {
          address: string
          created_at: string
          dedupe_key: string | null
          id: string
          lat: number | null
          lng: number | null
          municipality: string
          name: string
          phone: string | null
          province: string
          source_ref: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address: string
          created_at?: string
          dedupe_key?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          municipality?: string
          name: string
          phone?: string | null
          province?: string
          source_ref?: string | null
          updated_at?: string
        }
        Update: {
          address?: string
          created_at?: string
          dedupe_key?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          municipality?: string
          name?: string
          phone?: string | null
          province?: string
          source_ref?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      pharmacies_guard: {
        Row: {
          address: string
          date_from: string
          date_to: string
          id: string
          lat: number | null
          lng: number | null
          municipality: string | null
          name: string
          phone: string | null
          source_ref: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address: string
          date_from: string
          date_to: string
          id?: string
          lat?: number | null
          lng?: number | null
          municipality?: string | null
          name: string
          phone?: string | null
          source_ref?: string | null
          updated_at?: string
        }
        Update: {
          address?: string
          date_from?: string
          date_to?: string
          id?: string
          lat?: number | null
          lng?: number | null
          municipality?: string | null
          name?: string
          phone?: string | null
          source_ref?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      raw_event_snapshots: {
        Row: {
          captured_at: string
          content_hash: string
          id: string
          payload: NonNullable<Json>
          run_id: string | null
          source_id: string
          source_url: string
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          content_hash: string
          id?: string
          payload: NonNullable<Json>
          run_id?: string | null
          source_id: string
          source_url: string
        }
        Update: {
          captured_at?: string
          content_hash?: string
          id?: string
          payload?: NonNullable<Json>
          run_id?: string | null
          source_id?: string
          source_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "raw_event_snapshots_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "event_source_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "raw_event_snapshots_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "event_source_coverage"
            referencedColumns: ["source_id"]
          },
          {
            foreignKeyName: "raw_event_snapshots_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "event_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      scraping_sources: {
        Row: {
          category: string
          created_at: string
          events_found: number | null
          id: string
          is_active: boolean
          last_scraped_at: string | null
          name: string
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          events_found?: number | null
          id?: string
          is_active?: boolean
          last_scraped_at?: string | null
          name: string
          updated_at?: string
          url: string
        }
        Update: {
          category?: string
          created_at?: string
          events_found?: number | null
          id?: string
          is_active?: boolean
          last_scraped_at?: string | null
          name?: string
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      sources_config: {
        Row: {
          category: string | null
          chosen_entrypoint: string | null
          created_at: string | null
          default_location: string | null
          default_venue: string | null
          discovery_confidence: number | null
          domain: string
          entrypoints_detected: string[] | null
          event_type: string | null
          fallback_entrypoint: string | null
          id: string
          is_active: boolean | null
          last_discovery_at: string | null
          last_sync_at: string | null
          name: string
          notes: string | null
          slug: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          chosen_entrypoint?: string | null
          created_at?: string | null
          default_location?: string | null
          default_venue?: string | null
          discovery_confidence?: number | null
          domain: string
          entrypoints_detected?: string[] | null
          event_type?: string | null
          fallback_entrypoint?: string | null
          id?: string
          is_active?: boolean | null
          last_discovery_at?: string | null
          last_sync_at?: string | null
          name: string
          notes?: string | null
          slug: string
          updated_at?: string | null
        }
        Update: {
          category?: string | null
          chosen_entrypoint?: string | null
          created_at?: string | null
          default_location?: string | null
          default_venue?: string | null
          discovery_confidence?: number | null
          domain?: string
          entrypoints_detected?: string[] | null
          event_type?: string | null
          fallback_entrypoint?: string | null
          id?: string
          is_active?: boolean | null
          last_discovery_at?: string | null
          last_sync_at?: string | null
          name?: string
          notes?: string | null
          slug?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      sports_entities: {
        Row: {
          accessibility: string | null
          address: string | null
          age_group: string | null
          city: string | null
          contact: string | null
          created_at: string
          date_end: string | null
          date_start: string | null
          discipline: string | null
          district: string | null
          entity_type: Database["public"]["Enums"]["sports_entity_type"]
          id: string
          latitude: number | null
          longitude: number | null
          name: string
          notes: string | null
          official_url: string | null
          organizer: string | null
          price: string | null
          registration_url: string | null
          source_last_checked: string | null
          source_name: string | null
          source_url: string | null
          sport: string | null
          status: Database["public"]["Enums"]["sports_entity_status"]
          tags: string[] | null
          time_end: string | null
          time_start: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accessibility?: string | null
          address?: string | null
          age_group?: string | null
          city?: string | null
          contact?: string | null
          created_at?: string
          date_end?: string | null
          date_start?: string | null
          discipline?: string | null
          district?: string | null
          entity_type: Database["public"]["Enums"]["sports_entity_type"]
          id?: string
          latitude?: number | null
          longitude?: number | null
          name: string
          notes?: string | null
          official_url?: string | null
          organizer?: string | null
          price?: string | null
          registration_url?: string | null
          source_last_checked?: string | null
          source_name?: string | null
          source_url?: string | null
          sport?: string | null
          status?: Database["public"]["Enums"]["sports_entity_status"]
          tags?: string[] | null
          time_end?: string | null
          time_start?: string | null
          updated_at?: string
        }
        Update: {
          accessibility?: string | null
          address?: string | null
          age_group?: string | null
          city?: string | null
          contact?: string | null
          created_at?: string
          date_end?: string | null
          date_start?: string | null
          discipline?: string | null
          district?: string | null
          entity_type?: Database["public"]["Enums"]["sports_entity_type"]
          id?: string
          latitude?: number | null
          longitude?: number | null
          name?: string
          notes?: string | null
          official_url?: string | null
          organizer?: string | null
          price?: string | null
          registration_url?: string | null
          source_last_checked?: string | null
          source_name?: string | null
          source_url?: string | null
          sport?: string | null
          status?: Database["public"]["Enums"]["sports_entity_status"]
          tags?: string[] | null
          time_end?: string | null
          time_start?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      sports_events: {
        Row: {
          address: string | null
          canonical_url: string | null
          city: string
          competition: string | null
          created_at: string
          dedupe_key: string
          end_datetime: string | null
          external_id: string | null
          fingerprint: string | null
          id: string
          image_url: string | null
          is_in_malaga_province: boolean
          last_seen_at: string | null
          missed_syncs: number
          normalized_title: string | null
          normalized_venue: string | null
          organizer_email: string | null
          organizer_name: string | null
          organizer_phone: string | null
          price_amount: number | null
          price_currency: string | null
          price_info: string | null
          province: string | null
          raw_payload_hash: string | null
          registration_url: string | null
          source_id: string | null
          source_name: string | null
          source_url: string | null
          sport_category: string
          sport_subcategory: string | null
          start_date: string
          start_datetime: string
          status: string
          teams: string | null
          tickets_url: string | null
          title: string
          updated_at: string
          venue_name: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          canonical_url?: string | null
          city?: string
          competition?: string | null
          created_at?: string
          dedupe_key: string
          end_datetime?: string | null
          external_id?: string | null
          fingerprint?: string | null
          id?: string
          image_url?: string | null
          is_in_malaga_province?: boolean
          last_seen_at?: string | null
          missed_syncs?: number
          normalized_title?: string | null
          normalized_venue?: string | null
          organizer_email?: string | null
          organizer_name?: string | null
          organizer_phone?: string | null
          price_amount?: number | null
          price_currency?: string | null
          price_info?: string | null
          province?: string | null
          raw_payload_hash?: string | null
          registration_url?: string | null
          source_id?: string | null
          source_name?: string | null
          source_url?: string | null
          sport_category: string
          sport_subcategory?: string | null
          start_date: string
          start_datetime: string
          status?: string
          teams?: string | null
          tickets_url?: string | null
          title: string
          updated_at?: string
          venue_name?: string
        }
        Update: {
          address?: string | null
          canonical_url?: string | null
          city?: string
          competition?: string | null
          created_at?: string
          dedupe_key?: string
          end_datetime?: string | null
          external_id?: string | null
          fingerprint?: string | null
          id?: string
          image_url?: string | null
          is_in_malaga_province?: boolean
          last_seen_at?: string | null
          missed_syncs?: number
          normalized_title?: string | null
          normalized_venue?: string | null
          organizer_email?: string | null
          organizer_name?: string | null
          organizer_phone?: string | null
          price_amount?: number | null
          price_currency?: string | null
          price_info?: string | null
          province?: string | null
          raw_payload_hash?: string | null
          registration_url?: string | null
          source_id?: string | null
          source_name?: string | null
          source_url?: string | null
          sport_category?: string
          sport_subcategory?: string | null
          start_date?: string
          start_datetime?: string
          status?: string
          teams?: string | null
          tickets_url?: string | null
          title?: string
          updated_at?: string
          venue_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "sports_events_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "sports_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      sports_favorites: {
        Row: {
          created_at: string
          id: string
          sports_event_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          sports_event_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          sports_event_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sports_favorites_sports_event_id_fkey"
            columns: ["sports_event_id"]
            isOneToOne: false
            referencedRelation: "sports_events"
            referencedColumns: ["id"]
          },
        ]
      }
      sports_sources: {
        Row: {
          adapter_key: string | null
          consecutive_failures: number
          created_at: string
          enabled: boolean
          id: string
          is_active: boolean
          items_fetched: number
          items_upserted: number
          last_attempt_at: string | null
          last_error: string | null
          last_status: string | null
          last_success_at: string | null
          last_sync_at: string | null
          municipality: string | null
          name: string
          primary_url: string | null
          priority: number
          province: string
          robots_allowed: boolean | null
          robots_checked_at: string | null
          secondary_urls: NonNullable<Json>
          slug: string
          source_type: string
          sport_category: string
          sync_frequency_minutes: number
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          adapter_key?: string | null
          consecutive_failures?: number
          created_at?: string
          enabled?: boolean
          id?: string
          is_active?: boolean
          items_fetched?: number
          items_upserted?: number
          last_attempt_at?: string | null
          last_error?: string | null
          last_status?: string | null
          last_success_at?: string | null
          last_sync_at?: string | null
          municipality?: string | null
          name: string
          primary_url?: string | null
          priority?: number
          province?: string
          robots_allowed?: boolean | null
          robots_checked_at?: string | null
          secondary_urls?: NonNullable<Json>
          slug: string
          source_type?: string
          sport_category?: string
          sync_frequency_minutes?: number
          updated_at?: string
          url: string
        }
        Update: {
          adapter_key?: string | null
          consecutive_failures?: number
          created_at?: string
          enabled?: boolean
          id?: string
          is_active?: boolean
          items_fetched?: number
          items_upserted?: number
          last_attempt_at?: string | null
          last_error?: string | null
          last_status?: string | null
          last_success_at?: string | null
          last_sync_at?: string | null
          municipality?: string | null
          name?: string
          primary_url?: string | null
          priority?: number
          province?: string
          robots_allowed?: boolean | null
          robots_checked_at?: string | null
          secondary_urls?: NonNullable<Json>
          slug?: string
          source_type?: string
          sport_category?: string
          sync_frequency_minutes?: number
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      sports_sync_runs: {
        Row: {
          adapter: string | null
          error_sample: string | null
          finished_at: string | null
          id: string
          items_failed: number
          items_fetched: number
          items_parsed: number
          items_upserted: number
          source_id: string | null
          source_slug: string
          started_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          adapter?: string | null
          error_sample?: string | null
          finished_at?: string | null
          id?: string
          items_failed?: number
          items_fetched?: number
          items_parsed?: number
          items_upserted?: number
          source_id?: string | null
          source_slug: string
          started_at?: string
          status?: string
        }
        Update: {
          adapter?: string | null
          error_sample?: string | null
          finished_at?: string | null
          id?: string
          items_failed?: number
          items_fetched?: number
          items_parsed?: number
          items_upserted?: number
          source_id?: string | null
          source_slug?: string
          started_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "sports_sync_runs_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "sports_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      sports_venues: {
        Row: {
          address: string | null
          city: string
          created_at: string
          id: string
          lat: number | null
          lng: number | null
          name: string
          normalized_name: string | null
          sports: string[]
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          city?: string
          created_at?: string
          id?: string
          lat?: number | null
          lng?: number | null
          name: string
          normalized_name?: string | null
          sports?: string[]
        }
        Update: {
          address?: string | null
          city?: string
          created_at?: string
          id?: string
          lat?: number | null
          lng?: number | null
          name?: string
          normalized_name?: string | null
          sports?: string[]
        }
        Relationships: []
      }
      sync_runs: {
        Row: {
          created_at: string
          error_details: Json | null
          errors: number | null
          events_archived: number | null
          finished_at: string | null
          id: string
          inserted: number | null
          occurrences_created: number | null
          skipped: number | null
          source: string
          started_at: string
          status: string
          updated: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_details?: Json | null
          errors?: number | null
          events_archived?: number | null
          finished_at?: string | null
          id?: string
          inserted?: number | null
          occurrences_created?: number | null
          skipped?: number | null
          source: string
          started_at?: string
          status?: string
          updated?: number | null
        }
        Update: {
          created_at?: string
          error_details?: Json | null
          errors?: number | null
          events_archived?: number | null
          finished_at?: string | null
          id?: string
          inserted?: number | null
          occurrences_created?: number | null
          skipped?: number | null
          source?: string
          started_at?: string
          status?: string
          updated?: number | null
        }
        Relationships: []
      }
      tickets: {
        Row: {
          created_at: string
          event_date: string | null
          event_id: string | null
          file_path: string | null
          id: string
          note: string | null
          qr_text: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_date?: string | null
          event_id?: string | null
          file_path?: string | null
          id?: string
          note?: string | null
          qr_text?: string | null
          title: string
          user_id: string
        }
        Update: {
          created_at?: string
          event_date?: string | null
          event_id?: string | null
          file_path?: string | null
          id?: string
          note?: string | null
          qr_text?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tickets_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      url_health_checks: {
        Row: {
          created_at: string
          entity_id: string | null
          entity_table: string
          error: string | null
          field_name: string
          http_status: number | null
          id: string
          last_checked_at: string
          latency_ms: number | null
          ok: boolean
          robots_allowed: boolean | null
          url: string
          url_hash: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_id?: string | null
          entity_table: string
          error?: string | null
          field_name: string
          http_status?: number | null
          id?: string
          last_checked_at?: string
          latency_ms?: number | null
          ok?: boolean
          robots_allowed?: boolean | null
          url: string
          url_hash?: never
        }
        Update: {
          created_at?: string
          entity_id?: string | null
          entity_table?: string
          error?: string | null
          field_name?: string
          http_status?: number | null
          id?: string
          last_checked_at?: string
          latency_ms?: number | null
          ok?: boolean
          robots_allowed?: boolean | null
          url?: string
          url_hash?: never
        }
        Relationships: []
      }
      user_interest_preferences: {
        Row: {
          catalog_version: number
          interest_ids: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          catalog_version?: number
          interest_ids?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          catalog_version?: number
          interest_ids?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      users: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
          locale: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          id: string
          locale?: string | null
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
          locale?: string | null
        }
        Relationships: []
      }
      venue_aliases: {
        Row: {
          alias: string
          alias_normalized: string | null
          canonical_name: string | null
          created_at: string
          id: string
          source_id: string | null
          venue_id: string | null
        }
        ComputedFields: never
        Insert: {
          alias: string
          alias_normalized?: never
          canonical_name?: string | null
          created_at?: string
          id?: string
          source_id?: string | null
          venue_id?: string | null
        }
        Update: {
          alias?: string
          alias_normalized?: never
          canonical_name?: string | null
          created_at?: string
          id?: string
          source_id?: string | null
          venue_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "venue_aliases_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "event_source_coverage"
            referencedColumns: ["source_id"]
          },
          {
            foreignKeyName: "venue_aliases_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "event_sources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "venue_aliases_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      venues: {
        Row: {
          accessibility_data: Json | null
          address: string | null
          canonical_venue_id: string | null
          city: string | null
          created_at: string
          events_frequency: string | null
          former_names: string[]
          id: string
          instagram_handle: string | null
          instagram_url: string | null
          is_featured: boolean | null
          is_publicly_visible: boolean
          last_verified_at: string | null
          lat: number | null
          lng: number | null
          locality_or_district: string | null
          municipality_id: string | null
          name: string
          normalized_name: string
          official_url: string | null
          primary_source_type: string | null
          short_name: string | null
          status: string
          venue_type: string | null
          verification_confidence: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          accessibility_data?: Json | null
          address?: string | null
          canonical_venue_id?: string | null
          city?: string | null
          created_at?: string
          events_frequency?: string | null
          former_names?: string[]
          id?: string
          instagram_handle?: string | null
          instagram_url?: string | null
          is_featured?: boolean | null
          is_publicly_visible?: boolean
          last_verified_at?: string | null
          lat?: number | null
          lng?: number | null
          locality_or_district?: string | null
          municipality_id?: string | null
          name: string
          normalized_name: string
          official_url?: string | null
          primary_source_type?: string | null
          short_name?: string | null
          status?: string
          venue_type?: string | null
          verification_confidence?: string | null
          website?: string | null
        }
        Update: {
          accessibility_data?: Json | null
          address?: string | null
          canonical_venue_id?: string | null
          city?: string | null
          created_at?: string
          events_frequency?: string | null
          former_names?: string[]
          id?: string
          instagram_handle?: string | null
          instagram_url?: string | null
          is_featured?: boolean | null
          is_publicly_visible?: boolean
          last_verified_at?: string | null
          lat?: number | null
          lng?: number | null
          locality_or_district?: string | null
          municipality_id?: string | null
          name?: string
          normalized_name?: string
          official_url?: string | null
          primary_source_type?: string | null
          short_name?: string | null
          status?: string
          venue_type?: string | null
          verification_confidence?: string | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "venues_canonical_venue_id_fkey"
            columns: ["canonical_venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "venues_municipality_id_fkey"
            columns: ["municipality_id"]
            isOneToOne: false
            referencedRelation: "municipalities"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      event_source_coverage: {
        Row: {
          canonical_source_id: string | null
          consecutive_errors: number | null
          distinct_future_venues: number | null
          future_events: number | null
          last_error_at: string | null
          last_event_updated_at: string | null
          last_success_at: string | null
          next_event_at: string | null
          priority_tier: string | null
          source_enabled: boolean | null
          source_id: string | null
          source_kind: string | null
          source_name: string | null
          source_slug: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "event_sources_canonical_source_id_fkey"
            columns: ["canonical_source_id"]
            isOneToOne: false
            referencedRelation: "event_source_coverage"
            referencedColumns: ["source_id"]
          },
          {
            foreignKeyName: "event_sources_canonical_source_id_fkey"
            columns: ["canonical_source_id"]
            isOneToOne: false
            referencedRelation: "event_sources"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      backfill_event_family_flags: {
        Args: Record<PropertyKey, never>
        Returns: {
          age_filled: number
          audience_family: number
          audience_kids: number
          family_marked: number
          outdoor_marked: number
        }[]
      }
      backfill_events_dedupe_keys: {
        Args: Record<PropertyKey, never>
        Returns: {
          skipped_count: number
          updated_count: number
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      normalize_text: { Args: { text_input: string }; Returns: string }
      sports_is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      unaccent: { Args: { "": string }; Returns: string }
      verify_sync_sports_key: { Args: { _key: string }; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
      sports_entity_status: "verified" | "needs_review" | "inactive"
      sports_entity_type:
        | "facility"
        | "club"
        | "match"
        | "tournament"
        | "activity"
        | "source"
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
      app_role: ["admin", "moderator", "user"],
      sports_entity_status: ["verified", "needs_review", "inactive"],
      sports_entity_type: [
        "facility",
        "club",
        "match",
        "tournament",
        "activity",
        "source",
      ],
    },
  },
} as const
