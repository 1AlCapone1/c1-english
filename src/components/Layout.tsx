import { useEffect, useState, type ReactNode } from "react";
import { NavLink, Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { applyTheme, currentTheme, type Theme } from "../lib/theme";
import { Loading, cx } from "./ui";

/* ---------- icons (inline SVG, follow currentColor) ---------- */
const P: Record<string, string> = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  sun: "M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 1v3M12 20v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M1 12h3M20 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1",
  repeat: "M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3",
  cards: "M4 6h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM6 2h12a4 4 0 0 1 4 4v10",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  check: "M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11",
  alert: "M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z",
  book: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5",
  type: "M4 7V4h16v3M9 20h6M12 4v16",
  puzzle: "M4 7h3a2 2 0 1 1 4 0h3v3a2 2 0 1 1 0 4v3h-3a2 2 0 1 0-4 0H4v-3a2 2 0 1 0 0-4z",
  read: "M2 4h7a3 3 0 0 1 3 3v14a2 2 0 0 0-2-2H2zM22 4h-7a3 3 0 0 0-3 3v14a2 2 0 0 1 2-2h8z",
  ear: "M6 8.5a6 6 0 1 1 12 0c0 6-6 6-6 10a3 3 0 0 1-6 0M10 8.5a2 2 0 1 1 4 0",
  pen: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
  mic: "M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3zM19 10v2a7 7 0 0 1-14 0v-2M12 19v4",
  trophy: "M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3",
  chart: "M3 3v18h18M7 15l4-4 3 3 5-6",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  shield: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z",
  close: "M18 6 6 18M6 6l12 12",
};
export function Icon({ name, className = "h-5 w-5" }: { name: keyof typeof P | string; className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[name] ?? P.grid} /></svg>;
}

type Item = { to: string; label: string; icon: string; short?: string };
const GROUPS: { title: string | null; items: Item[] }[] = [
  { title: null, items: [
    { to: "/dashboard", label: "Pulpit", icon: "home" }, { to: "/daily", label: "Codzienna lekcja", short: "Lekcja", icon: "sun" },
    { to: "/review", label: "Powtórki (SRS)", short: "Powtórki", icon: "repeat" }, { to: "/flashcards", label: "Fiszki", icon: "cards" },
    { to: "/tests", label: "Testy", icon: "check" }, { to: "/mistakes", label: "Mistake Notebook", short: "Błędy", icon: "alert" },
  ] },
  { title: "Kurs", items: [
    { to: "/vocabulary", label: "Vocabulary", short: "Słownictwo", icon: "book" }, { to: "/grammar", label: "Grammar", short: "Gramatyka", icon: "type" },
    { to: "/use-of-english", label: "Use of English", icon: "puzzle" }, { to: "/reading", label: "Reading", icon: "read" },
    { to: "/listening", label: "Listening", icon: "ear" }, { to: "/writing", label: "Writing", icon: "pen" }, { to: "/speaking", label: "Speaking", icon: "mic" },
  ] },
  { title: "Egzamin i postępy", items: [
    { to: "/exam", label: "Exam Simulator", short: "Egzamin", icon: "trophy" }, { to: "/progress", label: "Postępy", icon: "chart" }, { to: "/settings", label: "Ustawienia", icon: "gear" },
  ] },
];
const TABS = ["/dashboard", "/daily", "/review", "/flashcards"];
const ALL = GROUPS.flatMap((g) => g.items);

export function ThemeToggle() {
  const [t, setT] = useState<Theme>(currentTheme());
  const next: Record<Theme, Theme> = { system: "light", light: "dark", dark: "system" };
  const label = { system: "Motyw: systemowy", light: "Motyw: jasny", dark: "Motyw: ciemny" }[t];
  return <button className="grid h-10 min-w-10 place-items-center rounded-full px-2.5 text-sm hover:bg-black/5 dark:hover:bg-white/10" onClick={() => { const n = next[t]; setT(n); applyTheme(n); }} aria-label={label} title={label}>
    <span>{t === "dark" ? "☾" : t === "light" ? "☀" : "◐"} <span className="hidden sm:inline">{label.replace("Motyw: ", "")}</span></span></button>;
}

export function Protected({ admin = false }: { admin?: boolean }) {
  const { profile, loading } = useAuth();
  if (loading) return <div className="p-8"><Loading /></div>;
  if (admin && profile?.role !== "admin") return <Navigate to="/dashboard" replace />;
  return <Shell><Outlet /></Shell>;
}

function Shell({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  const [more, setMore] = useState(false);
  const loc = useLocation();
  useEffect(() => { setMore(false); window.scrollTo(0, 0); }, [loc.pathname]);
  useEffect(() => { if (!more) return; const f = (e: KeyboardEvent) => { if (e.key === "Escape") setMore(false); }; window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f); }, [more]);
  const groups = profile?.role === "admin" ? [...GROUPS.slice(0, 2), { ...GROUPS[2], items: [...GROUPS[2].items, { to: "/admin", label: "Panel administratora", short: "Admin", icon: "shield" }] }] : GROUPS;
  const current = ALL.find((i) => loc.pathname === i.to || loc.pathname.startsWith(i.to + "/"));
  const inMore = !TABS.some((t) => loc.pathname === t || loc.pathname.startsWith(t + "/"));

  const sidebar = <nav aria-label="Nawigacja" className="flex flex-col gap-0.5">
    {groups.map((g, gi) => <div key={gi}>
      {g.title && <div className="px-3 pb-1 pt-4 text-[11px] font-bold uppercase tracking-widest text-ink-soft dark:text-[#9AA3B8]">{g.title}</div>}
      {g.items.map((n) => <NavLink key={n.to} to={n.to} className={({ isActive }) => cx("flex items-center gap-2.5 rounded-lg px-3 py-2 text-[0.95rem]", isActive ? "bg-accent-soft font-bold text-accent dark:bg-[#232E55] dark:text-accent-dark" : "hover:bg-black/5 dark:hover:bg-white/5")}>
        <Icon name={n.icon} className="h-[18px] w-[18px] opacity-80" />{n.label}</NavLink>)}
    </div>)}
  </nav>;

  return <div className="min-h-screen">
    <header className="sticky top-0 z-30 border-b border-black/10 bg-white/90 pt-[env(safe-area-inset-top)] backdrop-blur dark:border-white/10 dark:bg-[#161D2E]/90">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4">
        <NavLink to="/dashboard" className="flex min-w-0 items-center gap-2 font-display text-lg font-extrabold">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-accent text-xs text-white dark:bg-accent-dark dark:text-[#0E1320]">C1</span>
          <span className="hidden sm:inline">C1 English Academy</span>
          <span className="truncate sm:hidden">{current?.short ?? current?.label ?? "C1 English"}</span>
        </NavLink>
        <div className="ml-auto flex items-center gap-1">
          <ThemeToggle />
          <span className="hidden max-w-[12rem] truncate text-sm text-ink-soft md:inline dark:text-[#9AA3B8]">{profile?.display_name}</span>
        </div>
      </div>
    </header>
    <div className="mx-auto grid max-w-7xl lg:grid-cols-[240px_1fr]">
      <aside className="hidden border-r border-black/10 p-3 dark:border-white/10 lg:sticky lg:top-14 lg:block lg:h-[calc(100vh-3.5rem)] lg:overflow-y-auto">{sidebar}</aside>
      <main className="min-w-0 px-4 pb-[calc(var(--bnav)+2rem)] pt-5 sm:px-6 lg:px-10 lg:pb-16 lg:pt-6">{children}</main>
    </div>

    {/* phone: bottom tab bar */}
    <nav aria-label="Szybka nawigacja" data-testid="tabbar" className="fixed inset-x-0 bottom-0 z-30 border-t border-black/10 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden dark:border-white/10 dark:bg-[#161D2E]/95">
      <div className="mx-auto grid h-16 max-w-xl grid-cols-5">
        {TABS.map((to) => { const it = ALL.find((i) => i.to === to)!; return <NavLink key={to} to={to} className={({ isActive }) => cx("flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold", isActive ? "text-accent dark:text-accent-dark" : "text-ink-soft dark:text-[#9AA3B8]")}>
          {({ isActive }) => <><span className={cx("grid h-8 w-12 place-items-center rounded-full transition", isActive && "bg-accent-soft dark:bg-[#232E55]")}><Icon name={it.icon} /></span>{it.short ?? it.label}</>}
        </NavLink>; })}
        <button onClick={() => setMore(!more)} aria-expanded={more} data-testid="tab-more" className={cx("flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold", more || inMore ? "text-accent dark:text-accent-dark" : "text-ink-soft dark:text-[#9AA3B8]")}>
          <span className={cx("grid h-8 w-12 place-items-center rounded-full transition", (more || inMore) && "bg-accent-soft dark:bg-[#232E55]")}><Icon name="grid" /></span>Więcej</button>
      </div>
    </nav>

    {/* phone: "Więcej" sheet with every module */}
    {more && <div className="fixed inset-0 z-20 lg:hidden" role="dialog" aria-modal="true" aria-label="Wszystkie moduły">
      <button className="absolute inset-0 animate-fade bg-black/40" aria-label="Zamknij" onClick={() => setMore(false)} />
      <div className="absolute inset-x-0 bottom-0 max-h-[80vh] animate-sheet overflow-y-auto rounded-t-3xl bg-paper px-4 pb-[calc(var(--bnav)+1rem)] pt-3 shadow-2xl dark:bg-[#0E1320]" data-testid="more-sheet">
        <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-black/15 dark:bg-white/20" />
        {groups.map((g, gi) => <div key={gi} className="mt-3">
          <div className="mb-2 px-1 text-[11px] font-bold uppercase tracking-widest text-ink-soft dark:text-[#9AA3B8]">{g.title ?? "Nauka"}</div>
          <div className="grid grid-cols-3 gap-2">
            {g.items.filter((n) => gi > 0 || !TABS.includes(n.to)).map((n) => <NavLink key={n.to} to={n.to} className={({ isActive }) => cx("flex flex-col items-center justify-center gap-1.5 rounded-2xl border px-1 py-3 text-center text-xs font-bold", isActive ? "border-accent bg-accent-soft text-accent dark:border-accent-dark dark:bg-[#232E55] dark:text-accent-dark" : "border-black/10 bg-white dark:border-white/10 dark:bg-[#161D2E]")}>
              <Icon name={n.icon} className="h-6 w-6" />{n.short ?? n.label}</NavLink>)}
          </div>
        </div>)}
      </div>
    </div>}
  </div>;
}
