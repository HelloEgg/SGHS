import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { StoredNewsPhoto } from "@/lib/news-photos";

export const newsArticles = sqliteTable(
  "news_articles",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    category: text("category").notNull(),
    summary: text("summary").notNull(),
    body: text("body").notNull(),
    publishedAt: text("published_at").notNull(),
    photos: text("photos", { mode: "json" }).$type<StoredNewsPhoto[]>(),
    publishHash: text("publish_hash"),
    revision: integer("revision").notNull().default(1),
    deleted: integer("deleted", { mode: "boolean" }).notNull().default(false),
    lastChange: text("last_change"),
    cleanup: text("cleanup", { mode: "json" }).$type<string[]>(),
  },
  (table) => [index("news_date_idx").on(table.publishedAt)],
);

export const contacts = sqliteTable(
  "contacts",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    status: text("status", { enum: ["open", "closed"] })
      .notNull()
      .default("open"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("contact_date_idx").on(table.createdAt)],
);

export const donations = sqliteTable(
  "donations",
  {
    id: text("id").primaryKey(),
    requestId: text("request_id").notNull().unique(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    amount: integer("amount").notNull(),
    method: text("method", { enum: ["pledge", "card"] }).notNull(),
    status: text("status", { enum: ["pledged", "pending", "paid"] }).notNull(),
    paymentKey: text("payment_key").unique(),
    createdAt: text("created_at").notNull(),
    paidAt: text("paid_at"),
  },
  (table) => [index("donation_date_idx").on(table.createdAt)],
);

// The key is a digest of the actor and action. Raw IP addresses are never stored.
export const requestQuotas = sqliteTable(
  "request_quotas",
  {
    key: text("key").primaryKey(),
    windowStart: integer("window_start").notNull(),
    count: integer("count").notNull(),
  },
  (table) => [index("quota_window_idx").on(table.windowStart)],
);
