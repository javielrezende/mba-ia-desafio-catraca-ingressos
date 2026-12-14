CREATE TABLE "tickets" (
	"id" text PRIMARY KEY NOT NULL,
	"code" char(8) NOT NULL,
	"event_id" text NOT NULL,
	"channel" text NOT NULL,
	"buyer_user_id" text,
	"buyer_email" varchar(254) NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"price_cents" integer NOT NULL,
	"card_last4" char(4) NOT NULL,
	"gateway_outcome" text NOT NULL,
	"gateway_due_at" timestamp with time zone NOT NULL,
	"purchased_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone,
	CONSTRAINT "tickets_channel_check" CHECK ("tickets"."channel" IN ('storefront','api')),
	CONSTRAINT "tickets_status_check" CHECK ("tickets"."status" IN ('pending','confirmed','declined','cancelled','refunded')),
	CONSTRAINT "tickets_buyer_check" CHECK (("tickets"."channel" = 'storefront') = ("tickets"."buyer_user_id" IS NOT NULL)),
	CONSTRAINT "tickets_price_check" CHECK ("tickets"."price_cents" > 0),
	CONSTRAINT "tickets_outcome_check" CHECK ("tickets"."gateway_outcome" IN ('approve','decline'))
);
--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_buyer_user_id_fkey" FOREIGN KEY ("buyer_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "tickets_code_key" ON "tickets" USING btree ("code");--> statement-breakpoint
CREATE INDEX "tickets_event_idx" ON "tickets" USING btree ("event_id","status");--> statement-breakpoint
CREATE INDEX "tickets_buyer_idx" ON "tickets" USING btree ("buyer_user_id","purchased_at");--> statement-breakpoint
CREATE INDEX "tickets_pending_due_idx" ON "tickets" USING btree ("gateway_due_at") WHERE "tickets"."status" = 'pending';