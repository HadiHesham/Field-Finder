import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireUserAuth } from "../middlewares/requireAuth";
import { signToken } from "../lib/auth";
import { penaltiesTable } from "@workspace/db";
import { z } from "zod";

const router: IRouter = Router();

const GoogleSignInSchema = z.object({
  idToken: z.string(),
});

const PushTokenSchema = z.object({
  token: z.string(),
  platform: z.string().optional(),
});

router.post("/google", async (req, res) => {
  try {
    const { idToken } = GoogleSignInSchema.parse(req.body);

    // Verify the Google ID token by decoding it (in production, verify with Google)
    // For development, we decode the JWT payload without verification
    let googleUser: { sub: string; email: string; name: string; picture?: string };
    
    try {
      const parts = idToken.split(".");
      if (parts.length !== 3) {
        throw new Error("Invalid token format");
      }
      const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString());
      googleUser = {
        sub: payload.sub || payload.user_id || "",
        email: payload.email || "",
        name: payload.name || payload.display_name || "",
        picture: payload.picture || payload.photo_url,
      };
      
      if (!googleUser.email) {
        throw new Error("No email in token");
      }
    } catch {
      res.status(401).json({ error: "Invalid Google token" });
      return;
    }

    // Find or create user
    let user = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.email, googleUser.email))
      .limit(1)
      .then((rows) => rows[0]);

    if (!user) {
      const [newUser] = await db
        .insert(usersTable)
        .values({
          googleId: googleUser.sub,
          email: googleUser.email,
          name: googleUser.name,
          avatar: googleUser.picture || null,
        })
        .returning();
      user = newUser;
    } else if (!user.googleId && googleUser.sub) {
      await db
        .update(usersTable)
        .set({ googleId: googleUser.sub, updatedAt: new Date() })
        .where(eq(usersTable.id, user.id));
    }

    const token = signToken({ id: user.id, type: "user", email: user.email });

    res.json({
      token,
      user: {
        id: user.id,
        googleId: user.googleId,
        email: user.email,
        name: user.name,
        avatar: user.avatar,
        hasUnpaidPenalties: false,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    req.log.error(err, "Google sign in error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/me", requireUserAuth, async (req, res) => {
  try {
    const userId = req.user!.id;

    const user = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1)
      .then((rows) => rows[0]);

    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    // Check for unpaid penalties
    const unpaidPenalties = await db
      .select({ id: penaltiesTable.id })
      .from(penaltiesTable)
      .where(and(eq(penaltiesTable.userId, userId), eq(penaltiesTable.status, "unpaid")))
      .limit(1);

    res.json({
      id: user.id,
      googleId: user.googleId,
      email: user.email,
      name: user.name,
      avatar: user.avatar,
      hasUnpaidPenalties: unpaidPenalties.length > 0,
      createdAt: user.createdAt,
    });
  } catch (err) {
    req.log.error(err, "Get me error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/push-token", requireUserAuth, async (req, res) => {
  try {
    const { token } = PushTokenSchema.parse(req.body);
    const userId = req.user!.id;

    await db
      .update(usersTable)
      .set({ pushToken: token, updatedAt: new Date() })
      .where(eq(usersTable.id, userId));

    res.json({ success: true, message: "Push token updated" });
  } catch (err) {
    req.log.error(err, "Update push token error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
