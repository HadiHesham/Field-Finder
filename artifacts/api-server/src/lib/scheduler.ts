import { db } from "@workspace/db";
import { bookingsTable, penaltiesTable, usersTable, notificationsTable } from "@workspace/db";
import { eq, and, sql, lt } from "drizzle-orm";
import { logger } from "./logger";
import Expo from "expo-server-sdk";

const expo = new Expo();

async function sendPushNotification(
  pushToken: string | null | undefined,
  title: string,
  body: string
) {
  if (!pushToken || !Expo.isExpoPushToken(pushToken)) return;

  try {
    const messages = [{ to: pushToken, title, body, sound: "default" as const }];
    const chunks = expo.chunkPushNotifications(messages);
    for (const chunk of chunks) {
      await expo.sendPushNotificationsAsync(chunk);
    }
  } catch (err) {
    logger.error(err, "Failed to send push notification");
  }
}

export async function processBookings() {
  const now = new Date();
  
  try {
    // Get all pending bookings
    const pendingBookings = await db
      .select({
        id: bookingsTable.id,
        userId: bookingsTable.userId,
        date: bookingsTable.date,
        startHour: bookingsTable.startHour,
        totalPrice: bookingsTable.totalPrice,
        status: bookingsTable.status,
        pushToken: usersTable.pushToken,
      })
      .from(bookingsTable)
      .innerJoin(usersTable, eq(bookingsTable.userId, usersTable.id))
      .where(sql`${bookingsTable.status} IN ('pending', 'confirmed')`);

    for (const booking of pendingBookings) {
      const bookingDateTime = new Date(`${booking.date}T${String(booking.startHour).padStart(2, "0")}:00:00`);
      const minutesUntilStart = (bookingDateTime.getTime() - now.getTime()) / (1000 * 60);

      // Mark as no_show if pending and time has passed
      if (booking.status === "pending" && minutesUntilStart < -15) {
        logger.info({ bookingId: booking.id }, "Marking booking as no_show");
        
        await db
          .update(bookingsTable)
          .set({ status: "no_show", updatedAt: new Date() })
          .where(eq(bookingsTable.id, booking.id));

        // Create penalty
        await db
          .insert(penaltiesTable)
          .values({
            userId: booking.userId,
            bookingId: booking.id,
            amount: booking.totalPrice,
            status: "unpaid",
          })
          .onConflictDoNothing();

        // Notify
        await sendPushNotification(
          booking.pushToken,
          "No-Show Penalty",
          `You did not confirm your booking. A penalty of $${booking.totalPrice.toFixed(2)} has been charged.`
        );
      }

      // Mark confirmed booking as completed if time has passed
      if (booking.status === "confirmed" && minutesUntilStart < -60) {
        await db
          .update(bookingsTable)
          .set({ status: "completed", updatedAt: new Date() })
          .where(eq(bookingsTable.id, booking.id));
      }

      // Send 1-hour reminder
      if (minutesUntilStart <= 60 && minutesUntilStart > 55 && booking.status === "pending") {
        await sendPushNotification(
          booking.pushToken,
          "Booking Reminder",
          `Your booking starts in 1 hour. Don't forget to confirm your attendance!`
        );
      }

      // Send 15-minute confirm reminder
      if (minutesUntilStart <= 15 && minutesUntilStart > 10 && booking.status === "pending") {
        await sendPushNotification(
          booking.pushToken,
          "Confirm Your Booking Now!",
          `Your booking starts in 15 minutes. Confirm now to avoid a penalty!`
        );
      }
    }
  } catch (err) {
    logger.error(err, "Scheduler error");
  }
}

export function startScheduler() {
  logger.info("Starting booking scheduler");
  // Run every 5 minutes
  setInterval(processBookings, 5 * 60 * 1000);
  // Run immediately on start
  processBookings();
}
