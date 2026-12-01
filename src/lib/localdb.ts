/**
 * Local, single-user database that replaces Supabase.
 *
 * - Learning content (words, lessons, exercises…) ships with the app (src/data/content.json).
 *   Edits made in the admin panel are stored as an overlay on top of it.
 * - Personal data (progress, SRS, mistakes, tests, writing…) lives in this browser's localStorage.
 *   Settings → "Kopia zapasowa" exports / imports everything as a JSON file.
 *
 * The query API mirrors the small subset of supabase-js that the app uses (from().select().eq()…),
 * so the rest of the code did not have to change.
 */
import { localRpc } from "./localrpc";

export const LOCAL_USER_ID = "00000000-0000-4000-8000-000000000001";
const PREFIX = "c1:";
export const CONTENT_TABLES = ["vocabulary", "grammar_lessons", "reading_materials", "exercises", "writing_guides", "speaking_tasks", "listening_materials", "tests", "test_questions", "achievements"] as const;
export const USER_TABLES = ["profiles", "flashcards", "flashcard_progress", "exercise_progress", "srs_reviews", "mistakes", "test_attempts", "learning_sessions", "lesson_progress",
  "writing_submissions", "user_achievements", "daily_plans", "vocab_hidden", "answer_reports"] as const;
type Row = Record<string, unknown>;

/** Composite keys used by upsert(onConflict) and to keep rows unique. */
const KEYS: Record<string, string[]> = {
  flashcard_progress: ["user_id", "vocab_id"], exercise_progress: ["user_id", "exercise_id"], lesson_progress: ["user_id", "lesson_id"],
  daily_plans: ["user_id", "day"], vocab_hidden: ["user_id", "vocab_id"], user_achievements: ["user_id", "achievement_id"], test_questions: ["test_id", "exercise_id"],
};
const warsawDay = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" });
const uuid = () => (typeof globalThis.crypto?.randomUUID === "function" ? crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () => ((Math.random() * 16) | 0).toString(16)));

function defaults(table: string): Row {
  const now = new Date().toISOString();
  const base: Row = { created_at: now };
  if ((USER_TABLES as readonly string[]).includes(table) && table !== "profiles") base.user_id = LOCAL_USER_ID;
  switch (table) {
    case "flashcard_progress": case "exercise_progress": return { ...base, box: 0, correct: 0, wrong: 0, ease: 2.5, interval_days: 0, reps: 0, lapses: 0, due_at: now, last_reviewed_at: now, last_attempts: 1, last_mode: null };
    case "mistakes": return { ...base, id: uuid(), times: 1, mastered: false, last_seen_at: now, vocab_id: null, exercise_id: null, explanation: null, user_answer: null };
    case "learning_sessions": return { ...base, id: uuid(), items: 0, correct: 0, minutes: 0, day: warsawDay() };
    case "daily_plans": return { ...base, day: warsawDay(), vocab_ids: [], lesson_id: null, stages: {}, updated_at: now };
    case "test_attempts": return { ...base, id: uuid(), test_id: null, details: {}, duration_sec: null };
    case "writing_submissions": return { ...base, id: uuid(), body: "", word_count: 0, self_assessment: null, updated_at: now };
    case "vocab_hidden": return { ...base, reason: "known" };
    case "user_achievements": return { user_id: LOCAL_USER_ID, earned_at: now };
    case "answer_reports": return { ...base, id: uuid(), status: "new", exercise_id: null, vocab_id: null };
    case "srs_reviews": return { ...base, id: uuid(), reviewed_at: now, interval_before: 0, interval_after: 0, correct: null, vocab_id: null, exercise_id: null };
    case "flashcards": return { ...base, id: uuid(), vocab_id: null, front: null, back: null };
    case "lesson_progress": return { user_id: LOCAL_USER_ID, completed_at: null, test_score: null, test_max: null };
    default: return { ...base, id: uuid() };
  }
}

// ---------- storage ----------
let content: Record<string, Row[]> | null = null;
const memory = new Map<string, string>(); // fallback when localStorage is blocked
export let storageOk = true;
function readKey(k: string): string | null { try { return localStorage.getItem(PREFIX + k); } catch { storageOk = false; return memory.get(k) ?? null; } }
function writeKey(k: string, v: string) {
  memory.set(k, v);
  try { localStorage.setItem(PREFIX + k, v); } catch (e) { storageOk = false; throw new Error("Nie udało się zapisać danych w przeglądarce (brak miejsca lub zablokowana pamięć). " + (e instanceof Error ? e.message : "")); }
}
type Overlay = { rows: Record<string, Row>; deleted: string[] };
const overlayOf = (t: string): Overlay => JSON.parse(readKey("overlay:" + t) || '{"rows":{},"deleted":[]}');
const userRows = (t: string): Row[] => JSON.parse(readKey("t:" + t) || "[]");

function tableRows(t: string): Row[] {
  if ((CONTENT_TABLES as readonly string[]).includes(t)) {
    const base = content?.[t] ?? [];
    const o = overlayOf(t), del = new Set(o.deleted);
    const merged = base.filter((r) => !del.has(String(r.id))).map((r) => (o.rows[String(r.id)] ? { ...r, ...o.rows[String(r.id)] } : r));
    const baseIds = new Set(base.map((r) => String(r.id)));
    return [...merged, ...Object.values(o.rows).filter((r) => !baseIds.has(String(r.id)) && !del.has(String(r.id)))];
  }
  if (t === "profiles") {
    const p = userRows("profiles");
    return p.length ? p : [{ id: LOCAL_USER_ID, display_name: "", role: "admin", level: "C1", daily_goal_min: 20, theme: "system", srs_new_per_day: 10, created_at: new Date().toISOString() }];
  }
  if ((USER_TABLES as readonly string[]).includes(t)) return userRows(t);
  throw new Error(`Nieznana tabela: ${t}`);
}
function saveTable(t: string, rows: Row[], changed: Row[], removed: Row[]) {
  if ((CONTENT_TABLES as readonly string[]).includes(t)) {
    const o = overlayOf(t);
    for (const r of changed) o.rows[String(r.id)] = r;
    for (const r of removed) { delete o.rows[String(r.id)]; o.deleted.push(String(r.id)); }
    writeKey("overlay:" + t, JSON.stringify(o));
  } else writeKey("t:" + t, JSON.stringify(rows));
  bump();
}
let version = 0; const listeners = new Set<() => void>();
function bump() { version++; listeners.forEach((f) => f()); }
export const onDataChange = (f: () => void) => { listeners.add(f); return () => listeners.delete(f); };
export const dataVersion = () => version;

/** Load bundled content once (dynamic import keeps the first screen fast). */
export async function initLocalDb() {
  if (content) return;
  const mod = await import("../data/content.json");
  content = (mod.default ?? mod) as unknown as Record<string, Row[]>;
  try { await navigator.storage?.persist?.(); } catch { /* not supported */ }
}

// ---------- query builder ----------
type Filter = (r: Row) => boolean;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- same loose typing as an untyped supabase-js client
type Result = { data: any; error: { message: string } | null; count?: number | null };
const likeRe = (pat: string, ci: boolean) => new RegExp("^" + pat.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*").replace(/_/g, ".") + "$", ci ? "is" : "s");
const cmp = (a: unknown, b: unknown) => (a === b ? 0 : a === null || a === undefined ? 1 : b === null || b === undefined ? -1 : (a as never) < (b as never) ? -1 : 1);

class Query implements PromiseLike<Result> {
  private filters: Filter[] = [];
  private orders: { col: string; asc: boolean }[] = [];
  private from_ = 0; private to_: number | null = null;
  private cols: string[] | null = null; private wantCount = false; private head = false;
  private mode: "select" | "insert" | "update" | "delete" | "upsert" = "select";
  private payload: Row[] = []; private patch: Row = {};
  private onConflict: string[] | null = null; private ignoreDup = false;
  private returning = false; private one: "single" | "maybe" | null = null;
  constructor(private table: string) {}

  select(cols = "*", opts?: { count?: string; head?: boolean }) {
    if (this.mode !== "select") this.returning = true;
    this.cols = cols.trim() === "*" ? null : cols.split(",").map((c) => c.trim()).filter(Boolean);
    this.wantCount = !!opts?.count; this.head = !!opts?.head; return this;
  }
  eq(c: string, v: unknown) { this.filters.push((r) => r[c] === v || (v !== null && v !== undefined && String(r[c]) === String(v) && typeof r[c] !== "object")); return this; }
  neq(c: string, v: unknown) { this.filters.push((r) => r[c] !== v); return this; }
  in(c: string, vs: unknown[]) { const s = new Set(vs.map(String)); this.filters.push((r) => s.has(String(r[c]))); return this; }
  lt(c: string, v: unknown) { this.filters.push((r) => r[c] !== null && r[c] !== undefined && cmp(r[c], v) < 0); return this; }
  lte(c: string, v: unknown) { this.filters.push((r) => r[c] !== null && r[c] !== undefined && cmp(r[c], v) <= 0); return this; }
  gt(c: string, v: unknown) { this.filters.push((r) => r[c] !== null && r[c] !== undefined && cmp(r[c], v) > 0); return this; }
  gte(c: string, v: unknown) { this.filters.push((r) => r[c] !== null && r[c] !== undefined && cmp(r[c], v) >= 0); return this; }
  like(c: string, p: string) { const re = likeRe(p, false); this.filters.push((r) => re.test(String(r[c] ?? ""))); return this; }
  ilike(c: string, p: string) { const re = likeRe(p, true); this.filters.push((r) => re.test(String(r[c] ?? ""))); return this; }
  not(c: string, op: string, v: unknown) { if (op === "is" && v === null) this.filters.push((r) => r[c] !== null && r[c] !== undefined); else this.filters.push((r) => r[c] !== v); return this; }
  /** supports the "a.ilike.%x%,b.ilike.%x%" form used by the vocabulary search */
  or(expr: string) {
    const parts = expr.split(",").map((p) => { const [c, op, ...rest] = p.split("."); const val = rest.join("."); return { c, op, val }; });
    this.filters.push((r) => parts.some(({ c, op, val }) => (op === "ilike" ? likeRe(val, true).test(String(r[c] ?? "")) : op === "eq" ? String(r[c]) === val : false)));
    return this;
  }
  order(col: string, o?: { ascending?: boolean }) { this.orders.push({ col, asc: o?.ascending !== false }); return this; }
  range(a: number, b: number) { this.from_ = a; this.to_ = b; return this; }
  limit(n: number) { this.to_ = this.from_ + n - 1; return this; }
  single() { this.one = "single"; return this; }
  maybeSingle() { this.one = "maybe"; return this; }
  insert(rows: Row | Row[]) { this.mode = "insert"; this.payload = Array.isArray(rows) ? rows : [rows]; return this; }
  upsert(rows: Row | Row[], o?: { onConflict?: string; ignoreDuplicates?: boolean }) {
    this.mode = "upsert"; this.payload = Array.isArray(rows) ? rows : [rows];
    this.onConflict = o?.onConflict ? o.onConflict.split(",").map((s) => s.trim()) : null; this.ignoreDup = !!o?.ignoreDuplicates; return this;
  }
  update(patch: Row) { this.mode = "update"; this.patch = patch; return this; }
  delete() { this.mode = "delete"; return this; }

  private project(rows: Row[]) { return this.cols ? rows.map((r) => Object.fromEntries(this.cols!.map((c) => [c, r[c] ?? null]))) : rows.map((r) => ({ ...r })); }
  private keyOf(r: Row, keys: string[]) { return keys.map((k) => String(r[k])).join("|"); }

  private run(): Result {
    if (!content) throw new Error("Baza lokalna nie jest jeszcze gotowa.");
    const t = this.table;
    let rows = tableRows(t);
    if (this.mode === "select") {
      let out = rows.filter((r) => this.filters.every((f) => f(r)));
      for (const o of [...this.orders].reverse()) out = [...out].sort((a, b) => cmp(a[o.col], b[o.col]) * (o.asc ? 1 : -1));
      const count = out.length;
      if (this.from_ || this.to_ !== null) out = out.slice(this.from_, this.to_ === null ? undefined : this.to_ + 1);
      return this.finish(this.head ? [] : this.project(out), this.wantCount ? count : null);
    }
    if (this.mode === "insert" || this.mode === "upsert") {
      const keys = this.onConflict ?? KEYS[t] ?? ["id"];
      const changed: Row[] = []; const now = new Date().toISOString();
      for (const p of this.payload) {
        const idx = this.mode === "upsert" || KEYS[t] ? rows.findIndex((r) => this.keyOf(r, keys) === this.keyOf({ ...defaults(t), ...p }, keys)) : -1;
        if (idx >= 0) {
          if (this.mode === "insert") return { data: null, error: { message: "duplicate key value violates unique constraint" } };
          if (this.ignoreDup) continue;
          rows[idx] = { ...rows[idx], ...p, ...(rows[idx].updated_at !== undefined && p.updated_at === undefined ? { updated_at: now } : {}) };
          changed.push(rows[idx]);
        } else { const r = { ...defaults(t), ...p }; rows = [...rows, r]; changed.push(r); }
      }
      saveTable(t, rows, changed, []);
      return this.finish(this.returning ? this.project(changed) : null, null);
    }
    if (this.mode === "update") {
      const changed: Row[] = [];
      rows = rows.map((r) => { if (!this.filters.every((f) => f(r))) return r; const n = { ...r, ...this.patch }; changed.push(n); return n; });
      if (changed.length) saveTable(t, rows, changed, []);
      return this.finish(this.returning ? this.project(changed) : null, null);
    }
    const removed = rows.filter((r) => this.filters.every((f) => f(r)));
    if (removed.length) saveTable(t, rows.filter((r) => !removed.includes(r)), [], removed);
    return this.finish(this.returning ? this.project(removed) : null, null);
  }
  private finish(data: Row[] | null, count: number | null): Result {
    if (this.one && Array.isArray(data)) {
      if (data.length === 0) return this.one === "maybe" ? { data: null, error: null, count } : { data: null, error: { message: "Nie znaleziono rekordu." }, count };
      return { data: data[0], error: null, count };
    }
    return { data, error: null, count };
  }
  then<A = Result, B = never>(ok?: ((v: Result) => A | PromiseLike<A>) | null, bad?: ((e: unknown) => B | PromiseLike<B>) | null): PromiseLike<A | B> {
    let res: Result;
    try { res = this.run(); } catch (e) { res = { data: null, error: { message: e instanceof Error ? e.message : String(e) } }; }
    return Promise.resolve(res).then(ok, bad);
  }
}

const localUser = { id: LOCAL_USER_ID, email: "local@c1", email_confirmed_at: "2026-01-01T00:00:00Z" };
export const localDb = {
  from: (table: string) => new Query(table),
  rpc: async (name: string, args: Record<string, unknown> = {}): Promise<Result> => {
    try { return { data: await localRpc(name, args, localDb), error: null }; } catch (e) { return { data: null, error: { message: e instanceof Error ? e.message : String(e) } }; }
  },
  auth: {
    getUser: async () => ({ data: { user: localUser }, error: null }),
    getSession: async () => ({ data: { session: { user: localUser } }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    signOut: async () => ({ error: null }),
  },
  storage: { from: (_bucket: string) => ({ getPublicUrl: (p: string) => ({ data: { publicUrl: p.startsWith("http") ? p : `${import.meta.env.BASE_URL}audio/${p}` } }) }) },
};
export type LocalDb = typeof localDb;

// ---------- backup ----------
export function exportAll() {
  const data: Record<string, unknown> = { app: "c1-english", format: 1, exported_at: new Date().toISOString() };
  for (const t of USER_TABLES) data["t:" + t] = userRows(t);
  for (const t of CONTENT_TABLES) { const o = overlayOf(t); if (Object.keys(o.rows).length || o.deleted.length) data["overlay:" + t] = o; }
  return data;
}
export function importAll(data: Record<string, unknown>) {
  if (data?.app !== "c1-english") throw new Error("To nie jest kopia zapasowa tej aplikacji.");
  for (const t of USER_TABLES) writeKey("t:" + t, JSON.stringify(Array.isArray(data["t:" + t]) ? data["t:" + t] : []));
  for (const t of CONTENT_TABLES) { const o = data["overlay:" + t]; if (o) writeKey("overlay:" + t, JSON.stringify(o)); else try { localStorage.removeItem(PREFIX + "overlay:" + t); } catch { /* ignore */ } }
  writeKey("meta:last-import", new Date().toISOString());
  bump();
}
export function clearAll() {
  try { Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => localStorage.removeItem(k)); } catch { /* ignore */ }
  memory.clear(); bump();
}
export const lastBackup = () => readKey("meta:last-backup");
export const markBackup = () => writeKey("meta:last-backup", new Date().toISOString());
export function usedBytes() { try { return Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).reduce((s, k) => s + (localStorage.getItem(k)?.length ?? 0) * 2, 0); } catch { return 0; } }
