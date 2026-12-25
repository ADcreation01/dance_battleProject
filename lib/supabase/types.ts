export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      artist_contacts: {
        Row: {
          created_at: string;
          phone: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          phone: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          phone?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      audience_contacts: {
        Row: {
          created_at: string;
          phone: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          phone: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          phone?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      audit_log: {
        Row: {
          action: string;
          actor_id: string | null;
          after: Json | null;
          before: Json | null;
          created_at: string;
          event_id: string | null;
          id: string;
          row_id: string | null;
          table_name: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          after?: Json | null;
          before?: Json | null;
          created_at?: string;
          event_id?: string | null;
          id?: string;
          row_id?: string | null;
          table_name: string;
          updated_at?: string;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          after?: Json | null;
          before?: Json | null;
          created_at?: string;
          event_id?: string | null;
          id?: string;
          row_id?: string | null;
          table_name?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      audition_decisions: {
        Row: {
          client_id: string;
          created_at: string;
          decision: string | null;
          entry_id: string;
          id: string;
          judge_id: string;
          points: number | null;
          rank_position: number | null;
          stage_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          client_id: string;
          created_at?: string;
          decision?: string | null;
          entry_id: string;
          id?: string;
          judge_id: string;
          points?: number | null;
          rank_position?: number | null;
          stage_id: string;
          updated_at?: string;
        };
        Update: {
          client_id?: string;
          created_at?: string;
          decision?: string | null;
          entry_id?: string;
          id?: string;
          judge_id?: string;
          points?: number | null;
          rank_position?: number | null;
          stage_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "audition_decisions_entry_id_fkey";
            columns: ["entry_id"];
            isOneToOne: false;
            referencedRelation: "entries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "audition_decisions_entry_id_fkey";
            columns: ["entry_id"];
            isOneToOne: false;
            referencedRelation: "public_entries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "audition_decisions_stage_id_fkey";
            columns: ["stage_id"];
            isOneToOne: false;
            referencedRelation: "stages";
            referencedColumns: ["id"];
          },
        ];
      };
      battle_rounds: {
        Row: {
          a_votes: number;
          b_votes: number;
          battle_id: string;
          closed_at: string;
          created_at: string;
          id: string;
          result: string;
          round: number;
          tie_votes: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          a_votes: number;
          b_votes: number;
          battle_id: string;
          closed_at?: string;
          created_at?: string;
          id?: string;
          result: string;
          round: number;
          tie_votes: number;
          updated_at?: string;
        };
        Update: {
          a_votes?: number;
          b_votes?: number;
          battle_id?: string;
          closed_at?: string;
          created_at?: string;
          id?: string;
          result?: string;
          round?: number;
          tie_votes?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "battle_rounds_battle_id_fkey";
            columns: ["battle_id"];
            isOneToOne: false;
            referencedRelation: "battles";
            referencedColumns: ["id"];
          },
        ];
      };
      battles: {
        Row: {
          created_at: string;
          current_round: number;
          entry_a: string | null;
          entry_b: string | null;
          id: string;
          reveal: boolean;
          rounds: number;
          slot: number;
          stage_id: string;
          status: string;
          updated_at: string;
          walkover: boolean;
          winner: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          current_round?: number;
          entry_a?: string | null;
          entry_b?: string | null;
          id?: string;
          reveal?: boolean;
          rounds?: number;
          slot: number;
          stage_id: string;
          status?: string;
          updated_at?: string;
          walkover?: boolean;
          winner?: string | null;
        };
        Update: {
          created_at?: string;
          current_round?: number;
          entry_a?: string | null;
          entry_b?: string | null;
          id?: string;
          reveal?: boolean;
          rounds?: number;
          slot?: number;
          stage_id?: string;
          status?: string;
          updated_at?: string;
          walkover?: boolean;
          winner?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "battles_entry_a_fkey";
            columns: ["entry_a"];
            isOneToOne: false;
            referencedRelation: "entries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "battles_entry_a_fkey";
            columns: ["entry_a"];
            isOneToOne: false;
            referencedRelation: "public_entries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "battles_entry_b_fkey";
            columns: ["entry_b"];
            isOneToOne: false;
            referencedRelation: "entries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "battles_entry_b_fkey";
            columns: ["entry_b"];
            isOneToOne: false;
            referencedRelation: "public_entries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "battles_stage_id_fkey";
            columns: ["stage_id"];
            isOneToOne: false;
            referencedRelation: "stages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "battles_winner_fkey";
            columns: ["winner"];
            isOneToOne: false;
            referencedRelation: "entries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "battles_winner_fkey";
            columns: ["winner"];
            isOneToOne: false;
            referencedRelation: "public_entries";
            referencedColumns: ["id"];
          },
        ];
      };
      categories: {
        Row: {
          age_max: number | null;
          age_min: number | null;
          capacity: number;
          closes_at: string;
          created_at: string;
          entry_size: number;
          event_id: string;
          format: string;
          id: string;
          judging: NonNullable<Json>;
          name: string;
          position: number;
          price_paise: number;
          results_mode: string;
          style: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          age_max?: number | null;
          age_min?: number | null;
          capacity: number;
          closes_at: string;
          created_at?: string;
          entry_size?: number;
          event_id: string;
          format: string;
          id?: string;
          judging?: NonNullable<Json>;
          name: string;
          position?: number;
          price_paise?: number;
          results_mode?: string;
          style?: string | null;
          updated_at?: string;
        };
        Update: {
          age_max?: number | null;
          age_min?: number | null;
          capacity?: number;
          closes_at?: string;
          created_at?: string;
          entry_size?: number;
          event_id?: string;
          format?: string;
          id?: string;
          judging?: NonNullable<Json>;
          name?: string;
          position?: number;
          price_paise?: number;
          results_mode?: string;
          style?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "categories_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
        ];
      };
      crew_members: {
        Row: {
          created_at: string;
          crew_id: string;
          id: string;
          status: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          crew_id: string;
          id?: string;
          status?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          crew_id?: string;
          id?: string;
          status?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "crew_members_crew_id_fkey";
            columns: ["crew_id"];
            isOneToOne: false;
            referencedRelation: "crews";
            referencedColumns: ["id"];
          },
        ];
      };
      crews: {
        Row: {
          captain_id: string;
          city: string | null;
          created_at: string;
          id: string;
          logo_url: string | null;
          name: string;
          slug: string;
          styles: string[];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          captain_id: string;
          city?: string | null;
          created_at?: string;
          id?: string;
          logo_url?: string | null;
          name: string;
          slug: string;
          styles?: string[];
          updated_at?: string;
        };
        Update: {
          captain_id?: string;
          city?: string | null;
          created_at?: string;
          id?: string;
          logo_url?: string | null;
          name?: string;
          slug?: string;
          styles?: string[];
          updated_at?: string;
        };
        Relationships: [];
      };
      entries: {
        Row: {
          category_id: string;
          created_at: string;
          crew_id: string | null;
          entry_no: number;
          id: string;
          lead_entry_id: string | null;
          queue_position: number | null;
          queue_status: string;
          roster: string[];
          seed: number | null;
          status: string;
          updated_at: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          category_id: string;
          created_at?: string;
          crew_id?: string | null;
          entry_no?: never;
          id?: string;
          lead_entry_id?: string | null;
          queue_position?: number | null;
          queue_status?: string;
          roster?: string[];
          seed?: number | null;
          status?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          category_id?: string;
          created_at?: string;
          crew_id?: string | null;
          entry_no?: never;
          id?: string;
          lead_entry_id?: string | null;
          queue_position?: number | null;
          queue_status?: string;
          roster?: string[];
          seed?: number | null;
          status?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "entries_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "entries_crew_id_fkey";
            columns: ["crew_id"];
            isOneToOne: false;
            referencedRelation: "crews";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "entries_lead_entry_id_fkey";
            columns: ["lead_entry_id"];
            isOneToOne: false;
            referencedRelation: "entries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "entries_lead_entry_id_fkey";
            columns: ["lead_entry_id"];
            isOneToOne: false;
            referencedRelation: "public_entries";
            referencedColumns: ["id"];
          },
        ];
      };
      event_codes: {
        Row: {
          created_at: string;
          event_id: string;
          id: string;
          join_code: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          event_id: string;
          id?: string;
          join_code: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          event_id?: string;
          id?: string;
          join_code?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "event_codes_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: true;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
        ];
      };
      event_judges: {
        Row: {
          about: string;
          achievement: string;
          created_at: string;
          event_id: string;
          id: string;
          image_url: string | null;
          name: string;
          position: number;
          role_title: string;
          socials: NonNullable<Json>;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          about?: string;
          achievement?: string;
          created_at?: string;
          event_id: string;
          id?: string;
          image_url?: string | null;
          name: string;
          position?: number;
          role_title: string;
          socials?: NonNullable<Json>;
          updated_at?: string;
        };
        Update: {
          about?: string;
          achievement?: string;
          created_at?: string;
          event_id?: string;
          id?: string;
          image_url?: string | null;
          name?: string;
          position?: number;
          role_title?: string;
          socials?: NonNullable<Json>;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "event_judges_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
        ];
      };
      event_staff: {
        Row: {
          created_at: string;
          event_id: string;
          id: string;
          invited_email: string | null;
          role: string;
          status: string;
          updated_at: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          event_id: string;
          id?: string;
          invited_email?: string | null;
          role: string;
          status?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          created_at?: string;
          event_id?: string;
          id?: string;
          invited_email?: string | null;
          role?: string;
          status?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "event_staff_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
        ];
      };
      events: {
        Row: {
          about: string | null;
          cancel_reason: string | null;
          city: string | null;
          created_at: string;
          ends_at: string | null;
          hidden: boolean;
          hidden_reason: string | null;
          id: string;
          organizer_id: string;
          poster_url: string | null;
          slug: string;
          starts_at: string | null;
          status: string;
          tickets_close_at: string | null;
          tickets_open_at: string | null;
          title: string;
          updated_at: string;
          venue: string | null;
          venue_lat: number | null;
          venue_lng: number | null;
        };
        ComputedFields: never;
        Insert: {
          about?: string | null;
          cancel_reason?: string | null;
          city?: string | null;
          created_at?: string;
          ends_at?: string | null;
          hidden?: boolean;
          hidden_reason?: string | null;
          id?: string;
          organizer_id: string;
          poster_url?: string | null;
          slug: string;
          starts_at?: string | null;
          status?: string;
          tickets_close_at?: string | null;
          tickets_open_at?: string | null;
          title: string;
          updated_at?: string;
          venue?: string | null;
          venue_lat?: number | null;
          venue_lng?: number | null;
        };
        Update: {
          about?: string | null;
          cancel_reason?: string | null;
          city?: string | null;
          created_at?: string;
          ends_at?: string | null;
          hidden?: boolean;
          hidden_reason?: string | null;
          id?: string;
          organizer_id?: string;
          poster_url?: string | null;
          slug?: string;
          starts_at?: string | null;
          status?: string;
          tickets_close_at?: string | null;
          tickets_open_at?: string | null;
          title?: string;
          updated_at?: string;
          venue?: string | null;
          venue_lat?: number | null;
          venue_lng?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "events_organizer_id_fkey";
            columns: ["organizer_id"];
            isOneToOne: false;
            referencedRelation: "organizers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "events_organizer_id_fkey";
            columns: ["organizer_id"];
            isOneToOne: false;
            referencedRelation: "public_organizers";
            referencedColumns: ["id"];
          },
        ];
      };
      join_attempts: {
        Row: {
          created_at: string;
          id: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      leads: {
        Row: {
          city: string;
          created_at: string;
          event_type: string;
          expected_date: string | null;
          id: string;
          message: string;
          name: string;
          organization: string;
          phone: string;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          city: string;
          created_at?: string;
          event_type: string;
          expected_date?: string | null;
          id?: string;
          message?: string;
          name: string;
          organization?: string;
          phone: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          city?: string;
          created_at?: string;
          event_type?: string;
          expected_date?: string | null;
          id?: string;
          message?: string;
          name?: string;
          organization?: string;
          phone?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      live_state: {
        Row: {
          battle_id: string | null;
          category_id: string | null;
          created_at: string;
          entry_id: string | null;
          event_id: string;
          round: number;
          screen: string;
          timer_ends_at: string | null;
          timer_paused_remaining: number | null;
          turn_ends_at: string | null;
          turn_side: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          battle_id?: string | null;
          category_id?: string | null;
          created_at?: string;
          entry_id?: string | null;
          event_id: string;
          round?: number;
          screen?: string;
          timer_ends_at?: string | null;
          timer_paused_remaining?: number | null;
          turn_ends_at?: string | null;
          turn_side?: string | null;
          updated_at?: string;
        };
        Update: {
          battle_id?: string | null;
          category_id?: string | null;
          created_at?: string;
          entry_id?: string | null;
          event_id?: string;
          round?: number;
          screen?: string;
          timer_ends_at?: string | null;
          timer_paused_remaining?: number | null;
          turn_ends_at?: string | null;
          turn_side?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "live_state_battle_id_fkey";
            columns: ["battle_id"];
            isOneToOne: false;
            referencedRelation: "battles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "live_state_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "live_state_entry_id_fkey";
            columns: ["entry_id"];
            isOneToOne: false;
            referencedRelation: "entries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "live_state_entry_id_fkey";
            columns: ["entry_id"];
            isOneToOne: false;
            referencedRelation: "public_entries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "live_state_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: true;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
        ];
      };
      organizers: {
        Row: {
          bank: Json | null;
          city: string;
          created_at: string;
          decided_at: string | null;
          decided_by: string | null;
          decision_reason: string | null;
          id: string;
          name: string;
          owner_id: string;
          phone: string;
          social: string;
          status: string;
          updated_at: string;
          upi_id: string | null;
          upi_qr_url: string | null;
        };
        ComputedFields: never;
        Insert: {
          bank?: Json | null;
          city: string;
          created_at?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          decision_reason?: string | null;
          id?: string;
          name: string;
          owner_id: string;
          phone: string;
          social: string;
          status?: string;
          updated_at?: string;
          upi_id?: string | null;
          upi_qr_url?: string | null;
        };
        Update: {
          bank?: Json | null;
          city?: string;
          created_at?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          decision_reason?: string | null;
          id?: string;
          name?: string;
          owner_id?: string;
          phone?: string;
          social?: string;
          status?: string;
          updated_at?: string;
          upi_id?: string | null;
          upi_qr_url?: string | null;
        };
        Relationships: [];
      };
      payments: {
        Row: {
          amount_paise: number;
          created_at: string;
          entry_id: string;
          id: string;
          proof_path: string;
          reject_reason: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          status: string;
          updated_at: string;
          utr: string;
        };
        ComputedFields: never;
        Insert: {
          amount_paise: number;
          created_at?: string;
          entry_id: string;
          id?: string;
          proof_path: string;
          reject_reason?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: string;
          updated_at?: string;
          utr: string;
        };
        Update: {
          amount_paise?: number;
          created_at?: string;
          entry_id?: string;
          id?: string;
          proof_path?: string;
          reject_reason?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: string;
          updated_at?: string;
          utr?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payments_entry_id_fkey";
            columns: ["entry_id"];
            isOneToOne: false;
            referencedRelation: "entries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_entry_id_fkey";
            columns: ["entry_id"];
            isOneToOne: false;
            referencedRelation: "public_entries";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          banner_url: string | null;
          bio: string | null;
          city: string | null;
          created_at: string;
          handle: string | null;
          hidden: boolean;
          hidden_reason: string | null;
          id: string;
          judge_declared: boolean;
          name: string;
          socials: NonNullable<Json>;
          styles: string[];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          banner_url?: string | null;
          bio?: string | null;
          city?: string | null;
          created_at?: string;
          handle?: string | null;
          hidden?: boolean;
          hidden_reason?: string | null;
          id: string;
          judge_declared?: boolean;
          name: string;
          socials?: NonNullable<Json>;
          styles?: string[];
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          banner_url?: string | null;
          bio?: string | null;
          city?: string | null;
          created_at?: string;
          handle?: string | null;
          hidden?: boolean;
          hidden_reason?: string | null;
          id?: string;
          judge_declared?: boolean;
          name?: string;
          socials?: NonNullable<Json>;
          styles?: string[];
          updated_at?: string;
        };
        Relationships: [];
      };
      scores: {
        Row: {
          client_id: string;
          created_at: string;
          criterion: string;
          entry_id: string;
          id: string;
          judge_id: string;
          stage_id: string;
          updated_at: string;
          value: number;
        };
        ComputedFields: never;
        Insert: {
          client_id: string;
          created_at?: string;
          criterion: string;
          entry_id: string;
          id?: string;
          judge_id: string;
          stage_id: string;
          updated_at?: string;
          value: number;
        };
        Update: {
          client_id?: string;
          created_at?: string;
          criterion?: string;
          entry_id?: string;
          id?: string;
          judge_id?: string;
          stage_id?: string;
          updated_at?: string;
          value?: number;
        };
        Relationships: [
          {
            foreignKeyName: "scores_entry_id_fkey";
            columns: ["entry_id"];
            isOneToOne: false;
            referencedRelation: "entries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "scores_entry_id_fkey";
            columns: ["entry_id"];
            isOneToOne: false;
            referencedRelation: "public_entries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "scores_stage_id_fkey";
            columns: ["stage_id"];
            isOneToOne: false;
            referencedRelation: "stages";
            referencedColumns: ["id"];
          },
        ];
      };
      stage_penalties: {
        Row: {
          created_at: string;
          entry_id: string;
          id: string;
          kind: string;
          points: number;
          set_by: string | null;
          stage_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          entry_id: string;
          id?: string;
          kind: string;
          points: number;
          set_by?: string | null;
          stage_id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          entry_id?: string;
          id?: string;
          kind?: string;
          points?: number;
          set_by?: string | null;
          stage_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "stage_penalties_entry_id_fkey";
            columns: ["entry_id"];
            isOneToOne: false;
            referencedRelation: "entries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "stage_penalties_entry_id_fkey";
            columns: ["entry_id"];
            isOneToOne: false;
            referencedRelation: "public_entries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "stage_penalties_stage_id_fkey";
            columns: ["stage_id"];
            isOneToOne: false;
            referencedRelation: "stages";
            referencedColumns: ["id"];
          },
        ];
      };
      stages: {
        Row: {
          category_id: string;
          created_at: string;
          id: string;
          kind: string;
          position: number;
          size: number | null;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          category_id: string;
          created_at?: string;
          id?: string;
          kind: string;
          position?: number;
          size?: number | null;
          status?: string;
          updated_at?: string;
        };
        Update: {
          category_id?: string;
          created_at?: string;
          id?: string;
          kind?: string;
          position?: number;
          size?: number | null;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "stages_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ];
      };
      ticket_emails: {
        Row: {
          attempts: number;
          claimed_at: string | null;
          created_at: string;
          id: string;
          last_error: string | null;
          send_after: string;
          sent_at: string | null;
          ticket_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          claimed_at?: string | null;
          created_at?: string;
          id?: string;
          last_error?: string | null;
          send_after?: string;
          sent_at?: string | null;
          ticket_id: string;
          updated_at?: string;
        };
        Update: {
          attempts?: number;
          claimed_at?: string | null;
          created_at?: string;
          id?: string;
          last_error?: string | null;
          send_after?: string;
          sent_at?: string | null;
          ticket_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ticket_emails_ticket_id_fkey";
            columns: ["ticket_id"];
            isOneToOne: true;
            referencedRelation: "tickets";
            referencedColumns: ["id"];
          },
        ];
      };
      tickets: {
        Row: {
          checked_in_at: string | null;
          checked_in_by: string | null;
          created_at: string;
          entry_id: string;
          id: string;
          token_hash: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          checked_in_at?: string | null;
          checked_in_by?: string | null;
          created_at?: string;
          entry_id: string;
          id?: string;
          token_hash: string;
          updated_at?: string;
        };
        Update: {
          checked_in_at?: string | null;
          checked_in_by?: string | null;
          created_at?: string;
          entry_id?: string;
          id?: string;
          token_hash?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tickets_entry_id_fkey";
            columns: ["entry_id"];
            isOneToOne: true;
            referencedRelation: "entries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tickets_entry_id_fkey";
            columns: ["entry_id"];
            isOneToOne: true;
            referencedRelation: "public_entries";
            referencedColumns: ["id"];
          },
        ];
      };
      user_roles: {
        Row: {
          created_at: string;
          id: string;
          role: string;
          updated_at: string;
          user_id: string;
          verified: boolean;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          role: string;
          updated_at?: string;
          user_id: string;
          verified?: boolean;
        };
        Update: {
          created_at?: string;
          id?: string;
          role?: string;
          updated_at?: string;
          user_id?: string;
          verified?: boolean;
        };
        Relationships: [];
      };
      votes: {
        Row: {
          battle_id: string;
          choice: string;
          client_id: string;
          created_at: string;
          id: string;
          judge_id: string;
          round: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          battle_id: string;
          choice: string;
          client_id: string;
          created_at?: string;
          id?: string;
          judge_id: string;
          round: number;
          updated_at?: string;
        };
        Update: {
          battle_id?: string;
          choice?: string;
          client_id?: string;
          created_at?: string;
          id?: string;
          judge_id?: string;
          round?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "votes_battle_id_fkey";
            columns: ["battle_id"];
            isOneToOne: false;
            referencedRelation: "battles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      public_artists: {
        Row: {
          user_id: string;
          verified: boolean;
        };
        ComputedFields: never;
        Relationships: [];
      };
      public_entries: {
        Row: {
          category_id: string;
          crew_slug: string | null;
          handle: string | null;
          id: string;
          name: string | null;
          status: string;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "entries_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ];
      };
      public_event_judges: {
        Row: {
          event_id: string;
          handle: string | null;
          name: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "event_staff_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
        ];
      };
      public_organizers: {
        Row: {
          city: string;
          id: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          city?: string | null;
          id?: string | null;
          name?: string | null;
        };
        Update: {
          city?: string | null;
          id?: string | null;
          name?: string | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      accept_crew_invite: { Args: { p_crew: string }; Returns: undefined };
      admin_decide_organizer: {
        Args: { p_organizer: string; p_reason?: string; p_status: string };
        Returns: undefined;
      };
      admin_set_artist_verified: {
        Args: { p_user: string; p_verified: boolean };
        Returns: undefined;
      };
      admin_set_hidden: {
        Args: { p_hidden: boolean; p_id: string; p_kind: string; p_reason?: string };
        Returns: undefined;
      };
      approve_payment: {
        Args: { p_payment: string; p_ticket: string; p_token_hash: string };
        Returns: string;
      };
      battle_progress: { Args: { p_battle: string }; Returns: Json };
      become_artist: { Args: { p_phone: string }; Returns: undefined };
      call_next_audition: { Args: { p_stage: string }; Returns: string };
      cancel_entry: { Args: { p_entry: string }; Returns: undefined };
      category_results: {
        Args: { p_category: string };
        Returns: {
          entry_id: string;
          judges: Json;
          mode: string;
          name: string;
          place: number;
          tied: boolean;
          total: number;
        }[];
      };
      category_seats_taken: {
        Args: Record<PropertyKey, never>;
        Returns: {
          category_id: string;
          taken: number;
        }[];
      };
      check_in: { Args: { p_event: string; p_token_hash: string }; Returns: Json };
      claim_invites: { Args: Record<PropertyKey, never>; Returns: number };
      claim_ticket_emails: { Args: { p_limit?: number }; Returns: Json };
      close_round: { Args: { p_battle: string }; Returns: undefined };
      compute_audition_result: {
        Args: { p_stage: string };
        Returns: {
          entry_id: string;
          name: string;
          outcome: string;
          place: number;
          score: number;
        }[];
      };
      compute_stage_ranking: {
        Args: { p_stage: string };
        Returns: {
          average: number;
          entry_id: string;
          name: string;
          penalty: number;
          place: number;
          tied: boolean;
          total: number;
        }[];
      };
      decide_battle: { Args: { p_battle: string; p_winner: string }; Returns: undefined };
      ensure_stage: { Args: { p_category: string }; Returns: string };
      finish_ticket_email: { Args: { p_error?: string; p_id: string }; Returns: undefined };
      gate_list: {
        Args: { p_event: string };
        Returns: {
          category: string;
          category_id: string;
          checked_in_at: string;
          entry_no: number;
          name: string;
          token_hash: string;
        }[];
      };
      invite_crew_member: { Args: { p_crew: string; p_email: string }; Returns: string };
      issue_free_ticket: {
        Args: { p_entry: string; p_ticket: string; p_token_hash: string };
        Returns: string;
      };
      join_event_as_judge: { Args: { p_code: string }; Returns: string };
      mark_absent: { Args: { p_entry: string }; Returns: undefined };
      mark_no_show: { Args: { p_entry: string }; Returns: undefined };
      my_ticket: { Args: { p_entry: string }; Returns: string };
      next_round: { Args: { p_battle: string }; Returns: number };
      payment_details: { Args: { p_category: string }; Returns: Json };
      platform_counts: { Args: Record<PropertyKey, never>; Returns: Json };
      register_entries: { Args: { p_categories: string[] }; Returns: string };
      register_entry: {
        Args: { p_category: string; p_crew?: string; p_roster?: string[] };
        Returns: string;
      };
      reinstate_absent: { Args: { p_entry: string }; Returns: undefined };
      reject_payment: { Args: { p_payment: string; p_reason: string }; Returns: undefined };
      save_my_contact: {
        Args: { p_city: string; p_name: string; p_phone: string };
        Returns: undefined;
      };
      seed_bracket: { Args: { p_entries: string[]; p_stage: string }; Returns: undefined };
      set_artist_phone: { Args: { p_phone: string }; Returns: undefined };
      set_event_code: { Args: { p_event: string }; Returns: string };
      set_live_state: { Args: { p_event: string; p_patch: Json }; Returns: undefined };
      set_penalty: {
        Args: { p_entry: string; p_kind: string; p_points: number; p_stage: string };
        Returns: undefined;
      };
      set_stage_status: { Args: { p_stage: string; p_status: string }; Returns: undefined };
      stage_progress: { Args: { p_stage: string }; Returns: Json };
      stage_queue: {
        Args: { p_stage: string };
        Returns: {
          entry_id: string;
          entry_no: number;
          name: string;
          queue_position: number;
          queue_status: string;
        }[];
      };
      stage_sheets: {
        Args: { p_stage: string };
        Returns: {
          dropped: boolean;
          entry_id: string;
          judge: string;
          judge_id: string;
          total: number;
        }[];
      };
      start_battle: { Args: { p_battle: string }; Returns: undefined };
      submit_audition_decision: {
        Args: { p_client_id: string; p_decision: Json; p_entry: string; p_stage: string };
        Returns: Json;
      };
      submit_lead: {
        Args: {
          p_city: string;
          p_event_type: string;
          p_expected_date: string;
          p_message: string;
          p_name: string;
          p_organization: string;
          p_phone: string;
          p_website?: string;
        };
        Returns: undefined;
      };
      submit_payment: {
        Args: { p_entry: string; p_proof_path: string; p_utr: string };
        Returns: string;
      };
      submit_scores: {
        Args: { p_client_id: string; p_entry: string; p_scores: Json; p_stage: string };
        Returns: Json;
      };
      submit_vote: {
        Args: { p_battle: string; p_choice: string; p_client_id: string; p_round: number };
        Returns: Json;
      };
      swap_bracket_entries: {
        Args: { p_entry_a: string; p_entry_b: string; p_stage: string };
        Returns: undefined;
      };
      sync_check_ins: { Args: { p_event: string; p_items: Json }; Returns: Json };
      transfer_captaincy: { Args: { p_crew: string; p_to: string }; Returns: undefined };
      undo_check_in: { Args: { p_event: string; p_token_hash: string }; Returns: undefined };
      undo_payment_decision: { Args: { p_payment: string }; Returns: undefined };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const;
