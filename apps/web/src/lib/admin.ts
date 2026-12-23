import "server-only";
import { notFound } from "next/navigation";
import { requireSession, type Session } from "./session";

/** DentalFlow's own administration. For anyone else these pages do not exist. The API checks it too. */
export async function requireAdmin(): Promise<Session> {
  const session = await requireSession();
  if (!session.user.platformAdmin) notFound();
  return session;
}
