import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useStore } from "../store";
import { GRADES, LESSONS, getLesson, lessonsOf } from "../engine/content";
import { STATUS, mastery, pickQuestion } from "../engine/learning";
import { makeRng, newSeed } from "../engine/rng";
import type { Difficulty, Grade } from "../types";
import { Runner, type Item } from "../components/Runner";
import { Head, Pic, Speak, Tabs } from "../components/ui";

export const LAB_OF: Record<string, [string, string]> = { "s6-01": ["kinh", "Dùng kính hiển vi ảo"], "s6-02": ["kinh", "Soi tế bào bằng kính hiển vi ảo"], "s7-02": ["quanghop", "Thí nghiệm quang hợp"], "s8-03": ["tim", "Đo nhịp tim khi vận động"], "s8-10": ["hesinhthai", "Cân bằng hệ sinh thái"], "s9-01": ["mendel", "Lai như Mendel"], "s9-02": ["mendel", "Lai hai cặp tính trạng"], "s9-04": ["protein", "Từ gene đến protein"], "s9-05": ["protein", "Thử gây đột biến gene"], "s9-10": ["chonloc", "Chọn lọc tự nhiên"] };

export function Path() {
  const { user, attempts, go } = useStore(); const [g, setG] = useState<string>(String(user!.grade)); const L = lessonsOf(Number(g) as Grade);
  return (
    <div><Head title="Lộ trình" sub="Bài xếp từ dễ đến khó. Em có thể học bất kì lớp nào." /><Tabs items={GRADES.map((x) => [String(x), `Lớp ${x}`])} value={g} onChange={setG} />
      {[...new Set(L.map((l) => l.strand))].map((s) => <section key={s} className="mb-6"><h2 className="mb-2 text-lg font-bold">{s}</h2><div className="grid gap-3 sm:grid-cols-2">{L.filter((l) => l.strand === s).map((l) => { const m = mastery(attempts, l.id), done = user!.lessonsDone.includes(l.id); return (
        <button key={l.id} onClick={() => go({ page: "lesson", lessonId: l.id })} className="flex gap-4 rounded-xl border border-slate-200 bg-white p-4 text-left hover:border-teal-600"><Pic k={l.sections[0].image} alt="" className="h-20 w-20 shrink-0" /><span className="flex-1"><span className="flex items-start gap-2 font-bold">Bài {l.order}. {l.title}{done && <Check size={18} className="mt-0.5 shrink-0 text-teal-700" aria-label="Đã học" />}</span><span className="block text-sm text-slate-600">{l.subtitle}</span><span className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-slate-600"><span className={`tag ${STATUS[m.status].tone}`}>{STATUS[m.status].name}</span>{l.minutes} phút{m.answered > 0 && `, đúng ${m.correct}/${m.answered} câu`}</span></span></button>); })}</div></section>)}</div>
  );
}

export function LessonPage({ id }: { id: string }) {
  const { user, go, patchUser } = useStore(); const l = getLesson(id)!; const [items, setItems] = useState<Item[] | null>(null); const [flip, setFlip] = useState<number | null>(null);
  const all = useMemo(() => [`${id}-mo-dau`, ...l.sections.map((_, i) => `${id}-muc-${i + 1}`), `${id}-thuat-ngu`, `${id}-hay-nham`, `${id}-vi-du`], [id, l]);
  const start = () => { const r = makeRng(newSeed()), used = new Set<string>(); const out: Item[] = []; for (const d of [1, 1, 2, 2, 3] as Difficulty[]) { const q = pickQuestion(id, d, used, r, true); if (q) { used.add(q.id); out.push({ question: q }); } } setItems(out); };
  if (items) return <Runner items={items} mode="practice" title={`Luyện nhanh: ${l.title}`} lessonId={id} onExit={() => setItems(null)} />;
  const k = LESSONS.indexOf(l), prev = LESSONS[k - 1], next = LESSONS[k + 1], done = user!.lessonsDone.includes(id), lab = LAB_OF[id];
  return (
    <article className="mx-auto max-w-4xl">
      <button className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-teal-800" onClick={() => go({ page: "path" })}><ArrowLeft size={16} />Lộ trình lớp {l.grade}</button>
      <Head title={`Bài ${l.order}. ${l.title}`} sub={l.subtitle}><Speak k={all} label="Nghe cả bài" /></Head>
      <p className="border-l-4 border-teal-600 pl-4 text-lg leading-relaxed text-slate-800">{l.opening}</p>
      {l.sections.map((s, i) => <section key={i} className="card mt-5"><div className="flex items-center justify-between gap-2"><h2 className="text-xl font-bold">{s.title}</h2><Speak small k={`${id}-muc-${i + 1}`} label="Nghe" /></div><div className={`mt-3 flex flex-col gap-6 sm:flex-row ${i % 2 ? "sm:flex-row-reverse" : ""}`}><Pic k={s.image} alt={`Hình minh họa: ${s.title}`} className="h-56 w-full sm:w-64" /><div className="flex-1 space-y-3 text-[1.05rem] leading-relaxed">{s.body.map((p, j) => <p key={j}>{p}</p>)}</div></div></section>)}
      <section className="mt-8"><div className="mb-3 flex items-center justify-between"><h2 className="text-xl font-bold">Cần nhớ</h2><Speak small k={`${id}-thuat-ngu`} label="Nghe" /></div><p className="mb-3 text-slate-600">Thử tự nói nghĩa trước, rồi bấm vào thẻ để xem.</p><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{l.terms.map((t, i) => <button key={i} onClick={() => setFlip(flip === i ? null : i)} aria-expanded={flip === i} className={`min-h-28 rounded-xl border p-4 text-left ${flip === i ? "border-teal-700 bg-teal-50" : "border-slate-200 bg-white hover:border-teal-600"}`}><strong className="block text-lg">{t.term}</strong><span className="text-slate-700">{flip === i ? t.def : "Bấm để xem nghĩa"}</span></button>)}</div></section>
      <section className="mt-8"><div className="mb-3 flex items-center justify-between"><h2 className="text-xl font-bold">Chỗ hay nhầm</h2><Speak small k={`${id}-hay-nham`} label="Nghe" /></div>{l.mistakes.map((m, i) => <div key={i} className="mb-3 grid overflow-hidden rounded-xl border border-slate-200 bg-white sm:grid-cols-2"><p className="bg-rose-50 p-4"><strong className="text-rose-800">Nhiều bạn nghĩ:</strong> {m.wrong}.</p><p className="bg-emerald-50 p-4"><strong className="text-emerald-800">Thực ra:</strong> {m.right}.</p></div>)}</section>
      <section className="mt-8"><div className="mb-3 flex items-center justify-between"><h2 className="text-xl font-bold">Ví dụ có lời giải</h2><Speak small k={`${id}-vi-du`} label="Nghe" /></div>{l.examples.map((e, i) => <div key={i} className="card mb-3"><h3 className="font-bold">{e.title}</h3><p className="mt-1">{e.problem}</p><ol className="mt-3 list-decimal space-y-1 pl-5">{e.steps.map((s, j) => <li key={j}>{s}</li>)}</ol><p className="mt-3 font-semibold text-teal-800">Kết quả: {e.answer}.</p></div>)}</section>
      <section className="mt-8 flex flex-wrap gap-2 rounded-xl bg-teal-50 p-5"><button className="btn-main" onClick={start}>Làm 5 câu luyện nhanh</button><button className="btn-soft" onClick={() => go({ page: "practice", lessonId: id })}>Vào kho bài tập của bài</button>{lab && <button className="btn-soft" onClick={() => go({ page: "labs", tab: lab[0] })}>{lab[1]}</button>}<button className="btn-soft" onClick={() => patchUser((u) => ({ lessonsDone: done ? u.lessonsDone.filter((x) => x !== id) : [...u.lessonsDone, id], focusLessonId: done ? id : next?.id ?? id }))}>{done ? "Bỏ đánh dấu đã học" : "Đánh dấu đã học xong"}</button>{user!.focusLessonId !== id && <button className="btn-soft" onClick={() => patchUser({ focusLessonId: id })}>Đặt làm bài đang học</button>}</section>
      <div className="mt-6 flex justify-between">{prev ? <button className="btn-soft" onClick={() => go({ page: "lesson", lessonId: prev.id })}><ArrowLeft size={16} />{prev.title}</button> : <span />}{next && <button className="btn-soft" onClick={() => go({ page: "lesson", lessonId: next.id })}>{next.title}<ArrowRight size={16} /></button>}</div>
    </article>
  );
}
