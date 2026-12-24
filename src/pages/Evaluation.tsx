import { useState } from "react";
import { useStore } from "../store";
import { STATUS, evaluation, sum } from "../engine/learning";
import { viDay, viMinutes } from "../engine/date";
import { DIFF, type Difficulty } from "../types";
import { lessonsOf } from "../engine/content";
import { Bar, Empty, Head, Tabs } from "../components/ui";

export default function Evaluation() {
  const { user, subs, go } = useStore(); const e = evaluation(user!, subs); const [g, setG] = useState(String(user!.grade));
  if (!e.all.answered) return <><Head title="Đánh giá năng lực" /><Empty text="Chưa có bài làm nào để đánh giá. Em làm kiểm tra đầu vào hoặc luyện vài câu trước nhé." action={<button className="btn-main" onClick={() => go({ page: "placement" })}>Làm kiểm tra đầu vào</button>} /></>;
  const top = Math.max(1, ...e.days.map((d) => d.answered)); const L = new Set(lessonsOf(Number(g) as 6).map((l) => l.id)); const rows = e.lessons.filter((l) => L.has(l.lesson.id)); const gt = e.grades.find((x) => String(x.key) === g)!;
  return (
    <div><Head title="Đánh giá năng lực" sub={e.comment} />
      <dl className="grid gap-4 sm:grid-cols-4">{[["Câu đã làm", `${e.all.answered}`, `${e.all.correct} đúng, ${e.all.wrong} sai`], ["Tỉ lệ đúng", `${e.all.accuracy}%`, `${e.all.score}/${e.all.max} điểm thành phần`], ["Bài kiểm tra", `${e.exams.length}`, "đã nộp"], ["Thời gian học", viMinutes(e.studySeconds), "có thao tác thật"]].map(([a, b, c]) => <div key={a} className="card"><dt className="text-sm text-slate-600">{a}</dt><dd className="text-2xl font-bold">{b}</dd><dd className="text-sm text-slate-600">{c}</dd></div>)}</dl>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="card"><h2 className="mb-3 font-bold">Theo mức độ</h2>{e.levels.map((x) => <div key={x.key} className="mb-3"><div className="mb-1 flex justify-between text-sm"><span className="font-semibold">{DIFF[x.key as Difficulty].name}</span><span>{x.answered ? `đúng ${x.correct}/${x.answered} câu` : "chưa làm"}</span></div><Bar value={x.accuracy} label={DIFF[x.key as Difficulty].name} /></div>)}<p className="text-sm text-slate-600">Tổng: {sum(e.levels.map((x) => x.correct))}/{sum(e.levels.map((x) => x.answered))} câu.</p></section>
        <section className="card"><h2 className="mb-3 font-bold">Số câu mỗi ngày, 14 ngày gần đây</h2><div className="flex h-40 items-end gap-1.5" role="img" aria-label={e.days.map((d) => `${viDay(d.day)}: ${d.answered} câu`).join("; ")}>{e.days.map((d) => <div key={d.day} title={`${viDay(d.day)}: ${d.answered} câu, đúng ${d.correct}`} className="flex h-full flex-1 flex-col items-center justify-end"><span className="text-xs text-slate-600">{d.answered || ""}</span><div className="w-full rounded-t bg-teal-600" style={{ height: `${(d.answered / top) * 78}%` }} /><span className="mt-1 text-xs text-slate-600">{Number(d.day.slice(8))}</span></div>)}</div></section>
        <section className="card"><h2 className="font-bold">Điểm mạnh</h2>{e.strengths.length ? <ul className="mt-2 space-y-1">{e.strengths.map((x) => <li key={x.lesson.id}>{x.lesson.title}: đúng {x.accuracy}%</li>)}</ul> : <p className="mt-2 text-slate-600">Cần làm từ 3 câu mỗi bài để thấy điểm mạnh.</p>}</section>
        <section className="card"><h2 className="font-bold">Nên ôn thêm</h2>{e.weaknesses.length ? <ul className="mt-2 space-y-1">{e.weaknesses.map((x) => <li key={x.lesson.id}><button className="font-semibold text-teal-800 underline" onClick={() => go({ page: "lesson", lessonId: x.lesson.id })}>{x.lesson.title}</button>: đúng {x.accuracy}%</li>)}</ul> : <p className="mt-2 text-slate-600">Chưa có bài nào dưới 70%.</p>}</section>
      </div>
      <section className="card mt-5"><h2 className="font-bold">Chi tiết từng bài</h2><Tabs items={["6", "7", "8", "9"].map((x) => [x, `Lớp ${x}`])} value={g} onChange={setG} /><table className="w-full text-left"><thead className="text-sm text-slate-600"><tr><th className="py-2">Bài</th><th>Mức</th><th className="text-right">Đã làm</th><th className="text-right">Đúng</th><th className="text-right">Tỉ lệ</th></tr></thead><tbody>{rows.map((x) => <tr key={x.lesson.id} className="border-t border-slate-100"><td className="py-2">{x.lesson.order}. {x.lesson.title}</td><td><span className={`tag ${STATUS[x.status].tone}`}>{STATUS[x.status].name}</span></td><td className="text-right tabular-nums">{x.answered}</td><td className="text-right tabular-nums">{x.correct}</td><td className="text-right tabular-nums">{x.answered ? `${x.accuracy}%` : ""}</td></tr>)}</tbody><tfoot><tr className="border-t-2 border-slate-300 font-bold"><td className="py-2" colSpan={2}>Tổng lớp {g}</td><td className="text-right">{gt.answered}</td><td className="text-right">{gt.correct}</td><td className="text-right">{gt.answered ? `${gt.accuracy}%` : ""}</td></tr></tfoot></table></section>
    </div>
  );
}
