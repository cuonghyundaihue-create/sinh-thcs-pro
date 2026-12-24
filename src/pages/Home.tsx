import { useStore } from "../store";
import { attemptsOf, dueMistakes, evaluation, focusLesson, mastery, rankOf, streak } from "../engine/learning";
import { dayKey, viMinutes } from "../engine/date";
import { lessonsOf } from "../engine/content";
import { Bar, Head, Pic } from "../components/ui";

export default function HomePage() {
  const { user, subs, attempts, go } = useStore(); const u = user!; const today = dayKey(); const e = evaluation(u, subs); const f = focusLesson(u, attempts);
  const secs = u.studySeconds[today] ?? 0, goal = u.goalMinutes * 60, due = dueMistakes(attempts).length, rank = rankOf(e.all.xp), L = lessonsOf(u.grade), done = L.filter((l) => u.lessonsDone.includes(l.id)).length;
  const doneToday = attemptsOf(subs.filter((s) => s.mode === "daily" && s.day === today)).length > 0;
  return (
    <div>
      <Head title={`Chào ${u.fullName.split(" ").at(-1)}`} sub={`Hôm nay học Sinh lớp ${u.grade}`} />
      <div className="grid gap-5 lg:grid-cols-3">
        <section className="card flex flex-col gap-5 sm:flex-row lg:col-span-2"><Pic k={f.sections[0].image} alt="" className="h-44 w-full sm:w-52" /><div className="flex flex-1 flex-col"><p className="text-slate-600">Bài đang học, lớp {f.grade}</p><h2 className="text-xl font-bold">{f.title}</h2><p className="mt-1 flex-1 text-slate-700">{f.opening}</p><div className="mt-4 flex flex-wrap gap-2"><button className="btn-main" onClick={() => go({ page: "lesson", lessonId: f.id })}>Học bài này</button><button className="btn-soft" onClick={() => go({ page: "daily" })}>{doneToday ? "Luyện thêm hôm nay" : "Làm bài học hôm nay"}</button></div></div></section>
        <section className="card"><h2 className="font-bold">Mục tiêu hôm nay</h2><p className="mt-2 text-2xl font-bold text-teal-800">{viMinutes(secs)}<span className="text-base font-medium text-slate-600"> / {u.goalMinutes} phút</span></p><div className="mt-2"><Bar value={(secs / goal) * 100} label="Mục tiêu hôm nay" /></div><p className="mt-4">Học liên tiếp <strong>{streak(u, attempts)} ngày</strong></p><p className="mt-1">Hạng <strong>{rank.name}</strong>{rank.next && `, còn ${rank.need} điểm lên ${rank.next}`}</p></section>
      </div>
      {!u.placement && <section className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-teal-800 p-5 text-white"><div><h2 className="font-bold">Làm bài kiểm tra đầu vào</h2><p className="text-teal-50">12 câu, khoảng 10 phút. Phần mềm sẽ biết em nên bắt đầu từ bài nào.</p></div><button className="btn bg-white text-teal-900 hover:bg-teal-50" onClick={() => go({ page: "placement" })}>Bắt đầu</button></section>}
      {due > 0 && <section className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-5"><p><strong>{due} câu từng sai</strong> đến hạn ôn hôm nay.</p><button className="btn-main" onClick={() => go({ page: "mistakes" })}>Ôn ngay</button></section>}
      <section className="card mt-5"><div className="mb-3 flex items-center justify-between"><h2 className="font-bold">Chương trình lớp {u.grade}: đã học {done}/{L.length} bài</h2><button className="text-sm font-semibold text-teal-800 underline" onClick={() => go({ page: "path" })}>Xem lộ trình</button></div>
        <ol className="grid gap-x-8 sm:grid-cols-2">{L.map((l) => { const m = mastery(attempts, l.id); return <li key={l.id}><button className="flex w-full items-center gap-3 border-b border-slate-100 py-2 text-left hover:text-teal-800" onClick={() => go({ page: "lesson", lessonId: l.id })}><span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-bold ${u.lessonsDone.includes(l.id) ? "bg-teal-700 text-white" : "bg-slate-100 text-slate-600"}`}>{l.order}</span><span className="flex-1">{l.title}</span><span className="text-sm text-slate-600">{m.answered ? `đúng ${m.accuracy}%` : ""}</span></button></li>; })}</ol></section>
    </div>
  );
}
