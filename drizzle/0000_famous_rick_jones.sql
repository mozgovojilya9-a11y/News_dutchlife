CREATE TYPE "public"."category" AS ENUM('news', 'memes', 'trends');--> statement-breakpoint
CREATE TYPE "public"."script_length" AS ENUM('short', 'normal', 'long');--> statement-breakpoint
CREATE TYPE "public"."script_status" AS ENUM('draft', 'filmed', 'published');--> statement-breakpoint
CREATE TABLE "raw_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"source_id" text NOT NULL,
	"category" "category" NOT NULL,
	"url" text NOT NULL,
	"title" text NOT NULL,
	"excerpt" text NOT NULL,
	"published_at" timestamp with time zone,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	"topic_id" integer,
	"processed" boolean DEFAULT false NOT NULL,
	CONSTRAINT "raw_items_url_unique" UNIQUE("url")
);
--> statement-breakpoint
CREATE TABLE "scripts" (
	"id" serial PRIMARY KEY NOT NULL,
	"topic_id" integer NOT NULL,
	"length" "script_length" NOT NULL,
	"doc" jsonb NOT NULL,
	"status" "script_status" DEFAULT 'draft' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "topics" (
	"id" serial PRIMARY KEY NOT NULL,
	"title_ru" text NOT NULL,
	"summary_ru" text NOT NULL,
	"category" "category" NOT NULL,
	"score" integer NOT NULL,
	"score_reason" text NOT NULL,
	"serious" boolean DEFAULT false NOT NULL,
	"source_urls" text[] DEFAULT '{}' NOT NULL,
	"custom" boolean DEFAULT false NOT NULL,
	"author_note" text,
	"context_text" text,
	"unverified" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "raw_items" ADD CONSTRAINT "raw_items_topic_id_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topics"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scripts" ADD CONSTRAINT "scripts_topic_id_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topics"("id") ON DELETE no action ON UPDATE no action;