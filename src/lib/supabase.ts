/**
 * Data access. The app no longer uses Supabase: `supabase` is now the local, single-user database
 * (see localdb.ts) with the same query API, so the rest of the code works unchanged.
 */
import { localDb } from "./localdb";

export const supabase = localDb;
export const configError: string | null = null;

/** Throw a readable Polish error for any error object. */
export function unwrap<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(translateError(res.error.message));
  return res.data;
}
export function translateError(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes("duplicate key")) return "Taki rekord już istnieje.";
  if (m.includes("quota") || m.includes("brak miejsca")) return "Brak miejsca w pamięci przeglądarki – zrób kopię zapasową i usuń stare dane.";
  return msg;
}
