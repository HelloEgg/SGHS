import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { Education } from "../lib/member-profile";

export * from "./services";

export const members = sqliteTable(
  "members",
  {
    userId: text("user_id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    cohort: integer("cohort").notNull(),
    education: text("education", { mode: "json" })
      .$type<Education[]>()
      .notNull(),
    job: text("job").notNull(),
    bio: text("bio").notNull(),
    directoryConsent: integer("directory_consent", { mode: "boolean" })
      .notNull()
      .default(false),
    shareEmail: integer("share_email", { mode: "boolean" })
      .notNull()
      .default(false),
    shareEducation: integer("share_education", { mode: "boolean" })
      .notNull()
      .default(false),
    status: text("status", { enum: ["pending", "approved", "rejected"] })
      .notNull()
      .default("pending"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    reviewedAt: text("reviewed_at"),
    reviewedBy: text("reviewed_by"),
  },
  (table) => [
    index("members_review_queue").on(table.status, table.createdAt),
    index("members_directory").on(
      table.status,
      table.directoryConsent,
      table.cohort,
    ),
  ],
);

export type Member = typeof members.$inferSelect;
