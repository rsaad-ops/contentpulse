/**
 * Database types for the Supabase client.
 *
 * Phase 2: hand-written for the tables used so far (settings + the
 * monthly-cap function). In Phase 3, regenerate the full file with:
 *   npx supabase gen types typescript --project-id <id> > src/types/database.ts
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type ContentLanguage = "en" | "fr";

export type Database = {
  public: {
    Tables: {
      settings: {
        Row: {
          user_id: string;
          company_name: string | null;
          niche: string | null;
          seed_keywords: string[];
          geo: string;
          languages: ContentLanguage[];
          brand_guidelines: string | null;
          tone_of_voice: string | null;
          target_audience: string | null;
          target_word_min: number;
          target_word_max: number;
          context_brief: Json | null;
          context_brief_updated_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id?: string;
          company_name?: string | null;
          niche?: string | null;
          seed_keywords?: string[];
          geo?: string;
          languages?: ContentLanguage[];
          brand_guidelines?: string | null;
          tone_of_voice?: string | null;
          target_audience?: string | null;
          target_word_min?: number;
          target_word_max?: number;
          context_brief?: Json | null;
          context_brief_updated_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["settings"]["Insert"]>;
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      blogs_generated_this_month: {
        Args: { p_user_id: string };
        Returns: number;
      };
    };
    Enums: {
      content_language: ContentLanguage;
    };
    CompositeTypes: { [_ in never]: never };
  };
};

export type SettingsRow = Database["public"]["Tables"]["settings"]["Row"];
