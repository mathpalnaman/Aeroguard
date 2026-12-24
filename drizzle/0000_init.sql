CREATE TYPE "public"."gear_type" AS ENUM('drone', 'battery');--> statement-breakpoint
CREATE TABLE "flights" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"team_id" uuid NOT NULL,
	"pilot_id" uuid NOT NULL,
	"drone_id" uuid NOT NULL,
	"battery_id" uuid NOT NULL,
	"checks" jsonb NOT NULL,
	"flown_on" date NOT NULL,
	"site" text,
	"minutes" integer,
	"notes" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "flights_logged" CHECK (("flights"."minutes" is null) = ("flights"."site" is null) and ("flights"."minutes" is null or "flights"."minutes" > 0))
);
--> statement-breakpoint
CREATE TABLE "gear" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"team_id" uuid NOT NULL,
	"type" "gear_type" NOT NULL,
	"name" text NOT NULL,
	"model" text DEFAULT '' NOT NULL,
	"serial" text DEFAULT '' NOT NULL,
	"base_usage" integer DEFAULT 0 NOT NULL,
	"grounded_reason" text,
	"retired_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "gear_id_team" UNIQUE("id","team_id")
);
--> statement-breakpoint
CREATE TABLE "gear_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"team_id" uuid NOT NULL,
	"gear_id" uuid NOT NULL,
	"by_id" uuid NOT NULL,
	"event" text NOT NULL,
	"note" text NOT NULL,
	"on_date" date NOT NULL,
	"at_usage" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rate_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"hits" integer NOT NULL,
	"reset_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "service_rules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"team_id" uuid NOT NULL,
	"gear_id" uuid NOT NULL,
	"title" text NOT NULL,
	"kind" text NOT NULL,
	"every" integer NOT NULL,
	"last_usage" integer NOT NULL,
	"last_on" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "service_rules_every" CHECK ("service_rules"."every" > 0)
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "teams" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"time_zone" text NOT NULL,
	"invite_code" text NOT NULL,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "teams_invite_code_unique" UNIQUE("invite_code")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"team_id" uuid NOT NULL,
	"name" text NOT NULL,
	"email" text,
	"password_hash" text,
	"role" text NOT NULL,
	"removed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email"),
	CONSTRAINT "users_id_team" UNIQUE("id","team_id")
);
--> statement-breakpoint
ALTER TABLE "flights" ADD CONSTRAINT "flights_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flights" ADD CONSTRAINT "flights_pilot_id_team_id_users_id_team_id_fk" FOREIGN KEY ("pilot_id","team_id") REFERENCES "public"."users"("id","team_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flights" ADD CONSTRAINT "flights_drone_id_team_id_gear_id_team_id_fk" FOREIGN KEY ("drone_id","team_id") REFERENCES "public"."gear"("id","team_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flights" ADD CONSTRAINT "flights_battery_id_team_id_gear_id_team_id_fk" FOREIGN KEY ("battery_id","team_id") REFERENCES "public"."gear"("id","team_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gear" ADD CONSTRAINT "gear_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gear_log" ADD CONSTRAINT "gear_log_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gear_log" ADD CONSTRAINT "gear_log_gear_id_team_id_gear_id_team_id_fk" FOREIGN KEY ("gear_id","team_id") REFERENCES "public"."gear"("id","team_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gear_log" ADD CONSTRAINT "gear_log_by_id_team_id_users_id_team_id_fk" FOREIGN KEY ("by_id","team_id") REFERENCES "public"."users"("id","team_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_rules" ADD CONSTRAINT "service_rules_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_rules" ADD CONSTRAINT "service_rules_gear_id_team_id_gear_id_team_id_fk" FOREIGN KEY ("gear_id","team_id") REFERENCES "public"."gear"("id","team_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "flights_team_date" ON "flights" USING btree ("team_id","flown_on");--> statement-breakpoint
CREATE INDEX "flights_drone" ON "flights" USING btree ("drone_id");--> statement-breakpoint
CREATE INDEX "flights_battery" ON "flights" USING btree ("battery_id");--> statement-breakpoint
CREATE UNIQUE INDEX "flights_drone_open" ON "flights" USING btree ("drone_id") WHERE "flights"."minutes" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "flights_battery_open" ON "flights" USING btree ("battery_id") WHERE "flights"."minutes" is null;--> statement-breakpoint
CREATE INDEX "gear_team" ON "gear" USING btree ("team_id");--> statement-breakpoint
CREATE INDEX "gear_log_gear" ON "gear_log" USING btree ("gear_id");--> statement-breakpoint
CREATE INDEX "service_rules_gear" ON "service_rules" USING btree ("gear_id");--> statement-breakpoint
CREATE INDEX "sessions_user" ON "sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "users_team" ON "users" USING btree ("team_id");