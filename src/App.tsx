import { lazy, Suspense, useEffect, useState } from "react";
import { Activity, Award, BookOpen, CalendarCheck, ClipboardCheck, FlaskConical, Home, Images, LogOut, NotebookPen, PencilLine, PersonStanding, Settings as Gear } from "lucide-react";
import { StoreProvider, useStore, type Page } from "./store";
import { CHANGELOG, SUBJECT } from "./data/subject";
import { dueMistakes, rankOf, totals } from "./engine/learning";
import { stopAudio } from "./components/ui";
import { UpdateBanner } from "./components/UpdateBanner";
import Auth from "./pages/Auth"; import HomePage from "./pages/Home"; import Daily from "./pages/Daily"; import { Path, LessonPage } from "./pages/Lessons"; import Practice from "./pages/Practice"; import Mistakes from "./pages/Mistakes"; import Exam from "./pages/Exam"; import Placement from "./pages/Placement"; import Atlas from "./pages/Atlas"; import Evaluation from "./pages/Evaluation"; import Rank from "./pages/Rank"; import SettingsPage from "./pages/Settings";
const Labs = lazy(() => import("./pages/Labs")); const Body = lazy(() => import("./pages/Body"));

const NAV: [Page, string, typeof Home][] = [["home", "Tổng quan", Home], ["daily", "Bài học hôm nay", CalendarCheck], ["path", "Lộ trình", BookOpen], ["practice", "Kho bài tập", PencilLine], ["mistakes", "Sổ tay câu sai", NotebookPen], ["exam", "Kiểm tra", ClipboardCheck], ["labs", "Thí nghiệm ảo", FlaskConical], ["body", "Cơ thể người 3D", PersonStanding], ["atlas", "Thư viện hình", Images], ["eval", "Đánh giá năng lực", Activity], ["rank", "Bảng xếp hạng", Award], ["settings", "Cài đặt", Gear]];

function Shell() {
  const [ver, setVer] = useState(CHANGELOG[0].version); useEffect(() => { window.studyApp?.getVersion().then(setVer); }, []);
  const { user, route, go, attempts, notice, clearNotice, saveError, update } = useStore();
  useEffect(() => () => stopAudio(), [route]);
  const alerts = <>{notice && <div role="alert" className="flex items-center justify-between gap-3 bg-amber-100 px-6 py-3 text-amber-950">{notice}<button className="btn-soft" onClick={clearNotice}>Đã hiểu</button></div>}
    {saveError && <div role="alert" className="bg-rose-100 px-6 py-3 text-rose-900">{saveError}</div>}</>;
  if (!user) return <>{alerts}<Auth /></>;
  const due = dueMistakes(attempts).length, rank = rankOf(totals(attempts).xp);
  const active = route.page === "lesson" ? "path" : route.page === "placement" ? "exam" : route.page;
  return (
    <div className="flex h-screen">
      <nav className="flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white" aria-label="Các mục học">
        <div className="px-5 py-4"><div className="text-lg font-bold text-teal-800">{SUBJECT.app}</div><div className="text-sm text-slate-600">{user.fullName}, lớp {user.grade}</div><div className="text-sm text-slate-600">Hạng {rank.name}</div></div>
        <div className="flex-1 overflow-y-auto px-3">{NAV.map(([p, n, I]) => <button key={p} aria-current={active === p ? "page" : undefined} onClick={() => go({ page: p })} className={`mb-0.5 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium ${active === p ? "bg-teal-700 text-white" : "text-slate-700 hover:bg-slate-100"}`}><I size={18} />{n}{p === "mistakes" && due > 0 && <span className={`ml-auto rounded-full px-2 text-xs font-bold ${active === p ? "bg-white text-teal-800" : "bg-rose-700 text-white"}`}>{due}</span>}</button>)}</div>
        <button className="m-3 mb-1 flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100" onClick={() => { stopAudio(); go({ page: "home" }); update((d) => ({ ...d, activeUserId: null })); }}><LogOut size={18} />Đăng xuất</button><p className="px-6 pb-3 text-xs text-slate-600">Phiên bản v{ver}</p>
      </nav>
      <main id="main" className="flex-1 overflow-y-auto"><UpdateBanner />
        {alerts}
        <div className="mx-auto max-w-6xl p-6 lg:p-8"><Suspense fallback={<p className="text-slate-600">Đang mở...</p>}>
          {route.page === "home" && <HomePage />}{route.page === "daily" && <Daily />}{route.page === "path" && <Path />}{route.page === "lesson" && <LessonPage key={route.lessonId} id={route.lessonId!} />}
          {route.page === "practice" && <Practice key={route.lessonId} initial={route.lessonId} />}{route.page === "mistakes" && <Mistakes />}{route.page === "exam" && <Exam />}{route.page === "placement" && <Placement />}
          {route.page === "labs" && <Labs initial={route.tab} />}{route.page === "body" && <Body />}{route.page === "atlas" && <Atlas />}{route.page === "eval" && <Evaluation />}{route.page === "rank" && <Rank />}{route.page === "settings" && <SettingsPage />}
        </Suspense></div>
      </main>
    </div>
  );
}
export default function App() { return <StoreProvider><Shell /></StoreProvider>; }
