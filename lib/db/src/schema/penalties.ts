import { pgTable, serial, integer, doublePrecision, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";
import { bookingsTable } from "./bookings";

export const penaltyStatusEnum = ["unpaid", "paid"] as const;
export type PenaltyStatus = typeof penaltyStatusEnum[number];

export const penaltiesTable = pgTable("penalties", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id),
  bookingId: integer("booking_id").notNull().references(() => bookingsTable.id),
  amount: doublePrecision("amount").notNull(),
  status: text("status").notNull().default("unpaid").$type<PenaltyStatus>(),
  paidAt: timestamp("paid_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertPenaltySchema = createInsertSchema(penaltiesTable).omit({ id: true, createdAt: true });
export type InsertPenalty = z.infer<typeof insertPenaltySchema>;
export type Penalty = typeof penaltiesTable.$inferSelect;
