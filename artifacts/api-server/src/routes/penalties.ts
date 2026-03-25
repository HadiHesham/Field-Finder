import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { penaltiesTable, bookingsTable, fieldsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireUserAuth } from "../middlewares/requireAuth";

const router: IRouter = Router();

router.get("/", requireUserAuth, async (req, res) => {
  try {
    const userId = req.user!.id;

    const penalties = await db
      .select({
        id: penaltiesTable.id,
        userId: penaltiesTable.userId,
        bookingId: penaltiesTable.bookingId,
        amount: penaltiesTable.amount,
        status: penaltiesTable.status,
        paidAt: penaltiesTable.paidAt,
        createdAt: penaltiesTable.createdAt,
        booking: {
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
        },
      })
      .from(penaltiesTable)
      .innerJoin(bookingsTable, eq(penaltiesTable.bookingId, bookingsTable.id))
      .innerJoin(fieldsTable, eq(bookingsTable.fieldId, fieldsTable.id))
      .where(eq(penaltiesTable.userId, userId))
      .orderBy(penaltiesTable.createdAt);

    res.json(penalties);
  } catch (err) {
    req.log.error(err, "Get penalties error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/:id/pay", requireUserAuth, async (req, res) => {
  try {
    const penaltyId = parseInt(req.params.id);
    const userId = req.user!.id;

    const penalty = await db
      .select()
      .from(penaltiesTable)
      .where(and(eq(penaltiesTable.id, penaltyId), eq(penaltiesTable.userId, userId)))
      .limit(1)
      .then((rows) => rows[0]);

    if (!penalty) {
      res.status(404).json({ error: "Penalty not found" });
      return;
    }

    if (penalty.status === "paid") {
      res.status(400).json({ error: "Penalty already paid" });
      return;
    }

    // Simulate online payment - in production this would integrate with Stripe etc.
    const [updated] = await db
      .update(penaltiesTable)
      .set({ status: "paid", paidAt: new Date() })
      .where(eq(penaltiesTable.id, penaltyId))
      .returning();

    res.json(updated);
  } catch (err) {
    req.log.error(err, "Pay penalty error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
