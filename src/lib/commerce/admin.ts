import "server-only";
import { getCurrentUserFromServer } from "@/lib/auth/server-auth";
import { ErreurMetier } from "./http";

export async function exigerAdmin() {
  const u = await getCurrentUserFromServer();
  if (!u || u.role !== "admin") throw new ErreurMetier(403, "Accès réservé à la gestion.");
  return u;
}
