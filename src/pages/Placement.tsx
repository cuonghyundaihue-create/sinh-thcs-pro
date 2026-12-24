import { useMemo, useRef, useState } from "react";
import { useStore } from "../store";
import { GRADES, getLesson } from "../engine/content";
import { PLACEMENT_LENGTH, makeAttempt, nextPlacement, placementResult, type PlacementState } from "../engine/learning";
import { isAnswered } from "../engine/grader";
import { newSeed } from "../engine/rng";
import type { AnswerInput, Attempt, Grade, User } from "../types";
import { QuestionView } from "../components/QuestionView";
import { Bar, Head } from "../components/ui";

export default function Placement() {
  const st = useStore(); const [grade, setGrade] = useState<Grade>(st.user!.grade); const [s, setS] = useState<PlacementState | null>(null); const [v, setV] = useState<AnswerInput>({}); const [res, setRes] = useState<User["placement"]>(); const list = useRef<Attempt[]>([]); const start = useRef("");
  const q = useMemo(() => (s ? nextPlacement(s) : undefined), [s]);
  if (res) return <div className="mx-auto max-w-2xl"><Head title="Kết quả đầu vào" /><section className="card"><p className="text-slate-600">Mức hiện tại với chương trình lớp {res.grade}</p><p className="text-4xl font-bold text-teal-800">{res.level}</p><p className="mt-1">Đạt {String(res.score).replace(".", ",")} điểm, câu khó tính nhiều điểm hơn câu dễ.</p><h2 className="mt-5 font-bold">{res.weakLessonIds.length ? "Các bài nên học lại, theo thứ tự" : "Em nắm tốt các bài đã hỏi. Hãy bắt đầu từ bài 1 và luyện câu khó."}</h2><ol className="mt-2 list-decimal space-y-1 pl-5">{res.weakLessonIds.map((id) => <li key={id}><button className="font-semibold text-teal-800 underline" onClick={() => st.go({ page: "lesson", lessonId: id })}>{getLesson(id)!.title}</button></li>)}</ol><button className="btn-main mt-5" onClick={() => st.go({ page: "lesson", lessonId: res.startLessonId })}>Học bài đầu tiên: {getLesson(res.startLessonId)!.title}</button></section></div>;
  if (!s || !q) return <div className="mx-auto max-w-2xl"><Head title="Kiểm tra đầu vào" sub="Để phần mềm biết em nên học từ đâu." /><section className="card"><p>{PLACEMENT_LENGTH} câu, khoảng 10 phút. Làm đúng thì câu sau khó hơn, làm sai thì câu sau dễ hơn. Không biết thì bấm bỏ qua, đừng đoán bừa.</p><label className="mt-4 block max-w-xs font-medium">Chương trình lớp<select className="field mt-1" value={grade} onChange={(e) => setGrade(Number(e.target.value) as Grade)}>{GRADES.map((g) => <option key={g} value={g}>Lớp {g}</option>)}</select></label><div className="mt-5 flex gap-2"><button className="btn-main" onClick={() => { list.current = []; start.current = new Date().toISOString(); st.setGuard("Bài kiểm tra đầu vào chưa xong, rời đi thì phải làm lại từ đầu."); setS({ grade, seed: newSeed(), asked: [] }); }}>Bắt đầu</button><button className="btn-soft" onClick={() => st.go({ page: "home" })}>Để sau</button></div></section></div>;
  const answer = (input: AnswerInput) => {
    const a = makeAttempt(q, input, "placement", 0, st.attempts); list.current.push(a); const ns = { ...s, asked: [...s.asked, { question: q, correct: a.correct }] }; setV({});
    if (nextPlacement(ns)) return setS(ns);
    const r = placementResult(ns); st.setGuard(null); st.submit({ mode: "placement", title: `Kiểm tra đầu vào lớp ${grade}`, grade, startedAt: start.current, attempts: list.current }); st.patchUser({ placement: r, focusLessonId: r.startLessonId, grade }); setRes(r);
  };
  return <div className="mx-auto max-w-3xl"><Head title="Kiểm tra đầu vào" /><div className="mb-4"><Bar value={(s.asked.length / PLACEMENT_LENGTH) * 100} label="Tiến độ" /></div><form className="card" onSubmit={(e) => { e.preventDefault(); if (isAnswered(q, v)) answer(v); }}><QuestionView key={q.id} q={q} value={v} onChange={setV} no={`Câu ${s.asked.length + 1}/${PLACEMENT_LENGTH}`} showLesson={false} /><div className="mt-5 flex justify-end gap-2"><button type="button" className="btn-soft" onClick={() => answer({})}>Em không biết</button><button className="btn-main" disabled={!isAnswered(q, v)}>Trả lời</button></div></form></div>;
}
