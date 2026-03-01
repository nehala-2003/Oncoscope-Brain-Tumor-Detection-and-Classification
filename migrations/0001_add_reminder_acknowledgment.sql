-- Add acknowledged and acknowledgedAt columns to health_reminders table
ALTER TABLE "health_reminders" ADD COLUMN "acknowledged" boolean DEFAULT false;
ALTER TABLE "health_reminders" ADD COLUMN "acknowledged_at" timestamp;
