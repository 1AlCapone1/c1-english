import { useEffect, useRef, useState, type FormEvent } from "react";
import { useAuth } from "../lib/auth";
import { listHidden, unhideWord, updateProfile } from "../lib/api";
import { useAsync } from "../lib/useAsync";
import { clearAll, exportAll, importAll, lastBackup, markBackup, usedBytes } from "../lib/localdb";
import { applyTheme } from "../lib/theme";
import { Button, Card, Confirm, Feedback, Loading, PageHeader, inputCls } from "../components/ui";
import type { Level } from "../lib/types";

export default function Settings() {
  const { profile, refreshProfile } = useAuth();
  const [name, setName] = useState(profile?.display_name ?? ""); const [level, setLevel] = useState<Level>(profile?.level ?? "B2"); const [goal, setGoal] = useState(profile?.daily_goal_min ?? 20); const [theme, setTheme] = useState(profile?.theme ?? "system");
  const [msg, setMsg] = useState<{ tone: "ok" | "bad"; t: string } | null>(null);
  async function save(e: FormEvent) {
    e.preventDefault(); setMsg(null);
    if (name.trim().length < 2) return setMsg({ tone: "bad", t: "Nazwa musi mieć co najmniej 2 znaki." });
    try { await updateProfile({ display_name: name.trim().slice(0, 60), level, daily_goal_min: goal, theme }); applyTheme(theme); await refreshProfile(); setMsg({ tone: "ok", t: "Zapisano." }); } catch (er) { setMsg({ tone: "bad", t: er instanceof Error ? er.message : String(er) }); }
  }
  return <div className="max-w-2xl">
    <PageHeader title="Ustawienia" lead="Dane zapisują się tylko w tej przeglądarce na tym urządzeniu." />
    <Card><form onSubmit={save} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm font-bold">Imię lub pseudonim<input className={inputCls} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></label>
      <label className="flex flex-col gap-1 text-sm font-bold">Aktualny poziom<select className={inputCls} value={level} onChange={(e) => setLevel(e.target.value as Level)}>{["B2", "C1", "C2"].map((l) => <option key={l}>{l}</option>)}</select></label>
      <label className="flex flex-col gap-1 text-sm font-bold">Dzienny cel (minuty)<select className={inputCls} value={goal} onChange={(e) => setGoal(Number(e.target.value))}>{[10, 15, 20, 30, 45, 60].map((n) => <option key={n}>{n}</option>)}</select></label>
      <label className="flex flex-col gap-1 text-sm font-bold">Motyw<select className={inputCls} value={theme} onChange={(e) => setTheme(e.target.value as typeof theme)}><option value="system">Systemowy</option><option value="light">Jasny</option><option value="dark">Ciemny</option></select></label>
      {msg && <Feedback tone={msg.tone}>{msg.t}</Feedback>}
      <div><Button type="submit">Zapisz</Button></div></form></Card>
    <InstallApp />
    <Backup />
    <HiddenWords />
  </div>;
}


/** Words removed with "Wyrzuć" – they are not offered in flashcards and daily lessons until restored. */
function HiddenWords() {
  const list = useAsync(listHidden);
  const [busy, setBusy] = useState<string | null>(null);
  return <div data-testid="hidden-words"><Card className="mt-4"><h2 className="font-display text-lg font-bold">Wyrzucone słowa</h2>
    <p className="mt-1 text-sm text-ink-soft">Hasła, które wyrzuciłeś z nauki. Nie pojawiają się w fiszkach ani w codziennej lekcji. Przywróć, jeśli chcesz się ich jednak uczyć.</p>
    {list.loading ? <Loading /> : list.error ? <Feedback tone="warn">{list.error}</Feedback> : !list.data?.length ? <p className="mt-3 text-sm">Brak wyrzuconych słów.</p> :
      <ul className="mt-3">{list.data.map((v) => <li key={v.id} className="flex items-center justify-between gap-3 border-t border-black/5 py-2 first:border-0 dark:border-white/5">
        <span><b>{v.term}</b> <span className="text-ink-soft">– {v.translation_pl}</span></span>
        <Button size="sm" variant="quiet" disabled={busy === v.id} onClick={async () => { setBusy(v.id); try { await unhideWord(v.id); list.reload(); } finally { setBusy(null); } }}>Przywróć</Button></li>)}</ul>}
  </Card></div>;
}


/** Everything lives in this browser – the backup file is the only way to move progress or keep it safe. */
function Backup() {
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ tone: "ok" | "bad" | "warn"; t: string } | null>(null);
  const [, force] = useState(0);
  const last = lastBackup();
  function download() {
    const blob = new Blob([JSON.stringify(exportAll())], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `c1-english-kopia-${new Date().toISOString().slice(0, 10)}.json`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    markBackup(); force((n) => n + 1); setMsg({ tone: "ok", t: "Kopia zapasowa pobrana." });
  }
  async function restore(f: File) {
    setMsg(null);
    try { importAll(JSON.parse(await f.text())); setMsg({ tone: "ok", t: "Przywrócono dane z kopii. Odświeżam…" }); setTimeout(() => location.reload(), 800); }
    catch (e) { setMsg({ tone: "bad", t: e instanceof SyntaxError ? "Plik nie jest poprawną kopią (JSON)." : e instanceof Error ? e.message : String(e) }); }
  }
  return <div data-testid="backup"><Card className="mt-4"><h2 className="font-display text-lg font-bold">Kopia zapasowa</h2>
    <p className="mt-1 text-sm text-ink-soft">Postępy (fiszki, powtórki, błędy, testy, wypracowania) są zapisane w tej przeglądarce. Wyczyszczenie danych przeglądarki je usunie – rób kopię co jakiś czas. Plik kopii przeniesiesz też na inne urządzenie.</p>
    <p className="mt-2 text-sm">Ostatnia kopia: <b>{last ? new Date(last).toLocaleString("pl-PL") : "jeszcze nie zrobiona"}</b> · zajęte miejsce: {(usedBytes() / 1024).toFixed(0)} KB</p>
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <Button onClick={download} data-testid="backup-export">Pobierz kopię</Button>
      <Button variant="quiet" onClick={() => file.current?.click()} data-testid="backup-import">Wczytaj kopię…</Button>
      <input ref={file} type="file" accept="application/json,.json" className="hidden" data-testid="backup-file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void restore(f); }} />
      <Confirm label="Usunąć wszystkie postępy z tej przeglądarki?" onConfirm={() => { clearAll(); location.reload(); }}><Button variant="danger">Usuń wszystkie dane</Button></Confirm>
    </div>
    {msg && <div className="mt-3"><Feedback tone={msg.tone}>{msg.t}</Feedback></div>}
  </Card></div>;
}

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
let deferredInstall: InstallEvent | null = null;
if (typeof window !== "undefined") window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredInstall = e as InstallEvent; });

/** Install as a phone app (PWA): home-screen icon, full screen, works offline. */
function InstallApp() {
  const standalone = typeof window !== "undefined" && (matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const [canPrompt, setCanPrompt] = useState(!!deferredInstall);
  useEffect(() => { const f = () => setTimeout(() => setCanPrompt(!!deferredInstall)); window.addEventListener("beforeinstallprompt", f); return () => window.removeEventListener("beforeinstallprompt", f); }, []);
  return <div data-testid="install-app"><Card className="mt-4"><h2 className="font-display text-lg font-bold">Aplikacja na telefon</h2>
    {standalone ? <p className="mt-1 text-sm">Używasz zainstalowanej aplikacji. Działa też bez internetu.</p> : <>
      <p className="mt-1 text-sm text-ink-soft">Zainstaluj kurs na ekranie głównym: ikona, pełny ekran, działa bez internetu.</p>
      {canPrompt ? <div className="mt-3"><Button onClick={async () => { const e = deferredInstall; if (!e) return; await e.prompt(); await e.userChoice; deferredInstall = null; setCanPrompt(false); }}>Zainstaluj aplikację</Button></div>
        : ios ? <p className="mt-2 text-sm">iPhone (Safari): <b>Udostępnij</b> (kwadrat ze strzałką) → <b>Do ekranu początkowego</b> → <b>Dodaj</b>.</p>
        : <p className="mt-2 text-sm">Android (Chrome): menu <b>⋮</b> → <b>Zainstaluj aplikację</b> (lub <b>Dodaj do ekranu głównego</b>).</p>}</>}
    <p className="mt-2 text-sm text-ink-soft">Postępy z innej przeglądarki przeniesiesz kopią zapasową: pobierz ją tam, a potem <b>w zainstalowanej aplikacji</b> wybierz „Wczytaj kopię…” (na iPhonie aplikacja ma osobną pamięć niż Safari).</p>
  </Card></div>;
}
