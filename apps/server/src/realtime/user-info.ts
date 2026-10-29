import { eq } from "drizzle-orm";
import { db } from "../db";
import { users } from "../db/schema";

export interface UserInfo {
  name: string;
  color: string;
}

const cache = new Map<string, UserInfo>();

export async function getUserInfo(userId: string): Promise<UserInfo> {
  const cached = cache.get(userId);
  if (cached) return cached;

  try {
    const [row] = await db.select().from(users).where(eq(users.id, userId));
    if (row) {
      const info: UserInfo = { name: row.name, color: row.color ?? "#4f6bff" };
      cache.set(userId, info);
      return info;
    }
  } catch {
    /* fall back to a neutral actor */
  }

  const fallback: UserInfo = { name: "User", color: "#4f6bff" };
  cache.set(userId, fallback);
  return fallback;
}
