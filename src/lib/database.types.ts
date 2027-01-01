export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type Table<Row, Insert, Update> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export interface Database {
  public: {
    Tables: {
      campaigns: Table<
        {
          id: string;
          owner_id: string;
          title: string;
          scenario_key: string;
          current_sim_date: string;
          current_tick: number;
          last_completed_tick: number;
          status: string;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          owner_id: string;
          title?: string;
          scenario_key?: string;
          current_sim_date?: string;
          current_tick?: number;
          last_completed_tick?: number;
          status?: string;
          created_at?: string;
          updated_at?: string;
        },
        { title?: string; status?: string; updated_at?: string }
      >;
      campaign_events: Table<
        {
          campaign_id: string;
          tick_index: number;
          sequence_no: number;
          event_type: string;
          payload: Json;
          idempotency_key: string;
          created_at: string;
        },
        {
          campaign_id: string;
          tick_index: number;
          sequence_no: number;
          event_type: string;
          payload?: Json;
          idempotency_key: string;
          created_at?: string;
        },
        never
      >;
      campaign_snapshots: Table<
        {
          id: string;
          campaign_id: string;
          tick_index: number;
          state_version: number;
          state: Json;
          checksum: string | null;
          created_at: string;
        },
        {
          id?: string;
          campaign_id: string;
          tick_index: number;
          state_version: number;
          state: Json;
          checksum?: string | null;
          created_at?: string;
        },
        never
      >;
    };
    Views: Record<string, never>;
    Functions: {
      commit_campaign_tick: {
        Args: {
          p_campaign_id: string;
          p_expected_tick: number;
          p_next_date: string;
          p_commit_key: string;
          p_events: Json;
          p_snapshot: Json;
          p_checksum: string;
        };
        Returns: Json;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}