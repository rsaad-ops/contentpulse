/**
 * Database types for the Supabase client.
 * GENERATED from supabase/migrations by reading the migrated schema.
 * Regenerate after schema changes (or use: npx supabase gen types typescript --project-id <id>).
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      api_usage: {
        Row: {
          id: string;
          user_id: string;
          provider: string;
          operation: string;
          job_id: string | null;
          input_tokens: number | null;
          output_tokens: number | null;
          units: number | null;
          estimated_cost_usd: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          provider: string;
          operation: string;
          job_id?: string | null;
          input_tokens?: number | null;
          output_tokens?: number | null;
          units?: number | null;
          estimated_cost_usd?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          provider?: string;
          operation?: string;
          job_id?: string | null;
          input_tokens?: number | null;
          output_tokens?: number | null;
          units?: number | null;
          estimated_cost_usd?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "api_usage_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "generation_jobs";
            referencedColumns: ["id"];
          },
        ];
      };
      blog_drafts: {
        Row: {
          id: string;
          user_id: string;
          job_id: string | null;
          regenerated_from: string | null;
          topic_group: string | null;
          status: Database["public"]["Enums"]["draft_status"];
          language: Database["public"]["Enums"]["content_language"];
          title: string | null;
          slug: string | null;
          meta_description: string | null;
          focus_keyword: string | null;
          target_keywords: string[];
          trend_source: string | null;
          trend_source_type: Database["public"]["Enums"]["trend_source_type"] | null;
          internal_links: Json;
          content_markdown: string | null;
          content_html: string | null;
          word_count: number | null;
          regeneration_feedback: string | null;
          wp_post_id: number | null;
          wp_edit_link: string | null;
          approved_at: string | null;
          pushed_at: string | null;
          error: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          job_id?: string | null;
          regenerated_from?: string | null;
          topic_group?: string | null;
          status?: Database["public"]["Enums"]["draft_status"];
          language?: Database["public"]["Enums"]["content_language"];
          title?: string | null;
          slug?: string | null;
          meta_description?: string | null;
          focus_keyword?: string | null;
          target_keywords?: string[];
          trend_source?: string | null;
          trend_source_type?: Database["public"]["Enums"]["trend_source_type"] | null;
          internal_links?: Json;
          content_markdown?: string | null;
          content_html?: string | null;
          word_count?: number | null;
          regeneration_feedback?: string | null;
          wp_post_id?: number | null;
          wp_edit_link?: string | null;
          approved_at?: string | null;
          pushed_at?: string | null;
          error?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          job_id?: string | null;
          regenerated_from?: string | null;
          topic_group?: string | null;
          status?: Database["public"]["Enums"]["draft_status"];
          language?: Database["public"]["Enums"]["content_language"];
          title?: string | null;
          slug?: string | null;
          meta_description?: string | null;
          focus_keyword?: string | null;
          target_keywords?: string[];
          trend_source?: string | null;
          trend_source_type?: Database["public"]["Enums"]["trend_source_type"] | null;
          internal_links?: Json;
          content_markdown?: string | null;
          content_html?: string | null;
          word_count?: number | null;
          regeneration_feedback?: string | null;
          wp_post_id?: number | null;
          wp_edit_link?: string | null;
          approved_at?: string | null;
          pushed_at?: string | null;
          error?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "blog_drafts_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "generation_jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "blog_drafts_regenerated_from_fkey";
            columns: ["regenerated_from"];
            isOneToOne: false;
            referencedRelation: "blog_drafts";
            referencedColumns: ["id"];
          },
        ];
      };
      brand_documents: {
        Row: {
          id: string;
          user_id: string;
          kind: Database["public"]["Enums"]["brand_doc_kind"];
          file_name: string;
          storage_path: string;
          mime_type: string | null;
          size_bytes: number | null;
          extracted_text: string | null;
          status: Database["public"]["Enums"]["processing_status"];
          error: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          kind?: Database["public"]["Enums"]["brand_doc_kind"];
          file_name: string;
          storage_path: string;
          mime_type?: string | null;
          size_bytes?: number | null;
          extracted_text?: string | null;
          status?: Database["public"]["Enums"]["processing_status"];
          error?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          kind?: Database["public"]["Enums"]["brand_doc_kind"];
          file_name?: string;
          storage_path?: string;
          mime_type?: string | null;
          size_bytes?: number | null;
          extracted_text?: string | null;
          status?: Database["public"]["Enums"]["processing_status"];
          error?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      generation_jobs: {
        Row: {
          id: string;
          user_id: string;
          status: Database["public"]["Enums"]["job_status"];
          requested_count: number;
          languages: Database["public"]["Enums"]["content_language"][];
          total_posts: number | null;
          current_step: string | null;
          progress: number;
          completed_count: number;
          inngest_event_id: string | null;
          warnings: string[];
          error: string | null;
          started_at: string | null;
          finished_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          status?: Database["public"]["Enums"]["job_status"];
          requested_count: number;
          languages?: Database["public"]["Enums"]["content_language"][];
          total_posts?: never;
          current_step?: string | null;
          progress?: number;
          completed_count?: number;
          inngest_event_id?: string | null;
          warnings?: string[];
          error?: string | null;
          started_at?: string | null;
          finished_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          status?: Database["public"]["Enums"]["job_status"];
          requested_count?: number;
          languages?: Database["public"]["Enums"]["content_language"][];
          total_posts?: never;
          current_step?: string | null;
          progress?: number;
          completed_count?: number;
          inngest_event_id?: string | null;
          warnings?: string[];
          error?: string | null;
          started_at?: string | null;
          finished_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      integration_secrets: {
        Row: {
          integration_id: string;
          user_id: string;
          encrypted_secret: string;
          token_expires_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          integration_id: string;
          user_id: string;
          encrypted_secret: string;
          token_expires_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          integration_id?: string;
          user_id?: string;
          encrypted_secret?: string;
          token_expires_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "integration_secrets_integration_id_fkey";
            columns: ["integration_id"];
            isOneToOne: false;
            referencedRelation: "integrations";
            referencedColumns: ["id"];
          },
        ];
      };
      integrations: {
        Row: {
          id: string;
          user_id: string;
          type: Database["public"]["Enums"]["integration_type"];
          status: Database["public"]["Enums"]["integration_status"];
          config: Json;
          last_checked_at: string | null;
          last_error: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          type: Database["public"]["Enums"]["integration_type"];
          status?: Database["public"]["Enums"]["integration_status"];
          config?: Json;
          last_checked_at?: string | null;
          last_error?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          type?: Database["public"]["Enums"]["integration_type"];
          status?: Database["public"]["Enums"]["integration_status"];
          config?: Json;
          last_checked_at?: string | null;
          last_error?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      settings: {
        Row: {
          user_id: string;
          company_name: string | null;
          niche: string | null;
          seed_keywords: string[];
          geo: string;
          languages: Database["public"]["Enums"]["content_language"][];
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
          languages?: Database["public"]["Enums"]["content_language"][];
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
        Update: {
          user_id?: string;
          company_name?: string | null;
          niche?: string | null;
          seed_keywords?: string[];
          geo?: string;
          languages?: Database["public"]["Enums"]["content_language"][];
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
        Relationships: [];
      };
      source_pages: {
        Row: {
          id: string;
          user_id: string;
          source_id: string;
          url: string;
          title: string | null;
          summary: string | null;
          published_at: string | null;
          created_at: string;
          updated_at: string;
          excerpt: string | null;
        };
        Insert: {
          id?: string;
          user_id?: string;
          source_id: string;
          url: string;
          title?: string | null;
          summary?: string | null;
          published_at?: string | null;
          created_at?: string;
          updated_at?: string;
          excerpt?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          source_id?: string;
          url?: string;
          title?: string | null;
          summary?: string | null;
          published_at?: string | null;
          created_at?: string;
          updated_at?: string;
          excerpt?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "source_pages_source_id_fkey";
            columns: ["source_id"];
            isOneToOne: false;
            referencedRelation: "sources";
            referencedColumns: ["id"];
          },
        ];
      };
      sources: {
        Row: {
          id: string;
          user_id: string;
          url: string;
          category: Database["public"]["Enums"]["source_category"];
          notes: string | null;
          scrape_status: Database["public"]["Enums"]["scrape_status"];
          scrape_error: string | null;
          last_scraped_at: string | null;
          content_markdown: string | null;
          summary: string | null;
          topics: string[];
          created_at: string;
          updated_at: string;
          name: string | null;
          crawl_job_id: string | null;
          pages_count: number;
        };
        Insert: {
          id?: string;
          user_id?: string;
          url: string;
          category: Database["public"]["Enums"]["source_category"];
          notes?: string | null;
          scrape_status?: Database["public"]["Enums"]["scrape_status"];
          scrape_error?: string | null;
          last_scraped_at?: string | null;
          content_markdown?: string | null;
          summary?: string | null;
          topics?: string[];
          created_at?: string;
          updated_at?: string;
          name?: string | null;
          crawl_job_id?: string | null;
          pages_count?: number;
        };
        Update: {
          id?: string;
          user_id?: string;
          url?: string;
          category?: Database["public"]["Enums"]["source_category"];
          notes?: string | null;
          scrape_status?: Database["public"]["Enums"]["scrape_status"];
          scrape_error?: string | null;
          last_scraped_at?: string | null;
          content_markdown?: string | null;
          summary?: string | null;
          topics?: string[];
          created_at?: string;
          updated_at?: string;
          name?: string | null;
          crawl_job_id?: string | null;
          pages_count?: number;
        };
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
      brand_doc_kind: "brand_guidelines" | "tone_of_voice" | "audience_persona" | "other";
      content_language: "en" | "fr";
      draft_status: "generating" | "pending_approval" | "approved" | "rejected" | "pushed_to_wp" | "failed";
      integration_status: "not_connected" | "connected" | "error";
      integration_type: "google" | "wordpress";
      job_status: "queued" | "running" | "completed" | "failed" | "cancelled";
      processing_status: "pending" | "processing" | "done" | "failed";
      scrape_status: "pending" | "scraping" | "done" | "failed";
      source_category: "existing_website" | "existing_blog" | "competitor" | "industry_publication" | "industry_association";
      trend_source_type: "google_trends" | "industry" | "gsc";
    };
    CompositeTypes: { [_ in never]: never };
  };
};

type PublicSchema = Database["public"];
export type Tables<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"];
export type TablesInsert<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Update"];
export type Enums<T extends keyof PublicSchema["Enums"]> = PublicSchema["Enums"][T];

export type ContentLanguage = Enums<"content_language">;
export type SourceCategory = Enums<"source_category">;
export type SettingsRow = Tables<"settings">;
export type SourceRow = Tables<"sources">;
export type BrandDocumentRow = Tables<"brand_documents">;
export type IntegrationRow = Tables<"integrations">;
