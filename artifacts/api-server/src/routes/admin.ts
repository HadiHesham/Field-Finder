import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { adminsTable, fieldsTable, bookingsTable, penaltiesTable, usersTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAdminAuth } from "../middlewares/requireAuth";
import { signToken } from "../lib/auth";
import bcrypt from "bcryptjs";
import { z } from "zod";

const router: IRouter = Router();

const AdminLoginSchema = z.object({
  username: z.string(),
  password: z.string(),
});

const CreateFieldSchema = z.object({
  name: z.string().min(1),
  location: z.string().min(1),
  pricePerHour: z.number().positive(),
  latitude: z.number(),
  longitude: z.number(),
  images: z.array(z.string()).optional().default([]),
  description: z.string().optional(),
  availableFrom: z.number().int().min(0).max(23).optional().default(8),
  availableTo: z.number().int().min(0).max(24).optional().default(22),
  isActive: z.boolean().optional().default(true),
});

router.post("/login", async (req, res) => {
  try {
    const { username, password } = AdminLoginSchema.parse(req.body);

    const admin = await db
      .select()
      .from(adminsTable)
      .where(eq(adminsTable.username, username))
      .limit(1)
      .then((rows) => rows[0]);

    if (!admin) {
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }

    const isValid = await bcrypt.compare(password, admin.password);
    if (!isValid) {
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }

    const token = signToken({ id: admin.id, type: "admin", username: admin.username });

    res.json({
      token,
      admin: {
        id: admin.id,
        username: admin.username,
        name: admin.name,
      },
    });
  } catch (err) {
    req.log.error(err, "Admin login error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/fields", requireAdminAuth, async (req, res) => {
  try {
    const fields = await db.select().from(fieldsTable).orderBy(fieldsTable.id);
    res.json(fields);
  } catch (err) {
    req.log.error(err, "Admin get fields error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/fields", requireAdminAuth, async (req, res) => {
  try {
    const data = CreateFieldSchema.parse(req.body);
    const [field] = await db.insert(fieldsTable).values(data).returning();
    res.status(201).json(field);
  } catch (err) {
    req.log.error(err, "Admin create field error");
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors[0].message });
      return;
    }
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/fields/:id", requireAdminAuth, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const data = CreateFieldSchema.parse(req.body);

    const [field] = await db
      .update(fieldsTable)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(fieldsTable.id, id))
      .returning();

    if (!field) {
      res.status(404).json({ error: "Field not found" });
      return;
    }

    res.json(field);
  } catch (err) {
    req.log.error(err, "Admin update field error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/fields/:id", requireAdminAuth, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.update(fieldsTable).set({ isActive: false, updatedAt: new Date() }).where(eq(fieldsTable.id, id));
    res.json({ success: true, message: "Field deactivated" });
  } catch (err) {
    req.log.error(err, "Admin delete field error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/bookings", requireAdminAuth, async (req, res) => {
  try {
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
        user: {
          id: usersTable.id,
          email: usersTable.email,
          name: usersTable.name,
          avatar: usersTable.avatar,
        },
      })
      .from(bookingsTable)
      .innerJoin(fieldsTable, eq(bookingsTable.fieldId, fieldsTable.id))
      .innerJoin(usersTable, eq(bookingsTable.userId, usersTable.id))
      .orderBy(bookingsTable.createdAt);

    const result = bookings.map((b) => ({
      ...b,
      user: { ...b.user, googleId: null, hasUnpaidPenalties: false, createdAt: null },
    }));

    res.json(result);
  } catch (err) {
    req.log.error(err, "Admin get bookings error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/penalties", requireAdminAuth, async (req, res) => {
  try {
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
        },
        user: {
          id: usersTable.id,
          email: usersTable.email,
          name: usersTable.name,
        },
      })
      .from(penaltiesTable)
      .innerJoin(bookingsTable, eq(penaltiesTable.bookingId, bookingsTable.id))
      .innerJoin(usersTable, eq(penaltiesTable.userId, usersTable.id))
      .orderBy(penaltiesTable.createdAt);

    res.json(
      penalties.map((p) => ({
        ...p,
        user: { ...p.user, googleId: null, hasUnpaidPenalties: false, avatar: null, createdAt: null },
        booking: {
          ...p.booking,
          field: {
            id: 0,
            name: "",
            location: "",
            pricePerHour: 0,
            latitude: 0,
            longitude: 0,
            images: [],
            description: null,
            availableFrom: 8,
            availableTo: 22,
            isActive: true,
            createdAt: null,
          },
        },
      }))
    );
  } catch (err) {
    req.log.error(err, "Admin get penalties error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
