import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { bookingsTable, fieldsTable, penaltiesTable, usersTable } from "@workspace/db";
import { eq, and, sql, inArray } from "drizzle-orm";
import { requireUserAuth } from "../middlewares/requireAuth";
import { z } from "zod";

const router: IRouter = Router();

const CreateBookingSchema = z.object({
  fieldId: z.number().int().positive(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startHour: z.number().int().min(0).max(23),
  durationHours: z.number().int().min(1).max(8),
});

async function hasUnpaidPenalties(userId: number): Promise<boolean> {
  const unpaid = await db
    .select({ id: penaltiesTable.id })
    .from(penaltiesTable)
    .where(and(eq(penaltiesTable.userId, userId), eq(penaltiesTable.status, "unpaid")))
    .limit(1);
  return unpaid.length > 0;
}

router.get("/", requireUserAuth, async (req, res) => {
  try {
    const userId = req.user!.id;
    const status = req.query.status as string | undefined;

    const conditions = [eq(bookingsTable.userId, userId)];
    if (status) {
      conditions.push(sql`${bookingsTable.status} = ${status}`);
    }

    const bookings = await db
      .select({
        id: bookingsTable.id,
        userId: bookingsTable.userId,
        fieldId: bookingsTable.fieldId,
        date: bookingsTable.date,
        startHour: bookingsTable.startHour,
        endHour: bookingsTable.endHour,
        durationHours: bookingsTable.durationHours,
        totalPrice: bookingsTable.totalPrice,
        status: bookingsTable.status,
        confirmedAt: bookingsTable.confirmedAt,
        createdAt: bookingsTable.createdAt,
        field: {
          id: fieldsTable.id,
          name: fieldsTable.name,
          location: fieldsTable.location,
          pricePerHour: fieldsTable.pricePerHour,
          latitude: fieldsTable.latitude,
          longitude: fieldsTable.longitude,
          images: fieldsTable.images,
          description: fieldsTable.description,
          availableFrom: fieldsTable.availableFrom,
          availableTo: fieldsTable.availableTo,
          isActive: fieldsTable.isActive,
          createdAt: fieldsTable.createdAt,
        },
      })
      .from(bookingsTable)
      .innerJoin(fieldsTable, eq(bookingsTable.fieldId, fieldsTable.id))
      .where(and(...conditions))
      .orderBy(sql`${bookingsTable.date} DESC, ${bookingsTable.startHour} DESC`);

    res.json(bookings);
  } catch (err) {
    req.log.error(err, "Get bookings error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/", requireUserAuth, async (req, res) => {
  try {
    const userId = req.user!.id;
    const body = CreateBookingSchema.parse(req.body);

    // Check unpaid penalties
    if (await hasUnpaidPenalties(userId)) {
      res.status(400).json({ error: "You have unpaid penalties. Please pay them before making new bookings." });
      return;
    }

    // Get the field
    const field = await db
      .select()
      .from(fieldsTable)
      .where(eq(fieldsTable.id, body.fieldId))
      .limit(1)
      .then((rows) => rows[0]);

    if (!field || !field.isActive) {
      res.status(404).json({ error: "Field not found or not available" });
      return;
    }

    const endHour = body.startHour + body.durationHours;

    // Validate hours
    if (body.startHour < field.availableFrom || endHour > field.availableTo) {
      res.status(400).json({ error: `Field is available from ${field.availableFrom}:00 to ${field.availableTo}:00` });
      return;
    }

    // Check for past dates
    const now = new Date();
    const bookingDate = new Date(body.date);
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (bookingDate < today) {
      res.status(400).json({ error: "Cannot book past dates" });
      return;
    }
    if (bookingDate.toDateString() === today.toDateString() && body.startHour <= now.getHours()) {
      res.status(400).json({ error: "Cannot book past time slots" });
      return;
    }

    // Check for overlapping bookings
    const existing = await db
      .select({ id: bookingsTable.id })
      .from(bookingsTable)
      .where(
        and(
          eq(bookingsTable.fieldId, body.fieldId),
          eq(bookingsTable.date, body.date),
          sql`${bookingsTable.status} NOT IN ('cancelled', 'no_show')`,
          sql`${bookingsTable.start_hour} < ${endHour} AND ${bookingsTable.end_hour} > ${body.startHour}`
        )
      );

    if (existing.length > 0) {
      res.status(400).json({ error: "This time slot is already booked" });
      return;
    }

    const totalPrice = field.pricePerHour * body.durationHours;

    const [booking] = await db
      .insert(bookingsTable)
      .values({
        userId,
        fieldId: body.fieldId,
        date: body.date,
        startHour: body.startHour,
        endHour,
        durationHours: body.durationHours,
        totalPrice,
        status: "pending",
      })
      .returning();

    res.status(201).json(booking);
  } catch (err) {
    req.log.error(err, "Create booking error");
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors[0].message });
      return;
    }
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/:id", requireUserAuth, async (req, res) => {
  try {
    const bookingId = parseInt(req.params.id);
    const userId = req.user!.id;

    const results = await db
      .select({
        id: bookingsTable.id,
        userId: bookingsTable.userId,
        fieldId: bookingsTable.fieldId,
        date: bookingsTable.date,
        startHour: bookingsTable.startHour,
        endHour: bookingsTable.endHour,
        durationHours: bookingsTable.durationHours,
        totalPrice: bookingsTable.totalPrice,
        status: bookingsTable.status,
        confirmedAt: bookingsTable.confirmedAt,
        createdAt: bookingsTable.createdAt,
        field: {
          id: fieldsTable.id,
          name: fieldsTable.name,
          location: fieldsTable.location,
          pricePerHour: fieldsTable.pricePerHour,
          latitude: fieldsTable.latitude,
          longitude: fieldsTable.longitude,
          images: fieldsTable.images,
          description: fieldsTable.description,
          availableFrom: fieldsTable.availableFrom,
          availableTo: fieldsTable.availableTo,
          isActive: fieldsTable.isActive,
          createdAt: fieldsTable.createdAt,
        },
      })
      .from(bookingsTable)
      .innerJoin(fieldsTable, eq(bookingsTable.fieldId, fieldsTable.id))
      .where(and(eq(bookingsTable.id, bookingId), eq(bookingsTable.userId, userId)))
      .limit(1);

    if (results.length === 0) {
      res.status(404).json({ error: "Booking not found" });
      return;
    }

    res.json(results[0]);
  } catch (err) {
    req.log.error(err, "Get booking error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/:id/confirm", requireUserAuth, async (req, res) => {
  try {
    const bookingId = parseInt(req.params.id);
    const userId = req.user!.id;

    const booking = await db
      .select()
      .from(bookingsTable)
      .where(and(eq(bookingsTable.id, bookingId), eq(bookingsTable.userId, userId)))
      .limit(1)
      .then((rows) => rows[0]);

    if (!booking) {
      res.status(404).json({ error: "Booking not found" });
      return;
    }

    if (booking.status !== "pending") {
      res.status(400).json({ error: `Cannot confirm a booking with status: ${booking.status}` });
      return;
    }

    // Check if it's too late to confirm (within 15 minutes of start)
    const bookingDateTime = new Date(`${booking.date}T${String(booking.startHour).padStart(2, "0")}:00:00`);
    const now = new Date();
    const minutesUntilStart = (bookingDateTime.getTime() - now.getTime()) / (1000 * 60);

    if (minutesUntilStart < 0) {
      res.status(400).json({ error: "Booking time has already passed" });
      return;
    }

    const [updated] = await db
      .update(bookingsTable)
      .set({ status: "confirmed", confirmedAt: new Date(), updatedAt: new Date() })
      .where(eq(bookingsTable.id, bookingId))
      .returning();

    res.json(updated);
  } catch (err) {
    req.log.error(err, "Confirm booking error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/:id/cancel", requireUserAuth, async (req, res) => {
  try {
    const bookingId = parseInt(req.params.id);
    const userId = req.user!.id;

    const booking = await db
      .select()
      .from(bookingsTable)
      .where(and(eq(bookingsTable.id, bookingId), eq(bookingsTable.userId, userId)))
      .limit(1)
      .then((rows) => rows[0]);

    if (!booking) {
      res.status(404).json({ error: "Booking not found" });
      return;
    }

    if (!["pending", "confirmed"].includes(booking.status)) {
      res.status(400).json({ error: `Cannot cancel a booking with status: ${booking.status}` });
      return;
    }

    const [updated] = await db
      .update(bookingsTable)
      .set({ status: "cancelled", updatedAt: new Date() })
      .where(eq(bookingsTable.id, bookingId))
      .returning();

    res.json(updated);
  } catch (err) {
    req.log.error(err, "Cancel booking error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
