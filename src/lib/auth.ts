import crypto from "crypto";
import { cookies } from "next/headers";

export type UserRole = "ADMIN" | "ALMACEN";

export interface SessionUser {
  email: string;
  name: string;
  role: UserRole;
}

export const SESSION_COOKIE_NAME = "tienda_session";

const DEMO_USERS: Array<SessionUser & { password: string; aliases?: string[] }> = [
  {
    email: "admin@usavibes.com",
    aliases: ["admin@tienda.com"],
    name: "Maicol (Admin)",
    role: "ADMIN",
    password: process.env.ADMIN_PASSWORD || "admin123",
  },
  {
    email: "almacen@usavibes.com",
    aliases: ["almacen@tienda.com"],
    name: "Operador Almacén",
    role: "ALMACEN",
    password: process.env.WAREHOUSE_PASSWORD || "almacen123",
  },
];

function getSecret(): string {
  return process.env.AUTH_SECRET || "beta-mvp-tienda-secret-key-2026";
}

function signPayload(encoded: string): string {
  return crypto.createHmac("sha256", getSecret()).update(encoded).digest("base64url");
}

export function createSessionToken(user: SessionUser): string {
  const encoded = Buffer.from(JSON.stringify(user), "utf8").toString("base64url");
  const sig = signPayload(encoded);
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionUser | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;
  const expected = signPayload(encoded);
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (parsed.role !== "ADMIN" && parsed.role !== "ALMACEN") return null;
    return {
      email: String(parsed.email),
      name: String(parsed.name),
      role: parsed.role,
    };
  } catch {
    return null;
  }
}

export function authenticateCredentials(email: string, password: string): SessionUser | null {
  const normalized = email.trim().toLowerCase();
  const found = DEMO_USERS.find(
    (u) =>
      (u.email.toLowerCase() === normalized ||
        u.aliases?.some((a) => a.toLowerCase() === normalized)) &&
      u.password === password
  );
  if (!found) return null;
  return { email: found.email, name: found.name, role: found.role };
}

export async function getServerSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}
