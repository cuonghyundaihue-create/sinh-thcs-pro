import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import type { AnswerInput, Attempt, Mode, Question, Submission } from "../types";
import { gradeQuestion, isAnswered } from "../engine/grader";
import { makeAttempt, totals } from "../engine/learning";
import { useStore } from "../store";
import { HintPanel, QuestionView, Solution } from "./QuestionView";
import { Bar, Head, stopAudio } from "./ui";

export async function saveInk(ink?: string[]): Promise<string[] | undefined> {
  if (!ink?.length || !window.studyApp) return undefined;
  const ids = ink.map(() => crypto.randomUUID()); await Promise.all(ids.map((id, i) => window.studyApp!.saveInk(id, ink[i]))); return ids;
}
export interface Item { question: Question; why?: string }
/** Làm lần lượt từng câu, chấm ngay. Mỗi câu trả lời xong được lưu luôn nên tắt giữa chừng không mất bài. */
export function Runner({ items, mode, title, lessonId, onDone, onExit }: { items: Item[]; mode: Mode; title: string; lessonId?: string; onDone?: (s: Submission) => void; onExit: () => void }) {
  const st = useStore(); const [i, setI] = useState(0); const [v, setV] = useState<AnswerInput>({}); const [tier, setTier] = useState(0); const [checked, setChecked] = useState(false);
  const [done, setDone] = useState<Attempt[]>([]); const subId = useRef(crypto.randomUUID()); const started = useRef(new Date().toISOString()); const history = useRef(st.attempts); const [finished, setFinished] = useState<Submission | null>(null); const [busy, setBusy] = useState(false);
  useEffect(() => () => stopAudio(), []);
  if (!items.length) return null;
  const q = items[i]?.question;
  const save = (attempts: Attempt[]) => {
    const now = new Date(); const rec: Submission = { id: subId.current, userId: st.user!.id, mode, title, grade: items[0].question.grade, lessonId, startedAt: started.current, submittedAt: now.toISOString(), day: attempts.at(-1)!.day, seconds: Math.min(7200, Math.round((now.getTime() - Date.parse(started.current)) / 1000)), attempts };
    st.update((d) => ({ ...d, submissions: [...d.submissions.filter((s) => s.id !== rec.id), rec] })); return rec;
  };
  const check = () => { setChecked(true); save([...done, makeAttempt(q, v, mode, tier, [...history.current, ...done])]); };
  const next = async () => {
    setBusy(true); stopAudio();
    const list = [...done, makeAttempt(q, v, mode, tier, [...history.current, ...done], await saveInk(v.ink))];
    const rec = save(list); setDone(list); setBusy(false);
    if (i + 1 < items.length) { setI(i + 1); setV({}); setTier(0); setChecked(false); document.getElementById("main")?.scrollTo(0, 0); } else { setFinished(rec); onDone?.(rec); }
  };
  if (finished) { const t = totals(finished.attempts); return <div className="card mx-auto max-w-2xl text-center"><h1 className="text-2xl font-bold">Xong {title.toLowerCase()}</h1><p className="mt-3 text-lg">Đúng <strong>{t.correct}/{t.answered}</strong> câu, <strong>{String(t.score10).replace(".", ",")}</strong> điểm, thêm <strong>{t.xp}</strong> điểm kinh nghiệm.</p><p className="mt-1 text-slate-600">{t.wrong ? `${t.wrong} câu sai đã vào Sổ tay câu sai, ngày mai ôn lại.` : "Không sai câu nào. Rất tốt!"}</p><div className="mt-5 flex justify-center gap-2"><button className="btn-main" onClick={onExit}>Tiếp tục học</button>{t.wrong > 0 && <button className="btn-soft" onClick={() => st.go({ page: "mistakes" })}>Mở sổ câu sai</button>}</div></div>; }
  const r = checked ? gradeQuestion(q, v) : undefined;
  return (
    <div className="mx-auto max-w-3xl">
      <Head title={title} sub={items[i].why}><button className="btn-soft" onClick={onExit}>{done.length ? "Nghỉ, bài đã lưu" : "Thoát"}</button></Head>
      <div className="mb-4"><Bar value={(i / items.length) * 100} label="Tiến độ" /></div>
      <form className="card" onSubmit={(e) => { e.preventDefault(); if (r) void next(); else if (isAnswered(q, v)) check(); }}>
        <QuestionView key={q.id + i} q={q} value={v} onChange={setV} result={r} no={`Câu ${i + 1}/${items.length}`} />
        {!r && <HintPanel q={q} tier={tier} onTier={setTier} />}
        {r && <Solution q={q} r={r} value={v} onChecked={(ids) => setV({ ...v, checked: ids })} />}
        <div className="mt-5 flex justify-end">{r ? <button type="submit" className="btn-main" disabled={busy} autoFocus>{i + 1 < items.length ? "Câu tiếp theo" : "Xem kết quả"}<ArrowRight size={16} /></button> : <button type="submit" className="btn-main" disabled={!isAnswered(q, v)}>Kiểm tra</button>}</div>
      </form>
    </div>
  );
}
