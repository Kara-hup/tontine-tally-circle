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
      associations: {
        Row: {
          created_at: string
          id: string
          join_token: string
          name: string
          owner_id: string
          pilot_closed_at: string | null
          pilot_closure_note: string
          pilot_registered_at: string
          pilot_started_at: string | null
          pilot_status: string
          public_tracking_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          join_token?: string
          name: string
          owner_id?: string
          pilot_closed_at?: string | null
          pilot_closure_note?: string
          pilot_registered_at?: string
          pilot_started_at?: string | null
          pilot_status?: string
          public_tracking_enabled?: boolean
        }
        Update: {
          created_at?: string
          id?: string
          join_token?: string
          name?: string
          owner_id?: string
          pilot_closed_at?: string | null
          pilot_closure_note?: string
          pilot_registered_at?: string
          pilot_started_at?: string | null
          pilot_status?: string
          public_tracking_enabled?: boolean
        }
        Relationships: []
      }
      audit_entries: {
        Row: {
          action: string
          actor_id: string | null
          after_data: Json | null
          before_data: Json | null
          created_at: string
          entity: string
          entity_id: string
          id: string
          owner_id: string
          tontine_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          entity: string
          entity_id: string
          id?: string
          owner_id: string
          tontine_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          entity?: string
          entity_id?: string
          id?: string
          owner_id?: string
          tontine_id?: string
        }
        Relationships: []
      }
      contributions: {
        Row: {
          amount: number
          created_at: string
          id: string
          member_id: string
          note: string
          owner_id: string
          paid_at: string
          payment_method: string
          reference: string
          tontine_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          member_id: string
          note?: string
          owner_id?: string
          paid_at?: string
          payment_method?: string
          reference?: string
          tontine_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          member_id?: string
          note?: string
          owner_id?: string
          paid_at?: string
          payment_method?: string
          reference?: string
          tontine_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contributions_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contributions_tontine_id_fkey"
            columns: ["tontine_id"]
            isOneToOne: false
            referencedRelation: "tontines"
            referencedColumns: ["id"]
          },
        ]
      }
      improvements: {
        Row: {
          created_at: string
          details: string
          id: string
          published_at: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string
          id?: string
          published_at?: string
          title: string
        }
        Update: {
          created_at?: string
          details?: string
          id?: string
          published_at?: string
          title?: string
        }
        Relationships: []
      }
      members: {
        Row: {
          association_id: string | null
          created_at: string
          id: string
          name: string
          owner_id: string
          phone: string
          tontine_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          association_id?: string | null
          created_at?: string
          id?: string
          name: string
          owner_id?: string
          phone?: string
          tontine_id: string
          user_id?: string | null
        }
        Update: {
          association_id?: string | null
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
          phone?: string
          tontine_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "members_association_id_fkey"
            columns: ["association_id"]
            isOneToOne: false
            referencedRelation: "associations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "members_tontine_id_fkey"
            columns: ["tontine_id"]
            isOneToOne: false
            referencedRelation: "tontines"
            referencedColumns: ["id"]
          },
        ]
      }
      membership_requests: {
        Row: {
          association_id: string
          created_at: string
          decision_at: string | null
          decision_by: string | null
          display_name: string
          id: string
          phone: string
          status: string
          tontine_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          association_id: string
          created_at?: string
          decision_at?: string | null
          decision_by?: string | null
          display_name: string
          id?: string
          phone?: string
          status?: string
          tontine_id: string
          user_id: string
        }
        Update: {
          association_id?: string
          created_at?: string
          decision_at?: string | null
          decision_by?: string | null
          display_name?: string
          id?: string
          phone?: string
          status?: string
          tontine_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "membership_requests_association_id_fkey"
            columns: ["association_id"]
            isOneToOne: false
            referencedRelation: "associations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membership_requests_tontine_id_fkey"
            columns: ["tontine_id"]
            isOneToOne: false
            referencedRelation: "tontines"
            referencedColumns: ["id"]
          },
        ]
      }
      officer_invitations: {
        Row: {
          created_at: string
          display_name: string
          expires_at: string
          id: string
          owner_id: string
          role: string
          token: string
          tontine_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string
          expires_at?: string
          id?: string
          owner_id?: string
          role: string
          token?: string
          tontine_id: string
        }
        Update: {
          created_at?: string
          display_name?: string
          expires_at?: string
          id?: string
          owner_id?: string
          role?: string
          token?: string
          tontine_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "officer_invitations_tontine_id_fkey"
            columns: ["tontine_id"]
            isOneToOne: false
            referencedRelation: "tontines"
            referencedColumns: ["id"]
          },
        ]
      }
      payouts: {
        Row: {
          amount: number
          created_at: string
          id: string
          member_id: string
          owner_id: string
          paid_at: string | null
          payment_method: string
          reference: string
          scheduled_date: string
          status: string
          tontine_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          member_id: string
          owner_id?: string
          paid_at?: string | null
          payment_method?: string
          reference?: string
          scheduled_date: string
          status?: string
          tontine_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          member_id?: string
          owner_id?: string
          paid_at?: string | null
          payment_method?: string
          reference?: string
          scheduled_date?: string
          status?: string
          tontine_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payouts_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payouts_tontine_id_fkey"
            columns: ["tontine_id"]
            isOneToOne: false
            referencedRelation: "tontines"
            referencedColumns: ["id"]
          },
        ]
      }
      pilot_admin_events: {
        Row: {
          action: string
          admin_id: string
          association_id: string | null
          created_at: string
          details: Json | null
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id: string
          association_id?: string | null
          created_at?: string
          details?: Json | null
          id?: string
        }
        Update: {
          action?: string
          admin_id?: string
          association_id?: string | null
          created_at?: string
          details?: Json | null
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pilot_admin_events_association_id_fkey"
            columns: ["association_id"]
            isOneToOne: false
            referencedRelation: "associations"
            referencedColumns: ["id"]
          },
        ]
      }
      pilot_feedback: {
        Row: {
          admin_response: string
          association_id: string
          author_id: string
          category: string
          created_at: string
          id: string
          message: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_response?: string
          association_id: string
          author_id: string
          category: string
          created_at?: string
          id?: string
          message: string
          status?: string
          updated_at?: string
        }
        Update: {
          admin_response?: string
          association_id?: string
          author_id?: string
          category?: string
          created_at?: string
          id?: string
          message?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pilot_feedback_association_id_fkey"
            columns: ["association_id"]
            isOneToOne: false
            referencedRelation: "associations"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_admins: {
        Row: {
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      satisfaction_ratings: {
        Row: {
          association_id: string
          author_id: string
          comment: string
          created_at: string
          id: string
          rating: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          association_id: string
          author_id: string
          comment?: string
          created_at?: string
          id?: string
          rating: number
          updated_at?: string
        }
        Update: {
          association_id?: string
          author_id?: string
          comment?: string
          created_at?: string
          id?: string
          rating?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "satisfaction_ratings_association_id_fkey"
            columns: ["association_id"]
            isOneToOne: false
            referencedRelation: "associations"
            referencedColumns: ["id"]
          },
        ]
      }
      tontines: {
        Row: {
          amount: number
          association_id: string | null
          auditor: string
          closing_date: string | null
          created_at: string
          currency: string
          deputy_auditor: string
          deputy_responsible: string
          deputy_treasurer: string
          frequency: string
          id: string
          name: string
          owner_id: string
          responsible: string
          share_token: string
          treasurer: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          association_id?: string | null
          auditor?: string
          closing_date?: string | null
          created_at?: string
          currency?: string
          deputy_auditor?: string
          deputy_responsible?: string
          deputy_treasurer?: string
          frequency?: string
          id?: string
          name: string
          owner_id?: string
          responsible?: string
          share_token?: string
          treasurer?: string
        }
        Update: {
          amount?: number
          association_id?: string | null
          auditor?: string
          closing_date?: string | null
          created_at?: string
          currency?: string
          deputy_auditor?: string
          deputy_responsible?: string
          deputy_treasurer?: string
          frequency?: string
          id?: string
          name?: string
          owner_id?: string
          responsible?: string
          share_token?: string
          treasurer?: string
        }
        Relationships: [
          {
            foreignKeyName: "tontines_association_id_fkey"
            columns: ["association_id"]
            isOneToOne: false
            referencedRelation: "associations"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          display_name: string
          id: string
          owner_id: string
          role: string
          tontine_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string
          id?: string
          owner_id: string
          role: string
          tontine_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string
          id?: string
          owner_id?: string
          role?: string
          tontine_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_tontine_id_fkey"
            columns: ["tontine_id"]
            isOneToOne: false
            referencedRelation: "tontines"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_update_association_pilot: {
        Args: {
          _association_id: string
          _closure_note?: string
          _pilot_started_at?: string
          _pilot_status?: string
        }
        Returns: undefined
      }
      admin_update_feedback: {
        Args: { _feedback_id: string; _response?: string; _status: string }
        Returns: undefined
      }
      can_decide_membership: { Args: { _group_id: string }; Returns: boolean }
      decide_membership_request: {
        Args: { _approve: boolean; _request_id: string }
        Returns: string
      }
      get_association_join_info: { Args: { _token: string }; Returns: Json }
      get_pilot_admin_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      get_public_tontine: { Args: { _token: string }; Returns: Json }
      has_association_access: {
        Args: { _association_id: string; _write?: boolean }
        Returns: boolean
      }
      has_tontine_access: {
        Args: { _tontine_id: string; _write?: boolean }
        Returns: boolean
      }
      is_association_manager: { Args: { _id: string }; Returns: boolean }
      is_pilot_participant: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_platform_admin: { Args: { _user_id?: string }; Returns: boolean }
      redeem_officer_invitation: { Args: { _token: string }; Returns: string }
      request_association_membership: {
        Args: {
          _display_name: string
          _phone?: string
          _token: string
          _tontine_id: string
        }
        Returns: string
      }
      rotate_association_join_token: {
        Args: { _association_id: string }
        Returns: string
      }
      rotate_tontine_share_token: { Args: { _id: string }; Returns: string }
      set_association_tracking: {
        Args: { _association_id: string; _enabled: boolean }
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
