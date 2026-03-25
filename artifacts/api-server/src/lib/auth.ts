import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET || "football-booking-secret-key-2024";

export interface JwtPayload {
  id: number;
  type: "user" | "admin";
  email?: string;
  username?: string;
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: "30d" });
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, JWT_SECRET) as JwtPayload;
}

export function extractBearerToken(authHeader?: string): string | null {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  return authHeader.slice(7);
}
