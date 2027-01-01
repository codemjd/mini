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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      campaign_events: {
        Row: {
          campaign_id: string
          created_at: string
          event_type: string
          id: string
          idempotency_key: string
          payload: NonNullable<Json>
          sequence_no: number
          tick_index: number
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          created_at?: string
          event_type: string
          id?: string
          idempotency_key: string
          payload?: NonNullable<Json>
          sequence_no: number
          tick_index: number
        }
        Update: {
          campaign_id?: string
          created_at?: string
          event_type?: string
          id?: string
          idempotency_key?: string
          payload?: NonNullable<Json>
          sequence_no?: number
          tick_index?: number
        }
        Relationships: [
          {
            foreignKeyName: "campaign_events_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_snapshots: {
        Row: {
          campaign_id: string
          checksum: string | null
          created_at: string
          id: string
          state: NonNullable<Json>
          state_version: number
          tick_index: number
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          checksum?: string | null
          created_at?: string
          id?: string
          state: NonNullable<Json>
          state_version?: number
          tick_index: number
        }
        Update: {
          campaign_id?: string
          checksum?: string | null
          created_at?: string
          id?: string
          state?: NonNullable<Json>
          state_version?: number
          tick_index?: number
        }
        Relationships: [
          {
            foreignKeyName: "campaign_snapshots_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      campaigns: {
        Row: {
          created_at: string
          current_sim_date: string
          current_tick: number
          id: string
          last_completed_tick: number
          owner_id: string
          scenario_key: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_sim_date?: string
          current_tick?: number
          id?: string
          last_completed_tick?: number
          owner_id: string
          scenario_key?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_sim_date?: string
          current_tick?: number
          id?: string
          last_completed_tick?: number
          owner_id?: string
          scenario_key?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      historical_boundaries: {
        Row: {
          boundary_key: string
          confidence: number
          created_at: string
          entity_id: string
          geom: unknown
          geometry_geojson: NonNullable<Json>
          id: string
          metadata: NonNullable<Json>
          precision_status: string
          review_status: string
          source_feature_key: string
          source_id: string
          source_vintage_year: number | null
          temporal_basis: string
          updated_at: string
          valid_from: string
          valid_to: string | null
        }
        ComputedFields: never
        Insert: {
          boundary_key: string
          confidence?: number
          created_at?: string
          entity_id: string
          geom: unknown
          geometry_geojson: NonNullable<Json>
          id?: string
          metadata?: NonNullable<Json>
          precision_status: string
          review_status?: string
          source_feature_key: string
          source_id: string
          source_vintage_year?: number | null
          temporal_basis: string
          updated_at?: string
          valid_from: string
          valid_to?: string | null
        }
        Update: {
          boundary_key?: string
          confidence?: number
          created_at?: string
          entity_id?: string
          geom?: unknown
          geometry_geojson?: NonNullable<Json>
          id?: string
          metadata?: NonNullable<Json>
          precision_status?: string
          review_status?: string
          source_feature_key?: string
          source_id?: string
          source_vintage_year?: number | null
          temporal_basis?: string
          updated_at?: string
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "historical_boundaries_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "historical_entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historical_boundaries_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "historical_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      historical_entities: {
        Row: {
          attributes: NonNullable<Json>
          canonical_key: string
          confidence: number
          created_at: string
          entity_type: string
          id: string
          name_ar: string | null
          name_en: string
          name_native: string | null
          parent_entity_id: string | null
          review_status: string
          source_feature_key: string
          source_id: string
          updated_at: string
          valid_from: string
          valid_to: string | null
        }
        ComputedFields: never
        Insert: {
          attributes?: NonNullable<Json>
          canonical_key: string
          confidence?: number
          created_at?: string
          entity_type: string
          id?: string
          name_ar?: string | null
          name_en: string
          name_native?: string | null
          parent_entity_id?: string | null
          review_status?: string
          source_feature_key: string
          source_id: string
          updated_at?: string
          valid_from: string
          valid_to?: string | null
        }
        Update: {
          attributes?: NonNullable<Json>
          canonical_key?: string
          confidence?: number
          created_at?: string
          entity_type?: string
          id?: string
          name_ar?: string | null
          name_en?: string
          name_native?: string | null
          parent_entity_id?: string | null
          review_status?: string
          source_feature_key?: string
          source_id?: string
          updated_at?: string
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "historical_entities_parent_entity_id_fkey"
            columns: ["parent_entity_id"]
            isOneToOne: false
            referencedRelation: "historical_entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historical_entities_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "historical_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      historical_sources: {
        Row: {
          attribution_text: string | null
          commercial_use_allowed: boolean
          created_at: string
          data_year_from: number | null
          data_year_to: number | null
          id: string
          license_id: string
          license_url: string | null
          publication_year: number | null
          publisher: string | null
          review_notes: string
          review_status: string
          source_checksum_sha256: string | null
          source_key: string
          source_url: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attribution_text?: string | null
          commercial_use_allowed?: boolean
          created_at?: string
          data_year_from?: number | null
          data_year_to?: number | null
          id?: string
          license_id: string
          license_url?: string | null
          publication_year?: number | null
          publisher?: string | null
          review_notes?: string
          review_status?: string
          source_checksum_sha256?: string | null
          source_key: string
          source_url: string
          title: string
          updated_at?: string
        }
        Update: {
          attribution_text?: string | null
          commercial_use_allowed?: boolean
          created_at?: string
          data_year_from?: number | null
          data_year_to?: number | null
          id?: string
          license_id?: string
          license_url?: string | null
          publication_year?: number | null
          publisher?: string | null
          review_notes?: string
          review_status?: string
          source_checksum_sha256?: string | null
          source_key?: string
          source_url?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      scenario_release_members: {
        Row: {
          boundary_id: string | null
          created_at: string
          entity_id: string
          member_role: string
          release_id: string
        }
        ComputedFields: never
        Insert: {
          boundary_id?: string | null
          created_at?: string
          entity_id: string
          member_role: string
          release_id: string
        }
        Update: {
          boundary_id?: string | null
          created_at?: string
          entity_id?: string
          member_role?: string
          release_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "scenario_release_members_boundary_id_entity_id_fkey"
            columns: ["boundary_id", "entity_id"]
            isOneToOne: false
            referencedRelation: "historical_boundaries"
            referencedColumns: ["id", "entity_id"]
          },
          {
            foreignKeyName: "scenario_release_members_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "historical_entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scenario_release_members_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "scenario_releases"
            referencedColumns: ["id"]
          },
        ]
      }
      scenario_releases: {
        Row: {
          approved_by: string | null
          created_at: string
          created_by: string | null
          id: string
          notes: string
          published_at: string | null
          release_checksum_sha256: string | null
          release_key: string
          scenario_date: string
          scenario_key: string
          state_schema_version: number
          status: string
        }
        ComputedFields: never
        Insert: {
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string
          published_at?: string | null
          release_checksum_sha256?: string | null
          release_key: string
          scenario_date: string
          scenario_key: string
          state_schema_version?: number
          status?: string
        }
        Update: {
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string
          published_at?: string | null
          release_checksum_sha256?: string | null
          release_key?: string
          scenario_date?: string
          scenario_key?: string
          state_schema_version?: number
          status?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      commit_campaign_tick: {
        Args: {
          p_campaign_id: string
          p_checksum: string
          p_commit_key: string
          p_events: Json
          p_expected_tick: number
          p_next_date: string
          p_snapshot: Json
        }
        Returns: Json
      }
      import_historical_geojson_batch: {
        Args: { p_features: Json; p_source_id: string }
        Returns: Json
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
