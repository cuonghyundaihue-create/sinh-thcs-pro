import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "../store";
import { SUBJECT } from "../data/subject";
import { GRADES, getLesson, getQuestion, lessonsOf } from "../engine/content";
import { EXAMS, buildExam, makeAttempt, totals, type ExamKind } from "../engine/learning";
import { gradeQuestion, isAnswered } from "../engine/grader";
import { newSeed } from "../engine/rng";
import { viDay, viMinutes } from "../engine/date";
import type { AnswerInput, Grade, Submission } from "../types";
import { InkImages, QuestionView, Solution } from "../components/QuestionView";
import { saveInk } from "../components/Runner";
import { Head } from "../components/ui";

interface Draft { kind: ExamKind; grade: Grade; lessonIds: string[]; seed: number; startedAt: string; answers: Record<string, AnswerInput>; lessonId?: string; title: string }
const vn1 = (n: number) => String(n).replace(".", ",");

export default function Exam() {
  const st = useStore(); const key = `${SUBJECT.id}-de-dang-lam-${st.user!.id}`;
  const [draft, setDraft] = useState<Draft | null>(null); const [view, setView] = useState<Submission | null>(null); const [fresh, setFresh] = useState(false);
  const [grade, setGrade] = useState<Grade>(st.user!.grade); const [lesson, setLesson] = useState(lessonsOf(grade)[0].id); const [half, setHalf] = useState<"1" | "2">("1");
  const saved = useMemo(() => { try { const d = JSON.parse(localStorage.getItem(key) ?? "null") as Draft | null; return d && Date.now() < Date.parse(d.startedAt) + EXAMS[d.kind].minutes * 60000 ? d : null; } catch { return null; } }, [key, draft]);
  const begin = (kind: ExamKind) => { const L = lessonsOf(grade).map((l) => l.id); const ids = kind === "15" ? [lesson] : kind === "45" ? (half === "1" ? L.slice(0, 5) : L.slice(5)) : L; setDraft({ kind, grade, lessonIds: ids, seed: newSeed(), startedAt: new Date().toISOString(), answers: {}, lessonId: kind === "15" ? lesson : undefined, title: `${EXAMS[kind].title}, lớp ${grade}${kind === "15" ? `: ${getLesson(lesson)!.title}` : kind === "45" ? (half === "1" ? " (bài 1 đến 5)" : " (bài 6 đến 10)") : ""}` }); };
  if (view) return <Report s={st.subs.find((x) => x.id === view.id) ?? view} fresh={fresh} onBack={() => { setView(null); setFresh(false); }} />;
  if (draft) return <Sitting draft={draft} storageKey={key} onDone={(s) => { setDraft(null); setFresh(true); setView(s); }} />;
  const exams = [...st.subs.filter((s) => s.mode === "exam" || s.mode === "placement")].reverse();
  return (
    <div><Head title="Kiểm tra" sub="Đề đảo câu mỗi lần, hết giờ tự nộp. Trong lúc làm không có gợi ý." />
      {saved && <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4"><p>Em đang làm dở <strong>{saved.title}</strong>. Đồng hồ vẫn chạy.</p><button className="btn-main" onClick={() => setDraft(saved)}>Làm tiếp</button></div>}
      <label className="mb-4 block max-w-xs font-medium">Lớp<select className="field mt-1" value={grade} onChange={(e) => { const g = Number(e.target.value) as Grade; setGrade(g); setLesson(lessonsOf(g)[0].id); }}>{GRADES.map((g) => <option key={g} value={g}>Lớp {g}</option>)}</select></label>
      <div className="grid gap-4 md:grid-cols-3">{(Object.keys(EXAMS) as ExamKind[]).map((k) => <section key={k} className="card flex flex-col"><h2 className="text-lg font-bold">{EXAMS[k].title}</h2><p className="mt-1 flex-1 text-slate-600">{EXAMS[k].note}</p>
        {k === "15" && <select aria-label="Chọn bài" className="field mt-3" value={lesson} onChange={(e) => setLesson(e.target.value)}>{lessonsOf(grade).map((l) => <option key={l.id} value={l.id}>{l.order}. {l.title}</option>)}</select>}
        {k === "45" && <select aria-label="Chọn phần" className="field mt-3" value={half} onChange={(e) => setHalf(e.target.value as "1" | "2")}><option value="1">Bài 1 đến 5</option><option value="2">Bài 6 đến 10</option></select>}
        <button className="btn-main mt-4" onClick={() => begin(k)}>Bắt đầu</button></section>)}</div>
      <section className="card mt-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold">Kiểm tra đầu vào</h2><p className="text-slate-600">{st.user!.placement ? `Lần gần nhất ngày ${viDay(st.user!.placement.day)}: mức ${st.user!.placement.level}.` : "12 câu, độ khó thay đổi theo sức của em."}</p></div><button className="btn-soft" onClick={() => st.go({ page: "placement" })}>{st.user!.placement ? "Làm lại" : "Làm bài"}</button></section>
      {exams.length > 0 && <section className="mt-6"><h2 className="mb-2 font-bold">Bài đã nộp</h2><ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">{exams.map((s) => { const t = totals(s.attempts); return <li key={s.id}><button className="flex w-full flex-wrap items-center gap-3 px-4 py-3 text-left hover:bg-slate-50" onClick={() => setView(s)}><strong className="w-14 text-lg text-teal-800">{vn1(t.score10)}</strong><span className="flex-1">{s.title}</span><span className="text-sm text-slate-600">{viDay(s.day)}, {viMinutes(s.seconds)}</span></button></li>; })}</ul></section>}
    </div>
  );
}

function Sitting({ draft, storageKey, onDone }: { draft: Draft; storageKey: string; onDone: (s: Submission) => void }) {
  const st = useStore(); const cfg = EXAMS[draft.kind]; const qs = useMemo(() => buildExam(draft.kind, draft.lessonIds, draft.seed), [draft]);
  const [ans, setAns] = useState(draft.answers); const [i, setI] = useState(0); const end = Date.parse(draft.startedAt) + cfg.minutes * 60000; const [left, setLeft] = useState(end - Date.now()); const [ask, setAsk] = useState(false); const sent = useRef(false); const latest = useRef(ans); latest.current = ans;
  const { setGuard, submit, attempts } = st;
  const finish = useCallback(async () => {
    if (sent.current) return; sent.current = true; setGuard(null); localStorage.removeItem(storageKey);
    const out = []; for (const q of qs) out.push(makeAttempt(q, latest.current[q.id] ?? {}, "exam", 0, attempts, await saveInk(latest.current[q.id]?.ink)));
    onDone(submit({ mode: "exam", title: draft.title, grade: draft.grade, lessonId: draft.lessonId, startedAt: draft.startedAt, attempts: out, seconds: Math.min(cfg.minutes * 60, Math.round((Date.now() - Date.parse(draft.startedAt)) / 1000)) }));
  }, [qs, attempts, cfg.minutes, draft, onDone, setGuard, storageKey, submit]);
  useEffect(() => { setGuard("Bài đang làm được giữ lại, em có thể quay lại làm tiếp nếu còn giờ. Đồng hồ vẫn chạy."); return () => setGuard(null); }, [setGuard]);
  useEffect(() => { try { localStorage.setItem(storageKey, JSON.stringify({ ...draft, answers: ans })); } catch { localStorage.setItem(storageKey, JSON.stringify({ ...draft, answers: Object.fromEntries(Object.entries(ans).map(([k, v]) => [k, { ...v, ink: undefined }])) })); } }, [ans, draft, storageKey]);
  useEffect(() => { const t = setInterval(() => { const l = end - Date.now(); setLeft(l); if (l <= 0) void finish(); }, 500); return () => clearInterval(t); }, [end, finish]);
  const q = qs[i], n = qs.filter((x) => isAnswered(x, ans[x.id])).length, s = Math.max(0, Math.floor(left / 1000));
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_260px]">
      <div><Head title={draft.title} /><div className="card"><QuestionView key={q.id} q={q} value={ans[q.id] ?? {}} onChange={(v) => setAns({ ...ans, [q.id]: v })} no={`Câu ${i + 1}/${qs.length}`} showLesson={false} /></div><div className="mt-4 flex justify-between"><button className="btn-soft" disabled={!i} onClick={() => setI(i - 1)}>Câu trước</button>{i + 1 < qs.length ? <button className="btn-main" onClick={() => setI(i + 1)}>Câu sau</button> : <button className="btn-main" onClick={() => setAsk(true)}>Nộp bài</button>}</div></div>
      <aside className="card h-fit lg:sticky lg:top-6"><p className="text-sm text-slate-600">Thời gian còn lại</p><p className={`text-3xl font-bold tabular-nums ${s < 120 ? "text-rose-700" : "text-slate-900"}`} role="timer">{Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")}</p><p className="mt-2 text-sm">Đã làm {n}/{qs.length} câu</p><div className="mt-3 grid grid-cols-5 gap-1.5">{qs.map((x, k) => <button key={x.id} aria-label={`Câu ${k + 1}, ${isAnswered(x, ans[x.id]) ? "đã làm" : "chưa làm"}`} onClick={() => setI(k)} className={`h-9 rounded-md text-sm font-semibold ${k === i ? "ring-2 ring-slate-900" : ""} ${isAnswered(x, ans[x.id]) ? "bg-teal-700 text-white" : "bg-slate-100"}`}>{k + 1}</button>)}</div><button className="btn-main mt-4 w-full" onClick={() => setAsk(true)}>Nộp bài</button></aside>
      {ask && <div className="fixed inset-0 z-40 grid place-items-center bg-slate-900/50 p-4" role="dialog" aria-modal="true"><div className="card max-w-md"><h2 className="text-lg font-bold">Nộp bài?</h2><p className="mt-2">{n < qs.length ? `Còn ${qs.length - n} câu chưa làm.` : "Em đã làm hết các câu."}</p><div className="mt-4 flex justify-end gap-2"><button className="btn-soft" onClick={() => setAsk(false)}>Xem lại bài</button><button className="btn-main" autoFocus onClick={() => { setAsk(false); void finish(); }}>Nộp bài</button></div></div></div>}
    </div>
  );
}

export function Report({ s, fresh, onBack }: { s: Submission; fresh: boolean; onBack: () => void }) {
  const st = useStore(); const t = totals(s.attempts);
  const recheck = (k: number, ids: string[]) => st.update((d) => ({ ...d, submissions: d.submissions.map((x) => (x.id !== s.id ? x : { ...x, attempts: x.attempts.map((a, j) => { if (j !== k) return a; const q = getQuestion(a.questionId)!; const r = gradeQuestion(q, { text: a.answer.text, ink: a.answer.inkIds, checked: ids }); return { ...a, score: r.score, correct: r.correct, xp: Math.round(q.difficulty * 10 * (r.score / r.max)), answer: { ...a.answer, checked: r.matched } }; }) })) }));
  return (
    <div className="mx-auto max-w-3xl"><Head title={s.title} sub={`Nộp ngày ${viDay(s.day)}, làm trong ${viMinutes(s.seconds)}`}><button className="btn-soft" onClick={onBack}>Về trang kiểm tra</button></Head>
      <section className="card flex flex-wrap items-center gap-6"><p className="text-5xl font-bold text-teal-800">{vn1(t.score10)}</p><div><p>{t.score}/{t.max} điểm thành phần, đúng {t.correct}/{t.answered} câu.</p><p>Thêm {t.xp} điểm kinh nghiệm.</p>{fresh && s.attempts.some((a) => a.type === "handwriting" || a.type === "essay") && <p className="mt-1 text-amber-900">Có câu tự luận hoặc viết tay: em đối chiếu bài mẫu và đánh dấu từng ý để điểm được đúng.</p>}</div></section>
      {s.attempts.map((a, k) => { const q = getQuestion(a.questionId); if (!q) return null; const v: AnswerInput = { option: a.answer.option, text: a.answer.text, ink: a.answer.inkIds, checked: a.answer.checked }; const r = gradeQuestion(q, v); return <section key={k} className="card mt-4">{q.type === "handwriting" ? <><p className="font-semibold">Câu {k + 1}. {q.prompt}</p>{a.answer.inkIds?.length ? <InkImages ids={a.answer.inkIds} /> : <p className="mt-2 text-slate-600">Em chưa làm câu này.</p>}</> : <QuestionView q={q} value={v} onChange={() => undefined} result={r} no={`Câu ${k + 1}`} />}<Solution q={q} r={r} value={v} onChecked={q.rubric ? (ids) => recheck(k, ids) : undefined} /></section>; })}
    </div>
  );
}
