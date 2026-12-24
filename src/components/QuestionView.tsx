import { useEffect, useState } from "react";
import { Check, Lightbulb, X } from "lucide-react";
import type { AnswerInput, GradeResult, Question } from "../types";
import { TYPE } from "../types";
import { getLesson } from "../engine/content";
import { hints, passage, whyWrong } from "../engine/learning";
import { HandwritingCanvas } from "./HandwritingCanvas";
import { Level, Speak } from "./ui";

const L = ["A", "B", "C", "D"];
export function QuestionView({ q, value, onChange, result, no, locked, showLesson = true }: { q: Question; value: AnswerInput; onChange: (v: AnswerInput) => void; result?: GradeResult; no?: string; locked?: boolean; showLesson?: boolean }) {
  const off = !!result || locked; const recorded = !q.id.includes(":");
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm text-slate-600">{no && <strong className="text-slate-900">{no}</strong>}<Level d={q.difficulty} /><span>{TYPE[q.type]}</span>{showLesson && <span>{getLesson(q.lessonId)?.title}</span>}{recorded && <Speak small k={`${q.id}-de`} label="Nghe đề" />}</div>
      <p className="mb-4 text-lg font-semibold leading-relaxed text-slate-900" data-testid="prompt">{q.prompt}</p>
      {q.type === "mcq" && <div className="grid gap-2" role="radiogroup" aria-label="Các phương án">{q.options!.map((o, i) => {
        const picked = value.option === i, right = result && i === q.correct, wrong = result && picked && i !== q.correct;
        return <button key={i} type="button" role="radio" aria-checked={picked} disabled={off} onClick={() => onChange({ option: i })} className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-left ${right ? "border-emerald-600 bg-emerald-50" : wrong ? "border-rose-500 bg-rose-50" : picked ? "border-teal-700 bg-teal-50" : "border-slate-300 bg-white enabled:hover:bg-slate-50"}`}><span className="font-bold text-slate-500">{L[i]}</span><span className="flex-1">{o}</span>{right && <Check className="text-emerald-700" size={20} aria-label="Đáp án đúng" />}{wrong && <X className="text-rose-700" size={20} aria-label="Em chọn sai" />}</button>;
      })}</div>}
      {q.type === "short_answer" && <input className="field max-w-md text-lg" aria-label="Đáp án của em" placeholder="Gõ đáp án" value={value.text ?? ""} disabled={off} onChange={(e) => onChange({ text: e.target.value })} />}
      {q.type === "essay" && <textarea className="field min-h-40" aria-label="Bài làm của em" placeholder="Viết câu trả lời đủ ý, dùng đúng thuật ngữ đã học" value={value.text ?? ""} disabled={off} onChange={(e) => onChange({ text: e.target.value })} />}
      {q.type === "handwriting" && <HandwritingCanvas value={value.ink ?? []} disabled={off} onChange={(ink) => onChange({ ...value, ink: ink.filter(Boolean) })} />}
    </div>
  );
}

export function HintPanel({ q, tier, onTier }: { q: Question; tier: number; onTier: (n: number) => void }) {
  const h = hints(q); const cost = ["", "còn 80% điểm", "còn 50% điểm", "còn 20% điểm"];
  return <div className="mt-4">{h.slice(0, tier).map((x, i) => <div key={i} className="mb-2 rounded-lg bg-amber-50 px-4 py-3 text-amber-950"><strong>{x.title}. </strong>{x.text}</div>)}{tier < 3 && <button type="button" className="btn-soft" onClick={() => onTier(tier + 1)}><Lightbulb size={16} />Gợi ý {tier + 1}, {cost[tier + 1]}</button>}</div>;
}

/** Lời giải. Câu tự luận và viết tay cho học sinh đối chiếu từng ý với bài mẫu. */
export function Solution({ q, r, value, onChecked }: { q: Question; r: GradeResult; value: AnswerInput; onChecked?: (ids: string[]) => void }) {
  return (
    <section className={`mt-5 rounded-lg border-l-4 px-5 py-4 ${r.correct ? "border-emerald-600 bg-emerald-50" : "border-amber-500 bg-amber-50"}`} aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-lg" data-testid="feedback">{r.feedback}</strong><span className="font-semibold">{r.score}/{r.max} điểm</span></div>
      {!r.correct && whyWrong(q, value) && <p className="mt-2"><strong>Chỗ sai của em. </strong>{whyWrong(q, value)}</p>}
      {q.rubric && <ul className="mt-3 grid gap-1.5">{q.rubric.map((c) => { const on = r.matched.includes(c.id); return <li key={c.id}>{onChecked ? <label className="flex cursor-pointer items-start gap-2"><input type="checkbox" className="mt-1.5 h-4 w-4 accent-teal-700" checked={on} onChange={() => onChecked(on ? r.matched.filter((x) => x !== c.id) : [...r.matched, c.id])} disabled={q.type === "handwriting" && !value.ink?.length} /><span>{c.label}</span></label> : <span className="flex items-start gap-2">{on ? <Check size={18} className="mt-0.5 text-emerald-700" /> : <X size={18} className="mt-0.5 text-rose-700" />}{c.label}</span>}</li>; })}</ul>}
      {q.rubric && onChecked && <p className="mt-2 text-sm text-slate-700">{q.type === "essay" ? "Phần mềm chấm theo từ khóa nên có thể sót. Em so với bài mẫu rồi đánh dấu lại cho đúng." : "Em so hình của mình với hướng dẫn rồi đánh dấu các ý đã đạt."}</p>}
      <div className="mt-3"><div className="flex items-center gap-2 font-semibold">{q.rubric ? "Bài mẫu" : "Lời giải"}{!q.id.includes(":") && <Speak small k={`${q.id}-giai`} label="Nghe giải" />}</div>{q.solutionSteps.map((s, i) => <p key={i} className="mt-1">{s}</p>)}</div>
      {!r.correct && <div className="mt-3 rounded-lg bg-white px-4 py-3 text-slate-800"><strong>Đọc lại trong bài, mục “{passage(q).section}”. </strong>{passage(q).text}</div>}
    </section>
  );
}
export function InkImages({ ids }: { ids: string[] }) {
  const [src, set] = useState<string[]>([]);
  useEffect(() => { let on = true; Promise.all(ids.map((i) => window.studyApp?.readInk(i) ?? null)).then((r) => on && set(r.filter(Boolean) as string[])); return () => { on = false; }; }, [ids]);
  return <div className="mt-2 grid gap-2">{src.map((s, i) => <img key={i} src={s} alt={`Bài viết tay trang ${i + 1}`} className="max-h-80 rounded border border-slate-200" />)}</div>;
}
