import { AppError } from "@/lib/errors";
import {
  getSessionUser,
  isAdminEmail,
  type SessionUser,
} from "@/lib/auth/session";

export async function requireAuth(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    throw new AppError("Authentication required", 401, "UNAUTHORIZED");
  }
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireAuth();
  if (!isAdminEmail(user.email)) {
    throw new AppError("Admin access required", 403, "FORBIDDEN");
  }
  return user;
}
