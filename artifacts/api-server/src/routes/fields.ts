import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { fieldsTable, bookingsTable } from "@workspace/db";
import { eq, and, gte, lte, ilike, sql } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

const FilterSchema = z.object({
  location: z.string().optional(),
  date: z.string().optional(),
  startTime: z.string().optional(),
  minPrice: z.coerce.number().optional(),
  maxPrice: z.coerce.number().optional(),
});

router.get("/", async (req, res) => {
  try {
    const filters = FilterSchema.parse(req.query);

    const conditions = [eq(fieldsTable.isActive, true)];

    if (filters.location) {
      conditions.push(ilike(fieldsTable.location, `%${filters.location}%`));
    }
    if (filters.minPrice !== undefined) {
      conditions.push(gte(fieldsTable.pricePerHour, filters.minPrice));
    }
    if (filters.maxPrice !== undefined) {
      conditions.push(lte(fieldsTable.pricePerHour, filters.maxPrice));
    }

    let fields = await db
      .select()
      .from(fieldsTable)
      .where(and(...conditions));

    // Filter by availability if date and startTime provided
    if (filters.date && filters.startTime) {
      const startHour = parseInt(filters.startTime);
      const bookedFieldIds = await db
        .select({ fieldId: bookingsTable.fieldId })
        .from(bookingsTable)
        .where(
          and(
            eq(bookingsTable.date, filters.date),
            sql`${bookingsTable.status} NOT IN ('cancelled', 'no_show')`,
            lte(bookingsTable.startHour, startHour),
            sql`${bookingsTable.end_hour} > ${startHour}`
          )
        );
      const bookedIds = new Set(bookedFieldIds.map((b) => b.fieldId));
      fields = fields.filter((f) => !bookedIds.has(f.id));
    }

    res.json(fields);
  } catch (err) {
    req.log.error(err, "Get fields error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const field = await db
      .select()
      .from(fieldsTable)
      .where(eq(fieldsTable.id, id))
      .limit(1)
      .then((rows) => rows[0]);

    if (!field) {
      res.status(404).json({ error: "Field not found" });
      return;
    }

    res.json(field);
  } catch (err) {
    req.log.error(err, "Get field error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/:id/availability", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const date = req.query.date as string;

    if (!date) {
      res.status(400).json({ error: "Date is required" });
      return;
    }

    const field = await db
      .select()
      .from(fieldsTable)
      .where(eq(fieldsTable.id, id))
      .limit(1)
      .then((rows) => rows[0]);

    if (!field) {
      res.status(404).json({ error: "Field not found" });
      return;
    }

    // Get all bookings for this field on this date
    const existingBookings = await db
      .select({
        startHour: bookingsTable.startHour,
        endHour: bookingsTable.endHour,
      })
      .from(bookingsTable)
      .where(
        and(
          eq(bookingsTable.fieldId, id),
          eq(bookingsTable.date, date),
          sql`${bookingsTable.status} NOT IN ('cancelled', 'no_show')`
        )
      );

    // Build booked hours set
    const bookedHours = new Set<number>();
    for (const booking of existingBookings) {
      for (let h = booking.startHour; h < booking.endHour; h++) {
        bookedHours.add(h);
      }
    }

    // Check if date is in the past
    const now = new Date();
    const selectedDate = new Date(date);
    const isPastDate = selectedDate < new Date(now.getFullYear(), now.getMonth(), now.getDate());

    // Build availability slots
    const slots = [];
    for (let hour = field.availableFrom; hour < field.availableTo; hour++) {
      const isPastHour = isPastDate || 
        (selectedDate.toDateString() === now.toDateString() && hour <= now.getHours());
      slots.push({
        hour,
        available: !bookedHours.has(hour) && !isPastHour,
      });
    }

    res.json(slots);
  } catch (err) {
    req.log.error(err, "Get availability error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
