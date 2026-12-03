import { Link, useNavigate } from "react-router-dom";
import { dashboard, lessonProgress, listLessons } from "../lib/api";
import { useAsync } from "../lib/useAsync";
import { useAuth } from "../lib/auth";
import { BarChart, Card, ErrorBox, Loading, Pill, Progress, Stat } from "../components/ui";

export default function Dashboard() {
  const { profile } = useAuth();
  const nav = useNavigate();
  const { data, error, loading, reload } = useAsync(async () => {
    const [d, lessons, lp] = await Promise.all([dashboard(), listLessons(), lessonProgress()]);
    const done = new Set(lp.filter((x) => x.completed_at).map((x) => x.lesson_id));
    const next = lessons.find((l) => !done.has(l.id)) ?? null;
    return { d, next };
  });
  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox error={error ?? "Brak danych"} onRetry={reload} />;
  const { d, next } = data;
  const goal = profile?.daily_goal_min ?? 20;
  const goalPct = Math.min(100, (Number(d.today_minutes) / goal) * 100);
  const course = Math.round(((d.vocab_total ? d.words_learned / d.vocab_total : 0) * 0.5 + (d.lessons_total ? d.lessons_done / d.lessons_total : 0) * 0.5) * 100);
  const days: { label: string; value: number }[] = [];
  for (let k = 13; k >= 0; k--) {
    const dt = new Date(Date.now() - k * 86400000); const key = dt.toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" });
    const row = d.week.find((w) => w.day === key);
    days.push({ label: dt.toLocaleDateString("pl-PL", { day: "numeric" }), value: row ? Math.round(Number(row.minutes)) : 0 });
  }
  const cont = () => nav("/daily");
  const goalDone = goalPct >= 100;
  const lead = d.words_due > 0 ? `Masz ${d.words_due} ${d.words_due === 1 ? "hasło" : "haseł"} do powtórki.` : next ? `Następna lekcja: ${next.title}.` : "Wszystko na bieżąco – wybierz moduł i ćwicz dalej.";
  return <div>
    <div className="mb-4 sm:mb-6">
      <div className="text-[11px] font-bold uppercase tracking-widest text-ink-soft sm:text-xs dark:text-[#9AA3B8]">Poziom {profile?.level ?? "B2"}</div>
      <h1 className="mt-1 font-display text-[1.7rem] font-extrabold leading-tight tracking-tight sm:text-4xl">Cześć, {profile?.display_name || "uczniu"}!</h1>
    </div>
    {/* today: goal + the one main action */}
    <div className="relative overflow-hidden rounded-3xl bg-accent p-5 text-white shadow-lg shadow-accent/20 sm:p-7 dark:bg-[#24357F]">
      <div aria-hidden className="pointer-events-none absolute -right-10 -top-12 h-44 w-44 rounded-full bg-white/10" />
      <div aria-hidden className="pointer-events-none absolute -bottom-16 right-16 h-32 w-32 rounded-full bg-white/5" />
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="text-xs font-bold uppercase tracking-widest text-white/70">Dzisiaj</div>
          <div className="mt-1 font-display text-4xl font-extrabold tabular-nums">{Math.round(Number(d.today_minutes))}<span className="text-lg font-semibold text-white/70"> / {goal} min</span></div>
          <div className="mt-3 h-2 w-full max-w-sm overflow-hidden rounded-full bg-white/20" role="progressbar" aria-label="Dzienny cel" aria-valuenow={Math.round(goalPct)} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full bg-white transition-all duration-500" style={{ width: `${goalPct}%` }} /></div>
          <p className="mt-3 text-[0.95rem] text-white/85">{goalDone ? "Cel na dziś osiągnięty. " : ""}{lead}</p>
        </div>
        <button onClick={cont} data-testid="continue" className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 font-bold text-accent shadow-sm transition active:scale-[.98] hover:brightness-95 dark:text-[#24357F]">
          Codzienna lekcja <span className="font-normal opacity-70">· ok. 20 min</span> →</button>
      </div>
    </div>
    {/* quick actions */}
    <div className="mt-3 grid grid-cols-2 gap-3 sm:mt-4 sm:gap-4">
      <Link to="/review" data-testid="dash-srs" className="group rounded-2xl border border-black/10 bg-white p-4 shadow-sm transition active:scale-[.99] dark:border-white/10 dark:bg-[#161D2E]">
        <div className="flex items-center justify-between"><span className="text-[10px] font-bold uppercase tracking-widest text-ink-soft sm:text-xs dark:text-[#9AA3B8]">Powtórki</span><span aria-hidden className={d.words_due ? "h-2.5 w-2.5 rounded-full bg-amber-500" : "h-2.5 w-2.5 rounded-full bg-emerald-500"} /></div>
        <div className="mt-1.5 font-display text-2xl font-extrabold tabular-nums sm:text-3xl">{d.words_due}</div>
        <div className="text-xs text-ink-soft sm:text-sm dark:text-[#9AA3B8]">{d.words_due ? "do powtórki teraz →" : "wszystko na bieżąco →"}</div></Link>
      <Link to="/mistakes" className="rounded-2xl border border-black/10 bg-white p-4 shadow-sm transition active:scale-[.99] dark:border-white/10 dark:bg-[#161D2E]">
        <div className="flex items-center justify-between"><span className="text-[10px] font-bold uppercase tracking-widest text-ink-soft sm:text-xs dark:text-[#9AA3B8]">Błędy</span><span aria-hidden className={d.mistakes_open ? "h-2.5 w-2.5 rounded-full bg-red-500" : "h-2.5 w-2.5 rounded-full bg-emerald-500"} /></div>
        <div className="mt-1.5 font-display text-2xl font-extrabold tabular-nums sm:text-3xl">{d.mistakes_open}</div>
        <div className="text-xs text-ink-soft sm:text-sm dark:text-[#9AA3B8]">w notatniku błędów →</div></Link>
    </div>
    <h2 className="mb-2 mt-6 font-display text-lg font-bold">Twoje postępy</h2>
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <Stat label="Seria" value={d.streak} sub={d.streak ? "dni z rzędu" : "zacznij dziś"} />
      <Stat label="Poznane słowa" value={d.words_learned} sub={`${d.words_mastered} opanowanych · z ${d.vocab_total}`} />
      <Stat label="Gramatyka" value={`${d.lessons_done}/${d.lessons_total}`} sub={`lekcji ukończonych · ${d.lessons_mastered} opanowanych`} />
      <Card><div className="text-[10px] font-bold uppercase tracking-widest text-ink-soft sm:text-xs dark:text-[#9AA3B8]">Kurs</div><div className="mt-1.5 font-display text-2xl font-extrabold tabular-nums sm:mt-2 sm:text-3xl">{course}%</div><div className="mt-2"><Progress value={course} /></div><div className="mt-1.5 text-xs text-ink-soft sm:text-sm dark:text-[#9AA3B8]">słowa + gramatyka</div></Card>
    </div>
    <div className="mt-4 grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2"><div className="flex items-center justify-between gap-2"><h2 className="font-display text-lg font-bold">Minuty nauki</h2><Pill>ostatnie 14 dni</Pill></div><div className="mt-3"><BarChart data={days} unit=" min" height={120} /></div></Card>
      <div className="flex flex-col gap-4">
        <Card><h2 className="font-display text-lg font-bold">Rekomendowana lekcja</h2>{next ? <Link to={`/grammar/${next.slug}`} className="mt-2 flex items-center justify-between gap-3 rounded-xl bg-black/[.03] p-3 font-bold dark:bg-white/5"><span>{next.title}</span><span aria-hidden className="text-accent dark:text-accent-dark">→</span></Link> : <p className="mt-2 text-ink-soft">Ukończyłeś wszystkie dostępne lekcje. Zrób test powtórkowy.</p>}</Card>
        <Card><h2 className="font-display text-lg font-bold">Ostatnie testy</h2>{d.recent_tests.length ? <ul className="mt-3 flex flex-col gap-2">{d.recent_tests.map((t) => <li key={t.id} className="flex items-center justify-between gap-2 text-sm"><span className="truncate">{t.title}</span><Pill tone={t.score / t.max_score >= 0.7 ? "ok" : "warn"}>{Math.round((t.score / t.max_score) * 100)}%</Pill></li>)}</ul> : <p className="mt-2 text-ink-soft">Brak wyników. <Link className="text-accent underline dark:text-accent-dark" to="/tests">Rozwiąż pierwszy test</Link>.</p>}</Card>
      </div>
    </div>
  </div>;
}
