/** Local versions of the former database functions (dashboard, streak, achievements, mistakes, admin stats). */
import type { LocalDb } from "./localdb";

type Row = Record<string, unknown>;
const warsawDay = (d = new Date()) => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" });
const addDays = (day: string, n: number) => { const d = new Date(day + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

async function all(db: LocalDb, t: string): Promise<Row[]> {
  const r = await db.from(t).select("*");
  if (r.error) throw new Error(r.error.message);
  return (r.data as Row[]) ?? [];
}

export function streakFrom(days: Set<string>, today = warsawDay()) {
  let d = days.has(today) ? today : addDays(today, -1), n = 0;
  while (days.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

export async function localRpc(name: string, args: Record<string, unknown>, db: LocalDb): Promise<unknown> {
  const today = warsawDay();
  if (name === "my_dashboard") {
    const [fp, hidden, vocab, lp, lessons, mistakes, sessions, tests] = await Promise.all(["flashcard_progress", "vocab_hidden", "vocabulary", "lesson_progress", "grammar_lessons", "mistakes", "learning_sessions", "test_attempts"].map((t) => all(db, t)));
    const hiddenIds = new Set(hidden.map((h) => String(h.vocab_id)));
    const now = Date.now();
    const days = new Set(sessions.map((s) => String(s.day)));
    const todays = sessions.filter((s) => s.day === today);
    const week = new Map<string, { day: string; minutes: number; items: number; correct: number }>();
    for (const s of sessions) {
      if (String(s.day) <= addDays(today, -14)) continue;
      const w = week.get(String(s.day)) ?? { day: String(s.day), minutes: 0, items: 0, correct: 0 };
      w.minutes += Number(s.minutes); w.items += Number(s.items); w.correct += Number(s.correct); week.set(w.day, w);
    }
    return {
      streak: streakFrom(days, today),
      words_learned: fp.filter((p) => Number(p.correct) > 0).length,
      words_mastered: fp.filter((p) => Number(p.box) >= 4).length,
      words_due: fp.filter((p) => new Date(String(p.due_at)).getTime() <= now && !hiddenIds.has(String(p.vocab_id))).length,
      words_hidden: hidden.length,
      vocab_total: vocab.length,
      lessons_done: lp.filter((p) => p.completed_at).length,
      lessons_mastered: lp.filter((p) => Number(p.test_max) > 0 && Number(p.test_score) / Number(p.test_max) >= 0.8).length,
      lessons_total: lessons.filter((l) => l.published !== false).length,
      mistakes_open: mistakes.filter((m) => !m.mastered).length,
      today_minutes: todays.reduce((s, x) => s + Number(x.minutes), 0),
      today_items: todays.reduce((s, x) => s + Number(x.items), 0),
      recent_tests: [...tests].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, 5).map(({ id, title, kind, score, max_score, created_at }) => ({ id, title, kind, score, max_score, created_at })),
      week: [...week.values()].sort((a, b) => a.day.localeCompare(b.day)),
    };
  }
  if (name === "check_achievements") {
    const [sessions, fp, lp, tests, mistakes, earned, defs] = await Promise.all(["learning_sessions", "flashcard_progress", "lesson_progress", "test_attempts", "mistakes", "user_achievements", "achievements"].map((t) => all(db, t)));
    const s = streakFrom(new Set(sessions.map((x) => String(x.day))), today);
    const w = fp.filter((p) => Number(p.correct) > 0).length, l = lp.filter((p) => p.completed_at).length, t = tests.length, m = mistakes.filter((x) => x.mastered).length;
    const rule: Record<string, boolean> = {
      first_session: sessions.length > 0, streak_3: s >= 3, streak_7: s >= 7, streak_30: s >= 30, words_50: w >= 50, words_250: w >= 250, words_1000: w >= 1000,
      lesson_1: l >= 1, lessons_10: l >= 10, test_1: t >= 1, tests_20: t >= 20,
      perfect_test: tests.some((x) => Number(x.score) === Number(x.max_score) && Number(x.max_score) >= 10), mistakes_25: m >= 25, exam_done: tests.some((x) => x.kind === "exam"),
    };
    const have = new Set(earned.map((e) => String(e.achievement_id)));
    const fresh = defs.map((d) => String(d.id)).filter((id) => rule[id] && !have.has(id));
    if (fresh.length) await db.from("user_achievements").insert(fresh.map((achievement_id) => ({ achievement_id })));
    return fresh;
  }
  if (name === "record_mistake") {
    const existing = (await all(db, "mistakes")).find((m) => m.prompt === args.p_prompt && m.correct_answer === args.p_correct);
    if (existing) {
      await db.from("mistakes").update({ times: Number(existing.times) + 1, mastered: false, user_answer: args.p_user_answer, last_seen_at: new Date().toISOString() }).eq("id", existing.id);
    } else {
      await db.from("mistakes").insert({ category: args.p_category, source: String(args.p_source).slice(0, 40), prompt: args.p_prompt, user_answer: args.p_user_answer, correct_answer: args.p_correct,
        explanation: args.p_explanation ?? null, vocab_id: args.p_vocab ?? null, exercise_id: args.p_exercise ?? null });
    }
    return null;
  }
  if (name === "admin_stats") {
    const [sessions, tests, vocab, lessons, exercises, reading, listening, testDefs] = await Promise.all(["learning_sessions", "test_attempts", "vocabulary", "grammar_lessons", "exercises", "reading_materials", "listening_materials", "tests"].map((t) => all(db, t)));
    const weekAgo = Date.now() - 7 * 86400000;
    const recent = sessions.filter((s) => new Date(String(s.created_at)).getTime() > weekAgo);
    return {
      users: 1, active_7d: recent.length ? 1 : 0, sessions_7d: recent.length, tests_total: tests.length,
      avg_test_pct: tests.length ? Math.round((tests.reduce((s, x) => s + Number(x.score) / Number(x.max_score), 0) / tests.length) * 100) : null,
      content: { vocabulary: vocab.length, grammar_lessons: lessons.length, exercises: exercises.length, reading: reading.length, listening: listening.filter((x) => x.published).length, tests: testDefs.length },
    };
  }
  throw new Error(`Nieznana funkcja: ${name}`);
}
