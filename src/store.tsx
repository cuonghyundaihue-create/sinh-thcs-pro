import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Attempt, Database, Grade, Mode, Settings, Submission, User } from "./types";
import { loadDb, saveDb } from "./services/db";
import { attemptsOf, subsOf } from "./engine/learning";
import { dayKey } from "./engine/date";

export type Page = "home" | "daily" | "path" | "lesson" | "practice" | "mistakes" | "exam" | "placement" | "labs" | "body" | "atlas" | "eval" | "rank" | "settings";
export interface Route { page: Page; lessonId?: string; tab?: string }
interface Store {
  db: Database; user: User | null; subs: Submission[]; attempts: Attempt[]; route: Route; notice?: string; saveError?: string;
  go: (r: Route) => void; setGuard: (msg: string | null) => void; clearNotice: () => void;
  update: (f: (db: Database) => Database) => void; patchUser: (p: Partial<User> | ((u: User) => Partial<User>)) => void; patchSettings: (p: Partial<Settings>) => void;
  submit: (s: { mode: Mode; title: string; grade: Grade; lessonId?: string; startedAt: string; attempts: Attempt[]; seconds?: number }) => Submission;
}
const Ctx = createContext<Store | null>(null);
export const useStore = () => useContext(Ctx)!;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<Database | null>(null);
  const [route, setRoute] = useState<Route>({ page: "home" });
  const [notice, setNotice] = useState<string>();
  const [saveError, setSaveError] = useState<string>();
  const [fatal, setFatal] = useState<string>();
  const [leaving, setLeaving] = useState<Route | null>(null);
  const guard = useRef<string | null>(null);
  const loaded = useRef(false);

  useEffect(() => { loadDb().then((r) => { setDb(r.db); setNotice(r.notice); }).catch((e) => setFatal(String(e?.message ?? e))); }, []);
  useEffect(() => {
    if (!db) return;
    if (!loaded.current) { loaded.current = true; if (!db.users.length) return; }
    const t = setTimeout(() => saveDb(db).then(() => setSaveError(undefined)).catch(() => setSaveError("Chưa lưu được bài học. Kiểm tra ổ đĩa còn trống không rồi thử lại.")), 150);
    return () => clearTimeout(t);
  }, [db]);
  const scale = db?.settings.fontScale ?? 1;
  useEffect(() => { document.documentElement.style.setProperty("--scale", String(scale)); }, [scale]);

  const go = useCallback((r: Route) => { if (guard.current) setLeaving(r); else { setRoute(r); document.getElementById("main")?.scrollTo(0, 0); } }, []);
  const setGuard = useCallback((m: string | null) => { guard.current = m; }, []);
  const update = useCallback((f: (d: Database) => Database) => setDb((d) => (d ? f(d) : d)), []);
  const patchUser = useCallback((p: Partial<User> | ((u: User) => Partial<User>)) => update((d) => ({ ...d, users: d.users.map((u) => (u.id === d.activeUserId ? { ...u, ...(typeof p === "function" ? p(u) : p) } : u)) })), [update]);
  const patchSettings = useCallback((p: Partial<Settings>) => update((d) => ({ ...d, settings: { ...d.settings, ...p } })), [update]);
  const user = db?.users.find((u) => u.id === db.activeUserId) ?? null;

  // Thời gian học thật: chỉ đếm khi cửa sổ đang mở và học sinh có thao tác trong 2 phút gần nhất.
  const uid = user?.id;
  useEffect(() => {
    if (!uid) return;
    let last = Date.now(); const touch = () => { last = Date.now(); };
    const ev = ["pointerdown", "pointermove", "keydown", "wheel"]; ev.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    const t = setInterval(() => { const audio = document.querySelector("audio[data-playing='1']"); if (!document.hidden && (Date.now() - last < 120000 || audio)) patchUser((u) => ({ studySeconds: { ...u.studySeconds, [dayKey()]: (u.studySeconds[dayKey()] ?? 0) + 20 } })); }, 20000);
    return () => { clearInterval(t); ev.forEach((e) => window.removeEventListener(e, touch)); };
  }, [uid, patchUser]);

  const subs = useMemo(() => (db && uid ? subsOf(db, uid) : []), [db, uid]);
  const attempts = useMemo(() => attemptsOf(subs), [subs]);
  const submit: Store["submit"] = (s) => {
    const now = new Date();
    const rec: Submission = { ...s, id: crypto.randomUUID(), userId: uid!, submittedAt: now.toISOString(), day: dayKey(now), seconds: s.seconds ?? Math.min(7200, Math.round((now.getTime() - new Date(s.startedAt).getTime()) / 1000)) };
    update((d) => ({ ...d, submissions: [...d.submissions, rec] }));
    return rec;
  };
  if (fatal) return <div className="m-10 card"><h1 className="text-xl font-bold">Chưa mở được dữ liệu học</h1><p className="mt-2">{fatal}</p><p className="mt-2">Dữ liệu cũ vẫn còn nguyên trong máy. Em tắt phần mềm rồi mở lại, nếu vẫn lỗi hãy nhờ bố mẹ.</p></div>;
  if (!db) return <div className="grid h-screen place-items-center text-slate-600">Đang mở bài học...</div>;
  return (
    <Ctx.Provider value={{ db, user, subs, attempts, route, notice, saveError, go, setGuard, clearNotice: () => setNotice(undefined), update, patchUser, patchSettings, submit }}>
      {children}
      {leaving && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 p-4" role="dialog" aria-modal="true"><div className="card max-w-md"><h2 className="text-lg font-bold">Rời khỏi bài đang làm?</h2><p className="mt-2 text-slate-700">{guard.current}</p><div className="mt-4 flex justify-end gap-2"><button className="btn-soft" autoFocus onClick={() => setLeaving(null)}>Làm tiếp</button><button className="btn bg-rose-700 text-white hover:bg-rose-800" onClick={() => { guard.current = null; setRoute(leaving); setLeaving(null); }}>Rời đi</button></div></div></div>}
    </Ctx.Provider>
  );
}
